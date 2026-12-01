"use client";

export function QuantityStepper({
  value,
  max,
  onChange,
  disabled,
  size = "lg",
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  size?: "sm" | "lg";
}) {
  const h = size === "lg" ? "h-12" : "h-9";
  const w = size === "lg" ? "w-11" : "w-8";
  return (
    <div className={`inline-flex ${h} items-center rounded-full border border-line bg-paper`}>
      <button
        type="button"
        className={`${h} ${w} rounded-l-full text-lg font-bold text-ink hover:bg-blush disabled:opacity-30`}
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={disabled || value <= 1}
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className="w-8 text-center text-sm font-bold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className={`${h} ${w} rounded-r-full text-lg font-bold text-ink hover:bg-blush disabled:opacity-30`}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}
