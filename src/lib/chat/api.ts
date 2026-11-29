import { API_URL } from "./config";
// The visitor's time zone (e.g. "Europe/London"): the gym says consultation times in it.
import { browserTimezone } from "./details";
import type {
  ChatMessage,
  DetailsInput,
  MessagesRes,
  PublicSettings,
  StartRes,
  TicketRes,
  VisitorDetails,
  WebsiteCall,
} from "./types";

const BASE = `${API_URL}/api/v1/public`;
const TOKEN_HEADER = "X-Visitor-Token";

/** The backend said no; `message` is a sentence it's fine to show. */
export class ChatApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type Envelope<T> = { message?: string; success?: boolean; status?: number; data: T };

async function request<T>(
  path: string,
  { token, method = "GET", json, form }: { token?: string | null; method?: string; json?: unknown; form?: FormData } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers[TOKEN_HEADER] = token;
  if (json !== undefined) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
      // The visitor token is the only credential; no cookies cross to the API.
      credentials: "omit",
    });
  } catch {
    throw new ChatApiError("Can't reach the gym right now. Check your connection.", 0);
  }
  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    body = null;
  }
  if (!res.ok || body?.success === false) {
    const fallback = res.status === 429 ? "Too many tries. Wait a minute." : "Something went wrong. Try again.";
    throw new ChatApiError(body?.message || fallback, res.status);
  }
  return (body?.data ?? null) as T;
}

export const chatApi = {
  settings: () => request<PublicSettings>("/settings"),

  start: (req: { message?: string; clientId?: string; turnstileToken?: string }) =>
    request<StartRes>("/website-chat/start", { method: "POST", json: { ...req, timezone: browserTimezone() } }),

  messages: (token: string, before?: number) => {
    const query = new URLSearchParams();
    if (before) query.set("before", String(before));
    else if (browserTimezone()) query.set("tz", browserTimezone()!);
    const qs = query.toString();
    return request<MessagesRes>(`/website-chat/messages${qs ? `?${qs}` : ""}`, { token });
  },

  send: (token: string, req: { body?: string | null; attachmentUrl?: string | null; clientId: string }) =>
    request<ChatMessage>("/website-chat/messages", { token, method: "POST", json: req }),

  upload: (token: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ url: string }>("/website-chat/upload", { token, method: "POST", form });
  },

  typing: (token: string) => request<null>("/website-chat/typing", { token, method: "POST" }),

  read: (token: string, lastMessageId: number) =>
    request<null>("/website-chat/read", { token, method: "POST", json: { lastMessageId } }),

  ticket: (token: string) => request<TicketRes>("/website-chat/ticket", { token, method: "POST" }),

  /** The visitor's quick details (name, WhatsApp, goal…), for booking them in from the chat. */
  details: {
    get: (token: string) => request<VisitorDetails>("/website-chat/details", { token }),
    save: (token: string, input: DetailsInput) =>
      request<VisitorDetails>("/website-chat/details", { token, method: "POST", json: input }),
  },

  calls: {
    start: (token: string, video: boolean) =>
      request<WebsiteCall>("/website-chat/calls", { token, method: "POST", json: { video } }),
    current: (token: string) => request<WebsiteCall | null>("/website-chat/calls/current", { token }),
    get: (token: string, id: number) => request<WebsiteCall>(`/website-chat/calls/${id}`, { token }),
    answer: (token: string, id: number) =>
      request<WebsiteCall>(`/website-chat/calls/${id}/answer`, { token, method: "POST" }),
    decline: (token: string, id: number) =>
      request<WebsiteCall>(`/website-chat/calls/${id}/decline`, { token, method: "POST" }),
    end: (token: string, id: number) => request<WebsiteCall>(`/website-chat/calls/${id}/end`, { token, method: "POST" }),
  },
};
