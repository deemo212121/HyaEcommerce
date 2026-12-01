"use client";

import { useActionState } from "react";
import { signIn } from "../(shop)/(auth)/actions";

export function AdminLoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} className="space-y-4">
      {state.error && (
        <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger" role="alert">
          {state.error}
        </p>
      )}
      <input type="hidden" name="next" value={next?.startsWith("/admin") ? next : "/admin"} />
      <div>
        <label htmlFor="identifier" className="label">Username or email</label>
        <input id="identifier" name="identifier" autoComplete="username" autoCapitalize="none" spellCheck={false} required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      <button disabled={pending} className="btn-primary h-12 w-full text-base">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
