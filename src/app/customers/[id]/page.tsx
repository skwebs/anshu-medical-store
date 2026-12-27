"use client";

import { use, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { format, startOfMonth, subDays } from "date-fns";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  ReceiptText,
  Wallet,
  Send,
  Printer,
  Pencil,
  Trash2,
  Archive,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CustomerFormModal } from "@/components/customer-form-modal";
import { TransactionFormModal } from "@/components/transaction-form-modal";
import { ShareStatementModal } from "@/components/share-statement-modal";
import { Modal } from "@/components/ui/modal";
import {
  ArchivedBadge,
  BalanceAmount,
  BalanceBadge,
  EmptyState,
  ErrorBanner,
  SkeletonRows,
} from "@/components/ui/states";
import {
  useArchiveCustomer,
  useCustomerStatement,
  useDeleteTransaction,
  useRestoreCustomer,
} from "@/hooks/use-ledger";
import type { LedgerTransactionDTO, TransactionType } from "@/lib/types";
import {
  cn,
  formatCurrency,
  formatDateDisplay,
  getInitials,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useCustomerStatement(id, from, to);
  const archiveCustomerMutation = useArchiveCustomer();
  const restoreCustomerMutation = useRestoreCustomer();
  const deleteTxMutation = useDeleteTransaction();

  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [txModal, setTxModal] = useState<{
    open: boolean;
    type: TransactionType;
    editing: LedgerTransactionDTO | null;
  }>({ open: false, type: "CREDIT_SALE", editing: null });
  const [confirmArchiveCustomer, setConfirmArchiveCustomer] = useState(false);
  const [archiveReason, setArchiveReason] = useState("");
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<LedgerTransactionDTO | null>(null);

  const customer = data?.customer;
  const shop = data?.shop ?? null;

  function applyPreset(preset: "all" | "month" | "30d" | "90d") {
    const today = new Date();
    const todayStr = format(today, "yyyy-MM-dd");
    if (preset === "all") {
      setFrom("");
      setTo("");
    } else if (preset === "month") {
      setFrom(format(startOfMonth(today), "yyyy-MM-dd"));
      setTo(todayStr);
    } else if (preset === "30d") {
      setFrom(format(subDays(today, 29), "yyyy-MM-dd"));
      setTo(todayStr);
    } else {
      setFrom(format(subDays(today, 89), "yyyy-MM-dd"));
      setTo(todayStr);
    }
  }

  async function handleArchiveCustomer() {
    try {
      const res = await archiveCustomerMutation.mutateAsync({
        id,
        reason: archiveReason.trim() || null,
      });
      if (!res?.customer?.id || !res.customer.isArchived) {
        throw new Error("Server did not confirm customer archiving.");
      }
      toast.success("Customer archived — all transaction history preserved.");
      setConfirmArchiveCustomer(false);
      setArchiveReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive customer");
    }
  }

  async function handleRestoreCustomer() {
    try {
      const res = await restoreCustomerMutation.mutateAsync(id);
      if (!res?.customer?.id || res.customer.isArchived) {
        throw new Error("Server did not confirm customer restore.");
      }
      toast.success("Customer restored to active list.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore customer");
    }
  }

  async function handleDeleteTx() {
    if (!confirmDeleteTx) return;
    try {
      const res = await deleteTxMutation.mutateAsync(confirmDeleteTx.id);
      if (res?.ok !== true) {
        throw new Error("Server did not confirm transaction deletion.");
      }
      toast.success("Transaction deleted");
      setConfirmDeleteTx(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete entry");
    }
  }

  const printUrl = (() => {
    const sp = new URLSearchParams();
    if (from) sp.set("from", from);
    if (to) sp.set("to", to);
    const qs = sp.toString();
    return `/customers/${id}/statement${qs ? `?${qs}` : ""}`;
  })();

  return (
    <AppShell
      title={customer?.name ?? "Customer Ledger"}
      subtitle={customer?.phone ? `Phone: ${customer.phone}` : "Account khata & statement"}
      onQuickCreditSale={
        customer?.isArchived
          ? undefined
          : () => setTxModal({ open: true, type: "CREDIT_SALE", editing: null })
      }
      actions={
        customer ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-3 py-2 text-xs font-semibold text-brand hover:bg-teal-100/70 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              Share
            </button>
            <Link
              href={printUrl}
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </Link>
          </div>
        ) : null
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-brand"
          >
            <ArrowLeft className="h-4 w-4" />
            All Customers
          </Link>
          {customer && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditCustomerOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Profile
              </button>
              {customer.isArchived ? (
                <button
                  type="button"
                  onClick={handleRestoreCustomer}
                  disabled={restoreCustomerMutation.isPending}
                  className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-brand-soft px-2.5 py-1.5 text-xs font-semibold text-brand hover:bg-teal-100/70 disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmArchiveCustomer(true);
                    setArchiveReason("");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-warn hover:bg-warn-soft"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </button>
              )}
            </div>
          )}
        </div>

        {error && <ErrorBanner error={error} onRetry={() => refetch()} />}

        {isLoading ? (
          <div className="rounded-2xl border border-line bg-surface">
            <SkeletonRows count={6} />
          </div>
        ) : !customer || !data ? null : (
          <>
            {customer.isArchived && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-slate-100 px-5 py-3.5 text-xs sm:text-sm text-slate-700">
                <div>
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Archive className="h-4 w-4 text-slate-600" />
                    This customer is archived
                    {customer.archivedAt && (
                      <span className="text-xs font-normal text-slate-500">
                        ({formatDateDisplay(customer.archivedAt)})
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {customer.archivedReason ? `Reason: ${customer.archivedReason}. ` : ""}
                    Historical records are preserved and payments can still be recorded, but new credit sales are disabled until restored.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRestoreCustomer}
                  disabled={restoreCustomerMutation.isPending}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore Customer
                </button>
              </div>
            )}

            {/* Customer Profile & KPI Header */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-5 rounded-2xl border border-line bg-surface p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(16,32,29,0.03)]">
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-bold shadow-sm",
                      customer.isArchived
                        ? "bg-slate-200 text-slate-600"
                        : "bg-brand text-white"
                    )}
                  >
                    {getInitials(customer.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-ink">{customer.name}</h2>
                      <BalanceBadge
                        balance={customer.balanceDue}
                        isOverLimit={customer.isOverLimit}
                      />
                      {customer.isArchived && <ArchivedBadge />}
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-ink-secondary">
                      {customer.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 text-ink-muted" />
                          <span>{customer.phone}</span>
                        </div>
                      )}
                      {customer.email && (
                        <div className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5 text-ink-muted" />
                          <span className="truncate">{customer.email}</span>
                        </div>
                      )}
                      {customer.address && (
                        <div className="flex items-start gap-2">
                          <MapPin className="h-3.5 w-3.5 text-ink-muted shrink-0 mt-0.5" />
                          <span>{customer.address}</span>
                        </div>
                      )}
                      {customer.notes && (
                        <p className="pt-1 text-xs text-ink-muted italic">
                          Note: {customer.notes}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-line">
                  <button
                    type="button"
                    disabled={customer.isArchived}
                    title={
                      customer.isArchived
                        ? "Restore this customer before recording a new credit sale"
                        : "Record a new credit sale"
                    }
                    onClick={() =>
                      setTxModal({ open: true, type: "CREDIT_SALE", editing: null })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-due px-3 py-2.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
                  >
                    <ReceiptText className="h-4 w-4" />
                    + Credit Sale
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTxModal({ open: true, type: "PAYMENT", editing: null })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-paid px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
                  >
                    <Wallet className="h-4 w-4" />
                    + Payment
                  </button>
                </div>
              </div>

              <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    {from || to ? "Period Billed" : "Total Credit Billed"}
                  </div>
                  <div className="mt-2 text-2xl font-bold tabular-nums text-ink">
                    {formatCurrency(data.periodCredit)}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Lifetime: {formatCurrency(customer.totalCredit)}
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-surface p-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    {from || to ? "Period Paid" : "Total Payments"}
                  </div>
                  <div className="mt-2 text-2xl font-bold tabular-nums text-paid">
                    {formatCurrency(data.periodPaid)}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Lifetime: {formatCurrency(customer.totalPaid)}
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-surface p-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    Current Balance Due
                  </div>
                  <div className="mt-2 text-2xl font-bold">
                    <BalanceAmount balance={customer.balanceDue} />
                  </div>
                  {customer.creditLimit !== null && (
                    <p
                      className={cn(
                        "mt-1 text-xs font-medium",
                        customer.isOverLimit ? "text-warn" : "text-ink-muted"
                      )}
                    >
                      Limit: {formatCurrency(customer.creditLimit)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Statement Date Range Filter */}
            <div className="rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-ink-secondary mr-1">
                  Statement Period:
                </span>
                {[
                  { key: "all", label: "All Time" },
                  { key: "month", label: "This Month" },
                  { key: "30d", label: "Last 30 Days" },
                  { key: "90d", label: "Last 90 Days" },
                ].map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() =>
                      applyPreset(preset.key as "all" | "month" | "30d" | "90d")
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
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs focus:border-brand focus:outline-none"
                />
                <span className="text-xs text-ink-muted">to</span>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs focus:border-brand focus:outline-none"
                />
                {(from || to) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFrom("");
                      setTo("");
                    }}
                    className="rounded-lg p-1.5 text-due hover:bg-due-soft"
                    title="Clear date filter"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Khata Running Ledger Table */}
            <div className="rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,32,29,0.03)] overflow-hidden">
              {from && (
                <div className="flex items-center justify-between bg-surface-muted/60 px-5 py-2.5 border-b border-line text-xs">
                  <span className="font-semibold text-ink-secondary">
                    Opening Balance (before {formatDateDisplay(from)})
                  </span>
                  <BalanceAmount balance={data.openingBalance} className="text-xs" />
                </div>
              )}

              {data.transactions.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={<ReceiptText className="h-5 w-5" />}
                    title="No ledger entries in this period"
                    description={
                      customer.isArchived
                        ? "No entries found for this period. Restore this customer to record new credit sales."
                        : "Record a credit sale or payment for this customer."
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-line bg-canvas/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                        <th className="py-3 px-5">Date</th>
                        <th className="py-3 px-4">Description</th>
                        <th className="py-3 px-4 text-right">Credit (+)</th>
                        <th className="py-3 px-4 text-right">Payment (-)</th>
                        <th className="py-3 px-4 text-right">Running Bal.</th>
                        <th className="py-3 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-sm">
                      {data.transactions.map((tx) => {
                        const hasItems = tx.items.length > 0;
                        const isExpanded = expandedId === tx.id;
                        return (
                          <tr key={tx.id} className="hover:bg-canvas/50 align-top">
                            <td className="py-3.5 px-5 whitespace-nowrap text-xs tabular-nums text-ink-secondary">
                              {formatDateDisplay(tx.transactionDate)}
                              {tx.invoiceNumber && (
                                <div className="font-mono text-[10px] text-ink-muted mt-0.5">
                                  #{tx.invoiceNumber}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 min-w-[200px]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={cn(
                                    "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold border",
                                    tx.type === "CREDIT_SALE"
                                      ? "bg-due-soft text-due border-due-border"
                                      : "bg-paid-soft text-paid border-paid-border"
                                  )}
                                >
                                  {tx.type === "CREDIT_SALE"
                                    ? "Credit Sale"
                                    : tx.paymentMethod
                                    ? PAYMENT_METHOD_LABELS[tx.paymentMethod]
                                    : "Payment"}
                                </span>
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
                                <p className="mt-1 text-xs text-ink-secondary">
                                  {tx.notes}
                                </p>
                              )}
                              {isExpanded && hasItems && (
                                <ul className="mt-2 space-y-1 rounded-lg bg-canvas p-2.5 text-xs border border-line">
                                  {tx.items.map((item, idx) => (
                                    <li
                                      key={item.id ?? idx}
                                      className="flex justify-between gap-4"
                                    >
                                      <span className="text-ink font-medium">
                                        {item.medicineName}{" "}
                                        <span className="text-ink-muted font-normal">
                                          × {item.quantity} @ {formatCurrency(item.unitPrice)}
                                        </span>
                                      </span>
                                      <span className="tabular-nums font-semibold">
                                        {formatCurrency(item.lineTotal)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-due whitespace-nowrap">
                              {tx.type === "CREDIT_SALE" ? formatCurrency(tx.amount) : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-paid whitespace-nowrap">
                              {tx.type === "PAYMENT" ? formatCurrency(tx.amount) : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <BalanceAmount
                                balance={tx.runningBalance ?? 0}
                                className="text-xs sm:text-sm"
                              />
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTxModal({
                                      open: true,
                                      type: tx.type,
                                      editing: tx,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
                                  title="Edit"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteTx(tx)}
                                  className="rounded-lg p-1.5 text-ink-muted hover:bg-due-soft hover:text-due"
                                  title="Delete"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-muted/50 px-5 py-3 border-t border-line text-sm">
                <span className="font-semibold text-ink-secondary">
                  Closing Balance
                </span>
                <BalanceAmount balance={data.closingBalance} className="text-base" />
              </div>
            </div>
          </>
        )}
      </div>

      {customer && (
        <>
          <CustomerFormModal
            open={editCustomerOpen}
            customer={customer}
            onClose={() => setEditCustomerOpen(false)}
          />
          <ShareStatementModal
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            customer={customer}
            shop={shop}
            statement={data}
            from={from}
            to={to}
          />
        </>
      )}

      <TransactionFormModal
        open={txModal.open}
        defaultType={txModal.type}
        defaultCustomerId={id}
        editingTransaction={txModal.editing}
        onClose={() =>
          setTxModal({ open: false, type: "CREDIT_SALE", editing: null })
        }
      />

      <Modal
        open={confirmArchiveCustomer}
        onClose={() => setConfirmArchiveCustomer(false)}
        title="Archive Customer Account?"
        description="Customer records and financial history are permanently preserved."
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-warn-border bg-warn-soft p-3.5 text-xs sm:text-sm text-ink-secondary leading-relaxed">
            Archiving <strong className="text-ink">{customer?.name}</strong> keeps all{" "}
            <strong className="text-ink">{customer?.transactionCount ?? 0}</strong>{" "}
            ledger entries and pending dues intact. Payments can still be collected, and new credit sales are paused until restored.
          </div>
          <div>
            <label
              htmlFor="detail-archive-reason"
              className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
            >
              Reason <span className="font-normal lowercase text-ink-muted">(optional)</span>
            </label>
            <input
              id="detail-archive-reason"
              type="text"
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
              placeholder="e.g. Inactive account"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setConfirmArchiveCustomer(false)}
              className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-medium text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleArchiveCustomer}
              disabled={archiveCustomerMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-warn px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
            >
              <Archive className="h-4 w-4" />
              {archiveCustomerMutation.isPending ? "Archiving..." : "Archive Customer"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmDeleteTx)}
        onClose={() => setConfirmDeleteTx(null)}
        title="Delete Transaction?"
        description="The customer balance will be recalculated automatically."
        size="sm"
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setConfirmDeleteTx(null)}
            className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-medium text-ink-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteTx}
            disabled={deleteTxMutation.isPending}
            className="rounded-xl bg-due px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
          >
            Delete Entry
          </button>
        </div>
      </Modal>
    </AppShell>
  );
}
