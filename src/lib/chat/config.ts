/**
 * Where the live chat talks to. Baked in at build time (static export), e.g.
 *   NEXT_PUBLIC_API_URL=https://api.byayamshala.com
 *   NEXT_PUBLIC_WS_URL=wss://api.byayamshala.com/ws        (optional: derived from the API URL)
 *   NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAA...             (optional: the backend skips the check without a secret)
 * Without an API URL the chat button isn't shown at all.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ||
  (API_URL ? `${API_URL.replace(/^http/, "ws")}/ws` : "");

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

export const chatAvailable = API_URL !== "";
