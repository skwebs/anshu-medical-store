export type TransactionType = "CREDIT_SALE" | "PAYMENT";
export type PaymentMethod = "CASH" | "UPI" | "CARD" | "BANK_TRANSFER" | "OTHER";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface ShopSettingsData {
  id: string;
  shopName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  gstNumber: string;
  dlNumber: string;
  upiId: string;
  updatedAt?: string;
}

export interface CustomerSummary {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  creditLimit: number | null;
  isArchived: boolean;
  archivedAt: string | null;
  archivedReason: string | null;
  createdAt: string;
  updatedAt: string;
  totalCredit: number;
  totalPaid: number;
  balanceDue: number;
  transactionCount: number;
  lastTransactionDate: string | null;
  lastCreditDate: string | null;
  lastPaymentDate: string | null;
  isOverLimit: boolean;
}

export interface SaleItemDTO {
  id?: string;
  medicineName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface LedgerTransactionDTO {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  customerIsArchived?: boolean;
  type: TransactionType;
  amount: number;
  transactionDate: string;
  invoiceNumber: string | null;
  paymentMethod: PaymentMethod | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: SaleItemDTO[];
  runningBalance?: number;
}

export interface CustomerStatementResponse {
  customer: CustomerSummary;
  shop: ShopSettingsData;
  period: {
    from: string | null;
    to: string | null;
  };
  openingBalance: number;
  periodCredit: number;
  periodPaid: number;
  closingBalance: number;
  transactions: LedgerTransactionDTO[];
}

export interface DashboardSummaryResponse {
  shop: ShopSettingsData;
  kpis: {
    totalOutstanding: number;
    totalCustomers: number;
    activeCustomers: number;
    archivedCustomers: number;
    customersWithDue: number;
    creditThisPeriod: number;
    collectedThisPeriod: number;
    netChangeThisPeriod: number;
    creditToday: number;
    collectedToday: number;
    overLimitCount: number;
    collectionRate: number;
  };
  chartData: {
    date: string;
    label: string;
    credit: number;
    payment: number;
  }[];
  topDebtors: CustomerSummary[];
  recentTransactions: LedgerTransactionDTO[];
}

export interface CustomerFilters {
  search?: string;
  status?: "all" | "due" | "settled" | "over_limit" | "advance";
  archive?: "active" | "archived" | "all";
  minDue?: string;
  maxDue?: string;
  sort?: "highest_due" | "lowest_due" | "recent" | "name_asc" | "newest";
}

export interface TransactionFilters {
  search?: string;
  type?: "all" | "CREDIT_SALE" | "PAYMENT";
  customerId?: string;
  from?: string;
  to?: string;
  paymentMethod?: "all" | PaymentMethod;
  limit?: number;
}
