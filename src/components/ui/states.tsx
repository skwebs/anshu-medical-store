"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Database,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { ApiError } from "@/lib/api-client";

export function ArchivedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 whitespace-nowrap",
        className
      )}
    >
      <Archive className="h-2.5 w-2.5 shrink-0" />
      Archived
    </span>
  );
}

export function BalanceBadge({
  balance,
  isOverLimit,
}: {
  balance: number;
  isOverLimit?: boolean;
}) {
  if (isOverLimit) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-warn-border bg-warn-soft px-2.5 py-0.5 text-[11px] font-semibold text-warn whitespace-nowrap">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        Over Limit
      </span>
    );
  }
  if (balance > 0.009) {
    return (
      <span className="inline-flex items-center rounded-full border border-due-border bg-due-soft px-2.5 py-0.5 text-[11px] font-semibold text-due whitespace-nowrap">
        Payment Due
      </span>
    );
  }
  if (balance < -0.009) {
    return (
      <span className="inline-flex items-center rounded-full border border-brand/25 bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand whitespace-nowrap">
        Advance Credit
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-paid-border bg-paid-soft px-2.5 py-0.5 text-[11px] font-semibold text-paid whitespace-nowrap">
      <CheckCircle2 className="h-3 w-3 shrink-0" />
      Settled
    </span>
  );
}

export function BalanceAmount({
  balance,
  className,
}: {
  balance: number;
  className?: string;
}) {
  if (balance > 0.009) {
    return (
      <span className={cn("font-semibold tabular-nums text-due", className)}>
        {formatCurrency(balance)}
      </span>
    );
  }
  if (balance < -0.009) {
    return (
      <span className={cn("font-semibold tabular-nums text-brand", className)}>
        {formatCurrency(Math.abs(balance))} Cr
      </span>
    );
  }
  return (
    <span className={cn("font-semibold tabular-nums text-paid", className)}>
      ₹0.00
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/70 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand mb-3">
        {icon}
      </div>
      <h3 className="text-sm sm:text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs sm:text-sm text-ink-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const isDbMissing =
    error instanceof ApiError && error.code === "DB_NOT_CONFIGURED";
  const message =
    error instanceof Error ? error.message : "Unable to load data right now.";

  if (isDbMissing) {
    return (
      <div className="rounded-2xl border border-warn-border bg-warn-soft p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warn/15 text-warn">
            <Database className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-ink">
              Connect your NeonDB database to get started
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
              Add your Neon PostgreSQL connection string as{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs border border-warn-border">
                DATABASE_URL
              </code>{" "}
              in <code className="font-mono text-xs">.env.local</code>, then run{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs border border-warn-border">
                npm run db:push
              </code>
              .
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/setup"
                className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-ink/90"
              >
                Open Setup Guide
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-lg border border-warn-border bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                >
                  Retry Connection
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-due-border bg-due-soft px-4 py-3 text-sm text-due">
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="truncate">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-lg border border-due-border bg-white px-3 py-1 text-xs font-semibold text-due hover:bg-due-soft"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-12 w-full animate-pulse rounded-xl bg-surface-muted"
        />
      ))}
    </div>
  );
}
