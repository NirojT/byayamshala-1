"use client";

import dynamic from "next/dynamic";
import {
  answerCall,
  callAgain,
  closeCall,
  declineCall,
  hangUp,
  leaveMessage,
  leaveWhatsApp,
  type CallState,
} from "@/lib/chat/store";
import { cn } from "@/lib/utils";
import { CloseIcon, HangUpIcon, PhoneIcon, VideoIcon } from "./icons";
import { RoundButton } from "./RoundButton";

/** The LiveKit room; its library loads only when a call is answered. */
const LiveCall = dynamic(() => import("./LiveCall").then((m) => m.LiveCall), {
  ssr: false,
  loading: () => <p className="py-6 text-center text-sm text-white/70">Connecting…</p>,
});

/**
 * A call with the gym: ringing (either way), connecting, on, or just ended. A video call (or the gym ringing) fills
 * the panel; a voice call sits above the chat so the visitor can keep reading.
 */
export function CallView({ call: state, full, canRetry }: { call: CallState; full: boolean; canRetry: boolean }) {
  const { call, phase } = state;
  const kind = call.video ? "Video call" : "Voice call";
  const who = call.answeredByName ?? call.other.fullName;

  if (phase === "ended" && state.unanswered) return <Unanswered state={state} canRetry={canRetry} />;

  if (phase === "ended") {
    return (
      <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3 text-[13.5px]">
        <p className="flex-1 text-muted-foreground">{state.note ?? "Call ended."}</p>
        <button type="button" onClick={closeCall} aria-label="Dismiss" className="text-muted-foreground">
          <CloseIcon className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className={cn("relative flex flex-col bg-ink text-white", full ? "min-h-0 flex-1" : "border-b border-white/10")}>
      {phase === "connected" && state.join ? (
        <LiveCall
          join={state.join}
          video={call.video}
          name={who}
          answeredAt={call.answeredAt}
          onHold={Boolean(call.onHold)}
          full={full}
        />
      ) : (
        <div className={cn("flex flex-col items-center justify-center gap-1 px-6 text-center", full ? "flex-1 py-10" : "py-5")}>
          <span
            className={cn(
              "mb-3 flex items-center justify-center rounded-full bg-primary font-bold",
              full ? "size-20 text-2xl" : "size-12 text-lg",
              phase !== "joining" && "animate-pulse",
            )}
          >
            {who.trim().charAt(0).toUpperCase() || "B"}
          </span>
          <p className="text-[17px] font-semibold">{who}</p>
          <p className="text-[13.5px] text-white/65">
            {phase === "incoming"
              ? `${kind} from the gym`
              : phase === "joining"
                ? "Connecting…"
                : `${kind} · calling…`}
          </p>
        </div>
      )}

      <div className="flex items-center justify-center gap-4 px-4 pt-1 pb-5">
        {phase === "incoming" ? (
          <>
            <RoundButton label="Decline" tone="danger" onClick={() => void declineCall()}>
              <HangUpIcon className="size-6" />
            </RoundButton>
            <RoundButton label="Answer" tone="accept" onClick={() => void answerCall()}>
              {call.video ? <VideoIcon className="size-6" /> : <PhoneIcon className="size-6" />}
            </RoundButton>
          </>
        ) : phase !== "connected" ? (
          <RoundButton label="Cancel call" tone="danger" onClick={() => void (phase === "outgoing" ? declineCall() : hangUp())}>
            <HangUpIcon className="size-6" />
          </RoundButton>
        ) : null}
      </div>
    </div>
  );
}

/**
 * My call ended before anyone took it (everyone on another call, or nobody picked up): ways to carry on, shown until
 * the visitor picks one or dismisses it.
 */
function Unanswered({ state, canRetry }: { state: CallState; canRetry: boolean }) {
  const busy = state.unanswered === "busy";
  return (
    <div className="relative border-b border-border bg-surface px-4 pt-3.5 pb-3" role="status">
      <button
        type="button"
        onClick={closeCall}
        aria-label="Dismiss"
        className="absolute top-3 right-3 text-muted-foreground transition-colors hover:text-foreground"
      >
        <CloseIcon className="size-4" />
      </button>
      {busy ? (
        <>
          <p className="pr-6 text-[14.5px] font-semibold">Everyone is busy right now</p>
          <p className="mt-0.5 pr-6 text-[13px] leading-snug text-muted-foreground">
            Leave a message and we&apos;ll reply here, or try again in a minute.
          </p>
        </>
      ) : (
        <p className="pr-6 text-[13.5px] leading-snug text-muted-foreground">
          {state.note ?? "No one could pick up. Leave a message and we'll reply here."}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={leaveMessage} className={cn(action, "bg-primary text-white hover:opacity-90")}>
          Leave a message
        </button>
        {canRetry && (
          <button type="button" onClick={callAgain} className={cn(action, "border border-border bg-white hover:bg-surface")}>
            {state.call.video ? <VideoIcon className="size-4" /> : <PhoneIcon className="size-4" />}
            Try again
          </button>
        )}
        <button type="button" onClick={leaveWhatsApp} className={cn(action, "border border-border bg-white hover:bg-surface")}>
          Leave your WhatsApp number
        </button>
      </div>
    </div>
  );
}

const action =
  "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-[background-color,opacity,transform] active:scale-95";
