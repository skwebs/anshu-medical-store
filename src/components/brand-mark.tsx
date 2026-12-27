import { cn } from "@/lib/utils";

interface BrandMarkProps {
  compact?: boolean;
  subtitle?: string;
  className?: string;
}

export function BrandMark({
  compact = false,
  subtitle = "Credit & Khata Ledger",
  className,
}: BrandMarkProps) {
  return (
    <div className={cn("flex items-center gap-3 min-w-0", className)}>
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-sm shadow-brand/25">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z"
            fill="currentColor"
          />
          <circle cx="19" cy="5" r="2.2" fill="#5eead4" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="truncate text-[15px] font-bold tracking-tight text-ink leading-tight">
            Anshu Medical
          </div>
          <div className="truncate text-[11px] font-medium text-ink-muted leading-tight mt-0.5">
            {subtitle}
          </div>
        </div>
      )}
    </div>
  );
}
