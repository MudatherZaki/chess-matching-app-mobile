import { beaconPresets, formatClock, formatLength, periodPreset } from '../beaconLength';
import { formatKm, positionToRadius, radiusToPosition, snapRadius } from '../radius';

const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m);

describe('beacon length presets follow the clock', () => {
  it('offers the rest of the morning before noon', () => {
    const p = periodPreset(at(9))!;
    expect(p.label).toBe('Rest of the morning');
    expect(p.minutes(at(9))).toBe(180);
    expect(p.hint(at(9))).toBe('Until 12:00 PM');
  });

  it('shows the exact end time even partway through a minute', () => {
    const now = new Date(2026, 11, 22, 15, 21, 40);
    expect(periodPreset(now)!.hint(now)).toBe('Until 9:00 PM');
  });

  it('skips to the evening when the afternoon is nearly over', () => {
    const p = periodPreset(at(15, 30))!;
    expect(p.label).toBe('This evening');
    expect(p.minutes(at(15, 30))).toBe(330);
  });

  it('never offers "afternoon" at night', () => {
    expect(periodPreset(at(21))!.label).toBe('Until midnight');
    expect(periodPreset(at(22))).toBeNull();
    expect(beaconPresets(at(22))[2].label).toBe('Long');
    expect(beaconPresets(at(2))[2].label).toBe('Long');
  });

  it('formats lengths and clock times', () => {
    expect(formatLength(45)).toBe('45 min');
    expect(formatLength(60)).toBe('1 hour');
    expect(formatLength(150)).toBe('2 h 30 min');
    expect(formatClock(at(17, 5), at(12))).toBe('5:05 PM');
    expect(formatClock(new Date(2026, 11, 23, 1, 0), at(23))).toBe('1:00 AM tomorrow');
  });
});

describe('search radius slider', () => {
  it('covers 1 to 1,000 km', () => {
    expect(positionToRadius(0)).toBe(1);
    expect(positionToRadius(1)).toBe(1000);
  });

  it('round-trips common distances', () => {
    for (const km of [1, 5, 10, 25, 100, 500, 1000]) {
      expect(positionToRadius(radiusToPosition(km))).toBe(km);
    }
  });

  it('snaps to friendly steps', () => {
    expect(snapRadius(13.4)).toBe(13);
    expect(snapRadius(47)).toBe(45);
    expect(snapRadius(733)).toBe(750);
    expect(formatKm(1000)).toBe('1,000 km');
  });
});
