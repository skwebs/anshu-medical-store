"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  Trash2,
  IndianRupee,
  ReceiptText,
  Wallet,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import {
  useCreateTransaction,
  useCustomers,
  useUpdateTransaction,
} from "@/hooks/use-ledger";
import type {
  LedgerTransactionDTO,
  PaymentMethod,
  TransactionType,
} from "@/lib/types";
import { cn, formatCurrency, todayISO } from "@/lib/utils";

interface DraftItem {
  medicineName: string;
  quantity: string;
  unitPrice: string;
}

interface TransactionFormModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: TransactionType;
  defaultCustomerId?: string;
  editingTransaction?: LedgerTransactionDTO | null;
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "CASH", label: "Cash" },
  { value: "UPI", label: "UPI / GPay / PhonePe" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "OTHER", label: "Other" },
];

function TransactionFormBody({
  onClose,
  defaultType = "CREDIT_SALE",
  defaultCustomerId,
  editingTransaction,
}: Omit<TransactionFormModalProps, "open">) {
  const isEditing = Boolean(editingTransaction);
  const { data: customersData } = useCustomers({ sort: "name_asc", archive: "all" });
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();

  const [type, setType] = useState<TransactionType>(
    editingTransaction?.type ?? defaultType
  );
  const [customerId, setCustomerId] = useState(
    editingTransaction?.customerId ?? defaultCustomerId ?? ""
  );
  const [transactionDate, setTransactionDate] = useState(
    editingTransaction?.transactionDate ?? todayISO()
  );
  const [invoiceNumber, setInvoiceNumber] = useState(
    editingTransaction?.invoiceNumber ?? ""
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingTransaction?.paymentMethod ?? (isEditing ? "CASH" : "UPI")
  );
  const [manualAmount, setManualAmount] = useState(
    editingTransaction ? String(editingTransaction.amount) : ""
  );
  const [notes, setNotes] = useState(editingTransaction?.notes ?? "");
  const [useItemized, setUseItemized] = useState(
    editingTransaction
      ? editingTransaction.items.length > 0
      : defaultType === "CREDIT_SALE"
  );
  const [items, setItems] = useState<DraftItem[]>(
    editingTransaction && editingTransaction.items.length > 0
      ? editingTransaction.items.map((item) => ({
          medicineName: item.medicineName,
          quantity: String(item.quantity),
          unitPrice: String(item.unitPrice),
        }))
      : [{ medicineName: "", quantity: "1", unitPrice: "" }]
  );

  const allCustomers = useMemo(
    () => customersData?.customers ?? [],
    [customersData]
  );
  const customersList = useMemo(() => {
    if (isEditing || type === "PAYMENT") return allCustomers;
    return allCustomers.filter((c) => !c.isArchived);
  }, [allCustomers, isEditing, type]);
  const selectedCustomer = useMemo(
    () => allCustomers.find((c) => c.id === customerId),
    [allCustomers, customerId]
  );

  const itemizedTotal = useMemo(() => {
    return items.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      return sum + qty * price;
    }, 0);
  }, [items]);

  const finalAmount =
    type === "CREDIT_SALE" && useItemized && itemizedTotal > 0
      ? Math.round(itemizedTotal * 100) / 100
      : Number(manualAmount) || 0;

  function addItemRow() {
    setItems((prev) => [...prev, { medicineName: "", quantity: "1", unitPrice: "" }]);
  }

  function removeItemRow(index: number) {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }

  function updateItemRow(index: number, patch: Partial<DraftItem>) {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) {
      toast.error("Please select a customer.");
      return;
    }

    if (!isEditing && type === "CREDIT_SALE" && selectedCustomer?.isArchived) {
      toast.error(
        `${selectedCustomer.name} is archived. Restore this customer before recording a new credit sale.`
      );
      return;
    }

    const namedRows =
      type === "CREDIT_SALE" && useItemized
        ? items.filter((i) => i.medicineName.trim() !== "")
        : [];

    const hasInvalidQty = namedRows.some((i) => {
      const qty = Number(i.quantity);
      return !i.quantity.trim() || !Number.isInteger(qty) || qty < 1;
    });
    if (hasInvalidQty) {
      toast.error("Quantity must be a whole number (at least 1).");
      return;
    }

    const validItems = namedRows.map((i) => ({
      medicineName: i.medicineName.trim(),
      quantity: Number(i.quantity),
      unitPrice: Number(i.unitPrice) || 0,
    }));

    if (finalAmount <= 0 && validItems.length === 0) {
      toast.error("Enter an amount greater than ₹0 or add medicine items.");
      return;
    }

    if (
      type === "CREDIT_SALE" &&
      useItemized &&
      validItems.length > 0 &&
      itemizedTotal <= 0
    ) {
      toast.error("Enter a valid unit price for your medicine items.");
      return;
    }

    const payload = {
      customerId,
      type,
      amount: finalAmount > 0 ? finalAmount : undefined,
      transactionDate,
      invoiceNumber: type === "CREDIT_SALE" ? invoiceNumber.trim() || null : null,
      paymentMethod: type === "PAYMENT" ? paymentMethod : null,
      notes: notes.trim() || null,
      items: type === "CREDIT_SALE" ? validItems : undefined,
    };

    try {
      if (isEditing && editingTransaction) {
        const res = await updateMutation.mutateAsync({
          id: editingTransaction.id,
          payload,
        });
        if (!res?.transaction?.id) {
          throw new Error("Server did not confirm transaction update.");
        }
        toast.success("Transaction updated");
      } else {
        const res = await createMutation.mutateAsync(payload);
        if (!res?.transaction?.id) {
          throw new Error("Server did not confirm transaction save.");
        }
        toast.success(
          type === "CREDIT_SALE"
            ? `Credit sale of ${formatCurrency(res.transaction.amount)} recorded`
            : `Payment of ${formatCurrency(res.transaction.amount)} received`
        );
      }
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save transaction");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!isEditing && (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => {
              setType("CREDIT_SALE");
              if (selectedCustomer?.isArchived) {
                setCustomerId("");
              }
            }}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all",
              type === "CREDIT_SALE"
                ? "bg-white text-due shadow-sm ring-1 ring-due-border"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            <ReceiptText className="h-4 w-4" />
            Credit Sale (Give)
          </button>
          <button
            type="button"
            onClick={() => setType("PAYMENT")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all",
              type === "PAYMENT"
                ? "bg-white text-paid shadow-sm ring-1 ring-paid-border"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            <Wallet className="h-4 w-4" />
            Payment (Received)
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="tx-customer"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Customer <span className="text-due">*</span>
          </label>
          <select
            id="tx-customer"
            required
            disabled={isEditing}
            value={
              !isEditing && type === "CREDIT_SALE" && selectedCustomer?.isArchived
                ? ""
                : customerId
            }
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:bg-surface-muted"
          >
            <option value="">Select customer...</option>
            {customersList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.isArchived ? " (Archived)" : ""}
                {c.balanceDue > 0 ? ` (Due: ${formatCurrency(c.balanceDue)})` : ""}
              </option>
            ))}
          </select>
          {!isEditing && type === "CREDIT_SALE" && selectedCustomer?.isArchived && (
            <p className="mt-1 text-xs font-medium text-warn">
              {selectedCustomer.name} is archived. Restore them first for new credit sales, or switch to Payment.
            </p>
          )}
          {selectedCustomer && (
            <p className="mt-1 text-xs text-ink-muted">
              Current balance:{" "}
              <span
                className={cn(
                  "font-semibold tabular-nums",
                  selectedCustomer.balanceDue > 0 ? "text-due" : "text-paid"
                )}
              >
                {formatCurrency(Math.abs(selectedCustomer.balanceDue))}
                {selectedCustomer.balanceDue > 0
                  ? " due"
                  : selectedCustomer.balanceDue < 0
                  ? " advance"
                  : " (settled)"}
              </span>
              {type === "PAYMENT" && selectedCustomer.balanceDue > 0 && !isEditing && (
                <button
                  type="button"
                  onClick={() => setManualAmount(String(selectedCustomer.balanceDue))}
                  className="ml-2 font-semibold text-brand hover:underline"
                >
                  Fill full due
                </button>
              )}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="tx-date"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Date <span className="text-due">*</span>
          </label>
          <input
            id="tx-date"
            type="date"
            required
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      {type === "CREDIT_SALE" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setUseItemized(true)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors",
                  useItemized
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-line bg-white text-ink-secondary hover:bg-surface-muted"
                )}
              >
                Itemized Medicines
              </button>
              <button
                type="button"
                onClick={() => setUseItemized(false)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors",
                  !useItemized
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-line bg-white text-ink-secondary hover:bg-surface-muted"
                )}
              >
                Quick Bill Total
              </button>
            </div>
            <div className="w-full sm:w-44">
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="Bill / Invoice # (opt.)"
                className="w-full rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-mono text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {useItemized ? (
            <div className="rounded-xl border border-line bg-canvas/70 p-3 space-y-2.5">
              <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <div className="col-span-6">Medicine / Item</div>
                <div className="col-span-2 text-right">Qty</div>
                <div className="col-span-2 text-right">Rate (₹)</div>
                <div className="col-span-2 text-right">Total</div>
              </div>
              {items.map((row, idx) => {
                const lineTotal =
                  (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-white rounded-lg border border-line p-2 sm:p-1.5"
                  >
                    <div className="col-span-12 sm:col-span-6">
                      <input
                        type="text"
                        value={row.medicineName}
                        onChange={(e) =>
                          updateItemRow(idx, { medicineName: e.target.value })
                        }
                        placeholder="e.g. Dolo 650mg Strip"
                        className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={row.quantity}
                        onKeyDown={(e) => {
                          if ([".", ",", "e", "E", "+", "-"].includes(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, "");
                          updateItemRow(idx, { quantity: digitsOnly });
                        }}
                        placeholder="Qty"
                        className="w-full rounded-md border border-line sm:border-transparent bg-surface-muted/40 sm:bg-transparent px-2 py-1.5 text-right text-sm tabular-nums text-ink focus:border-brand focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.unitPrice}
                        onChange={(e) =>
                          updateItemRow(idx, { unitPrice: e.target.value })
                        }
                        placeholder="Rate"
                        className="w-full rounded-md border border-line sm:border-transparent bg-surface-muted/40 sm:bg-transparent px-2 py-1.5 text-right text-sm tabular-nums text-ink focus:border-brand focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2 flex items-center justify-end gap-1">
                      <span className="text-xs font-semibold tabular-nums text-ink">
                        {formatCurrency(lineTotal)}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          aria-label="Remove item"
                          className="rounded p-1 text-ink-muted hover:bg-due-soft hover:text-due transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={addItemRow}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-brand/40 bg-white px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand-soft transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Medicine Row
                </button>
                <div className="text-sm font-semibold text-ink">
                  Bill Total:{" "}
                  <span className="text-due tabular-nums">
                    {formatCurrency(itemizedTotal)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
              >
                Total Credit Bill Amount (₹) <span className="text-due">*</span>
              </label>
              <div className="relative">
                <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
                <input
                  id="tx-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-line bg-white pl-10 pr-4 py-2.5 text-base font-semibold tabular-nums text-ink placeholder:text-ink-muted/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="pay-amount"
              className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
            >
              Amount Received (₹) <span className="text-due">*</span>
            </label>
            <div className="relative">
              <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
              <input
                id="pay-amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-line bg-white pl-10 pr-4 py-2.5 text-base font-semibold tabular-nums text-paid placeholder:text-ink-muted/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="pay-method"
              className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
            >
              Payment Mode
            </label>
            <select
              id="pay-method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="tx-notes"
          className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
        >
          {type === "CREDIT_SALE"
            ? "Bill Notes / Prescription Summary"
            : "Payment Reference / Notes"}
        </label>
        <input
          id="tx-notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            type === "CREDIT_SALE"
              ? "e.g. Monthly BP refill, given to son"
              : "e.g. GPay ref #4381, partial settlement"
          }
          className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
        />
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-line">
        <div className="text-xs text-ink-muted">
          {finalAmount > 0 && (
            <>
              Entry total:{" "}
              <strong
                className={cn(
                  "tabular-nums text-sm",
                  type === "CREDIT_SALE" ? "text-due" : "text-paid"
                )}
              >
                {formatCurrency(finalAmount)}
              </strong>
            </>
          )}
        </div>
        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-60 transition-colors",
              type === "CREDIT_SALE"
                ? "bg-due hover:bg-rose-800"
                : "bg-paid hover:bg-emerald-800"
            )}
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing
              ? "Save Changes"
              : type === "CREDIT_SALE"
              ? "Save Credit Sale"
              : "Record Payment"}
          </button>
        </div>
      </div>
    </form>
  );
}

export function TransactionFormModal({
  open,
  onClose,
  defaultType = "CREDIT_SALE",
  defaultCustomerId,
  editingTransaction,
}: TransactionFormModalProps) {
  const isEditing = Boolean(editingTransaction);
  const title = isEditing
    ? editingTransaction?.type === "CREDIT_SALE"
      ? "Edit Credit Sale"
      : "Edit Payment"
    : defaultType === "CREDIT_SALE"
    ? "Record Credit Sale"
    : "Record Payment Received";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description="Log medicines sold on credit or record a partial/full payment against the customer's balance."
      size="lg"
    >
      {open ? (
        <TransactionFormBody
          key={`${editingTransaction?.id ?? "new"}-${defaultType}-${defaultCustomerId ?? ""}`}
          defaultType={defaultType}
          defaultCustomerId={defaultCustomerId}
          editingTransaction={editingTransaction}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
