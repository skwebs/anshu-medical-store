"use client";

import { useState } from "react";
import Link from "next/link";
import {
  UserPlus,
  ReceiptText,
  Wallet,
  Users,
  ArrowUpRight,
  Send,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  ChevronRight,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DashboardChart } from "@/components/dashboard-chart";
import { CustomerFormModal } from "@/components/customer-form-modal";
import { TransactionFormModal } from "@/components/transaction-form-modal";
import { ShareStatementModal } from "@/components/share-statement-modal";
import {
  ArchivedBadge,
  BalanceAmount,
  EmptyState,
  ErrorBanner,
  SkeletonRows,
} from "@/components/ui/states";
import { useDashboard } from "@/hooks/use-ledger";
import type { CustomerSummary, TransactionType } from "@/lib/types";
import {
  cn,
  formatCurrency,
  formatDateDisplay,
  getInitials,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";

const PERIODS = [
  { label: "7D", value: 7 },
  { label: "14D", value: 14 },
  { label: "30D", value: 30 },
  { label: "90D", value: 90 },
];

export default function OverviewPage() {
  const [period, setPeriod] = useState(30);
  const { data, isLoading, error, refetch } = useDashboard(period);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [txModal, setTxModal] = useState<{
    open: boolean;
    type: TransactionType;
    customerId?: string;
  }>({ open: false, type: "CREDIT_SALE" });
  const [shareCustomer, setShareCustomer] = useState<CustomerSummary | null>(null);

  const kpis = data?.kpis;

  return (
    <AppShell
      title={data?.shop?.shopName || "Anshu Medical Store"}
      subtitle="Credit sales summary, outstanding balances & quick customer reminders"
      onQuickCreditSale={() =>
        setTxModal({ open: true, type: "CREDIT_SALE" })
      }
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomerModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
          >
            <UserPlus className="h-4 w-4 text-brand" />
            New Customer
          </button>
          <button
            type="button"
            onClick={() => setTxModal({ open: true, type: "PAYMENT" })}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-paid-border bg-paid-soft px-3.5 py-2 text-xs font-semibold text-paid hover:bg-emerald-100/70 transition-colors"
          >
            <Wallet className="h-4 w-4" />
            Record Payment
          </button>
          <button
            type="button"
            onClick={() => setTxModal({ open: true, type: "CREDIT_SALE" })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-hover transition-colors"
          >
            <ReceiptText className="h-4 w-4" />
            <span className="hidden xs:inline">Credit Sale</span>
            <span className="xs:hidden">Sale</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {error && <ErrorBanner error={error} onRetry={() => refetch()} />}

        {/* KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Total Outstanding Due
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-due-soft text-due">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-due">
              {isLoading ? "—" : formatCurrency(kpis?.totalOutstanding ?? 0)}
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              Across{" "}
              <strong className="text-ink font-semibold">
                {kpis?.customersWithDue ?? 0}
              </strong>{" "}
              of {kpis?.totalCustomers ?? 0} customers
              {(kpis?.archivedCustomers ?? 0) > 0 && (
                <span className="ml-1">
                  (incl. {kpis?.archivedCustomers} archived)
                </span>
              )}
              {(kpis?.overLimitCount ?? 0) > 0 && (
                <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-warn">
                  · <AlertTriangle className="h-3 w-3" /> {kpis?.overLimitCount} over limit
                </span>
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Credit Sales ({period}d)
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-due">
                <ReceiptText className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-ink">
              {isLoading ? "—" : formatCurrency(kpis?.creditThisPeriod ?? 0)}
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              Today:{" "}
              <strong className="text-ink font-semibold tabular-nums">
                {formatCurrency(kpis?.creditToday ?? 0)}
              </strong>
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Collected ({period}d)
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-paid-soft text-paid">
                <TrendingDown className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-paid">
              {isLoading ? "—" : formatCurrency(kpis?.collectedThisPeriod ?? 0)}
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              Today:{" "}
              <strong className="text-paid font-semibold tabular-nums">
                {formatCurrency(kpis?.collectedToday ?? 0)}
              </strong>
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Recovery Ratio
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-brand">
              {isLoading ? "—" : `${kpis?.collectionRate ?? 0}%`}
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-brand transition-all duration-500"
                style={{ width: `${Math.min(100, kpis?.collectionRate ?? 0)}%` }}
              />
            </div>
          </div>
        </section>

        {/* Chart + Top Pending Customers */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-ink">Credit vs Collections</h2>
                <p className="text-xs text-ink-muted">
                  Compare credit bills given against payments received
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-surface-muted p-1">
                {PERIODS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPeriod(p.value)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all",
                      period === p.value
                        ? "bg-white text-ink shadow-sm"
                        : "text-ink-muted hover:text-ink"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="h-64 animate-pulse rounded-xl bg-surface-muted" />
            ) : (
              <DashboardChart data={data?.chartData ?? []} />
            )}

            <div className="mt-3 flex flex-wrap items-center justify-end gap-4 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
                Credit Sales
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand" />
                Payments Collected
              </span>
            </div>
          </div>

          <div className="xl:col-span-5 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(16,32,29,0.03)] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-ink">Top Pending Dues</h2>
                <p className="text-xs text-ink-muted">Quick reminder or collect payment</p>
              </div>
              <Link
                href="/statements"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                All Statements
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <SkeletonRows count={4} />
            ) : !data?.topDebtors?.length ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" />}
                title="All accounts settled"
                description="No pending credit dues right now."
              />
            ) : (
              <div className="divide-y divide-line flex-1">
                {data.topDebtors.map((customer) => (
                  <div
                    key={customer.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <Link
                      href={`/customers/${customer.id}`}
                      className="flex items-center gap-3 min-w-0 flex-1 group"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-due-soft text-xs font-bold text-due">
                        {getInitials(customer.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate text-sm font-semibold text-ink group-hover:text-brand transition-colors">
                            {customer.name}
                          </span>
                          {customer.isArchived && <ArchivedBadge className="shrink-0" />}
                        </div>
                        <div className="truncate text-xs text-ink-muted">
                          {customer.phone || "No phone saved"}
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                      <BalanceAmount balance={customer.balanceDue} className="text-sm" />
                      <button
                        type="button"
                        onClick={() => setShareCustomer(customer)}
                        title="Share statement via WhatsApp / SMS / Email"
                        className="rounded-lg border border-line bg-white p-1.5 text-ink-secondary hover:border-brand hover:text-brand transition-colors"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTxModal({
                            open: true,
                            type: "PAYMENT",
                            customerId: customer.id,
                          })
                        }
                        title="Record payment"
                        className="rounded-lg border border-paid-border bg-paid-soft p-1.5 text-paid hover:bg-emerald-100 transition-colors"
                      >
                        <Wallet className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Ledger Entries */}
        <section className="rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,32,29,0.03)] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <h2 className="text-base font-bold text-ink">Recent Activity</h2>
              <p className="text-xs text-ink-muted">Latest credit sales and repayments recorded</p>
            </div>
            <Link
              href="/ledger"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              Open Full Ledger
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <SkeletonRows count={5} />
          ) : !data?.recentTransactions?.length ? (
            <div className="p-6">
              <EmptyState
                icon={<ReceiptText className="h-5 w-5" />}
                title="No transactions recorded yet"
                description="Register a customer and record your first credit sale or payment."
                action={
                  <button
                    type="button"
                    onClick={() => setCustomerModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                  >
                    <UserPlus className="h-4 w-4" />
                    Register First Customer
                  </button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4 hidden md:table-cell">Details</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {data.recentTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-canvas/60 transition-colors"
                    >
                      <td className="py-3 px-5 whitespace-nowrap text-xs text-ink-secondary tabular-nums">
                        {formatDateDisplay(tx.transactionDate)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-ink">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/customers/${tx.customerId}`}
                            className="hover:text-brand hover:underline"
                          >
                            {tx.customerName}
                          </Link>
                          {tx.customerIsArchived && <ArchivedBadge className="shrink-0" />}
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-xs text-ink-muted max-w-xs truncate">
                        {tx.type === "CREDIT_SALE"
                          ? tx.items.length > 0
                            ? tx.items.map((i) => `${i.medicineName} ×${i.quantity}`).join(", ")
                            : tx.notes || tx.invoiceNumber || "Credit bill"
                          : `${tx.paymentMethod ? PAYMENT_METHOD_LABELS[tx.paymentMethod] : "Payment"}${tx.notes ? ` · ${tx.notes}` : ""}`}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {tx.type === "CREDIT_SALE" ? (
                          <span className="inline-flex rounded-full border border-due-border bg-due-soft px-2.5 py-0.5 text-[11px] font-semibold text-due">
                            Credit Sale
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-paid-border bg-paid-soft px-2.5 py-0.5 text-[11px] font-semibold text-paid">
                            Payment
                          </span>
                        )}
                      </td>
                      <td
                        className={cn(
                          "py-3 px-5 text-right font-semibold tabular-nums whitespace-nowrap",
                          tx.type === "CREDIT_SALE" ? "text-due" : "text-paid"
                        )}
                      >
                        {tx.type === "CREDIT_SALE" ? "+" : "-"}
                        {formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <CustomerFormModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
      />
      <TransactionFormModal
        open={txModal.open}
        defaultType={txModal.type}
        defaultCustomerId={txModal.customerId}
        onClose={() => setTxModal((prev) => ({ ...prev, open: false }))}
      />
      <ShareStatementModal
        open={Boolean(shareCustomer)}
        onClose={() => setShareCustomer(null)}
        customer={shareCustomer}
        shop={data?.shop ?? null}
      />
    </AppShell>
  );
}
