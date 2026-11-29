"use client";

import { useEffect, useRef, useState } from "react";
import { sendPhoto, sendText, typing, useChat } from "@/lib/chat/store";
import { cn } from "@/lib/utils";
import { PhotoIcon, SendIcon } from "./icons";

/** Type and send (Enter sends, Shift+Enter is a new line); a photo from the button or pasted in. */
export function Composer() {
  const chat = useChat();
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  // Focus the field when the chat opens (not on phones, where the keyboard would cover the welcome).
  useEffect(() => {
    if (chat.open && window.matchMedia("(min-width: 640px)").matches) input.current?.focus();
  }, [chat.open]);

  // Asked for by the panel ("Leave a message" after a call nobody took), phones included.
  useEffect(() => {
    if (chat.composerFocus > 0) input.current?.focus();
  }, [chat.composerFocus]);

  // Grow with the text, up to about five lines.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [draft]);

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    void sendText(text);
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const file = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
    if (file) {
      e.preventDefault();
      void sendPhoto(file);
    }
  };

  return (
    <form
      className="flex items-end gap-1.5 border-t border-border bg-white p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void sendPhoto(file);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => picker.current?.click()}
        aria-label="Send a photo"
        title="Send a photo"
        className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
      >
        <PhotoIcon />
      </button>
      <label className="sr-only" htmlFor="bys-chat-input">
        Message
      </label>
      <textarea
        id="bys-chat-input"
        ref={input}
        rows={1}
        value={draft}
        maxLength={2000}
        placeholder="Write a message…"
        onChange={(e) => {
          setDraft(e.target.value);
          if (e.target.value.trim()) typing();
        }}
        onPaste={onPaste}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        className="max-h-[120px] min-h-10 flex-1 resize-none rounded-[20px] border border-border bg-surface px-4 py-2.5 text-[15px] leading-5 outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:bg-white"
      />
      <button
        type="submit"
        aria-label="Send"
        disabled={!draft.trim()}
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-white transition-[opacity,transform] active:scale-95",
          "disabled:opacity-40",
        )}
      >
        <SendIcon className="size-[18px]" />
      </button>
    </form>
  );
}
