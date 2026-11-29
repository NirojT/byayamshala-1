/**
 * The visitor's chat, remembered in this browser so a returning visitor sees the same conversation. Storage can be
 * blocked (private windows, strict settings): then the chat still works, just not across visits.
 */
const KEY = "bys.chat.v1";

export type ChatSession = { token: string; roomId: number; name: string };

export function loadSession(): ChatSession | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChatSession>;
    return parsed.token && parsed.roomId ? { token: parsed.token, roomId: parsed.roomId, name: parsed.name ?? "" } : null;
  } catch {
    return null;
  }
}

export function saveSession(session: ChatSession) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // storage blocked: this visit only
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
