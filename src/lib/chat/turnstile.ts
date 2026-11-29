import { TURNSTILE_SITE_KEY } from "./config";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    script.onerror = () => {
      loading = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * A Cloudflare Turnstile token proving a person is starting the chat, or undefined when no site key is set (the
 * backend then skips the check). Runs invisibly; Cloudflare shows a checkbox in `host` only if it must.
 */
export async function turnstileToken(host: HTMLElement | null): Promise<string | undefined> {
  if (!TURNSTILE_SITE_KEY || !host) return undefined;
  const api = await loadScript();
  return new Promise((resolve, reject) => {
    const id = api.render(host, {
      sitekey: TURNSTILE_SITE_KEY,
      appearance: "interaction-only",
      callback: (token: string) => {
        resolve(token);
        setTimeout(() => api.remove(id), 0);
      },
      "error-callback": () => {
        reject(new Error("turnstile"));
        setTimeout(() => api.remove(id), 0);
      },
    });
  });
}
