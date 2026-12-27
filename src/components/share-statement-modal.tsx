"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  MessageCircle,
  MessageSquareText,
  Mail,
  Copy,
  Check,
  Printer,
  ExternalLink,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import {
  buildQuickReminderMessage,
  buildShareUrls,
  buildStatementMessage,
} from "@/lib/share";
import type {
  CustomerStatementResponse,
  CustomerSummary,
  ShopSettingsData,
} from "@/lib/types";
import { cn, formatCurrency } from "@/lib/utils";

interface ShareStatementModalProps {
  open: boolean;
  onClose: () => void;
  customer: CustomerSummary | null;
  shop: ShopSettingsData | null;
  statement?: CustomerStatementResponse | null;
  from?: string;
  to?: string;
}

type Channel = "whatsapp" | "sms" | "email";

const FALLBACK_SHOP: ShopSettingsData = {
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

function ShareStatementBody({
  customer,
  shop,
  statement,
  from,
  to,
}: {
  customer: CustomerSummary;
  shop: ShopSettingsData | null;
  statement?: CustomerStatementResponse | null;
  from?: string;
  to?: string;
}) {
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [recipientPhone, setRecipientPhone] = useState(customer.phone ?? "");
  const [recipientEmail, setRecipientEmail] = useState(customer.email ?? "");
  const [copied, setCopied] = useState(false);

  const effectiveShop = shop ?? FALLBACK_SHOP;

  const messages = useMemo(() => {
    if (statement) {
      return {
        whatsapp: buildStatementMessage(statement, "whatsapp"),
        sms: buildStatementMessage(statement, "sms"),
        email: buildStatementMessage(statement, "email"),
      };
    }
    return {
      whatsapp: buildQuickReminderMessage(customer, effectiveShop, "whatsapp"),
      sms: buildQuickReminderMessage(customer, effectiveShop, "sms"),
      email: buildQuickReminderMessage(customer, effectiveShop, "email"),
    };
  }, [customer, statement, effectiveShop]);

  const subject = `${effectiveShop.shopName} — Account Statement for ${customer.name}`;

  const urls = useMemo(
    () =>
      buildShareUrls({
        phone: recipientPhone,
        email: recipientEmail,
        subject,
        whatsappText: messages.whatsapp,
        smsText: messages.sms,
        emailText: messages.email,
      }),
    [recipientPhone, recipientEmail, subject, messages]
  );

  const activeText = messages[channel];
  const printHref = (() => {
    const sp = new URLSearchParams();
    if (from) sp.set("from", from);
    if (to) sp.set("to", to);
    const qs = sp.toString();
    return `/customers/${customer.id}/statement${qs ? `?${qs}` : ""}`;
  })();

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      toast.success("Statement copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please select and copy the text.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-muted p-1">
        {[
          {
            id: "whatsapp" as Channel,
            label: "WhatsApp",
            icon: MessageCircle,
            activeClass: "text-emerald-700 ring-1 ring-emerald-200",
          },
          {
            id: "sms" as Channel,
            label: "SMS",
            icon: MessageSquareText,
            activeClass: "text-sky-700 ring-1 ring-sky-200",
          },
          {
            id: "email" as Channel,
            label: "Email",
            icon: Mail,
            activeClass: "text-brand ring-1 ring-brand/25",
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = channel === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setChannel(item.id)}
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs sm:text-sm font-semibold transition-all",
                active
                  ? `bg-white shadow-sm ${item.activeClass}`
                  : "text-ink-secondary hover:text-ink"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </button>
          );
        })}
      </div>

      {channel === "email" ? (
        <div>
          <label
            htmlFor="share-email"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Recipient Email
          </label>
          <input
            id="share-email"
            type="email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="customer@example.com"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </div>
      ) : (
        <div>
          <label
            htmlFor="share-phone"
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary mb-1.5"
          >
            Recipient Mobile Number (defaults to +91 for 10-digit numbers)
          </label>
          <input
            id="share-phone"
            type="tel"
            value={recipientPhone}
            onChange={(e) => setRecipientPhone(e.target.value)}
            placeholder="e.g. 9810011223"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
          {!recipientPhone.trim() && (
            <p className="mt-1 text-xs text-warn">
              No phone number entered — clicking send will open{" "}
              {channel === "whatsapp" ? "WhatsApp" : "SMS"} so you can pick the contact there.
            </p>
          )}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
            Message Preview
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink-secondary hover:bg-surface-muted transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-paid" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Text
              </>
            )}
          </button>
        </div>
        <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-canvas p-4 font-sans text-xs sm:text-[13px] leading-relaxed text-ink">
          {activeText}
        </pre>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line">
        <Link
          href={printHref}
          target="_blank"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted transition-colors"
        >
          <Printer className="h-4 w-4 text-ink-secondary" />
          Printable / PDF Statement
        </Link>

        <div className="flex flex-col sm:flex-row gap-2">
          {channel === "whatsapp" && (
            <a
              href={urls.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Open WhatsApp
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>
          )}
          {channel === "sms" && (
            <a
              href={urls.smsUrl}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 transition-colors"
            >
              <MessageSquareText className="h-4 w-4" />
              Open SMS App
            </a>
          )}
          {channel === "email" && (
            <a
              href={urls.emailUrl}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-hover transition-colors"
            >
              <Mail className="h-4 w-4" />
              Open Email Client
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export function ShareStatementModal({
  open,
  onClose,
  customer,
  shop,
  statement,
  from,
  to,
}: ShareStatementModalProps) {
  return (
    <Modal
      open={open && Boolean(customer)}
      onClose={onClose}
      title="Share Customer Statement"
      description={
        customer
          ? `Send ${customer.name}'s balance (${formatCurrency(
              Math.abs(customer.balanceDue)
            )}${customer.balanceDue > 0 ? " due" : customer.balanceDue < 0 ? " advance" : " settled"}) via WhatsApp, SMS, or Email.`
          : ""
      }
      size="lg"
    >
      {open && customer ? (
        <ShareStatementBody
          key={customer.id}
          customer={customer}
          shop={shop}
          statement={statement}
          from={from}
          to={to}
        />
      ) : null}
    </Modal>
  );
}
