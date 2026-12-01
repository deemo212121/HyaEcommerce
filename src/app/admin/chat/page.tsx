import { AdminChat } from "./admin-chat";

export const metadata = { title: "Live chat" };

export default function AdminChatPage() {
  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Customers</p>
        <h1 className="font-display text-3xl">Live chat</h1>
        <p className="text-sm text-muted">New messages appear instantly. Each message disappears 24 hours after it&apos;s sent.</p>
      </div>
      <AdminChat />
    </div>
  );
}
