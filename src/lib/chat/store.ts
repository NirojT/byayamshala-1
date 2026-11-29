"use client";

import { useSyncExternalStore } from "react";
import { ChatApiError, chatApi } from "./api";
import { type ConnectionStatus, connectRealtime } from "./realtime";
import { type ChatSession, clearSession, loadSession, saveSession } from "./session";
import { playReplyChime, playRing, replySoundOn, setReplySound, stopRing } from "./sounds";
import { turnstileToken } from "./turnstile";
import type { ChatMessage, DetailsInput, MessagesRes, RealtimeEvent, ShownMessage, VisitorDetails, WebsiteCall } from "./types";

/**
 * The website chat's state, shared by the launcher (badge) and the panel (loaded only when opened). A tiny external
 * store: one immutable state object, replaced on every change.
 */

export type CallPhase = "outgoing" | "incoming" | "joining" | "connected" | "ended";

export type CallState = {
  call: WebsiteCall;
  phase: CallPhase;
  /** Where and how to join the LiveKit room, once answered. */
  join?: { url: string; token: string };
  /** What to tell the visitor once it's over. */
  note?: string;
  /**
   * My call ended without anyone taking it: everyone was on another call, or nobody picked up. The visitor gets ways
   * to carry on (message, try again, leave their WhatsApp) and the strip stays until they dismiss it.
   */
  unanswered?: "busy" | "missed";
};

export type ChatState = {
  open: boolean;
  /** The panel has been shown once: it stays mounted, so a call keeps going while it's closed. */
  panelMounted: boolean;
  /** The stored chat has been looked up (first client render done). */
  booted: boolean;
  session: ChatSession | null;
  loading: boolean;
  messages: ShownMessage[];
  hasMore: boolean;
  loadingOlder: boolean;
  /** The newest message I've read (mine count as read). */
  myLastRead: number;
  /** The newest message anyone at the gym has read: mine up to here show "Seen". */
  staffReadUpTo: number;
  /** "Asha is typing…" */
  staffTyping: string | null;
  connection: ConnectionStatus;
  settingsLoaded: boolean;
  /** Calls can be made right now: switched on by the gym and within support hours. */
  callsEnabled: boolean;
  /** Calls are on but outside support hours: when they're answered (e.g. "Sun–Fri, 9 AM–6 PM (Nepal time)"). */
  callHours: string | null;
  gymName: string;
  call: CallState | null;
  /** A problem worth a line in the panel. */
  notice: string | null;
  /** Chime on replies (the visitor can mute it). */
  sound: boolean;
  /** The visitor's quick details, as the gym has them (null until known, or if they couldn't be fetched). */
  details: VisitorDetails | null;
  /** The details have been looked up for this chat (so the card doesn't flash for someone already done). */
  detailsLoaded: boolean;
  /** The card's open state chosen by the visitor (link, close, submit); null leaves it to {@link detailsCardShown}. */
  detailsOpen: boolean | null;
  /** Bumped to ask the composer to take focus ("Leave a message" after a call nobody took). */
  composerFocus: number;
};

const initial: ChatState = {
  open: false,
  panelMounted: false,
  booted: false,
  session: null,
  loading: false,
  messages: [],
  hasMore: false,
  loadingOlder: false,
  myLastRead: 0,
  staffReadUpTo: 0,
  staffTyping: null,
  connection: "off",
  settingsLoaded: false,
  callsEnabled: false,
  callHours: null,
  gymName: "The Byayamshala",
  call: null,
  notice: null,
  sound: true,
  details: null,
  detailsLoaded: false,
  detailsOpen: null,
  composerFocus: 0,
};

let state: ChatState = initial;
const listeners = new Set<() => void>();

function set(patch: Partial<ChatState> | ((s: ChatState) => Partial<ChatState>)) {
  const next = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useChat(): ChatState {
  return useSyncExternalStore(subscribe, () => state, () => initial);
}

export const getChat = () => state;

/** Staff messages I haven't read yet (the launcher's badge). */
export function unreadCount(s: ChatState): number {
  return s.messages.filter((m) => !m.mine && !m.local && m.kind !== "SYSTEM" && m.id > s.myLastRead).length;
}

/** The visitor has written at least once (the first message starts the chat). */
const hasWritten = (s: ChatState) => s.session !== null && s.messages.some((m) => m.mine);

/**
 * The "Quick details" card: offered after the visitor's first message until they submit it (or the gym already has
 * their name and WhatsApp), and whenever they reopen it from the link.
 */
export function detailsCardShown(s: ChatState): boolean {
  if (!s.session || !s.detailsLoaded) return false;
  // Asked for (e.g. "Leave your WhatsApp number" after a call): shown even before a first message.
  if (s.detailsOpen === true) return true;
  if (!hasWritten(s)) return false;
  return s.detailsOpen ?? !s.details?.complete;
}

/** The "Share your details" link above the composer, whenever the card itself isn't showing. */
export function detailsLinkShown(s: ChatState): boolean {
  return hasWritten(s) && s.detailsLoaded && !detailsCardShown(s);
}

// ── helpers ────────────────────────────────────────────────────────────

let localSeq = 0;
const newClientId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Server messages win; a pending one of mine goes once the server's copy (same clientId) arrives. */
function mergeMessages(current: ShownMessage[], incoming: ChatMessage[]): ShownMessage[] {
  const confirmed = new Set(incoming.map((m) => m.clientId).filter(Boolean));
  const byId = new Map<number, ShownMessage>();
  for (const m of current) {
    if (m.local && m.clientId && confirmed.has(m.clientId)) continue;
    byId.set(m.id, m);
  }
  for (const m of incoming) byId.set(m.id, m);
  const all = [...byId.values()];
  // Server messages in order, then mine still on their way (ids -1, -2 … in the order sent).
  const server = all.filter((m) => m.id > 0).sort((a, b) => a.id - b.id);
  const pending = all.filter((m) => m.id < 0).sort((a, b) => b.id - a.id);
  return [...server, ...pending];
}

function lastServerId(messages: ShownMessage[]): number {
  let max = 0;
  for (const m of messages) if (!m.local && m.id > max) max = m.id;
  return max;
}

function errorText(e: unknown): string {
  return e instanceof ChatApiError ? e.message : "Something went wrong. Try again.";
}

// ── session & live connection ──────────────────────────────────────────

let disconnect: (() => void) | null = null;
let booted = false;

export function toggleSound() {
  setReplySound(!state.sound);
  set({ sound: !state.sound });
}

// While the page is in the background, the tab title says a reply came ("(1) New reply · …").
let titleBefore: string | null = null;
let titleTimer: ReturnType<typeof setInterval> | undefined;
let unseenReplies = 0;

function flagTitle(from: string | null) {
  if (document.visibilityState === "visible" && state.open) return;
  unseenReplies += 1;
  titleBefore ??= document.title;
  const alert = `(${unseenReplies}) New reply${from ? ` from ${from}` : ""}`;
  clearInterval(titleTimer);
  let flip = false;
  document.title = alert;
  titleTimer = setInterval(() => {
    flip = !flip;
    document.title = flip ? (titleBefore ?? "") : alert;
  }, 1200);
}

function clearTitle() {
  clearInterval(titleTimer);
  titleTimer = undefined;
  unseenReplies = 0;
  if (titleBefore !== null) document.title = titleBefore;
  titleBefore = null;
}

/** Once per page: pick up this browser's chat, if it has one. */
export function bootChat() {
  if (booted) return;
  booted = true;
  const session = loadSession();
  set({ booted: true, session, sound: replySoundOn() });
  if (session) {
    void loadLatest();
    void loadDetails();
    openConnection(session);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      markReadLatest();
      if (state.open) clearTitle();
    }
  });
}

function openConnection(session: ChatSession) {
  disconnect?.();
  disconnect = connectRealtime(session.token, {
    onEvent: handleEvent,
    onStatus: (connection) => set({ connection }),
    onConnected: () => {
      void loadLatest();
      void checkCall();
    },
    onSessionGone: forgetChat,
  });
}

/** The backend no longer has this chat: start fresh next time. */
function forgetChat() {
  disconnect?.();
  disconnect = null;
  clearSession();
  stopRing();
  set({
    session: null,
    messages: [],
    hasMore: false,
    myLastRead: 0,
    staffReadUpTo: 0,
    call: null,
    staffTyping: null,
    details: null,
    detailsLoaded: false,
    detailsOpen: null,
  });
}

let starting: Promise<ChatSession> | null = null;
let turnstileHost: HTMLElement | null = null;

/** Where Cloudflare may show its checkbox if it must (inside the panel). */
export function setTurnstileHost(el: HTMLElement | null) {
  turnstileHost = el;
}

/** The chat, created on first use (first message, first photo or first call); concurrent callers share one start. */
async function ensureSession(first?: { message: string; clientId: string }): Promise<ChatSession> {
  if (state.session) return state.session;
  starting ??= (async () => {
    try {
      let captcha: string | undefined;
      try {
        captcha = await turnstileToken(turnstileHost);
      } catch {
        throw new ChatApiError("We couldn't check you're not a robot. Reload the page and try again.", 0);
      }
      const res = await chatApi.start({ message: first?.message, clientId: first?.clientId, turnstileToken: captcha });
      const session = { token: res.visitorToken, roomId: res.roomId, name: res.name };
      saveSession(session);
      set((s) => ({ session, ...fromPage(s, res.messages) }));
      openConnection(session);
      void loadDetails();
      return session;
    } finally {
      starting = null;
    }
  })();
  return starting;
}

function fromPage(s: ChatState, page: MessagesRes): Partial<ChatState> {
  return {
    messages: mergeMessages(s.messages, page.messages),
    // The latest page says whether there's more only when it's the first one we have.
    hasMore: s.messages.some((m) => !m.local) ? s.hasMore : page.hasMore,
    myLastRead: Math.max(s.myLastRead, page.lastReadMessageId),
    staffReadUpTo: Math.max(s.staffReadUpTo, page.othersReadUpTo),
  };
}

async function loadLatest() {
  const session = state.session;
  if (!session) return;
  set({ loading: state.messages.length === 0 });
  try {
    const page = await chatApi.messages(session.token);
    set((s) => ({ ...fromPage(s, page), loading: false }));
    markReadLatest();
  } catch (e) {
    set({ loading: false });
    if (e instanceof ChatApiError && (e.status === 401 || e.status === 404)) forgetChat();
  }
}

export async function loadOlder() {
  const session = state.session;
  if (!session || state.loadingOlder || !state.hasMore) return;
  const oldest = state.messages.find((m) => !m.local);
  if (!oldest) return;
  set({ loadingOlder: true });
  try {
    const page = await chatApi.messages(session.token, oldest.id);
    set((s) => ({ messages: mergeMessages(s.messages, page.messages), hasMore: page.hasMore, loadingOlder: false }));
  } catch {
    set({ loadingOlder: false });
  }
}

// ── panel ──────────────────────────────────────────────────────────────

export function setOpen(open: boolean) {
  set({ open, notice: open ? state.notice : null, panelMounted: state.panelMounted || open });
  if (open && document.visibilityState === "visible") clearTitle();
  if (open) {
    markReadLatest();
    void loadSettings();
  }
}

async function loadSettings() {
  try {
    const s = await chatApi.settings();
    // Outside support hours the buttons go; the chat stays open any time.
    const closedNow = s.websiteCallsEnabled && s.callsOpenNow === false;
    set({
      settingsLoaded: true,
      callsEnabled: Boolean(s.websiteCallsEnabled) && !closedNow,
      callHours: closedNow ? (s.supportHoursLabel ?? null) : null,
      gymName: s.gymName || state.gymName,
    });
  } catch {
    set({ settingsLoaded: true });
  }
}

/** While the panel is open and the page in front: everything shown counts as read, and the gym sees "Seen". */
function markReadLatest() {
  const session = state.session;
  if (!session || !state.open || document.visibilityState !== "visible") return;
  const latest = lastServerId(state.messages);
  if (latest <= state.myLastRead) return;
  set({ myLastRead: latest });
  void chatApi.read(session.token, latest).catch(() => {});
}

export function dismissNotice() {
  set({ notice: null });
}

// ── quick details ──────────────────────────────────────────────────────

let loadingDetails = false;

/** Once per chat: what the gym already has, to prefill the card (or skip it). */
async function loadDetails() {
  const session = state.session;
  if (!session || state.detailsLoaded || loadingDetails) return;
  loadingDetails = true;
  try {
    const details = await chatApi.details.get(session.token);
    if (state.session?.token === session.token) set({ details, detailsLoaded: true });
  } catch {
    // Not known: the card still shows, empty.
    if (state.session?.token === session.token) set({ detailsLoaded: true });
  } finally {
    loadingDetails = false;
  }
}

export function setDetailsOpen(open: boolean) {
  set({ detailsOpen: open });
}

/**
 * Saves the details and closes the card. The server posts them into the chat as my message (it arrives live), so
 * nothing is added here. Resolves to a sentence to show when it didn't work.
 */
export async function submitDetails(input: DetailsInput): Promise<string | null> {
  const session = state.session;
  if (!session) return "Send us a message first.";
  try {
    const details = await chatApi.details.save(session.token, input);
    set({ details, detailsLoaded: true, detailsOpen: false });
    return null;
  } catch (e) {
    return errorText(e);
  }
}

// ── sending ────────────────────────────────────────────────────────────

function addPending(m: Partial<ShownMessage> & { clientId: string }): number {
  const id = -++localSeq;
  const pending: ShownMessage = {
    id,
    roomId: state.session?.roomId ?? 0,
    kind: "TEXT",
    body: null,
    attachmentUrl: null,
    senderUserId: null,
    senderVisitorId: null,
    senderName: state.session?.name ?? null,
    mine: true,
    sentAt: new Date().toISOString(),
    local: "sending",
    ...m,
  };
  set((s) => ({ messages: [...s.messages, pending] }));
  return id;
}

function updatePending(id: number, patch: Partial<ShownMessage>) {
  set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
}

function confirm(id: number, saved: ChatMessage) {
  set((s) => ({ messages: mergeMessages(s.messages.filter((m) => m.id !== id), [saved]) }));
}

export async function sendText(text: string) {
  const body = text.trim();
  if (!body) return;
  const clientId = newClientId();
  const id = addPending({ clientId, body, retry: { body } });
  await deliverText(id, clientId, body);
}

async function deliverText(id: number, clientId: string, body: string) {
  try {
    let session = state.session;
    if (!session) {
      // The first message starts the chat and comes back inside it (then the pending copy is already gone).
      session = await ensureSession({ message: body, clientId });
      if (!state.messages.some((m) => m.id === id)) return;
    }
    // Sent again with the same clientId, a message the start already posted isn't posted twice.
    confirm(id, await chatApi.send(session.token, { body, clientId }));
  } catch (e) {
    updatePending(id, { local: "failed" });
    set({ notice: errorText(e) });
  }
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO = 5 * 1024 * 1024;

export async function sendPhoto(file: File) {
  if (!PHOTO_TYPES.includes(file.type)) {
    set({ notice: "Send a photo (JPG, PNG or WebP)." });
    return;
  }
  if (file.size > MAX_PHOTO) {
    set({ notice: "That photo is too large (max 5 MB)." });
    return;
  }
  const clientId = newClientId();
  const previewUrl = URL.createObjectURL(file);
  const id = addPending({ clientId, kind: "IMAGE", previewUrl, retry: { body: null, file } });
  await deliverPhoto(id, clientId, file);
}

async function deliverPhoto(id: number, clientId: string, file: File) {
  try {
    const session = await ensureSession();
    const { url } = await chatApi.upload(session.token, file);
    confirm(id, await chatApi.send(session.token, { attachmentUrl: url, clientId }));
  } catch (e) {
    updatePending(id, { local: "failed" });
    set({ notice: errorText(e) });
  }
}

export async function retry(id: number) {
  const m = state.messages.find((x) => x.id === id);
  if (!m?.retry || !m.clientId) return;
  updatePending(id, { local: "sending" });
  if (m.retry.file) await deliverPhoto(id, m.clientId, m.retry.file);
  else if (m.retry.body) await deliverText(id, m.clientId, m.retry.body);
}

export function discard(id: number) {
  const m = state.messages.find((x) => x.id === id);
  if (m?.previewUrl) URL.revokeObjectURL(m.previewUrl);
  set((s) => ({ messages: s.messages.filter((x) => x.id !== id) }));
}

let lastTypingAt = 0;

/** While the visitor types: the gym sees "typing…" (at most one ping every 3 seconds). */
export function typing() {
  const session = state.session;
  const now = Date.now();
  if (!session || now - lastTypingAt < 3000) return;
  lastTypingAt = now;
  void chatApi.typing(session.token).catch(() => {});
}

// ── live events ────────────────────────────────────────────────────────

let typingTimer: ReturnType<typeof setTimeout> | undefined;

function handleEvent(event: RealtimeEvent) {
  const roomId = state.session?.roomId;
  switch (event.type) {
    case "CHAT_MESSAGE": {
      if (event.data.roomId !== roomId) return;
      // From the gym: a staff member or the AI assistant (not the visitor, not a system line).
      const fromGym = event.data.senderVisitorId == null && event.data.kind !== "SYSTEM";
      const isNew = !state.messages.some((m) => m.id === event.data.id);
      set((s) => ({
        messages: mergeMessages(s.messages, [{ ...event.data, mine: event.data.senderVisitorId != null }]),
        staffTyping: fromGym ? null : s.staffTyping,
      }));
      if (fromGym && isNew) {
        playReplyChime();
        flagTitle(event.data.senderName);
      }
      markReadLatest();
      return;
    }
    case "CHAT_MESSAGE_DELETED":
      if (event.data.roomId !== roomId) return;
      set((s) => ({ messages: s.messages.filter((m) => m.id !== event.data.messageId) }));
      return;
    case "CHAT_TYPING":
      if (event.data.roomId !== roomId || event.data.side !== "STAFF") return;
      set({ staffTyping: event.data.name });
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => set({ staffTyping: null }), 4500);
      return;
    case "CHAT_READ":
      if (event.data.roomId !== roomId || event.data.side !== "STAFF") return;
      set((s) => ({ staffReadUpTo: Math.max(s.staffReadUpTo, event.data.lastMessageId) }));
      return;
    case "WEBSITE_CALL":
      applyCall(event.data);
      return;
  }
}

// ── calls ──────────────────────────────────────────────────────────────

let pollTimer: ReturnType<typeof setInterval> | undefined;
let clearTimer: ReturnType<typeof setTimeout> | undefined;

function setCall(call: CallState | null) {
  set({ call, panelMounted: state.panelMounted || call !== null });
  // Ringing sounds follow the phase: ringback while I call, a ringtone while the gym calls me.
  if (call?.phase === "outgoing") playRing("ringback");
  else if (call?.phase === "incoming") playRing("ringtone");
  else stopRing();
  // While it rings, check now and then in case a live update was missed.
  clearInterval(pollTimer);
  if (call && (call.phase === "outgoing" || call.phase === "incoming")) {
    pollTimer = setInterval(() => void refreshCall(call.call.id), 4000);
  }
  clearTimeout(clearTimer);
  // A plain ended call clears itself; one nobody took waits for the visitor to choose what's next.
  if (call?.phase === "ended" && !call.unanswered) clearTimer = setTimeout(() => set({ call: null }), 6000);
}

const isLive = (c: WebsiteCall) => c.status === "RINGING" || c.status === "ACCEPTED";

function endNote(c: WebsiteCall): string {
  if (c.status === "ENDED") return "Call ended.";
  if (!c.incoming && c.endReason === "EVERYONE_BUSY") return "Everyone is busy right now.";
  if (!c.incoming) return "No one could pick up. Leave a message and we'll reply here.";
  return c.status === "MISSED" ? `You missed a call from ${c.other.fullName}.` : "Call declined.";
}

/** A call update, from a live event, a poll or one of my own actions. */
function applyCall(c: WebsiteCall) {
  const current = state.call;
  // Over for me already (I hung up or declined): a late update for it changes nothing.
  if (current && current.call.id === c.id && current.phase === "ended") return;
  // Another call's update while I'm on a live one: not mine to show.
  if (current && current.call.id !== c.id && current.phase !== "ended" && isLive(current.call)) return;
  if (c.status === "RINGING") {
    if (c.incoming) {
      setCall({ call: c, phase: "incoming" });
      if (!state.open) setOpen(true);
    } else {
      setCall({ call: c, phase: current?.phase === "joining" ? "joining" : "outgoing" });
    }
    return;
  }
  if (c.status === "ACCEPTED") {
    if (current?.call.id === c.id && current.join) {
      setCall({ ...current, call: c });
      return;
    }
    if (c.token && c.liveKitUrl) {
      setCall({ call: c, phase: "connected", join: { url: c.liveKitUrl, token: c.token } });
      return;
    }
    // Answered by the gym: fetch my way into the room.
    setCall({ call: c, phase: "joining" });
    void refreshCall(c.id);
    return;
  }
  if (!current || current.call.id !== c.id) return;
  setCall({ call: c, phase: "ended", note: endNote(c), unanswered: unanswered(c) });
}

/** My own call that ended before anyone took it. */
function unanswered(c: WebsiteCall): CallState["unanswered"] {
  if (c.incoming || c.status === "ENDED" || c.answeredAt) return undefined;
  return c.endReason === "EVERYONE_BUSY" ? "busy" : "missed";
}

async function refreshCall(id: number) {
  const session = state.session;
  if (!session) return;
  try {
    applyCall(await chatApi.calls.get(session.token, id));
  } catch {
    // next poll or event
  }
}

/** On load and after reconnecting: a call ringing for me or still going (e.g. after a reload mid-call). */
async function checkCall() {
  const session = state.session;
  if (!session) return;
  try {
    const c = await chatApi.calls.current(session.token);
    if (c && isLive(c)) applyCall(c);
  } catch {
    // nothing to resume
  }
}

let placingCall = false;

export async function startCall(video: boolean) {
  if ((state.call && state.call.phase !== "ended") || placingCall) return;
  placingCall = true;
  try {
    const session = await ensureSession();
    const c = await chatApi.calls.start(session.token, video);
    set({ notice: null });
    setCall({ call: c, phase: "outgoing" });
  } catch (e) {
    set({ notice: errorText(e) });
    // Refused (e.g. outside support hours): pick up the current hours so the buttons match.
    if (e instanceof ChatApiError && e.status === 403) void loadSettings();
  } finally {
    placingCall = false;
  }
}

/** "Try again" after a call nobody took: the same kind of call. */
export function callAgain() {
  const current = state.call;
  if (current?.phase !== "ended") return;
  void startCall(current.call.video);
}

/** "Leave a message": the call strip goes and the composer takes focus. */
export function leaveMessage() {
  closeCall();
  set((s) => ({ composerFocus: s.composerFocus + 1 }));
}

/** "Leave your WhatsApp number": the quick details card, so the gym can call back. */
export function leaveWhatsApp() {
  closeCall();
  setDetailsOpen(true);
}

export async function answerCall() {
  const current = state.call;
  const session = state.session;
  if (!current || !session || current.phase !== "incoming") return;
  setCall({ ...current, phase: "joining" });
  try {
    applyCall(await chatApi.calls.answer(session.token, current.call.id));
  } catch (e) {
    setCall({ ...current, phase: "ended", note: errorText(e) });
  }
}

export async function declineCall() {
  const current = state.call;
  const session = state.session;
  if (!current || !session) return;
  setCall({ ...current, phase: "ended", note: current.call.incoming ? "Call declined." : "Call cancelled." });
  try {
    await chatApi.calls.decline(session.token, current.call.id);
  } catch {
    // the ring runs out on its own
  }
}

export async function hangUp(note = "Call ended.") {
  const current = state.call;
  const session = state.session;
  if (!current || !session || current.phase === "ended") return;
  setCall({ ...current, phase: "ended", note });
  try {
    await chatApi.calls.end(session.token, current.call.id);
  } catch {
    // the backend ends it when we're gone from the room
  }
}

export function closeCall() {
  if (state.call?.phase === "ended") setCall(null);
}
