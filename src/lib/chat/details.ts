/**
 * The "Quick details" card's logic, kept free of React: building the WhatsApp number in E.164, guessing the visitor's
 * country, and the goal choices.
 */
import { COUNTRIES, countryByIso, type Country } from "./countries";

export const GOALS = ["Weight loss", "Strength", "Toning", "General fitness", "Other"] as const;
export type GoalChoice = (typeof GOALS)[number];

export const COACHING_TYPES = [
  { value: "GROUP", label: "Group classes" },
  { value: "ONE_TO_ONE", label: "One-to-one" },
] as const;

/**
 * "+<dial><digits>" from a country's dial code and the number as typed. Digits only, and one leading 0 (the national
 * trunk prefix, e.g. UK "07700 900123") goes. A number typed with its own "+" or "00" is taken as already international.
 * Empty when there are no digits.
 */
export function toE164(dial: string, local: string): string {
  const typed = local.trim();
  const digits = typed.replace(/\D/g, "");
  if (!digits) return "";
  if (typed.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  const national = digits.startsWith("0") ? digits.slice(1) : digits;
  if (!national) return "";
  return `+${dial.replace(/\D/g, "")}${national}`;
}

/**
 * A stored E.164 number back into country + local part, for prefilling. The hinted country wins when its dial code
 * fits (e.g. Canada vs the US on +1); otherwise the longest matching dial code, with the top-of-list country first.
 */
export function splitE164(e164: string, isoHint?: string | null): { iso: string; local: string } | null {
  const digits = e164.replace(/\D/g, "");
  if (!digits) return null;
  const hinted = countryByIso(isoHint);
  if (hinted && digits.startsWith(hinted.dial)) return { iso: hinted.iso, local: digits.slice(hinted.dial.length) };
  let best: Country | undefined;
  for (const c of COUNTRIES) {
    if (digits.startsWith(c.dial) && (!best || c.dial.length > best.dial.length)) best = c;
  }
  return best ? { iso: best.iso, local: digits.slice(best.dial.length) } : null;
}

/** Zones that say which country the visitor is in (most "America/*" zones are the US, so only the others are listed). */
const ZONE_COUNTRY: Record<string, string> = {
  "Europe/London": "GB",
  "Europe/Belfast": "GB",
  "Europe/Dublin": "IE",
  "Asia/Kathmandu": "NP",
  "Asia/Katmandu": "NP",
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Pacific/Auckland": "NZ",
  "Pacific/Fiji": "FJ",
  "Pacific/Honolulu": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Edmonton": "CA",
  "America/Winnipeg": "CA",
  "America/Halifax": "CA",
  "America/Regina": "CA",
  "America/St_Johns": "CA",
  "America/Montreal": "CA",
  "America/Mexico_City": "MX",
  "America/Cancun": "MX",
  "America/Tijuana": "MX",
  "America/Monterrey": "MX",
  "America/Sao_Paulo": "BR",
  "America/Bogota": "CO",
  "America/Lima": "PE",
  "America/Santiago": "CL",
  "America/Buenos_Aires": "AR",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Madrid": "ES",
  "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL",
  "Europe/Brussels": "BE",
  "Europe/Zurich": "CH",
  "Europe/Vienna": "AT",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Europe/Helsinki": "FI",
  "Europe/Warsaw": "PL",
  "Europe/Prague": "CZ",
  "Europe/Lisbon": "PT",
  "Europe/Athens": "GR",
  "Europe/Budapest": "HU",
  "Europe/Bucharest": "RO",
  "Europe/Istanbul": "TR",
  "Europe/Moscow": "RU",
  "Europe/Kyiv": "UA",
  "Europe/Kiev": "UA",
  "Europe/Malta": "MT",
  "Asia/Dubai": "AE",
  "Asia/Qatar": "QA",
  "Asia/Riyadh": "SA",
  "Asia/Kuwait": "KW",
  "Asia/Bahrain": "BH",
  "Asia/Muscat": "OM",
  "Asia/Karachi": "PK",
  "Asia/Dhaka": "BD",
  "Asia/Colombo": "LK",
  "Asia/Thimphu": "BT",
  "Asia/Singapore": "SG",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Bangkok": "TH",
  "Asia/Jakarta": "ID",
  "Asia/Manila": "PH",
  "Asia/Ho_Chi_Minh": "VN",
  "Asia/Hong_Kong": "HK",
  "Asia/Shanghai": "CN",
  "Asia/Tokyo": "JP",
  "Asia/Seoul": "KR",
  "Asia/Taipei": "TW",
  "Asia/Jerusalem": "IL",
  "Africa/Johannesburg": "ZA",
  "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE",
  "Africa/Cairo": "EG",
  "Indian/Maldives": "MV",
  "Indian/Mauritius": "MU",
};

/** The country a time zone points to, if it's one in the list. */
export function countryFromTimeZone(timeZone: string | null | undefined): string | undefined {
  if (!timeZone) return undefined;
  const iso =
    ZONE_COUNTRY[timeZone] ??
    (timeZone.startsWith("Australia/") ? "AU" : undefined) ??
    (timeZone.startsWith("America/Argentina/") ? "AR" : undefined) ??
    (timeZone.startsWith("America/") || timeZone.startsWith("US/") ? "US" : undefined);
  return countryByIso(iso)?.iso;
}

/** The region of a language tag ("en-GB" → "GB"), if it's one in the list. */
export function countryFromLanguage(language: string | null | undefined): string | undefined {
  const region = language?.match(/[-_]([A-Za-z]{2})(?:[-_]|$)/)?.[1];
  return countryByIso(region)?.iso;
}

/** The visitor's likely country: the time zone first, then the browser's language region, else the US. */
export function guessCountry(timeZone: string | null | undefined, languages: readonly string[]): string {
  return countryFromTimeZone(timeZone) ?? languages.map(countryFromLanguage).find(Boolean) ?? "US";
}

/** The browser's own guess, safe to call anywhere (falls back to the US off the browser). */
export function browserCountry(): string {
  const languages = typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
  return guessCountry(browserTimezone(), languages);
}

/** The visitor's time zone (e.g. "Europe/London"). */
export function browserTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Whether the browser knows this IANA zone (a typo like "Europe/Londn" is not). */
export function isTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
