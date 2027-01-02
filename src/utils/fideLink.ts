// Adding a FIDE-rated tournament from its FIDE page. Our server can't reach
// FIDE's site, but phones can, so the app reads the page itself and fills in
// the add form for the organizer to check.

export interface FideEvent {
  code: string;
  name?: string;
  city?: string;
  countryCode?: string;
  startDate?: string; // yyyy-mm-dd
  endDate?: string;
  timeControl?: string;
}

const PAGE = 'https://ratings.fide.com/tournament_information.phtml?event=';

export const fideEventUrl = (code: string) => PAGE + code;

/** The event code from a ratings.fide.com tournament link, or a bare code. */
export function fideEventCode(text: string): string | null {
  const s = text.trim();
  if (/^\d{3,12}$/.test(s)) return s;
  const m = /ratings\.fide\.com\/[^\s]*[?&]event=(\d{1,12})/i.exec(s);
  return m ? m[1] : null;
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

/** Reads the details table of a FIDE tournament page. Null if it has none. */
export function parseFideEvent(code: string, html: string): FideEvent | null {
  const fields: Record<string, string> = {};
  const row = /<td\s+class="?info_table_l"?>\s*([^<]+?)\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/gi;
  let m: RegExpExecArray | null;
  while ((m = row.exec(html))) {
    const key = m[1].trim().toLowerCase();
    if (!(key in fields)) fields[key] = decode(m[2]);
  }
  const field = (k: string) => fields[k] || undefined;
  const date = (k: string) => {
    const v = field(k);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !v.startsWith('0000') ? v : undefined;
  };
  const name = field('tournament name');
  if (!name) return null;
  return {
    code,
    name,
    city: field('city'),
    countryCode: field('country'),
    startDate: date('start date'),
    endDate: date('end date'),
    timeControl: field('time control'),
  };
}

export async function fetchFideEvent(code: string): Promise<FideEvent | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(fideEventUrl(code), { signal: controller.signal });
    if (!res.ok) throw new Error(`FIDE answered ${res.status}`);
    return parseFideEvent(code, await res.text());
  } finally {
    clearTimeout(timer);
  }
}

// FIDE only gives a city, often shortened ("Alex"). Egyptian cities are placed
// on the map so the organizer only has to nudge the pin to the venue.
const CITIES: Record<string, { latitude: number; longitude: number }> = {
  cairo: { latitude: 30.0444, longitude: 31.2357 },
  'new cairo': { latitude: 30.0074, longitude: 31.4913 },
  giza: { latitude: 30.0131, longitude: 31.2089 },
  '6th of october': { latitude: 29.9285, longitude: 30.9188 },
  alexandria: { latitude: 31.2001, longitude: 29.9187 },
  'el mahalla el kubra': { latitude: 30.9697, longitude: 31.1681 },
  mansoura: { latitude: 31.0409, longitude: 31.3785 },
  tanta: { latitude: 30.7865, longitude: 31.0004 },
  zagazig: { latitude: 30.5877, longitude: 31.502 },
  banha: { latitude: 30.466, longitude: 31.1858 },
  'shibin el kom': { latitude: 30.5586, longitude: 31.01 },
  'kafr el sheikh': { latitude: 31.1107, longitude: 30.9388 },
  damanhur: { latitude: 31.0341, longitude: 30.4682 },
  damietta: { latitude: 31.4175, longitude: 31.8144 },
  'port said': { latitude: 31.2653, longitude: 32.3019 },
  ismailia: { latitude: 30.5965, longitude: 32.2715 },
  suez: { latitude: 29.9668, longitude: 32.5498 },
  faiyum: { latitude: 29.3084, longitude: 30.8428 },
  'beni suef': { latitude: 29.0661, longitude: 31.0994 },
  minya: { latitude: 28.0871, longitude: 30.7618 },
  asyut: { latitude: 27.1783, longitude: 31.1859 },
  sohag: { latitude: 26.5591, longitude: 31.6957 },
  luxor: { latitude: 25.6872, longitude: 32.6396 },
  aswan: { latitude: 24.0889, longitude: 32.8998 },
  hurghada: { latitude: 27.2579, longitude: 33.8116 },
  'sharm el sheikh': { latitude: 27.9158, longitude: 34.33 },
};

const ALIASES: Record<string, string> = {
  alex: 'alexandria',
  'el iskandaria': 'alexandria',
  elmahala: 'el mahalla el kubra',
  'el mahala': 'el mahalla el kubra',
  elmahalla: 'el mahalla el kubra',
  'el mahalla': 'el mahalla el kubra',
  mahalla: 'el mahalla el kubra',
  mahala: 'el mahalla el kubra',
  elmansoura: 'mansoura',
  'el mansoura': 'mansoura',
  mansura: 'mansoura',
  '6 october': '6th of october',
  '6th october': '6th of october',
  october: '6th of october',
  sharm: 'sharm el sheikh',
  'sharm elsheikh': 'sharm el sheikh',
  portsaid: 'port said',
  elzagazig: 'zagazig',
  'el zagazig': 'zagazig',
  ismailiya: 'ismailia',
  assiut: 'asyut',
  fayoum: 'faiyum',
  benha: 'banha',
  damanhour: 'damanhur',
};

const CITY_NAMES: Record<string, string> = {
  alexandria: 'Alexandria',
  'el mahalla el kubra': 'El Mahalla El Kubra',
  mansoura: 'Mansoura',
  '6th of october': '6th of October',
  'sharm el sheikh': 'Sharm El Sheikh',
  'port said': 'Port Said',
  zagazig: 'Zagazig',
  ismailia: 'Ismailia',
  asyut: 'Asyut',
  faiyum: 'Faiyum',
  banha: 'Banha',
  damanhur: 'Damanhur',
};

const cityKey = (city: string) => {
  const k = city.toLowerCase().replace(/[\s\-_.]+/g, ' ').trim();
  return ALIASES[k] ?? k;
};

/** The city's centre, if it's a known Egyptian city. */
export const cityCentre = (city: string) => CITIES[cityKey(city)];

/** "Alex" -> "Alexandria"; unknown names come back trimmed. */
export const fullCityName = (city: string) => CITY_NAMES[cityKey(city)] ?? city.trim();
