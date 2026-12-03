import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label="Marque originale Field Control"
      className={cn("size-10", className)}
    >
      <path
        d="M24 2.8 43 13.7v20.6L24 45.2 5 34.3V13.7L24 2.8Z"
        fill="currentColor"
        opacity="0.18"
      />
      <path
        d="M24 7.4 38.6 15.8v16.4L24 40.6 9.4 32.2V15.8L24 7.4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M16 18h13M16 24h10M16 30h13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="33" cy="30" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function Brand({
  variant = "dark",
  compact = false,
  className,
}: {
  variant?: "dark" | "light";
  compact?: boolean;
  className?: string;
}) {
  const isLight = variant === "light";
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <BrandMark className={isLight ? "text-brand-300" : "text-navy-900"} />
      {compact ? null : (
        <div className="leading-none">
          <p
            className={cn(
              "text-[10px] font-bold uppercase tracking-[0.28em]",
              isLight ? "text-brand-200" : "text-brand-600",
            )}
          >
            Uxello
          </p>
          <p
            className={cn(
              "mt-1 text-[15px] font-extrabold tracking-[0.08em]",
              isLight ? "text-white" : "text-navy-950",
            )}
          >
            FIELD CONTROL
          </p>
          <p
            className={cn(
              "mt-1 text-[9px] font-semibold uppercase tracking-[0.18em]",
              isLight ? "text-navy-200" : "text-muted",
            )}
          >
            Prototype indépendant
          </p>
        </div>
      )}
    </div>
  );
}
