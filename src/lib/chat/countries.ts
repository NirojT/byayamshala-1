/**
 * Countries for the WhatsApp number picker: the gym's main markets first (US, UK, Australia), then home (Nepal, India),
 * then common others by name. Dial codes are without the "+".
 */

export type Country = { iso: string; name: string; dial: string; flag: string };

/** "GB" → 🇬🇧 (two regional indicator letters). */
function flagOf(iso: string): string {
  return String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

const TOP: [string, string, string][] = [
  ["US", "United States", "1"],
  ["GB", "United Kingdom", "44"],
  ["AU", "Australia", "61"],
  ["NP", "Nepal", "977"],
  ["IN", "India", "91"],
];

const REST: [string, string, string][] = [
  ["AF", "Afghanistan", "93"],
  ["AE", "United Arab Emirates", "971"],
  ["AR", "Argentina", "54"],
  ["AT", "Austria", "43"],
  ["BD", "Bangladesh", "880"],
  ["BE", "Belgium", "32"],
  ["BG", "Bulgaria", "359"],
  ["BH", "Bahrain", "973"],
  ["BR", "Brazil", "55"],
  ["BT", "Bhutan", "975"],
  ["CA", "Canada", "1"],
  ["CH", "Switzerland", "41"],
  ["CL", "Chile", "56"],
  ["CN", "China", "86"],
  ["CO", "Colombia", "57"],
  ["CY", "Cyprus", "357"],
  ["CZ", "Czechia", "420"],
  ["DE", "Germany", "49"],
  ["DK", "Denmark", "45"],
  ["EE", "Estonia", "372"],
  ["EG", "Egypt", "20"],
  ["ES", "Spain", "34"],
  ["FI", "Finland", "358"],
  ["FJ", "Fiji", "679"],
  ["FR", "France", "33"],
  ["GH", "Ghana", "233"],
  ["GR", "Greece", "30"],
  ["HK", "Hong Kong", "852"],
  ["HR", "Croatia", "385"],
  ["HU", "Hungary", "36"],
  ["ID", "Indonesia", "62"],
  ["IE", "Ireland", "353"],
  ["IL", "Israel", "972"],
  ["IS", "Iceland", "354"],
  ["IT", "Italy", "39"],
  ["JO", "Jordan", "962"],
  ["JP", "Japan", "81"],
  ["KE", "Kenya", "254"],
  ["KH", "Cambodia", "855"],
  ["KR", "South Korea", "82"],
  ["KW", "Kuwait", "965"],
  ["LB", "Lebanon", "961"],
  ["LK", "Sri Lanka", "94"],
  ["LT", "Lithuania", "370"],
  ["LU", "Luxembourg", "352"],
  ["LV", "Latvia", "371"],
  ["MA", "Morocco", "212"],
  ["MM", "Myanmar", "95"],
  ["MT", "Malta", "356"],
  ["MU", "Mauritius", "230"],
  ["MV", "Maldives", "960"],
  ["MX", "Mexico", "52"],
  ["MY", "Malaysia", "60"],
  ["NG", "Nigeria", "234"],
  ["NL", "Netherlands", "31"],
  ["NO", "Norway", "47"],
  ["NZ", "New Zealand", "64"],
  ["OM", "Oman", "968"],
  ["PE", "Peru", "51"],
  ["PH", "Philippines", "63"],
  ["PK", "Pakistan", "92"],
  ["PL", "Poland", "48"],
  ["PT", "Portugal", "351"],
  ["QA", "Qatar", "974"],
  ["RO", "Romania", "40"],
  ["RS", "Serbia", "381"],
  ["RU", "Russia", "7"],
  ["SA", "Saudi Arabia", "966"],
  ["SE", "Sweden", "46"],
  ["SG", "Singapore", "65"],
  ["SI", "Slovenia", "386"],
  ["SK", "Slovakia", "421"],
  ["TH", "Thailand", "66"],
  ["TR", "Türkiye", "90"],
  ["TW", "Taiwan", "886"],
  ["TZ", "Tanzania", "255"],
  ["UA", "Ukraine", "380"],
  ["UG", "Uganda", "256"],
  ["VN", "Vietnam", "84"],
  ["ZA", "South Africa", "27"],
  ["ZW", "Zimbabwe", "263"],
];

const toCountry = ([iso, name, dial]: [string, string, string]): Country => ({ iso, name, dial, flag: flagOf(iso) });

/** The first {@link TOP_COUNT} are the main markets; the rest are sorted by name. */
export const COUNTRIES: Country[] = [
  ...TOP.map(toCountry),
  ...REST.map(toCountry).sort((a, b) => a.name.localeCompare(b.name)),
];

export const TOP_COUNTRY_COUNT = TOP.length;

const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso, c]));

export function countryByIso(iso: string | null | undefined): Country | undefined {
  return iso ? BY_ISO.get(iso.toUpperCase()) : undefined;
}
