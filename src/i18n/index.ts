import { I18nManager, NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNRestart from 'react-native-restart';
import { create } from 'zustand';
import en from './en';
import ar from './ar';
import arEG from 'date-fns/locale/ar-EG';

// The app's own small translation layer. Strings live in en.ts (the source of
// truth) and ar.ts (typed against en.ts so no key can go missing). Use
// `const t = useT()` inside components so text re-renders when the language
// changes, and the plain `t()` anywhere else.
//
//   t('settings.title')
//   t('gathering.players', { count: 3 })   -> picks a plural form
//   t('auth.signedInAs', { email })        -> fills {{email}}

export type Language = 'en' | 'ar';
// 'system' follows the phone's language
export type LanguageSetting = Language | 'system';

export const LANGUAGES: Language[] = ['en', 'ar'];
const RTL_LANGUAGES: Language[] = ['ar'];
const STORAGE_KEY = 'language';

type Plural = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string };
type Dict = { [key: string]: string | Plural | Dict };

const dictionaries: Record<Language, Dict> = { en, ar };

// The phone's preferred language, read without a native dependency
export const deviceLanguage = (): Language => {
  let locale: string | undefined;
  try {
    if (Platform.OS === 'ios') {
      const settings = NativeModules.SettingsManager?.settings;
      locale = settings?.AppleLanguages?.[0] ?? settings?.AppleLocale;
    } else {
      locale = NativeModules.I18nManager?.localeIdentifier;
    }
  } catch {
    locale = undefined;
  }
  return locale?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
};

export const isRTLLanguage = (language: Language) => RTL_LANGUAGES.includes(language);

interface I18nState {
  setting: LanguageSetting;
  language: Language;
  ready: boolean;
}

export const useI18nStore = create<I18nState>(() => ({
  setting: 'system',
  language: I18nManager.isRTL ? 'ar' : 'en',
  ready: false,
}));

const resolve = (setting: LanguageSetting): Language =>
  setting === 'system' ? deviceLanguage() : setting;

// Layout direction is native and only changes on the next launch, so when it
// doesn't match the language we flip it and reload the app straight away.
// Returns true when a reload was started.
const RESTARTED_KEY = 'languageRestartedFor';
const applyDirection = async (language: Language, fromStartup: boolean): Promise<boolean> => {
  const rtl = isRTLLanguage(language);
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL === rtl) {
    if (fromStartup) AsyncStorage.removeItem(RESTARTED_KEY).catch(() => {});
    return false;
  }
  I18nManager.forceRTL(rtl);
  try {
    // Never reload twice in a row for the same language: if the direction
    // still didn't take, it will on the next launch
    if (fromStartup && (await AsyncStorage.getItem(RESTARTED_KEY)) === language) return false;
    await AsyncStorage.setItem(RESTARTED_KEY, language);
    RNRestart.restart();
    return true;
  } catch {
    // No native restart available (e.g. tests): the direction applies next launch
    return false;
  }
};

// Load the saved choice (or follow the phone) before the first screen renders
export const initI18n = async (): Promise<void> => {
  let setting: LanguageSetting = 'system';
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ar' || saved === 'system') setting = saved;
  } catch {
    // Keep following the phone
  }
  const language = resolve(setting);
  useI18nStore.setState({ setting, language });
  if (!(await applyDirection(language, true))) useI18nStore.setState({ ready: true });
};

export const setLanguage = async (setting: LanguageSetting): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, setting);
  } catch {
    // Still switch for this session
  }
  const language = resolve(setting);
  useI18nStore.setState({ setting, language });
  await applyDirection(language, false);
};

// CLDR plural categories; Arabic uses all six
export const pluralCategory = (language: Language, count: number): keyof Plural => {
  const n = Math.abs(count);
  if (language === 'ar') {
    if (n === 0) return 'zero';
    if (n === 1) return 'one';
    if (n === 2) return 'two';
    const mod = n % 100;
    if (Number.isInteger(n) && mod >= 3 && mod <= 10) return 'few';
    if (Number.isInteger(n) && mod >= 11 && mod <= 99) return 'many';
    return 'other';
  }
  return n === 1 ? 'one' : 'other';
};

const lookup = (dict: Dict, key: string): string | Plural | Dict | undefined => {
  let node: string | Plural | Dict | undefined = dict;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = (node as Dict)[part];
  }
  return node;
};

export type TParams = Record<string, string | number | undefined | null>;

export const translate = (language: Language, key: string, params?: TParams): string => {
  let entry = lookup(dictionaries[language], key);
  if (entry === undefined && language !== 'en') entry = lookup(dictionaries.en, key);
  if (entry === undefined) return key;

  let text: string;
  if (typeof entry === 'string') {
    text = entry;
  } else {
    const plural = entry as Plural;
    const count = Number(params?.count ?? 0);
    const category = pluralCategory(language, count);
    text = plural[category] ?? plural.other;
    if (typeof text !== 'string') return key;
  }

  if (!params) return text;
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => {
    const value = params[name];
    return value === undefined || value === null ? match : String(value);
  });
};

export type TFunction = (key: string, params?: TParams) => string;

export const t: TFunction = (key, params) => translate(useI18nStore.getState().language, key, params);

// Re-renders the component when the language changes
export const useT = (): TFunction => {
  const language = useI18nStore(s => s.language);
  return (key, params) => translate(language, key, params);
};

export const useLanguage = () => useI18nStore(s => s.language);

// BCP 47 tag for Intl / toLocale* calls. Arabic with Latin digits keeps
// ratings, distances and times easy to read next to the English names.
export const localeTag = (language: Language = useI18nStore.getState().language) =>
  language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';

// date-fns locale for relative times ("3 days ago")
export const dateFnsLocale = (language: Language = useI18nStore.getState().language) =>
  language === 'ar' ? arEG : undefined;

// Arrows and chevrons that point "forward" or "back" mirror in right-to-left
export const flipIcon = (name: string): string => {
  if (!I18nManager.isRTL) return name;
  if (name.endsWith('-left')) return name.replace(/-left$/, '-right');
  if (name.endsWith('-right')) return name.replace(/-right$/, '-left');
  return name;
};
