"use client";

import Link from "next/link";
import { useState } from "react";

export function MobileMenu({
  nav,
  accountHref,
  accountLabel,
}: {
  nav: { href: string; label: string }[];
  accountHref: string;
  accountLabel: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="grid h-10 w-10 place-items-center rounded-full hover:bg-paper"
        aria-label="Open menu"
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" />}
        </svg>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full border-b border-line bg-cream px-4 pb-5 pt-2 shadow-lg">
          <form action="/shop" className="mb-3">
            <input name="q" type="search" placeholder="Search little things…" className="input" aria-label="Search" />
          </form>
          <nav className="flex flex-col">
            {[...nav, { href: accountHref, label: accountLabel }].map((n) => (
              <Link
                key={n.href + n.label}
                href={n.href}
                onClick={() => setOpen(false)}
                className="border-b border-line/70 py-3 font-display text-lg"
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
