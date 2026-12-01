"use client";

import { useEffect, useRef } from "react";

export type ChatMessage = { id: number; sender: "customer" | "admin"; body: string; created_at: string };

const DAY = 24 * 60 * 60 * 1000;

/** Drop messages older than 24h from the screen too (the database clears them every 15 min). */
export function useChatPrune(setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>) {
  useEffect(() => {
    const t = setInterval(() => {
      const cutoff = Date.now() - DAY;
      setMessages((prev) => {
        const next = prev.filter((m) => new Date(m.created_at).getTime() > cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 60_000);
    return () => clearInterval(t);
  }, [setMessages]);
}

function time(iso: string) {
  return new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }).format(new Date(iso));
}

export function ChatBubbles({ messages, me, empty }: { messages: ChatMessage[]; me: "customer" | "admin"; empty: string }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  return (
    <div className="flex-1 space-y-2 overflow-y-auto bg-cream/60 p-4" aria-live="polite">
      {messages.length === 0 && <p className="mx-auto mt-8 max-w-[16rem] text-center text-sm text-muted">{empty}</p>}
      {messages.map((m) => {
        const mine = m.sender === me;
        return (
          <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                mine ? "rounded-br-md bg-ink text-cream" : "rounded-bl-md border border-line bg-white text-ink"
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-0.5 text-right text-[10px] ${mine ? "text-cream/60" : "text-muted"}`}>{time(m.created_at)}</p>
            </div>
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}
