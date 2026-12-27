"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { format, startOfMonth, subDays } from "date-fns";
import {
  Search,
  ReceiptText,
  Wallet,
  Download,
  Pencil,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
  BookOpen,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { TransactionFormModal } from "@/components/transaction-form-modal";
import { Modal } from "@/components/ui/modal";
import {
  ArchivedBadge,
  EmptyState,
  ErrorBanner,
  SkeletonRows,
} from "@/components/ui/states";
import {
  useCustomers,
  useDeleteTransaction,
  useTransactions,
} from "@/hooks/use-ledger";
import type {
  LedgerTransactionDTO,
  PaymentMethod,
  TransactionFilters,
  TransactionType,
} from "@/lib/types";
import {
  cn,
  downloadCsv,
  formatCurrency,
  formatDateDisplay,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";

export default function LedgerPage() {
  const [filters, setFilters] = useState<TransactionFilters>({
    search: "",
    type: "all",
    customerId: "",
    from: "",
    to: "",
    paymentMethod: "all",
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [txModal, setTxModal] = useState<{
    open: boolean;
    type: TransactionType;
    editing: LedgerTransactionDTO | null;
  }>({ open: false, type: "CREDIT_SALE", editing: null });
  const [confirmDelete, setConfirmDelete] = useState<LedgerTransactionDTO | null>(null);

  const { data: customersData } = useCustomers({ sort: "name_asc" });
  const { data, isLoading, error, refetch } = useTransactions(filters);
  const deleteMutation = useDeleteTransaction();

  const transactions = useMemo(
    () => data?.transactions ?? [],
    [data]
  );

  const totals = useMemo(() => {
    let credit = 0;
    let paid = 0;
    for (const tx of transactions) {
      if (tx.type === "CREDIT_SALE") credit += tx.amount;
      else paid += tx.amount;
    }
    return {
      credit: Math.round(credit * 100) / 100,
      paid: Math.round(paid * 100) / 100,
      net: Math.round((credit - paid) * 100) / 100,
    };
  }, [transactions]);

  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.type !== "all" ||
    Boolean(filters.customerId) ||
    Boolean(filters.from) ||
    Boolean(filters.to) ||
    filters.paymentMethod !== "all";

  function applyDatePreset(preset: "today" | "7d" | "month" | "30d" | "all") {
    const today = new Date();
    const to = format(today, "yyyy-MM-dd");
    if (preset === "all") {
      setFilters((p) => ({ ...p, from: "", to: "" }));
    } else if (preset === "today") {
      setFilters((p) => ({ ...p, from: to, to }));
    } else if (preset === "7d") {
      setFilters((p) => ({ ...p, from: format(subDays(today, 6), "yyyy-MM-dd"), to }));
    } else if (preset === "month") {
      setFilters((p) => ({ ...p, from: format(startOfMonth(today), "yyyy-MM-dd"), to }));
    } else {
      setFilters((p) => ({ ...p, from: format(subDays(today, 29), "yyyy-MM-dd"), to }));
    }
  }

  function clearFilters() {
    setFilters({
      search: "",
      type: "all",
      customerId: "",
      from: "",
      to: "",
      paymentMethod: "all",
    });
  }

  function handleExportCsv() {
    if (transactions.length === 0) {
      toast.error("No transactions to export");
      return;
    }
    downloadCsv(
      `anshu-medical-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Date", "Customer", "Type", "Invoice #", "Payment Mode", "Items", "Notes", "Amount (INR)"],
      transactions.map((tx) => [
        tx.transactionDate,
        tx.customerName,
        tx.type === "CREDIT_SALE" ? "Credit Sale" : "Payment",
        tx.invoiceNumber ?? "",
        tx.paymentMethod ? PAYMENT_METHOD_LABELS[tx.paymentMethod] : "",
        tx.items.map((i) => `${i.medicineName} x${i.quantity} @${i.unitPrice}`).join("; "),
        tx.notes ?? "",
        tx.type === "CREDIT_SALE" ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2),
      ])
    );
    toast.success(`Exported ${transactions.length} ledger entries`);
  }

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    try {
      const res = await deleteMutation.mutateAsync(confirmDelete.id);
      if (res?.ok !== true) {
        throw new Error("Server did not confirm transaction deletion.");
      }
      toast.success("Transaction removed");
      setConfirmDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete entry");
    }
  }

  return (
    <AppShell
      title="Credit Ledger"
      subtitle="Every credit sale, itemized medicine bill, and repayment across the shop"
      onQuickCreditSale={() =>
        setTxModal({ open: true, type: "CREDIT_SALE", editing: null })
      }
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
          >
            <Download className="h-4 w-4 text-ink-secondary" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setTxModal({ open: true, type: "PAYMENT", editing: null })}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-paid-border bg-paid-soft px-3.5 py-2 text-xs font-semibold text-paid hover:bg-emerald-100/70 transition-colors"
          >
            <Wallet className="h-4 w-4" />
            Payment
          </button>
          <button
            type="button"
            onClick={() =>
              setTxModal({ open: true, type: "CREDIT_SALE", editing: null })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-hover transition-colors"
          >
            <ReceiptText className="h-4 w-4" />
            Credit Sale
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={error} onRetry={() => refetch()} />}

        {/* Filtered Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-line bg-surface px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Entries Shown
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-ink">
              {transactions.length}
            </div>
          </div>
          <div className="rounded-xl border border-due-border bg-due-soft/60 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-due/80">
              Credit Sales
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-due">
              +{formatCurrency(totals.credit)}
            </div>
          </div>
          <div className="rounded-xl border border-paid-border bg-paid-soft/60 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-paid/80">
              Payments Received
            </div>
            <div className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-paid">
              -{formatCurrency(totals.paid)}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Net Movement
            </div>
            <div
              className={cn(
                "mt-1 text-lg sm:text-xl font-bold tabular-nums",
                totals.net > 0 ? "text-due" : totals.net < 0 ? "text-paid" : "text-ink"
              )}
            >
              {totals.net > 0 ? "+" : ""}
              {formatCurrency(totals.net)}
            </div>
          </div>
        </div>

        {/* Multi-Filter Bar */}
        <div className="rounded-2xl border border-line bg-surface p-4 space-y-3 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
              <input
                type="search"
                value={filters.search ?? ""}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, search: e.target.value }))
                }
                placeholder="Search customer, medicine item, invoice #, or notes..."
                className="w-full rounded-xl border border-line bg-canvas/50 pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={filters.type ?? "all"}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    type: e.target.value as TransactionFilters["type"],
                  }))
                }
                className="rounded-xl border border-line bg-white px-3 py-2 text-xs sm:text-sm font-medium text-ink focus:border-brand focus:outline-none"
              >
                <option value="all">All Types</option>
                <option value="CREDIT_SALE">Credit Sales</option>
                <option value="PAYMENT">Payments</option>
              </select>

              <select
                value={filters.customerId ?? ""}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, customerId: e.target.value }))
                }
                className="rounded-xl border border-line bg-white px-3 py-2 text-xs sm:text-sm font-medium text-ink focus:border-brand focus:outline-none max-w-[200px]"
              >
                <option value="">All Customers</option>
                {(customersData?.customers ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={filters.paymentMethod ?? "all"}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    paymentMethod: e.target.value as "all" | PaymentMethod,
                  }))
                }
                className="rounded-xl border border-line bg-white px-3 py-2 text-xs sm:text-sm font-medium text-ink focus:border-brand focus:outline-none"
              >
                <option value="all">All Modes</option>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "today", label: "Today" },
                { key: "7d", label: "Last 7d" },
                { key: "month", label: "This Month" },
                { key: "30d", label: "Last 30d" },
                { key: "all", label: "All Time" },
              ].map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() =>
                    applyDatePreset(preset.key as "today" | "7d" | "month" | "30d" | "all")
                  }
                  className="rounded-lg border border-line bg-canvas/70 px-2.5 py-1 text-[11px] font-semibold text-ink-secondary hover:border-brand hover:bg-brand-soft hover:text-brand transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={filters.from ?? ""}
                onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))}
                aria-label="From date"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink focus:border-brand focus:outline-none"
              />
              <span className="text-xs text-ink-muted">to</span>
              <input
                type="date"
                value={filters.to ?? ""}
                onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))}
                aria-label="To date"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink focus:border-brand focus:outline-none"
              />
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-due hover:bg-due-soft"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,32,29,0.03)] overflow-hidden">
          {isLoading ? (
            <SkeletonRows count={7} />
          ) : transactions.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title={hasActiveFilters ? "No entries match your filters" : "Ledger is empty"}
                description={
                  hasActiveFilters
                    ? "Try expanding the date range or resetting filters."
                    : "Start recording credit sales and repayments to build your store ledger."
                }
                action={
                  hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
                    >
                      Reset Filters
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setTxModal({ open: true, type: "CREDIT_SALE", editing: null })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                    >
                      <ReceiptText className="h-4 w-4" />
                      Record First Credit Sale
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-line">
              {/* Desktop Header */}
              <div className="hidden md:grid md:grid-cols-12 gap-3 bg-canvas/70 border-b border-line px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <div className="col-span-2">Date</div>
                <div className="col-span-3">Customer</div>
                <div className="col-span-3">Bill / Payment Details</div>
                <div className="col-span-2 text-right">Amount</div>
                <div className="col-span-2 text-right">Actions</div>
              </div>

              {transactions.map((tx) => {
                const isExpanded = expandedId === tx.id;
                const hasItems = tx.items.length > 0;
                return (
                  <div key={tx.id} className="hover:bg-canvas/50 transition-colors">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 items-center px-4 sm:px-5 py-3.5">
                      <div className="md:col-span-2 flex items-center justify-between md:block">
                        <span className="text-xs font-medium tabular-nums text-ink-secondary">
                          {formatDateDisplay(tx.transactionDate)}
                        </span>
                        <span className="md:hidden">
                          {tx.type === "CREDIT_SALE" ? (
                            <span className="text-sm font-bold tabular-nums text-due">
                              +{formatCurrency(tx.amount)}
                            </span>
                          ) : (
                            <span className="text-sm font-bold tabular-nums text-paid">
                              -{formatCurrency(tx.amount)}
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="md:col-span-3 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Link
                            href={`/customers/${tx.customerId}`}
                            className="font-semibold text-sm text-ink hover:text-brand hover:underline truncate"
                          >
                            {tx.customerName}
                          </Link>
                          {tx.customerIsArchived && <ArchivedBadge className="shrink-0" />}
                        </div>
                        {tx.invoiceNumber && (
                          <span className="text-[11px] font-mono text-ink-muted">
                            #{tx.invoiceNumber}
                          </span>
                        )}
                      </div>

                      <div className="md:col-span-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {tx.type === "CREDIT_SALE" ? (
                            <span className="inline-flex rounded-full border border-due-border bg-due-soft px-2 py-0.5 text-[10px] font-semibold text-due">
                              Credit Sale
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-paid-border bg-paid-soft px-2 py-0.5 text-[10px] font-semibold text-paid">
                              {tx.paymentMethod
                                ? PAYMENT_METHOD_LABELS[tx.paymentMethod]
                                : "Payment"}
                            </span>
                          )}
                          {hasItems && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(isExpanded ? null : tx.id)
                              }
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand hover:underline"
                            >
                              {tx.items.length} item{tx.items.length > 1 ? "s" : ""}
                              {isExpanded ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          )}
                        </div>
                        {tx.notes && (
                          <p className="mt-0.5 truncate text-xs text-ink-muted">
                            {tx.notes}
                          </p>
                        )}
                      </div>

                      <div className="hidden md:block md:col-span-2 text-right">
                        <span
                          className={cn(
                            "text-sm font-bold tabular-nums",
                            tx.type === "CREDIT_SALE" ? "text-due" : "text-paid"
                          )}
                        >
                          {tx.type === "CREDIT_SALE" ? "+" : "-"}
                          {formatCurrency(tx.amount)}
                        </span>
                      </div>

                      <div className="md:col-span-2 flex items-center justify-end gap-1 pt-1 md:pt-0">
                        <button
                          type="button"
                          onClick={() =>
                            setTxModal({
                              open: true,
                              type: tx.type,
                              editing: tx,
                            })
                          }
                          title="Edit entry"
                          className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(tx)}
                          title="Delete entry"
                          className="rounded-lg p-1.5 text-ink-muted hover:bg-due-soft hover:text-due transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && hasItems && (
                      <div className="bg-canvas/80 px-5 py-3 border-t border-line/70">
                        <div className="max-w-xl rounded-xl border border-line bg-white overflow-hidden">
                          <table className="w-full text-xs">
                            <thead className="bg-surface-muted/70 text-[10px] uppercase tracking-wider text-ink-muted">
                              <tr>
                                <th className="py-2 px-3 text-left">Medicine / Item</th>
                                <th className="py-2 px-3 text-right">Qty</th>
                                <th className="py-2 px-3 text-right">Rate</th>
                                <th className="py-2 px-3 text-right">Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line/60">
                              {tx.items.map((item, idx) => (
                                <tr key={item.id ?? idx}>
                                  <td className="py-1.5 px-3 font-medium text-ink">
                                    {item.medicineName}
                                  </td>
                                  <td className="py-1.5 px-3 text-right tabular-nums text-ink-secondary">
                                    {item.quantity}
                                  </td>
                                  <td className="py-1.5 px-3 text-right tabular-nums text-ink-secondary">
                                    {formatCurrency(item.unitPrice)}
                                  </td>
                                  <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-ink">
                                    {formatCurrency(item.lineTotal)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TransactionFormModal
        open={txModal.open}
        defaultType={txModal.type}
        editingTransaction={txModal.editing}
        onClose={() =>
          setTxModal({ open: false, type: "CREDIT_SALE", editing: null })
        }
      />

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete Transaction?"
        description="The customer's running balance will update automatically."
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-due-border bg-due-soft p-3.5 text-sm text-due">
            Delete{" "}
            <strong>
              {confirmDelete?.type === "CREDIT_SALE" ? "Credit Sale" : "Payment"}
            </strong>{" "}
            of{" "}
            <strong className="tabular-nums">
              {formatCurrency(confirmDelete?.amount ?? 0)}
            </strong>{" "}
            for <strong>{confirmDelete?.customerName}</strong>?
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={handleConfirmDelete}
              className="rounded-xl bg-due px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Entry"}
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
