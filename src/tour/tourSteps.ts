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
  // The tab to open and point at; steps without one show centered
  tab?: keyof AppTabParamList;
}

export const tourTitleKey = (step: TourStep) => `tour.${step.id}Title`;
export const tourBodyKey = (step: TourStep) => `tour.${step.id}Body`;

export const TOUR_STEPS: TourStep[] = [
  { id: 'welcome', icon: 'chess-knight' },
  { id: 'radar', icon: 'radar', tab: 'HomeStack' },
  { id: 'beacon', icon: 'access-point', tab: 'HomeStack' },
  { id: 'quickMatch', icon: 'lightning-bolt', tab: 'HomeStack' },
  { id: 'gatherings', icon: 'account-group', tab: 'GatheringsStack' },
  { id: 'tournaments', icon: 'trophy-outline', tab: 'TournamentsStack' },
  { id: 'profile', icon: 'account-circle-outline', tab: 'ProfileStack' },
  { id: 'settings', icon: 'cog-outline', tab: 'SettingsStack' },
  { id: 'safety', icon: 'shield-check-outline' },
];

// Order of the tabs in the bar, used to place the highlight
export const TAB_ORDER: (keyof AppTabParamList)[] = [
  'HomeStack',
  'GatheringsStack',
  'TournamentsStack',
  'ProfileStack',
  'SettingsStack',
];
