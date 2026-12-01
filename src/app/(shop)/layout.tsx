import { Header } from "@/components/shop/header";
import { Footer } from "@/components/shop/footer";
import { ChatWidget } from "@/components/chat/chat-widget";
import { getSettings } from "@/lib/catalog";
import { getSession } from "@/lib/auth";

export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const [settings, { user, profile }] = await Promise.all([getSettings(), getSession()]);
  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer instagram={settings.instagram_handle} email={settings.contact_email} />
      {/* Admins answer chats from /admin/chat instead */}
      {profile?.role !== "admin" && (
        <ChatWidget
          signedIn={Boolean(user)}
          name={profile?.nickname || profile?.first_name || null}
          instagram={settings.instagram_handle}
        />
      )}
    </>
  );
}
