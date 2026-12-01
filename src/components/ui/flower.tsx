export function Flower({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      {[0, 72, 144, 216, 288].map((r) => (
        <ellipse key={r} cx="12" cy="6.2" rx="3.6" ry="5" transform={`rotate(${r} 12 12)`} opacity="0.9" />
      ))}
      <circle cx="12" cy="12" r="2.6" fill="var(--color-butter)" />
    </svg>
  );
}
