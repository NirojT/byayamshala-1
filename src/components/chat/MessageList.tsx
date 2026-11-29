"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { discard, loadOlder, retry, useChat } from "@/lib/chat/store";
import type { ShownMessage } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { CalendarIcon, CloseIcon } from "./icons";

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

/** The conversation, oldest at the top; keeps to the bottom as messages arrive unless the visitor scrolled up. */
export function MessageList() {
  const chat = useChat();
  const scroller = useRef<HTMLDivElement>(null);
  const stuckToBottom = useRef(true);
  const [zoomed, setZoomed] = useState<string | null>(null);
  const messages = chat.messages;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stuckToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages, chat.staffTyping, chat.open]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setZoomed(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [zoomed]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    stuckToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (el.scrollTop < 40 && chat.hasMore && !chat.loadingOlder) {
      const before = el.scrollHeight;
      void loadOlder().then(() => {
        // Keep the visitor's place when earlier messages appear above.
        requestAnimationFrame(() => {
          if (scroller.current) scroller.current.scrollTop += scroller.current.scrollHeight - before;
        });
      });
    }
  };

  // "Seen" goes under my latest message, once the gym has read it.
  const lastMine = [...messages].reverse().find((m) => m.mine && !m.local);
  const seen = lastMine !== undefined && lastMine.id <= chat.staffReadUpTo;

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        onScroll={onScroll}
        data-lenis-prevent
        className="h-full overflow-y-auto overscroll-contain bg-surface px-3 pt-4 pb-2"
        aria-live="polite"
      >
        {chat.loadingOlder && <p className="pb-3 text-center text-xs text-muted-foreground">Loading earlier messages…</p>}
        {messages.length === 0 && !chat.loading && <Welcome gymName={chat.gymName} />}
        {chat.loading && messages.length === 0 && (
          <p className="pt-10 text-center text-sm text-muted-foreground">Loading your chat…</p>
        )}
        <ol className="flex flex-col gap-1.5">
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const newDay = !prev || new Date(prev.sentAt).toDateString() !== new Date(m.sentAt).toDateString();
            const showName = !m.mine && m.kind !== "SYSTEM" && (newDay || prev?.senderName !== m.senderName || prev?.mine);
            return (
              <li key={m.id} className="flex flex-col">
                {newDay && (
                  <span className="my-2 self-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    {isToday(m.sentAt) ? "Today" : dayFormat.format(new Date(m.sentAt))}
                  </span>
                )}
                <Bubble message={m} showName={Boolean(showName)} onZoom={setZoomed} />
                {m === lastMine && (
                  <span className="mt-0.5 mr-1 self-end text-[11px] text-muted-foreground">{seen ? "Seen" : "Sent"}</span>
                )}
              </li>
            );
          })}
        </ol>
        {chat.staffTyping && (
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex gap-1 rounded-full bg-white px-3 py-2.5 shadow-sm">
              {[0, 1, 2].map((d) => (
                <span
                  key={d}
                  className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60"
                  style={{ animationDelay: `${d * 150}ms` }}
                />
              ))}
            </span>
            {chat.staffTyping} is typing…
          </div>
        )}
      </div>
      {zoomed && (
        <button
          type="button"
          onClick={() => setZoomed(null)}
          aria-label="Close photo"
          className="absolute inset-0 z-10 flex items-center justify-center bg-ink/90 p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- chat photos come from the backend's storage */}
          <img src={zoomed} alt="" className="max-h-full max-w-full rounded-card object-contain" />
          <CloseIcon className="absolute top-3 right-3 size-6 text-white" />
        </button>
      )}
    </div>
  );
}

function Bubble({
  message: m,
  showName,
  onZoom,
}: {
  message: ShownMessage;
  showName: boolean;
  onZoom: (url: string) => void;
}) {
  if (m.kind === "SYSTEM" && /consultation/i.test(m.body ?? "")) {
    // "Phone consultation booked: Tue 2 Dec, 4:00 PM" and its reminders: a card the visitor can't miss.
    return (
      <div className="my-2 flex items-start gap-3 self-stretch rounded-card border border-primary/25 bg-white px-3.5 py-3 shadow-sm">
        <CalendarIcon className="mt-0.5 size-5 text-primary" />
        <p className="text-[13.5px] leading-snug text-foreground">{m.body}</p>
      </div>
    );
  }
  if (m.kind === "SYSTEM") {
    return (
      <p className="my-1.5 self-center rounded-full bg-white px-3 py-1 text-center text-[12px] text-muted-foreground shadow-sm">
        {m.body}
      </p>
    );
  }
  const photo = m.attachmentUrl ?? m.previewUrl;
  return (
    <div className={cn("flex max-w-[82%] flex-col", m.mine ? "items-end self-end" : "items-start self-start")}>
      {showName && <span className="mb-0.5 ml-1 text-[11.5px] font-medium text-muted-foreground">{m.senderName}</span>}
      <div
        className={cn(
          "overflow-hidden text-[14.5px] leading-snug whitespace-pre-wrap break-words",
          m.mine ? "rounded-[18px] rounded-br-md bg-primary text-white" : "rounded-[18px] rounded-bl-md bg-white shadow-sm",
          m.local === "sending" && "opacity-70",
        )}
      >
        {photo && (
          <button type="button" onClick={() => onZoom(photo)} className="block" aria-label="Open photo">
            {/* eslint-disable-next-line @next/next/no-img-element -- chat photos come from the backend's storage */}
            <img src={photo} alt="Photo" className="max-h-60 w-full min-w-40 object-cover" loading="lazy" />
          </button>
        )}
        {m.body && <p className="px-3.5 py-2">{m.body}</p>}
      </div>
      <span className="mt-0.5 px-1 text-[10.5px] text-muted-foreground">
        {m.local === "sending" ? (
          "Sending…"
        ) : m.local === "failed" ? (
          <span className="text-red-600">
            Not sent ·{" "}
            <button type="button" className="font-semibold underline" onClick={() => void retry(m.id)}>
              Retry
            </button>{" "}
            ·{" "}
            <button type="button" className="underline" onClick={() => discard(m.id)}>
              Remove
            </button>
          </span>
        ) : (
          timeFormat.format(new Date(m.sentAt))
        )}
      </span>
    </div>
  );
}

function Welcome({ gymName }: { gymName: string }) {
  return (
    <div className="mx-auto max-w-[290px] pt-8 pb-4 text-center">
      <p className="text-h4 font-semibold">Hi there!</p>
      <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
        Ask {gymName} anything: memberships, personal training, online coaching or the gym itself. No sign-up needed;
        just type below.
      </p>
    </div>
  );
}

function isToday(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString();
}
