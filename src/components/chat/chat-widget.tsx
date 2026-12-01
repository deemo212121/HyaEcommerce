"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Flower } from "@/components/ui/flower";
import { ChatBubbles, useChatPrune, type ChatMessage } from "./chat-bubbles";

export function ChatWidget({ signedIn, name, instagram }: { signedIn: boolean; name: string | null; instagram: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const [supabase] = useState(() => createClient());
  useChatPrune(setMessages);

  const add = useCallback((m: ChatMessage) => {
    setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m].sort((a, b) => a.id - b.id)));
  }, []);

  // Find an existing thread (without creating one) to show the unread dot.
  useEffect(() => {
    if (!signedIn) return;
    supabase
      .from("chat_threads")
      .select("id, last_sender, last_message_at, customer_read_at")
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setThreadId(data.id);
        if (data.last_sender === "admin" && data.last_message_at && data.last_message_at > data.customer_read_at) setUnread(true);
      });
  }, [signedIn, supabase]);

  // Create the thread the first time the chat is opened.
  useEffect(() => {
    if (!open || !signedIn || threadId) return;
    supabase.rpc("my_chat_thread").then(({ data, error }) => {
      if (error) setError(error.message);
      else setThreadId(data as string);
    });
  }, [open, signedIn, threadId, supabase]);

  // Load + subscribe
  useEffect(() => {
    if (!threadId) return;
    let active = true;
    supabase
      .from("chat_messages")
      .select("id, sender, body, created_at")
      .eq("thread_id", threadId)
      .order("id")
      .then(({ data }) => active && data && setMessages(data as ChatMessage[]));

    const channel = supabase
      .channel(`chat-${threadId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `thread_id=eq.${threadId}` },
        (payload) => {
          const m = payload.new as ChatMessage;
          add(m);
          if (m.sender === "admin") {
            if (openRef.current) supabase.rpc("mark_chat_read", { p_thread: threadId });
            else setUnread(true);
          }
        },
      )
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [threadId, supabase, add]);

  useEffect(() => {
    if (open && threadId && unread) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear badge when opened
      setUnread(false);
      supabase.rpc("mark_chat_read", { p_thread: threadId });
    }
  }, [open, threadId, unread, supabase]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !threadId || sending) return;
    setSending(true);
    setError(null);
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({ thread_id: threadId, sender: "customer", body })
      .select("id, sender, body, created_at")
      .single();
    setSending(false);
    if (error) return setError(error.message.includes("Slow down") ? "Slow down a little ♡" : "Couldn't send. Try again.");
    setText("");
    add(data as ChatMessage);
  }

  if (pathname.startsWith("/admin")) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <div className="flex h-[min(560px,calc(100dvh-7rem))] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-[1.5rem] border border-line bg-paper shadow-2xl">
          <div className="flex items-center gap-3 bg-ink px-5 py-4 text-cream">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-rose">
              <Flower className="h-5 w-5 text-cream" />
            </span>
            <div className="flex-1">
              <p className="font-display text-lg leading-tight">Chat with Hya</p>
              <p className="text-xs text-cream/70">Usually replies within the day</p>
            </div>
            <button onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-cream/10" aria-label="Close chat">
              ✕
            </button>
          </div>

          {signedIn ? (
            <>
              <ChatBubbles messages={messages} me="customer" empty={`Hi${name ? ` ${name}` : ""}! Ask anything about products, your order, or payment ♡`} />
              <form onSubmit={send} className="border-t border-line p-3">
                {error && <p className="mb-2 text-xs font-semibold text-danger">{error}</p>}
                <div className="flex gap-2">
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={1000}
                    placeholder="Type a message…"
                    className="input py-2"
                    aria-label="Message"
                    disabled={!threadId}
                  />
                  <button className="btn-primary px-4" disabled={!text.trim() || sending || !threadId}>
                    Send
                  </button>
                </div>
                <p className="mt-2 text-center text-[11px] text-muted">Messages disappear 24 hours after they&apos;re sent.</p>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="font-display text-xl">Sign in to chat</p>
              <p className="text-sm text-muted">A free account keeps your conversation private.</p>
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="btn-primary">Sign in</Link>
              <Link href={`/signup?next=${encodeURIComponent(pathname)}`} className="text-sm font-semibold text-rose-deep underline underline-offset-4">
                Create an account
              </Link>
              {instagram && (
                <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer" className="mt-2 text-xs text-muted hover:text-ink">
                  or message @{instagram} on Instagram
                </a>
              )}
            </div>
          )}
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-14 items-center gap-2 rounded-full bg-rose-deep px-5 font-bold text-white shadow-lg transition hover:bg-ink"
        aria-label={open ? "Close chat" : "Open chat"}
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 18l-1.5 3L8 19.5A9 9 0 1 0 5 18Z" strokeLinejoin="round" />
        </svg>
        <span className="hidden sm:inline">{open ? "Close" : "Chat"}</span>
        {unread && !open && <span className="absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full border-2 border-cream bg-butter" />}
      </button>
    </div>
  );
}
