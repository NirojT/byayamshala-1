"use client";

import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { useIntroDone } from "@/components/intro/introStore";
import { chatAvailable } from "@/lib/chat/config";
import { bootChat, setOpen, unreadCount, useChat } from "@/lib/chat/store";
import { cn } from "@/lib/utils";
import { ChatIcon, CloseIcon } from "./icons";

/** The panel (and, inside it, the call code) loads only once the visitor opens the chat or the gym calls them. */
const ChatPanel = dynamic(() => import("./ChatPanel").then((m) => m.ChatPanel), { ssr: false });

/**
 * "Chat with us": a button fixed to the bottom-right corner of every page, opening a live chat with the gym. No
 * sign-up: the first message starts the chat, and this browser keeps it for next time.
 */
export function ChatWidget() {
  const chat = useChat();
  const introDone = useIntroDone();

  useEffect(() => {
    if (chatAvailable) bootChat();
  }, []);

  if (!chatAvailable) return null;
  const unread = chat.open ? 0 : unreadCount(chat);
  const ringing = chat.call?.phase === "incoming";

  return (
    <>
      {chat.panelMounted && <ChatPanel />}
      <AnimatePresence>
        {introDone && (
          <motion.button
            type="button"
            key="chat-launcher"
            initial={{ opacity: 0, scale: 0.6, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: "spring", stiffness: 380, damping: 26, delay: 0.4 }}
            onClick={() => setOpen(!chat.open)}
            aria-label={chat.open ? "Close chat" : unread ? `Chat with us, ${unread} new` : "Chat with us"}
            aria-expanded={chat.open}
            className={cn(
              // Below the header (z-50) so the mobile menu covers it; the open panel sits above both.
              "fixed right-4 bottom-4 z-40 flex h-14 items-center gap-2.5 rounded-full bg-primary pr-5 pl-4 text-white sm:right-6 sm:bottom-6",
              "shadow-[0_14px_34px_-12px_rgb(1_158_225/0.85)] transition-[background-color,box-shadow] duration-300 hover:bg-[#0190cd]",
              chat.open && "max-sm:hidden w-14 justify-center px-0",
              ringing && "animate-pulse",
            )}
          >
            {chat.open ? <CloseIcon className="size-6" /> : <ChatIcon className="size-6" />}
            {!chat.open && <span className="text-[15px] font-semibold">Chat</span>}
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[11px] leading-5 font-bold text-white ring-2 ring-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
