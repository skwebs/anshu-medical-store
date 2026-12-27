"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, UserPlus, Save } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useCreateCustomer, useUpdateCustomer } from "@/hooks/use-ledger";
import type { CustomerSummary } from "@/lib/types";

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  customer?: CustomerSummary | null;
  onSuccess?: (customer: CustomerSummary) => void;
}

function CustomerFormBody({
  onClose,
  customer,
  onSuccess,
}: Omit<CustomerFormModalProps, "open">) {
  const isEditing = Boolean(customer);
  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer(customer?.id ?? "");

  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [creditLimit, setCreditLimit] = useState(
    customer && customer.creditLimit !== null ? String(customer.creditLimit) : ""
  );
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [nameError, setNameError] = useState<string | null>(null);

  const isPending = createMutation.isPending || updateMutation.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setNameError("Customer name is mandatory.");
      return;
    }
    setNameError(null);

    const payload = {
      name: name.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      creditLimit: creditLimit.trim() === "" ? null : Number(creditLimit),
      notes: notes.trim() || null,
    };

    try {
      if (isEditing && customer) {
        const res = await updateMutation.mutateAsync(payload);
        if (!res?.customer?.id) {
          throw new Error("Server did not confirm customer update.");
        }
        toast.success(`Updated ${res.customer.name}`);
        onSuccess?.(res.customer);
      } else {
        const res = await createMutation.mutateAsync(payload);
        if (!res?.customer?.id) {
          throw new Error("Server did not confirm customer registration.");
        }
        toast.success(`Registered ${res.customer.name}`);
        onSuccess?.(res.customer);
      }
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save customer");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="customer-name"
          className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
        >
          Customer Name <span className="text-due">*</span>
        </label>
        <input
          id="customer-name"
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(null);
          }}
          placeholder="e.g. Rajesh Sharma"
          className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
        />
        {nameError && (
          <p className="mt-1 text-xs font-medium text-due">{nameError}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="customer-phone"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Contact Number
          </label>
          <input
            id="customer-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 98100 11223"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>

        <div>
          <label
            htmlFor="customer-email"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Email Address
          </label>
          <input
            id="customer-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. customer@email.com"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="customer-address"
          className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
        >
          Address
        </label>
        <textarea
          id="customer-address"
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="House/Flat No., Street, Landmark, Locality"
          className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 resize-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="customer-limit"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Credit Limit (₹){" "}
            <span className="text-ink-muted font-normal lowercase">(optional)</span>
          </label>
          <input
            id="customer-limit"
            type="number"
            min="0"
            step="1"
            value={creditLimit}
            onChange={(e) => setCreditLimit(e.target.value)}
            placeholder="e.g. 5000"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm tabular-nums text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>

        <div>
          <label
            htmlFor="customer-notes"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Notes{" "}
            <span className="text-ink-muted font-normal lowercase">(optional)</span>
          </label>
          <input
            id="customer-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Monthly BP refill"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-line">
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
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-hover disabled:opacity-60 transition-colors"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isEditing ? (
            <Save className="h-4 w-4" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          {isEditing ? "Save Changes" : "Register Customer"}
        </button>
      </div>
    </form>
  );
}

export function CustomerFormModal({
  open,
  onClose,
  customer,
  onSuccess,
}: CustomerFormModalProps) {
  const isEditing = Boolean(customer);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Customer Details" : "Register New Customer"}
      description={
        isEditing
          ? "Update contact info, address, or credit limit."
          : "Customer name is mandatory. Phone, email, and address help with statement sharing."
      }
      size="md"
    >
      {open ? (
        <CustomerFormBody
          key={customer?.id ?? "new"}
          customer={customer}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      ) : null}
    </Modal>
  );
}
