"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Search,
  MessageCircle,
  MessageSquareText,
  Mail,
  Printer,
  Send,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ShareStatementModal } from "@/components/share-statement-modal";
import {
  ArchivedBadge,
  BalanceAmount,
  EmptyState,
  ErrorBanner,
  SkeletonRows,
} from "@/components/ui/states";
import { useCustomers, useShopSettings } from "@/hooks/use-ledger";
import { buildQuickReminderMessage, buildShareUrls } from "@/lib/share";
import type { CustomerSummary } from "@/lib/types";
import { formatCurrency, formatDateDisplay, getInitials } from "@/lib/utils";

export default function StatementsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"due" | "all" | "over_limit">("due");
  const [minDue, setMinDue] = useState("");
  const [shareCustomer, setShareCustomer] = useState<CustomerSummary | null>(null);

  const { data, isLoading, error, refetch } = useCustomers({
    search,
    status,
    minDue,
    sort: "highest_due",
  });
  const { data: settingsData } = useShopSettings();

  const customers = data?.customers ?? [];
  const shop = settingsData?.settings ?? {
    id: "default",
    shopName: "Anshu Medical Store",
    tagline: "",
    phone: "",
    email: "",
    address: "",
    gstNumber: "",
    dlNumber: "",
    upiId: "",
  };

  const totalPending = customers.reduce(
    (sum, c) => sum + (c.balanceDue > 0 ? c.balanceDue : 0),
    0
  );

  return (
    <AppShell
      title="Statements & Reminders"
      subtitle={`Share customer statements directly via WhatsApp, SMS, Email, or PDF (${formatCurrency(totalPending)} pending)`}
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={error} onRetry={() => refetch()} />}

        {/* Filter Bar */}
        <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col md:flex-row gap-3 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find customer by name, phone, or address..."
              className="w-full rounded-xl border border-line bg-canvas/50 pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "due" | "all" | "over_limit")
              }
              className="rounded-xl border border-line bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-ink focus:border-brand focus:outline-none"
            >
              <option value="due">Pending Dues Only</option>
              <option value="over_limit">Over Credit Limit</option>
              <option value="all">All Customers</option>
            </select>
            <input
              type="number"
              min="0"
              value={minDue}
              onChange={(e) => setMinDue(e.target.value)}
              placeholder="Min due ₹"
              className="w-32 rounded-xl border border-line bg-white px-3 py-2.5 text-xs sm:text-sm tabular-nums text-ink focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        {/* Share List */}
        {isLoading ? (
          <div className="rounded-2xl border border-line bg-surface">
            <SkeletonRows count={5} />
          </div>
        ) : customers.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5" />}
            title="No statements matching this filter"
            description="Great job! No pending dues match your current filter."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customers.map((customer) => {
              const subject = `${shop.shopName} — Account Statement for ${customer.name}`;
              const urls = buildShareUrls({
                phone: customer.phone,
                email: customer.email,
                subject,
                whatsappText: buildQuickReminderMessage(customer, shop, "whatsapp"),
                smsText: buildQuickReminderMessage(customer, shop, "sms"),
                emailText: buildQuickReminderMessage(customer, shop, "email"),
              });

              return (
                <div
                  key={customer.id}
                  className="rounded-2xl border border-line bg-surface p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(16,32,29,0.03)] hover:border-line-strong transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/customers/${customer.id}`}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                        {getInitials(customer.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate font-semibold text-ink group-hover:text-brand transition-colors">
                            {customer.name}
                          </span>
                          {customer.isArchived && <ArchivedBadge className="shrink-0" />}
                        </div>
                        <div className="truncate text-xs text-ink-muted">
                          {customer.phone || customer.email || "No phone/email saved"}
                        </div>
                        {customer.lastTransactionDate && (
                          <div className="text-[11px] text-ink-muted mt-0.5">
                            Last activity: {formatDateDisplay(customer.lastTransactionDate)}
                          </div>
                        )}
                      </div>
                    </Link>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                        Balance
                      </div>
                      <BalanceAmount balance={customer.balanceDue} className="text-base" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line">
                    <a
                      href={urls.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                    <a
                      href={urls.smsUrl}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      SMS
                    </a>
                    <a
                      href={urls.emailUrl}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5 text-brand" />
                      Email
                    </a>
                    <button
                      type="button"
                      onClick={() => setShareCustomer(customer)}
                      title="Customize & preview message"
                      className="rounded-xl border border-line bg-white p-2 text-ink-secondary hover:border-brand hover:text-brand transition-colors"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      href={`/customers/${customer.id}/statement`}
                      target="_blank"
                      title="Print / PDF statement"
                      className="rounded-xl border border-line bg-white p-2 text-ink-secondary hover:border-brand hover:text-brand transition-colors"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ShareStatementModal
        open={Boolean(shareCustomer)}
        onClose={() => setShareCustomer(null)}
        customer={shareCustomer}
        shop={settingsData?.settings ?? null}
      />
    </AppShell>
  );
}
