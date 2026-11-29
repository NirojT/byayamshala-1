/** Shapes of the backend's website chat API (byayamshala-pt-backend: chat/ChatApi, call/website/WebsiteCallApi). */

export type MessageKind = "TEXT" | "IMAGE" | "SYSTEM";

export type ChatMessage = {
  id: number;
  roomId: number;
  kind: MessageKind;
  body: string | null;
  attachmentUrl: string | null;
  senderUserId: number | null;
  senderVisitorId: number | null;
  senderName: string | null;
  mine: boolean;
  sentAt: string;
  clientId: string | null;
};

/** A message on screen: from the server, or one of mine still on its way. */
export type ShownMessage = ChatMessage & {
  /** Set while it's mine and not confirmed yet. */
  local?: "sending" | "failed";
  /** The photo picked, shown until the upload's URL replaces it. */
  previewUrl?: string;
  /** What to retry with. */
  retry?: { body: string | null; file?: File };
};

export type MessagesRes = {
  roomId: number;
  messages: ChatMessage[];
  hasMore: boolean;
  lastReadMessageId: number;
  othersReadUpTo: number;
};

export type StartRes = {
  visitorToken: string;
  roomId: number;
  name: string;
  messages: MessagesRes;
};

export type TicketRes = { ticket: string; endpoint: string; subscribe: string; expiresInSeconds: number };

export type CallStatus = "RINGING" | "ACCEPTED" | "DECLINED" | "MISSED" | "ENDED";

/** Why nobody took my call: rang and nobody answered, or everyone was on another call. */
export type CallEndReason = "NO_ANSWER" | "EVERYONE_BUSY";

export type WebsiteCall = {
  id: number;
  status: CallStatus;
  video: boolean;
  /** I'm the one being rung (staff calling me back). */
  incoming: boolean;
  /** Who's on the gym's side: the staff member, or the gym itself before anyone answered. */
  other: { id: number | null; fullName: string; photoUrl: string | null };
  rangAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  liveKitUrl: string | null;
  token: string | null;
  roomId: number;
  answeredByName: string | null;
  /** Set once it ended without anyone taking it. */
  endReason?: CallEndReason | null;
  /** The gym put me on hold (I stay in the room). */
  onHold?: boolean;
  /** Staff side only (call waiting); false for me. */
  waiting?: boolean;
  /** Staff side only ("Website visitor"). */
  source?: string | null;
};

export type PublicSettings = {
  gymName: string;
  websiteCallsEnabled: boolean;
  /** Within support hours (or hours are off). Calls are offered only when this and websiteCallsEnabled are true. */
  callsOpenNow?: boolean;
  /** When calls are answered, e.g. "Sun–Fri, 9 AM–6 PM (Nepal time)"; null while hours are off. */
  supportHoursLabel?: string | null;
};

export type CoachingType = "GROUP" | "ONE_TO_ONE";

/** What the gym knows to book the visitor in. `complete` once both name and WhatsApp are known. */
export type VisitorDetails = {
  name: string | null;
  /** E.164, e.g. "+447700900123". */
  whatsapp: string | null;
  goal: string | null;
  coachingType: CoachingType | null;
  /** IANA, e.g. "Europe/London". */
  timezone: string | null;
  /** ISO-2. */
  countryCode: string | null;
  complete: boolean;
};

export type DetailsInput = {
  name: string;
  whatsapp: string;
  goal?: string;
  coachingType?: CoachingType;
  timezone?: string;
};

/** Every live event: {type, data, at}. */
export type RealtimeEvent =
  | { type: "CHAT_MESSAGE"; data: ChatMessage }
  | { type: "CHAT_MESSAGE_DELETED"; data: { roomId: number; messageId: number } }
  | { type: "CHAT_TYPING"; data: { roomId: number; name: string; side: "VISITOR" | "STAFF" } }
  | { type: "CHAT_READ"; data: { roomId: number; side: "VISITOR" | "STAFF"; lastMessageId: number } }
  | { type: "WEBSITE_CALL"; data: WebsiteCall };
