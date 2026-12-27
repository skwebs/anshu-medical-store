"use client";

import { Suspense, use } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { useCustomerStatement } from "@/hooks/use-ledger";
import { ErrorBanner } from "@/components/ui/states";
import { formatCurrency, formatDateDisplay, PAYMENT_METHOD_LABELS } from "@/lib/utils";

function PrintableStatementContent({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  const { data, isLoading, error, refetch } = useCustomerStatement(id, from, to);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen p-6 bg-canvas max-w-2xl mx-auto space-y-4">
        <Link
          href={`/customers/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Customer
        </Link>
        <ErrorBanner error={error ?? new Error("Statement not found")} onRetry={() => refetch()} />
      </div>
    );
  }

  const { customer, shop, openingBalance, periodCredit, periodPaid, closingBalance, transactions } =
    data;

  const periodLabel =
    from && to
      ? `${formatDateDisplay(from)} – ${formatDateDisplay(to)}`
      : from
      ? `From ${formatDateDisplay(from)}`
      : to
      ? `Up to ${formatDateDisplay(to)}`
      : "All Time";

  return (
    <div className="min-h-screen bg-canvas py-6 px-4 sm:px-6">
      {/* Toolbar hidden when printing */}
      <div className="no-print mx-auto max-w-4xl flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link
          href={`/customers/${id}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Customer Ledger
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-hover"
        >
          <Printer className="h-4 w-4" />
          Print / Save as PDF
        </button>
      </div>

      {/* A4 Printable Sheet */}
      <article className="print-sheet mx-auto max-w-4xl rounded-2xl border border-line bg-white p-6 sm:p-10 shadow-sm text-ink">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b-2 border-brand">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z" fill="currentColor" />
                </svg>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-ink">
                {shop.shopName}
              </h1>
            </div>
            {shop.tagline && (
              <p className="mt-1 text-xs text-ink-secondary">{shop.tagline}</p>
            )}
            <div className="mt-2 text-xs text-ink-muted space-y-0.5">
              {shop.address && <p>{shop.address}</p>}
              {(shop.phone || shop.email) && (
                <p>
                  {shop.phone && `Ph: ${shop.phone}`}
                  {shop.phone && shop.email ? " · " : ""}
                  {shop.email && `Email: ${shop.email}`}
                </p>
              )}
              {(shop.dlNumber || shop.gstNumber) && (
                <p className="font-mono text-[11px]">
                  {shop.dlNumber && `DL: ${shop.dlNumber}`}
                  {shop.dlNumber && shop.gstNumber ? " | " : ""}
                  {shop.gstNumber && `GSTIN: ${shop.gstNumber}`}
                </p>
              )}
            </div>
          </div>

          <div className="sm:text-right">
            <div className="inline-block rounded-lg bg-brand-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand">
              Account Statement
            </div>
            <p className="mt-2 text-xs text-ink-secondary">
              <strong>Period:</strong> {periodLabel}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              Generated: {formatDateDisplay(new Date())}
            </p>
          </div>
        </header>

        {/* Customer Info + Summary */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-line">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-ink-muted mb-1.5">
              Statement For
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold text-ink">{customer.name}</span>
              {customer.isArchived && (
                <span className="inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                  Archived
                </span>
              )}
            </div>
            {customer.phone && (
              <p className="text-xs text-ink-secondary mt-0.5">Ph: {customer.phone}</p>
            )}
            {customer.email && (
              <p className="text-xs text-ink-secondary">{customer.email}</p>
            )}
            {customer.address && (
              <p className="text-xs text-ink-muted mt-1">{customer.address}</p>
            )}
          </div>

          <div className="rounded-xl bg-canvas border border-line p-4 space-y-1.5 text-xs">
            {from && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">Opening Balance</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(openingBalance)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-ink-secondary">Total Credit Sales</span>
              <span className="font-semibold tabular-nums text-due">
                +{formatCurrency(periodCredit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">Total Payments Received</span>
              <span className="font-semibold tabular-nums text-paid">
                -{formatCurrency(periodPaid)}
              </span>
            </div>
            <div className="pt-2 mt-1 border-t border-line flex justify-between text-sm font-bold">
              <span>
                {closingBalance > 0
                  ? "Net Balance Due"
                  : closingBalance < 0
                  ? "Advance Credit"
                  : "Closing Balance"}
              </span>
              <span
                className={
                  closingBalance > 0
                    ? "text-due tabular-nums"
                    : "text-paid tabular-nums"
                }
              >
                {formatCurrency(Math.abs(closingBalance))}
              </span>
            </div>
          </div>
        </section>

        {/* Transactions Table */}
        <section className="py-6">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-ink/20 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 px-2">Details / Medicines</th>
                <th className="py-2.5 px-2 text-right">Debit (Sale)</th>
                <th className="py-2.5 px-2 text-right">Credit (Paid)</th>
                <th className="py-2.5 pl-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-ink-muted">
                    No transactions recorded for this period.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="print-break-avoid align-top">
                    <td className="py-3 pr-3 whitespace-nowrap tabular-nums">
                      {formatDateDisplay(tx.transactionDate)}
                      {tx.invoiceNumber && (
                        <div className="text-[10px] font-mono text-ink-muted">
                          #{tx.invoiceNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2">
                      <div className="font-semibold text-ink">
                        {tx.type === "CREDIT_SALE"
                          ? "Credit Sale"
                          : `Payment (${tx.paymentMethod ? PAYMENT_METHOD_LABELS[tx.paymentMethod] : "Received"})`}
                      </div>
                      {tx.items.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-ink-secondary">
                          {tx.items.map((item, idx) => (
                            <li key={item.id ?? idx}>
                              • {item.medicineName} — {item.quantity} ×{" "}
                              {formatCurrency(item.unitPrice)} ={" "}
                              {formatCurrency(item.lineTotal)}
                            </li>
                          ))}
                        </ul>
                      )}
                      {tx.notes && (
                        <div className="mt-0.5 text-[11px] text-ink-muted">
                          {tx.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-due font-medium">
                      {tx.type === "CREDIT_SALE" ? formatCurrency(tx.amount) : "—"}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-paid font-medium">
                      {tx.type === "PAYMENT" ? formatCurrency(tx.amount) : "—"}
                    </td>
                    <td className="py-3 pl-2 text-right tabular-nums whitespace-nowrap font-semibold">
                      {formatCurrency(Math.abs(tx.runningBalance ?? 0))}
                      {(tx.runningBalance ?? 0) < 0 ? " Cr" : ""}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {/* Footer */}
        <footer className="print-break-avoid pt-5 border-t border-line flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs text-ink-muted">
          <div>
            {shop.upiId && closingBalance > 0 && (
              <p className="font-semibold text-ink mb-1">
                Pay via UPI: <span className="font-mono text-brand">{shop.upiId}</span>
              </p>
            )}
            <p>Thank you for trusting {shop.shopName} with your healthcare needs.</p>
          </div>
          <div className="sm:text-right">
            <div className="h-8 border-b border-ink/25 w-40 sm:ml-auto mb-1" />
            <p className="text-[11px]">Authorized Signatory</p>
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function PrintableStatementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-canvas">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
        </div>
      }
    >
      <PrintableStatementContent id={id} />
    </Suspense>
  );
}

