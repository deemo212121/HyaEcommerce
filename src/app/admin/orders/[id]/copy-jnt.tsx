"use client";

import { useState } from "react";

export function CopyForJnt({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="btn-ghost mt-3 w-full py-2 text-xs"
    >
      {copied ? "Copied ✓ Paste into J&T" : "Copy receiver details for J&T"}
    </button>
  );
}
