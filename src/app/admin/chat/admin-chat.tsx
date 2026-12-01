"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ChatBubbles, useChatPrune, type ChatMessage } from "@/components/chat/chat-bubbles";

type Thread = {
  id: string;
  last_message_at: string | null;
  last_sender: "customer" | "admin" | null;
  admin_read_at: string;
  profiles: { first_name: string | null; last_name: string | null; nickname: string | null; email: string | null; instagram: string | null } | null;
};

const THREAD_SELECT = "id, last_message_at, last_sender, admin_read_at, profiles(first_name, last_name, nickname, email, instagram)";

function who(t: Thread) {
  const p = t.profiles;
  const full = [p?.first_name, p?.last_name].filter(Boolean).join(" ");
  return p?.nickname || full || p?.email || "Customer";
}

function ago(iso: string | null) {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h`;
}

export function AdminChat() {
  const [supabase] = useState(() => createClient());
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);
  useChatPrune(setMessages);

  const loadThreads = useCallback(async () => {
    const { data } = await supabase
      .from("chat_threads")
      .select(THREAD_SELECT)
      .not("last_message_at", "is", null)
      .order("last_message_at", { ascending: false })
      .limit(100)
      .returns<Thread[]>();
    setThreads(data ?? []);
  }, [supabase]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    loadThreads();
    const channel = supabase
      .channel("admin-chat")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, (payload) => {
        const m = payload.new as ChatMessage & { thread_id: string };
        if (m.thread_id === activeRef.current) {
          setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
          supabase.rpc("mark_chat_read", { p_thread: m.thread_id });
        }
        loadThreads();
      })
      .subscribe();
    const tick = setInterval(loadThreads, 60_000); // refresh "ago" labels + expired chats
    return () => {
      supabase.removeChannel(channel);
      clearInterval(tick);
    };
  }, [supabase, loadThreads]);

  useEffect(() => {
    if (!activeId) return;
    let live = true;
    supabase
      .from("chat_messages")
      .select("id, sender, body, created_at")
      .eq("thread_id", activeId)
      .order("id")
      .then(({ data }) => live && setMessages((data ?? []) as ChatMessage[]));
    supabase.rpc("mark_chat_read", { p_thread: activeId }).then(loadThreads);
    return () => {
      live = false;
    };
  }, [activeId, supabase, loadThreads]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !activeId) return;
    setError(null);
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({ thread_id: activeId, sender: "admin", body })
      .select("id, sender, body, created_at")
      .single();
    if (error) return setError("Couldn't send. Try again.");
    setText("");
    setMessages((prev) => (prev.some((p) => p.id === data.id) ? prev : [...prev, data as ChatMessage]));
  }

  const active = threads.find((t) => t.id === activeId);
  const isUnread = (t: Thread) => t.last_sender === "customer" && !!t.last_message_at && t.last_message_at > t.admin_read_at;

  return (
    <div className="card grid h-[calc(100dvh-12rem)] min-h-[480px] overflow-hidden md:grid-cols-[300px_1fr]">
      <aside className={`overflow-y-auto border-r border-line ${activeId ? "hidden md:block" : ""}`}>
        {threads.length === 0 && <p className="p-6 text-sm text-muted">No conversations in the last 24 hours.</p>}
        <ul>
          {threads.map((t) => (
            <li key={t.id}>
              <button
                onClick={() => setActiveId(t.id)}
                className={`flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition hover:bg-cream ${t.id === activeId ? "bg-cream" : ""}`}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blush font-display text-rose-deep">
                  {who(t).slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm ${isUnread(t) ? "font-extrabold" : "font-semibold"}`}>{who(t)}</span>
                  <span className="block truncate text-xs text-muted">{t.last_sender === "admin" ? "You replied" : "Customer wrote"}</span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="text-[11px] text-muted">{ago(t.last_message_at)}</span>
                  {isUnread(t) && <span className="h-2.5 w-2.5 rounded-full bg-rose-deep" aria-label="Unread" />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className={`flex min-h-0 flex-col ${activeId ? "" : "hidden md:flex"}`}>
        {active ? (
          <>
            <div className="flex items-center gap-3 border-b border-line px-5 py-3">
              <button onClick={() => setActiveId(null)} className="text-sm font-bold md:hidden" aria-label="Back">←</button>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{who(active)}</p>
                <p className="truncate text-xs text-muted">
                  {active.profiles?.email}
                  {active.profiles?.instagram && ` · @${active.profiles.instagram}`}
                </p>
              </div>
              {active.profiles?.email && (
                <Link href={`/admin/orders?q=${encodeURIComponent(active.profiles.email)}`} className="btn-ghost py-1.5 text-xs">
                  Their orders
                </Link>
              )}
            </div>
            <ChatBubbles messages={messages} me="admin" empty="No messages." />
            <form onSubmit={send} className="border-t border-line p-3">
              {error && <p className="mb-2 text-xs font-semibold text-danger">{error}</p>}
              <div className="flex gap-2">
                <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Reply…" className="input py-2" aria-label="Reply" />
                <button className="btn-primary px-5" disabled={!text.trim()}>Send</button>
              </div>
            </form>
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted">
            Pick a conversation. Messages disappear 24 hours after they&apos;re sent.
          </div>
        )}
      </section>
    </div>
  );
}
