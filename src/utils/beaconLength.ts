// How long a beacon stays on. The quick picks follow the clock: at 10 AM you
// get "Rest of the morning", at 3 PM "This evening" (the afternoon is nearly
// over), and so on. Players can also set any length themselves.

// Matches the server's BeaconRules
export const MIN_BEACON_MINUTES = 15;
export const MAX_BEACON_MINUTES = 24 * 60;
export const BEACON_STEP_MINUTES = 15;

export interface BeaconPreset {
  key: string;
  label: string;
  icon: string;
  /** Minutes from `now` until the beacon should turn off */
  minutes: (now: Date) => number;
  /** Short line under the label */
  hint: (now: Date) => string;
}

// Parts of the day, by the hour they end (local time)
const PERIODS = [
  { key: 'morning', label: 'Rest of the morning', icon: 'weather-sunset-up', startsAt: 5, endsAt: 12 },
  { key: 'afternoon', label: 'This afternoon', icon: 'weather-sunny', startsAt: 12, endsAt: 17 },
  { key: 'evening', label: 'This evening', icon: 'weather-sunset-down', startsAt: 17, endsAt: 21 },
  { key: 'night', label: 'Until midnight', icon: 'weather-night', startsAt: 21, endsAt: 24 },
];

// A part of the day is only worth offering if it lasts longer than the
// 2-hour pick; otherwise the next one is offered instead.
const MIN_PERIOD_MINUTES = 150;

function minutesUntilHour(now: Date, hour: number): number {
  const end = new Date(now);
  end.setHours(hour, 0, 0, 0);
  // Round up, so now + minutes lands inside the end minute and the clock
  // reads "9:00 PM", not "8:59 PM"
  return Math.ceil((end.getTime() - now.getTime()) / 60_000);
}

export function periodPreset(now: Date): BeaconPreset | null {
  const hour = now.getHours();
  const index = PERIODS.findIndex(p => hour >= p.startsAt && hour < p.endsAt);
  if (index < 0) return null; // small hours: no part of the day fits
  for (const p of PERIODS.slice(index)) {
    if (minutesUntilHour(now, p.endsAt) >= MIN_PERIOD_MINUTES) {
      return {
        key: p.key,
        label: p.label,
        icon: p.icon,
        minutes: at => clampMinutes(minutesUntilHour(at, p.endsAt)),
        hint: at => {
          const minutes = clampMinutes(minutesUntilHour(at, p.endsAt));
          // "Until midnight" already says when; show how long instead
          return p.endsAt === 24 ? formatLength(minutes) : `Until ${formatClock(endTime(at, minutes), at)}`;
        },
      };
    }
  }
  return null;
}

const fixed = (key: string, label: string, icon: string, minutes: number): BeaconPreset => ({
  key,
  label,
  icon,
  minutes: () => minutes,
  hint: () => formatLength(minutes),
});

/** Three quick picks for right now. A fourth tile in the UI is "Custom". */
export function beaconPresets(now: Date): BeaconPreset[] {
  return [
    fixed('quick', 'Quick', 'lightning-bolt', 60),
    fixed('session', 'Session', 'timer-outline', 120),
    periodPreset(now) ?? fixed('long', 'Long', 'coffee-outline', 240),
  ];
}

export function clampMinutes(minutes: number): number {
  return Math.min(MAX_BEACON_MINUTES, Math.max(MIN_BEACON_MINUTES, Math.round(minutes)));
}

export function endTime(now: Date, minutes: number): Date {
  return new Date(now.getTime() + minutes * 60_000);
}

/** "1 hour", "2 h 30 min", "45 min" */
export function formatLength(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return h === 1 ? '1 hour' : `${h} hours`;
  return `${h} h ${m} min`;
}

/** "5:00 PM" in the phone's local time, plus "tomorrow" when it's past midnight */
export function formatClock(date: Date, now: Date = new Date()): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const clock = `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
  return date.getDate() !== now.getDate() ? `${clock} tomorrow` : clock;
}
