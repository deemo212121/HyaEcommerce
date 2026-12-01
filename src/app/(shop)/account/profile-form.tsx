"use client";

import { useActionState } from "react";
import type { Profile } from "@/lib/types";
import { updateProfile, type ProfileState } from "./actions";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  const f = (name: keyof Profile, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={extra.className}>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} defaultValue={(profile[name] as string) ?? ""} {...extra} className="input" />
    </div>
  );
  return (
    <form action={action} className="space-y-4">
      {state.error && <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">{state.error}</p>}
      {state.ok && <p className="rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-sage-deep">Saved ♡</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {f("first_name", "First name", { autoComplete: "given-name" })}
        {f("last_name", "Last name", { autoComplete: "family-name" })}
        {f("nickname", "Nickname")}
        {f("instagram", "Instagram username")}
        {f("phone", "Mobile number", { type: "tel", autoComplete: "tel" })}
      </div>
      <p className="pt-2 font-display text-lg">Default shipping address</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {f("address_line1", "Street address", { className: "sm:col-span-2", autoComplete: "address-line1" })}
        {f("address_line2", "Unit / building / barangay", { className: "sm:col-span-2", autoComplete: "address-line2" })}
        {f("city", "City / municipality", { autoComplete: "address-level2" })}
        {f("province", "Province", { autoComplete: "address-level1" })}
        {f("postal_code", "Postal code", { inputMode: "numeric", autoComplete: "postal-code" })}
      </div>
      <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save details"}</button>
    </form>
  );
}
