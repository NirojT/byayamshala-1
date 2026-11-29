"use client";

import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import {
  detailsCardShown,
  detailsLinkShown,
  dismissNotice,
  setDetailsOpen,
  setOpen,
  setTurnstileHost,
  startCall,
  toggleSound,
  useChat,
} from "@/lib/chat/store";
import { cn } from "@/lib/utils";
import { CallView } from "./CallView";
import { Composer } from "./Composer";
import { DetailsCard } from "./DetailsCard";
import { CloseIcon, MutedIcon, PhoneIcon, SoundIcon, VideoIcon } from "./icons";
import { MessageList } from "./MessageList";

/**
 * The chat window: a card above the launcher on larger screens, a full-screen sheet on phones. Hidden rather than
 * unmounted when closed, so a call carries on.
 */
export function ChatPanel() {
  const chat = useChat();
  const turnstileRef = useRef<HTMLDivElement>(null);
  const activeCall = chat.call && chat.call.phase !== "ended";
  const fullCall = activeCall && (chat.call?.call.video || chat.call?.phase === "incoming");

  useEffect(() => {
    setTurnstileHost(turnstileRef.current);
    return () => setTurnstileHost(null);
  }, []);

  // Escape closes the chat (a call carries on in the background).
  useEffect(() => {
    if (!chat.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chat.open]);

  const status =
    chat.connection === "retrying"
      ? "Reconnecting…"
      : chat.staffTyping
        ? `${chat.staffTyping} is typing…`
        : "We usually reply within a few minutes";

  return (
    <motion.section
      role="dialog"
      aria-label={`Chat with ${chat.gymName}`}
      aria-hidden={!chat.open}
      initial={false}
      animate={chat.open ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.97 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      style={{ transformOrigin: "bottom right" }}
      className={cn(
        "fixed z-[70] flex flex-col overflow-hidden bg-white text-foreground",
        "inset-0 sm:inset-auto sm:right-6 sm:bottom-24 sm:h-[min(620px,calc(100dvh-8rem))] sm:w-[390px]",
        "sm:rounded-panel sm:border sm:border-border sm:shadow-[0_30px_80px_-24px_rgb(11_11_12/0.35)]",
        !chat.open && "pointer-events-none invisible",
      )}
    >
      <header className="flex items-center gap-3 bg-ink px-4 py-3.5 text-white">
        <div className="relative">
          <span className="flex size-10 items-center justify-center rounded-full bg-primary text-[15px] font-bold">
            B
          </span>
          <span
            className={cn(
              "absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-ink",
              chat.connection === "live" || !chat.session ? "bg-emerald-400" : "bg-amber-400",
            )}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-tight font-semibold">{chat.gymName}</p>
          <p className="truncate text-[12.5px] text-white/65" aria-live="polite">
            {status}
          </p>
          {chat.callHours && !activeCall && (
            <p className="mt-0.5 text-[11.5px] leading-snug text-white/45">Calls: {chat.callHours} · chat any time</p>
          )}
        </div>
        {chat.callsEnabled && !activeCall && (
          <>
            <HeaderButton label="Voice call" onClick={() => void startCall(false)}>
              <PhoneIcon />
            </HeaderButton>
            <HeaderButton label="Video call" onClick={() => void startCall(true)}>
              <VideoIcon />
            </HeaderButton>
          </>
        )}
        <HeaderButton label={chat.sound ? "Mute reply sound" : "Turn reply sound on"} onClick={toggleSound}>
          {chat.sound ? <SoundIcon /> : <MutedIcon />}
        </HeaderButton>
        <HeaderButton label="Close chat" onClick={() => setOpen(false)}>
          <CloseIcon />
        </HeaderButton>
      </header>

      {chat.call && <CallView call={chat.call} full={Boolean(fullCall)} canRetry={chat.callsEnabled} />}

      <div className={cn("flex min-h-0 flex-1 flex-col", fullCall && "hidden")}>
        <MessageList />
        {chat.notice && (
          <div className="mx-3 mb-2 flex items-start gap-2 rounded-card bg-red-50 px-3 py-2 text-[13px] text-red-700">
            <p className="flex-1">{chat.notice}</p>
            <button type="button" onClick={dismissNotice} aria-label="Dismiss" className="text-red-500">
              <CloseIcon className="size-4" />
            </button>
          </div>
        )}
        <div ref={turnstileRef} className="empty:hidden flex justify-center px-3 pb-2" />
        {detailsCardShown(chat) && <DetailsCard initial={chat.details} />}
        {detailsLinkShown(chat) && (
          <div className="flex bg-white px-4 pt-1 pb-1.5">
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className="text-[12.5px] font-semibold text-primary hover:underline"
            >
              Share your details
            </button>
          </div>
        )}
        <Composer />
      </div>
    </motion.section>
  );
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-9 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white"
    >
      {children}
    </button>
  );
}
