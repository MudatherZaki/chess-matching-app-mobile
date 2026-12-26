import { t } from '@/i18n';
// The search radius slider runs on a log scale, so the short distances most
// people want get most of the track while 1,000 km is still one drag away.

export const MIN_RADIUS_KM = 1;
// Matches the server's SearchRules.MaxRadiusKm
export const MAX_RADIUS_KM = 1000;

const LOG_SPAN = Math.log(MAX_RADIUS_KM / MIN_RADIUS_KM);

/** Rounds to steps that feel natural at each size: 1, 5, 10, 25 or 50 km. */
export function snapRadius(km: number): number {
  const step = km < 20 ? 1 : km < 100 ? 5 : km < 300 ? 10 : km < 600 ? 25 : 50;
  const snapped = Math.round(km / step) * step;
  return Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, snapped));
}

export function radiusToPosition(km: number): number {
  const clamped = Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, km));
  return Math.log(clamped / MIN_RADIUS_KM) / LOG_SPAN;
}

export function positionToRadius(position: number): number {
  return snapRadius(MIN_RADIUS_KM * Math.exp(position * LOG_SPAN));
}

/** "850 km", "1,000 km" */
export function formatKm(km: number): string {
  return t('common.km', { km: String(km).replace(/\B(?=(\d{3})+(?!\d))/g, ',') });
}
