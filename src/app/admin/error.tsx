"use client";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <p className="font-display text-2xl">That didn&apos;t work</p>
      <p className="mt-2 text-sm text-muted">{error.message || "Something went wrong."}</p>
      <button onClick={reset} className="btn-primary mt-6">Try again</button>
    </div>
  );
}
