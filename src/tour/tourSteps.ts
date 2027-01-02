import { AppTabParamList } from '@/types';

// The tour's text lives in the `tour` section of src/i18n/en.ts and ar.ts.
// Each step names its keys there; {{appName}} is filled in by the overlay so
// a rename only touches APP_NAME.
type TourKey =
  | 'welcome'
  | 'radar'
  | 'beacon'
  | 'quickMatch'
  | 'gatherings'
  | 'tournaments'
  | 'profile'
  | 'settings'
  | 'safety';

export interface TourStep {
  id: TourKey;
  icon: string;
  // The tab to open; steps without one show centered
  tab?: keyof AppTabParamList;
  // The TourTarget to ring on that tab. When it isn't on screen (an empty
  // list, scrolled away) the tour rings the tab's button instead.
  target?: string;
}

export const tourTitleKey = (step: TourStep) => `tour.${step.id}Title`;
export const tourBodyKey = (step: TourStep) => `tour.${step.id}Body`;

export const TOUR_STEPS: TourStep[] = [
  { id: 'welcome', icon: 'chess-knight' },
  { id: 'radar', icon: 'radar', tab: 'HomeStack', target: 'radar.radius' },
  { id: 'beacon', icon: 'access-point', tab: 'HomeStack', target: 'radar.beacon' },
  { id: 'quickMatch', icon: 'lightning-bolt', tab: 'HomeStack', target: 'radar.play' },
  { id: 'gatherings', icon: 'account-group', tab: 'GatheringsStack', target: 'gatherings.host' },
  // No button of its own: rings the Play tab, where the Tournaments section is
  { id: 'tournaments', icon: 'trophy-outline', tab: 'GatheringsStack' },
  { id: 'profile', icon: 'account-circle-outline', tab: 'ProfileStack', target: 'profile.card' },
  { id: 'settings', icon: 'cog-outline', tab: 'SettingsStack', target: 'settings.tour' },
  { id: 'safety', icon: 'shield-check-outline' },
];

// Order of the tabs in the bar, used to place the highlight
export const TAB_ORDER: (keyof AppTabParamList)[] = [
  'HomeStack',
  'GatheringsStack',
  'ProfileStack',
  'SettingsStack',
];
