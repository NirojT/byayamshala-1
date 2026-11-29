/**
 * Call sounds: a ringback while the visitor calls the gym, a ringtone while the gym calls back. Browsers may block
 * sound until the visitor has clicked something on the page; the call screen still shows, just silently.
 */
let audio: HTMLAudioElement | null = null;
let playing: "ringback" | "ringtone" | null = null;

export function playRing(kind: "ringback" | "ringtone") {
  if (playing === kind) return;
  stopRing();
  try {
    audio = new Audio(`/sounds/${kind}.wav`);
    audio.loop = true;
    audio.volume = kind === "ringback" ? 0.5 : 0.8;
    playing = kind;
    void audio.play().catch(() => {});
  } catch {
    audio = null;
    playing = null;
  }
}

export function stopRing() {
  audio?.pause();
  audio = null;
  playing = null;
}

// ── a reply from the gym ────────────────────────────────────────────────

const SOUND_KEY = "bys.chat.sound";
let lastChime = 0;

/** Whether the visitor wants a chime on replies (on unless they muted it in this browser). */
export function replySoundOn(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setReplySound(on: boolean) {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // storage blocked: this visit only
  }
}

/** A short chime for a reply from the gym; at most one every 2 seconds, and never over a ringing call. */
export function playReplyChime() {
  const now = Date.now();
  if (playing || now - lastChime < 2000 || !replySoundOn()) return;
  lastChime = now;
  try {
    const chime = new Audio("/sounds/message.wav");
    chime.volume = 0.6;
    void chime.play().catch(() => {});
  } catch {
    // no audio: the badge and title still show it
  }
}
