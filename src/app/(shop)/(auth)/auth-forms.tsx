"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, signIn, signUp, updatePassword, type AuthState } from "./actions";

function Notice({ state }: { state: AuthState }) {
  if (state.error) return <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger" role="alert">{state.error}</p>;
  if (state.message) return <p className="rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-sage-deep">{state.message}</p>;
  return null;
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <label htmlFor="identifier" className="label">Email or username</label>
        <input
          id="identifier"
          name="identifier"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          className="input"
        />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="label">Password</label>
          <Link href="/forgot-password" className="mb-1.5 text-xs font-semibold text-muted hover:text-ink">Forgot?</Link>
        </div>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      <button disabled={pending} className="btn-primary h-12 w-full text-base">{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function SignupForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signUp, {});
  if (state.message) return <Notice state={state} />;
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="first_name" className="label">First name</label>
          <input id="first_name" name="first_name" autoComplete="given-name" required className="input" />
        </div>
        <div>
          <label htmlFor="last_name" className="label">Last name</label>
          <input id="last_name" name="last_name" autoComplete="family-name" required className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
        <p className="mt-1 text-xs text-muted">At least 8 characters.</p>
      </div>
      <button disabled={pending} className="btn-primary h-12 w-full text-base">{pending ? "Creating…" : "Create account"}</button>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </div>
      <button disabled={pending} className="btn-primary h-12 w-full text-base">{pending ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <div>
        <label htmlFor="password" className="label">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
      </div>
      <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Update password"}</button>
    </form>
  );
}
