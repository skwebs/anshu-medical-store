"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  UserPlus,
  Search,
  SlidersHorizontal,
  Download,
  Phone,
  MapPin,
  ReceiptText,
  Wallet,
  Send,
  Pencil,
  Archive,
  RotateCcw,
  X,
  Users,
  Mail,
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
  useCustomers,
  useRestoreCustomer,
  useShopSettings,
} from "@/hooks/use-ledger";
import type { CustomerFilters, CustomerSummary, TransactionType } from "@/lib/types";
import { cn, downloadCsv, formatCurrency, formatDateDisplay, getInitials } from "@/lib/utils";

export default function CustomersPage() {
  const [filters, setFilters] = useState<CustomerFilters>({
    search: "",
    status: "all",
    archive: "active",
    minDue: "",
    maxDue: "",
    sort: "highest_due",
  });
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const { data, isLoading, error, refetch } = useCustomers(filters);
  const { data: settingsData } = useShopSettings();
  const archiveMutation = useArchiveCustomer();
  const restoreMutation = useRestoreCustomer();

  const [customerModal, setCustomerModal] = useState<{
    open: boolean;
    editing: CustomerSummary | null;
  }>({ open: false, editing: null });

  const [txModal, setTxModal] = useState<{
    open: boolean;
    type: TransactionType;
    customerId?: string;
  }>({ open: false, type: "CREDIT_SALE" });

  const [shareCustomer, setShareCustomer] = useState<CustomerSummary | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<CustomerSummary | null>(null);
  const [archiveReason, setArchiveReason] = useState("");

  const customers = data?.customers ?? [];
  const totalFilteredDue = customers.reduce(
    (sum, c) => sum + (c.balanceDue > 0 ? c.balanceDue : 0),
    0
  );

  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.status !== "all" ||
    Boolean(filters.minDue) ||
    Boolean(filters.maxDue);

  function resetFilters() {
    setFilters((prev) => ({
      search: "",
      status: "all",
      archive: prev.archive ?? "active",
      minDue: "",
      maxDue: "",
      sort: "highest_due",
    }));
  }

  function handleExportCsv() {
    if (customers.length === 0) {
      toast.error("No customers to export");
      return;
    }
    downloadCsv(
      `anshu-medical-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Name",
        "Account Status",
        "Contact Number",
        "Email",
        "Address",
        "Total Credit (INR)",
        "Total Paid (INR)",
        "Balance Due (INR)",
        "Credit Limit (INR)",
        "Last Activity",
      ],
      customers.map((c) => [
        c.name,
        c.isArchived ? "Archived" : "Active",
        c.phone ?? "",
        c.email ?? "",
        c.address ?? "",
        c.totalCredit.toFixed(2),
        c.totalPaid.toFixed(2),
        c.balanceDue.toFixed(2),
        c.creditLimit !== null ? c.creditLimit.toFixed(2) : "",
        c.lastTransactionDate ?? "",
      ])
    );
    toast.success(`Exported ${customers.length} customers to CSV`);
  }

  async function handleConfirmArchive() {
    if (!confirmArchive) return;
    try {
      const res = await archiveMutation.mutateAsync({
        id: confirmArchive.id,
        reason: archiveReason.trim() || null,
      });
      if (!res?.customer?.id || !res.customer.isArchived) {
        throw new Error("Server did not confirm customer archiving.");
      }
      toast.success(`Archived ${confirmArchive.name} (all history preserved)`);
      setConfirmArchive(null);
      setArchiveReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive customer");
    }
  }

  async function handleRestore(customer: CustomerSummary) {
    try {
      const res = await restoreMutation.mutateAsync(customer.id);
      if (!res?.customer?.id || res.customer.isArchived) {
        throw new Error("Server did not confirm customer restore.");
      }
      toast.success(`Restored ${customer.name} to active customers`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore customer");
    }
  }

  return (
    <AppShell
      title="Customers"
      subtitle={`${customers.length} ${filters.archive === "archived" ? "archived" : filters.archive === "all" ? "total" : "active"} shown · Total due: ${formatCurrency(totalFilteredDue)}`}
      onQuickCreditSale={() => setTxModal({ open: true, type: "CREDIT_SALE" })}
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
            onClick={() => setCustomerModal({ open: true, editing: null })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-hover transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            Add Customer
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={error} onRetry={() => refetch()} />}

        {/* Archive View Tabs + Filter Toolbar */}
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(16,32,29,0.03)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
            <div className="inline-flex items-center gap-1 rounded-xl bg-surface-muted p-1">
              {[
                { key: "active", label: "Active" },
                { key: "archived", label: "Archived" },
                { key: "all", label: "All Customers" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      archive: tab.key as CustomerFilters["archive"],
                    }))
                  }
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                    filters.archive === tab.key
                      ? "bg-white text-ink shadow-sm"
                      : "text-ink-muted hover:text-ink"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-ink-muted">
              Customer records cannot be deleted — archive inactive customers to preserve history.
            </p>
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
              <input
                type="search"
                value={filters.search ?? ""}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value }))
                }
                placeholder="Search by name, phone number, address, or notes..."
                className="w-full rounded-xl border border-line bg-canvas/50 pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filters.status ?? "all"}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: e.target.value as CustomerFilters["status"],
                  }))
                }
                aria-label="Filter by balance status"
                className="rounded-xl border border-line bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-ink focus:border-brand focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="due">Has Balance Due</option>
                <option value="settled">Settled (₹0)</option>
                <option value="over_limit">Over Credit Limit</option>
                <option value="advance">Advance Credit</option>
              </select>

              <select
                value={filters.sort ?? "highest_due"}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    sort: e.target.value as CustomerFilters["sort"],
                  }))
                }
                aria-label="Sort customers"
                className="rounded-xl border border-line bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-ink focus:border-brand focus:outline-none"
              >
                <option value="highest_due">Sort: Highest Due</option>
                <option value="lowest_due">Sort: Lowest Due</option>
                <option value="recent">Sort: Recently Active</option>
                <option value="name_asc">Sort: Name (A–Z)</option>
                <option value="newest">Sort: Newest Added</option>
              </select>

              <button
                type="button"
                onClick={() => setShowMoreFilters((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-ink-secondary hover:bg-surface-muted transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Range
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-due hover:bg-due-soft"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {showMoreFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-line">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                  Min Balance Due (₹)
                </label>
                <input
                  type="number"
                  value={filters.minDue ?? ""}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, minDue: e.target.value }))
                  }
                  placeholder="e.g. 500"
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm tabular-nums focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted mb-1">
                  Max Balance Due (₹)
                </label>
                <input
                  type="number"
                  value={filters.maxDue ?? ""}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, maxDue: e.target.value }))
                  }
                  placeholder="e.g. 5000"
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm tabular-nums focus:border-brand focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Customer List */}
        <div className="rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,32,29,0.03)] overflow-hidden">
          {isLoading ? (
            <SkeletonRows count={6} />
          ) : customers.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={filters.archive === "archived" ? <Archive className="h-5 w-5" /> : <Users className="h-5 w-5" />}
                title={
                  hasActiveFilters
                    ? "No matching customers"
                    : filters.archive === "archived"
                    ? "No archived customers"
                    : "No customers registered yet"
                }
                description={
                  hasActiveFilters
                    ? "Try clearing your search or adjusting the balance filter."
                    : filters.archive === "archived"
                    ? "Archived customers will appear here with all their transaction history preserved."
                    : "Register your first customer with their name, contact number, and address."
                }
                action={
                  hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
                    >
                      Clear Filters
                    </button>
                  ) : filters.archive === "archived" ? (
                    <button
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, archive: "active" }))}
                      className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
                    >
                      View Active Customers
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCustomerModal({ open: true, editing: null })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                    >
                      <UserPlus className="h-4 w-4" />
                      Register Customer
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-canvas/70 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                      <th className="py-3.5 px-5">Customer</th>
                      <th className="py-3.5 px-4">Contact &amp; Address</th>
                      <th className="py-3.5 px-4 text-right">Total Billed</th>
                      <th className="py-3.5 px-4 text-right">Total Paid</th>
                      <th className="py-3.5 px-4 text-right">Balance Due</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {customers.map((c) => (
                      <tr
                        key={c.id}
                        className={cn(
                          "hover:bg-canvas/60 transition-colors group",
                          c.isArchived && "bg-slate-50/60"
                        )}
                      >
                        <td className="py-3.5 px-5">
                          <Link
                            href={`/customers/${c.id}`}
                            className="flex items-center gap-3 min-w-0"
                          >
                            <div
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                                c.isArchived
                                  ? "bg-slate-200 text-slate-600"
                                  : "bg-brand-soft text-brand"
                              )}
                            >
                              {getInitials(c.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="truncate font-semibold text-ink group-hover:text-brand transition-colors">
                                  {c.name}
                                </span>
                                {c.isArchived && <ArchivedBadge />}
                              </div>
                              <div className="text-[11px] text-ink-muted">
                                {c.lastTransactionDate
                                  ? `Last active ${formatDateDisplay(c.lastTransactionDate)}`
                                  : "No entries yet"}
                              </div>
                            </div>
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-ink-secondary max-w-xs">
                          <div className="flex flex-col gap-0.5">
                            {c.phone && (
                              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                                <Phone className="h-3 w-3 text-ink-muted" />
                                {c.phone}
                              </span>
                            )}
                            {c.email && (
                              <span className="inline-flex items-center gap-1.5 truncate text-ink-muted">
                                <Mail className="h-3 w-3 shrink-0" />
                                <span className="truncate">{c.email}</span>
                              </span>
                            )}
                            {c.address && (
                              <span className="inline-flex items-center gap-1.5 truncate text-ink-muted">
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span className="truncate">{c.address}</span>
                              </span>
                            )}
                            {!c.phone && !c.address && !c.email && (
                              <span className="text-ink-muted italic">No contact details</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-ink-secondary">
                          {formatCurrency(c.totalCredit)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-paid">
                          {formatCurrency(c.totalPaid)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <BalanceAmount balance={c.balanceDue} />
                        </td>
                        <td className="py-3.5 px-4">
                          <BalanceBadge balance={c.balanceDue} isOverLimit={c.isOverLimit} />
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-1">
                            {!c.isArchived && (
                              <button
                                type="button"
                                onClick={() =>
                                  setTxModal({
                                    open: true,
                                    type: "CREDIT_SALE",
                                    customerId: c.id,
                                  })
                                }
                                title="Record credit sale"
                                className="rounded-lg p-1.5 text-due hover:bg-due-soft transition-colors"
                              >
                                <ReceiptText className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setTxModal({
                                  open: true,
                                  type: "PAYMENT",
                                  customerId: c.id,
                                })
                              }
                              title="Record payment"
                              className="rounded-lg p-1.5 text-paid hover:bg-paid-soft transition-colors"
                            >
                              <Wallet className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareCustomer(c)}
                              title="Share statement"
                              className="rounded-lg p-1.5 text-brand hover:bg-brand-soft transition-colors"
                            >
                              <Send className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCustomerModal({ open: true, editing: c })}
                              title="Edit customer"
                              className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {c.isArchived ? (
                              <button
                                type="button"
                                onClick={() => handleRestore(c)}
                                disabled={restoreMutation.isPending}
                                title="Restore customer to active list"
                                className="rounded-lg p-1.5 text-brand hover:bg-brand-soft transition-colors disabled:opacity-50"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmArchive(c);
                                  setArchiveReason("");
                                }}
                                title="Archive customer (keeps history safe)"
                                className="rounded-lg p-1.5 text-ink-muted hover:bg-warn-soft hover:text-warn transition-colors"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Card List */}
              <div className="lg:hidden divide-y divide-line">
                {customers.map((c) => (
                  <div
                    key={c.id}
                    className={cn("p-4 space-y-3", c.isArchived && "bg-slate-50/60")}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/customers/${c.id}`}
                        className="flex items-center gap-3 min-w-0 flex-1"
                      >
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                            c.isArchived
                              ? "bg-slate-200 text-slate-600"
                              : "bg-brand-soft text-brand"
                          )}
                        >
                          {getInitials(c.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="truncate font-semibold text-ink">{c.name}</span>
                            {c.isArchived && <ArchivedBadge />}
                          </div>
                          <div className="truncate text-xs text-ink-muted">
                            {c.phone || c.address || "Tap to view ledger"}
                          </div>
                        </div>
                      </Link>
                      <div className="text-right shrink-0">
                        <BalanceAmount balance={c.balanceDue} className="text-sm" />
                        <div className="mt-0.5">
                          <BalanceBadge balance={c.balanceDue} isOverLimit={c.isOverLimit} />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                      <div className="text-[11px] text-ink-muted tabular-nums">
                        Billed {formatCurrency(c.totalCredit)} · Paid {formatCurrency(c.totalPaid)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!c.isArchived && (
                          <button
                            type="button"
                            onClick={() =>
                              setTxModal({
                                open: true,
                                type: "CREDIT_SALE",
                                customerId: c.id,
                              })
                            }
                            className="rounded-lg bg-due-soft px-2.5 py-1.5 text-[11px] font-semibold text-due"
                          >
                            + Sale
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setTxModal({
                              open: true,
                              type: "PAYMENT",
                              customerId: c.id,
                            })
                          }
                          className="rounded-lg bg-paid-soft px-2.5 py-1.5 text-[11px] font-semibold text-paid"
                        >
                          + Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => setShareCustomer(c)}
                          aria-label="Share statement"
                          className="rounded-lg border border-line bg-white p-1.5 text-brand"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                        {c.isArchived ? (
                          <button
                            type="button"
                            onClick={() => handleRestore(c)}
                            aria-label="Restore customer"
                            className="rounded-lg border border-brand/30 bg-brand-soft p-1.5 text-brand"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmArchive(c);
                              setArchiveReason("");
                            }}
                            aria-label="Archive customer"
                            className="rounded-lg border border-line bg-white p-1.5 text-ink-secondary"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <CustomerFormModal
        open={customerModal.open}
        customer={customerModal.editing}
        onClose={() => setCustomerModal({ open: false, editing: null })}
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
        shop={settingsData?.settings ?? null}
      />

      {/* Archive Confirmation Modal */}
      <Modal
        open={Boolean(confirmArchive)}
        onClose={() => setConfirmArchive(null)}
        title="Archive Customer Account?"
        description="Customer records and transaction history are never permanently deleted."
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-warn-border bg-warn-soft p-3.5 text-xs sm:text-sm text-ink-secondary leading-relaxed">
            Archiving <strong className="text-ink">{confirmArchive?.name}</strong>{" "}
            (Balance:{" "}
            <strong className="tabular-nums text-ink">
              {formatCurrency(confirmArchive?.balanceDue ?? 0)}
            </strong>
            ):
            <ul className="mt-2 list-disc pl-4 space-y-1 text-xs">
              <li>Preserves all credit sales, payments, and statements.</li>
              <li>Keeps pending dues counted in Dashboard totals.</li>
              <li>Blocks new credit sales until restored (payments still allowed).</li>
            </ul>
          </div>

          <div>
            <label
              htmlFor="archive-reason"
              className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
            >
              Reason <span className="font-normal lowercase text-ink-muted">(optional)</span>
            </label>
            <input
              id="archive-reason"
              type="text"
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
              placeholder="e.g. Moved out of area, account inactive"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmArchive(null)}
              className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={archiveMutation.isPending}
              onClick={handleConfirmArchive}
              className="inline-flex items-center gap-1.5 rounded-xl bg-warn px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
            >
              <Archive className="h-4 w-4" />
              {archiveMutation.isPending ? "Archiving..." : "Archive Customer"}
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
