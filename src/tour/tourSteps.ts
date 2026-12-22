import { AppTabParamList } from '@/types';

// Every word the tour shows lives here, keyed, so translations (Arabic first)
// can replace the English without touching the overlay.
export const TOUR_TEXT = {
  'welcome.title': 'Welcome to BlitzMate',
  'welcome.body':
    'BlitzMate finds people near you who want to sit down and play chess face to face. No tournaments, no scores, just company and a board. Here is a quick look around.',
  'radar.title': 'Radar: who is ready nearby',
  'radar.body':
    'The Radar lists players close to you who are ready to play right now. Switch between the list and the map, and tap the distance to change how far to look.',
  'beacon.title': 'Turn on your beacon',
  'beacon.body':
    'Ready for a game? Tap the card at the top of the Radar to drop a beacon. Pick where you are and how long you are free, and players nearby will see you.',
  'quickMatch.title': 'Quick match',
  'quickMatch.body':
    'Tap Play on someone in the list to ask for a game. They have 2 minutes to accept, and then you meet at their spot.',
  'gatherings.title': 'Gatherings',
  'gatherings.body':
    'Gatherings are meetups anyone nearby can join. Host your own or ask to join one, and any member can let you in. Each one shows how many players and boards it has, so bring a board if you can.',
  'profile.title': 'Your profile',
  'profile.body':
    'Add a photo and import your chess.com or lichess ratings so people know what to expect. After a gathering you rate how people behaved, never how they played.',
  'settings.title': 'Settings',
  'settings.body':
    'Blocked players and app info live here. You can take this tour again from Settings at any time.',
  'safety.title': 'Stay safe',
  'safety.body':
    'Always meet in a public place, like a cafe, park or library. Enjoy your games!',
  'button.next': 'Next',
  'button.back': 'Back',
  'button.skip': 'Skip',
  'button.done': "Let's play",
  'step.counter': '{{current}} of {{total}}',
} as const;

export type TourTextKey = keyof typeof TOUR_TEXT;

// Uses the same {{name}} placeholders as src/i18n, so these strings can move
// into its translation files unchanged.
export const tourText = (key: TourTextKey, vars: Record<string, string | number> = {}) =>
  TOUR_TEXT[key].replace(/\{\{(\w+)\}\}/g, (_, name) => String(vars[name] ?? ''));

export interface TourStep {
  id: string;
  icon: string;
  title: TourTextKey;
  body: TourTextKey;
  // The tab to open and point at; steps without one show centered
  tab?: keyof AppTabParamList;
}

export const TOUR_STEPS: TourStep[] = [
  { id: 'welcome', icon: 'chess-knight', title: 'welcome.title', body: 'welcome.body' },
  { id: 'radar', icon: 'radar', title: 'radar.title', body: 'radar.body', tab: 'HomeStack' },
  {
    id: 'beacon',
    icon: 'access-point',
    title: 'beacon.title',
    body: 'beacon.body',
    tab: 'HomeStack',
  },
  {
    id: 'quickMatch',
    icon: 'lightning-bolt',
    title: 'quickMatch.title',
    body: 'quickMatch.body',
    tab: 'HomeStack',
  },
  {
    id: 'gatherings',
    icon: 'account-group',
    title: 'gatherings.title',
    body: 'gatherings.body',
    tab: 'GatheringsStack',
  },
  {
    id: 'profile',
    icon: 'account-circle-outline',
    title: 'profile.title',
    body: 'profile.body',
    tab: 'ProfileStack',
  },
  {
    id: 'settings',
    icon: 'cog-outline',
    title: 'settings.title',
    body: 'settings.body',
    tab: 'SettingsStack',
  },
  { id: 'safety', icon: 'shield-check-outline', title: 'safety.title', body: 'safety.body' },
];

// Order of the tabs in the bar, used to place the highlight
export const TAB_ORDER: (keyof AppTabParamList)[] = [
  'HomeStack',
  'GatheringsStack',
  'ProfileStack',
  'SettingsStack',
];
