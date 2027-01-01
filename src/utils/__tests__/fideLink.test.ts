import fs from 'fs';
import path from 'path';
import { cityCentre, fideEventCode, fullCityName, parseFideEvent } from '../fideLink';

// A slice of FIDE's real page for event 514672 (saved 2026-12-28)
const page = fs.readFileSync(path.join(__dirname, 'fide-event-514672.html'), 'utf8');

describe('FIDE tournament links', () => {
  it('finds the event code in a link or on its own', () => {
    expect(fideEventCode('https://ratings.fide.com/tournament_information.phtml?event=514672')).toBe('514672');
    expect(fideEventCode('ratings.fide.com/tournament_information.phtml?lang=en&event=517881 ')).toBe('517881');
    expect(fideEventCode('514672')).toBe('514672');
    expect(fideEventCode('https://instagram.com/p/514672')).toBeNull();
  });

  it('reads the details from the FIDE page', () => {
    expect(parseFideEvent('514672', page)).toEqual({
      code: '514672',
      name: '30 Arena Chess Academy',
      city: 'Alex',
      countryCode: 'EGY',
      startDate: '2027-01-15',
      endDate: '2027-01-24',
      timeControl: 'Standard: 60 minutes with 30 seconds increment from move 1',
    });
    expect(parseFideEvent('1', '<html>No such tournament</html>')).toBeNull();
  });

  it('places FIDE short city names', () => {
    expect(fullCityName('Alex')).toBe('Alexandria');
    expect(fullCityName('Elmahala')).toBe('El Mahalla El Kubra');
    expect(cityCentre('Elmahala')?.latitude).toBeCloseTo(30.97, 1);
    expect(cityCentre('Giza ')).toBeDefined();
    expect(cityCentre('Springfield')).toBeUndefined();
  });
});
