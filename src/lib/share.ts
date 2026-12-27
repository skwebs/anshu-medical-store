import type {
  CustomerStatementResponse,
  CustomerSummary,
  LedgerTransactionDTO,
  ShopSettingsData,
} from "@/lib/types";
import {
  formatCurrency,
  formatDateDisplay,
  normalizePhoneForSms,
  normalizePhoneForWhatsApp,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";

export interface SharePayload {
  title: string;
  text: string;
  whatsappUrl: string;
  smsUrl: string;
  emailUrl: string;
}

function formatPeriodText(from?: string | null, to?: string | null): string {
  if (from && to) return `${formatDateDisplay(from)} to ${formatDateDisplay(to)}`;
  if (from) return `From ${formatDateDisplay(from)}`;
  if (to) return `Up to ${formatDateDisplay(to)}`;
  return "All time";
}

function formatTxLine(tx: LedgerTransactionDTO): string {
  const dateStr = formatDateDisplay(tx.transactionDate);
  if (tx.type === "CREDIT_SALE") {
    const itemsSummary =
      tx.items && tx.items.length > 0
        ? tx.items.map((i) => `${i.medicineName} x${i.quantity}`).join(", ")
        : tx.notes || (tx.invoiceNumber ? `Bill ${tx.invoiceNumber}` : "Credit Sale");
    return `• ${dateStr} | Sale: +${formatCurrency(tx.amount)} (${itemsSummary})`;
  }
  const method = tx.paymentMethod ? PAYMENT_METHOD_LABELS[tx.paymentMethod] : "Payment";
  const detail = tx.notes ? `${method} - ${tx.notes}` : method;
  return `• ${dateStr} | Paid: -${formatCurrency(tx.amount)} (${detail})`;
}

export function buildStatementMessage(
  statement: CustomerStatementResponse,
  channel: "whatsapp" | "sms" | "email"
): string {
  const { customer, shop, period, openingBalance, periodCredit, periodPaid, closingBalance, transactions } = statement;
  const shopName = shop.shopName || "Anshu Medical Store";
  const periodLabel = formatPeriodText(period.from, period.to);
  const upiLine = shop.upiId && closingBalance > 0 ? `UPI ID: ${shop.upiId}` : "";
  const contactLine = [shop.phone && `Ph: ${shop.phone}`, shop.address]
    .filter(Boolean)
    .join(" | ");

  if (channel === "sms") {
    const parts = [
      `${shopName} - Account Statement`,
      `Customer: ${customer.name}`,
      `Period: ${periodLabel}`,
      `Billed: ${formatCurrency(periodCredit)} | Paid: ${formatCurrency(periodPaid)}`,
      closingBalance > 0
        ? `Balance Due: ${formatCurrency(closingBalance)}`
        : closingBalance < 0
        ? `Advance Credit: ${formatCurrency(Math.abs(closingBalance))}`
        : `Account Settled (₹0.00)`,
      upiLine,
      shop.phone ? `Contact: ${shop.phone}` : "",
      "Thank you!",
    ].filter(Boolean);
    return parts.join("\n");
  }

  const recentTxs = transactions.slice(-10);
  const omittedCount = Math.max(0, transactions.length - recentTxs.length);
  const txBlock =
    recentTxs.length > 0
      ? [
          omittedCount > 0 ? `... (${omittedCount} earlier entries omitted)` : null,
          ...recentTxs.map(formatTxLine),
        ]
          .filter(Boolean)
          .join("\n")
      : "• No transactions in this period.";

  if (channel === "whatsapp") {
    return [
      `*${shopName}*`,
      shop.tagline ? `_${shop.tagline}_` : null,
      contactLine || null,
      "──────────────────",
      `*Customer:* ${customer.name}`,
      customer.phone ? `*Phone:* ${customer.phone}` : null,
      `*Statement Period:* ${periodLabel}`,
      "",
      period.from ? `Opening Balance: ${formatCurrency(openingBalance)}` : null,
      `Total Credit Sales: ${formatCurrency(periodCredit)}`,
      `Total Payments Received: ${formatCurrency(periodPaid)}`,
      closingBalance > 0
        ? `*Net Balance Due: ${formatCurrency(closingBalance)}*`
        : closingBalance < 0
        ? `*Advance Balance: ${formatCurrency(Math.abs(closingBalance))}*`
        : `*Account Status: Fully Settled (₹0.00)*`,
      "",
      "*Recent Transactions:*",
      txBlock,
      "",
      upiLine ? `Please pay via UPI: *${shop.upiId}*` : null,
      closingBalance > 0
        ? "Kindly clear the pending balance at your convenience."
        : "Thank you for your timely payment and trust!",
      `Regards, ${shopName}`,
    ]
      .filter((line) => line !== null && line !== undefined)
      .join("\n");
  }

  // Formal email body
  return [
    `Dear ${customer.name},`,
    "",
    `Please find below your credit account statement from ${shopName}.`,
    "",
    `Statement Period: ${periodLabel}`,
    period.from ? `Opening Balance: ${formatCurrency(openingBalance)}` : null,
    `Total Credit Sales: ${formatCurrency(periodCredit)}`,
    `Total Payments Received: ${formatCurrency(periodPaid)}`,
    closingBalance > 0
      ? `Net Balance Due: ${formatCurrency(closingBalance)}`
      : closingBalance < 0
      ? `Advance Credit Balance: ${formatCurrency(Math.abs(closingBalance))}`
      : `Account Status: Fully Settled (₹0.00)`,
    "",
    "Transaction Summary:",
    txBlock,
    "",
    upiLine ? `For convenient online payment, you can use ${upiLine}.` : null,
    contactLine ? `Shop Details: ${contactLine}` : null,
    shop.dlNumber ? `Drug License No.: ${shop.dlNumber}` : null,
    shop.gstNumber ? `GSTIN: ${shop.gstNumber}` : null,
    "",
    "Please reach out if you have any questions regarding this statement.",
    "",
    "Warm regards,",
    shopName,
  ]
    .filter((line) => line !== null && line !== undefined)
    .join("\n");
}

export function buildQuickReminderMessage(
  customer: CustomerSummary,
  shop: ShopSettingsData,
  channel: "whatsapp" | "sms" | "email"
): string {
  const shopName = shop.shopName || "Anshu Medical Store";
  const balanceText =
    customer.balanceDue > 0
      ? `${formatCurrency(customer.balanceDue)} due`
      : customer.balanceDue < 0
      ? `${formatCurrency(Math.abs(customer.balanceDue))} advance credit`
      : "₹0.00 (settled)";

  if (channel === "sms") {
    return [
      `${shopName}: Hello ${customer.name}, your account balance is ${balanceText}.`,
      shop.upiId && customer.balanceDue > 0 ? `UPI: ${shop.upiId}` : "",
      shop.phone ? `Call: ${shop.phone}` : "",
      "Thank you!",
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (channel === "whatsapp") {
    return [
      `*${shopName}* — Payment Reminder`,
      "",
      `Hello *${customer.name}*,`,
      `Your current account summary:`,
      `• Total Billed: ${formatCurrency(customer.totalCredit)}`,
      `• Total Paid: ${formatCurrency(customer.totalPaid)}`,
      `• *Current Balance: ${balanceText}*`,
      "",
      shop.upiId && customer.balanceDue > 0 ? `Pay easily via UPI: *${shop.upiId}*` : null,
      shop.phone ? `Questions? Call us: ${shop.phone}` : null,
      "",
      "Thank you for choosing us!",
    ]
      .filter((line) => line !== null)
      .join("\n");
  }

  return [
    `Dear ${customer.name},`,
    "",
    `This is a gentle reminder from ${shopName} regarding your credit account.`,
    "",
    `Total Billed: ${formatCurrency(customer.totalCredit)}`,
    `Total Paid: ${formatCurrency(customer.totalPaid)}`,
    `Current Balance: ${balanceText}`,
    "",
    shop.upiId && customer.balanceDue > 0 ? `UPI ID for payment: ${shop.upiId}` : null,
    shop.phone ? `Phone: ${shop.phone}` : null,
    "",
    "Regards,",
    shopName,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function buildShareUrls(params: {
  phone?: string | null;
  email?: string | null;
  subject: string;
  whatsappText: string;
  smsText: string;
  emailText: string;
}) {
  const waPhone = normalizePhoneForWhatsApp(params.phone);
  const smsPhone = normalizePhoneForSms(params.phone);
  const cleanEmail = (params.email ?? "").trim();

  const whatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(params.whatsappText)}`
    : `https://wa.me/?text=${encodeURIComponent(params.whatsappText)}`;

  const smsUrl = smsPhone
    ? `sms:${smsPhone}?body=${encodeURIComponent(params.smsText)}`
    : `sms:?body=${encodeURIComponent(params.smsText)}`;

  const emailUrl = `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(
    params.subject
  )}&body=${encodeURIComponent(params.emailText)}`;

  return { whatsappUrl, smsUrl, emailUrl };
}
