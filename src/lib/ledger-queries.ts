import { asc, desc, eq, gte, inArray, lte, and, sql, lt } from "drizzle-orm";
import { subDays, format, startOfDay } from "date-fns";
import { getDb } from "@/db";
import {
  customers,
  ledgerTransactions,
  creditSaleItems,
  shopSettings,
} from "@/db/schema";
import { DEFAULT_SHOP_SETTINGS } from "@/lib/validators";
import { toNumber } from "@/lib/utils";
import type {
  CustomerFilters,
  CustomerStatementResponse,
  CustomerSummary,
  DashboardSummaryResponse,
  LedgerTransactionDTO,
  SaleItemDTO,
  ShopSettingsData,
  TransactionFilters,
} from "@/lib/types";

export async function getShopSettings(): Promise<ShopSettingsData> {
  const db = getDb();
  const rows = await db
    .select()
    .from(shopSettings)
    .where(eq(shopSettings.id, "default"))
    .limit(1);

  if (rows.length === 0) {
    return { ...DEFAULT_SHOP_SETTINGS };
  }

  const row = rows[0];
  return {
    id: row.id,
    shopName: row.shopName,
    tagline: row.tagline ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    gstNumber: row.gstNumber ?? "",
    dlNumber: row.dlNumber ?? "",
    upiId: row.upiId ?? "",
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function fetchCustomerSummaries(
  filters: CustomerFilters = {}
): Promise<CustomerSummary[]> {
  const db = getDb();

  const [allCustomers, aggregates] = await Promise.all([
    db.select().from(customers).orderBy(asc(customers.name)),
    db
      .select({
        customerId: ledgerTransactions.customerId,
        totalCredit: sql<string>`COALESCE(SUM(CASE WHEN ${ledgerTransactions.type} = 'CREDIT_SALE' THEN ${ledgerTransactions.amount} ELSE 0 END), 0)`,
        totalPaid: sql<string>`COALESCE(SUM(CASE WHEN ${ledgerTransactions.type} = 'PAYMENT' THEN ${ledgerTransactions.amount} ELSE 0 END), 0)`,
        txCount: sql<string>`COUNT(*)`,
        lastTxDate: sql<string | null>`MAX(${ledgerTransactions.transactionDate})`,
        lastCreditDate: sql<string | null>`MAX(CASE WHEN ${ledgerTransactions.type} = 'CREDIT_SALE' THEN ${ledgerTransactions.transactionDate} ELSE NULL END)`,
        lastPaymentDate: sql<string | null>`MAX(CASE WHEN ${ledgerTransactions.type} = 'PAYMENT' THEN ${ledgerTransactions.transactionDate} ELSE NULL END)`,
      })
      .from(ledgerTransactions)
      .groupBy(ledgerTransactions.customerId),
  ]);

  const aggMap = new Map(aggregates.map((row) => [row.customerId, row]));

  let summaries: CustomerSummary[] = allCustomers.map((c) => {
    const agg = aggMap.get(c.id);
    const totalCredit = toNumber(agg?.totalCredit);
    const totalPaid = toNumber(agg?.totalPaid);
    const balanceDue = Math.round((totalCredit - totalPaid) * 100) / 100;
    const creditLimit = c.creditLimit !== null ? toNumber(c.creditLimit) : null;
    const isOverLimit = creditLimit !== null && creditLimit > 0 && balanceDue > creditLimit;

    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      notes: c.notes,
      creditLimit,
      isArchived: Boolean(c.isArchived),
      archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
      archivedReason: c.archivedReason ?? null,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      totalCredit,
      totalPaid,
      balanceDue,
      transactionCount: Number(agg?.txCount ?? 0),
      lastTransactionDate: agg?.lastTxDate ?? null,
      lastCreditDate: agg?.lastCreditDate ?? null,
      lastPaymentDate: agg?.lastPaymentDate ?? null,
      isOverLimit,
    };
  });

  // Archive filter ("all" returns both active and archived)
  if (filters.archive === "active") {
    summaries = summaries.filter((c) => !c.isArchived);
  } else if (filters.archive === "archived") {
    summaries = summaries.filter((c) => c.isArchived);
  }

  // Search filter
  const search = filters.search?.trim().toLowerCase();
  if (search) {
    summaries = summaries.filter((c) => {
      return (
        c.name.toLowerCase().includes(search) ||
        (c.phone?.toLowerCase().includes(search) ?? false) ||
        (c.email?.toLowerCase().includes(search) ?? false) ||
        (c.address?.toLowerCase().includes(search) ?? false) ||
        (c.notes?.toLowerCase().includes(search) ?? false)
      );
    });
  }

  // Balance status filter
  switch (filters.status) {
    case "due":
      summaries = summaries.filter((c) => c.balanceDue > 0);
      break;
    case "settled":
      summaries = summaries.filter((c) => Math.abs(c.balanceDue) < 0.01);
      break;
    case "over_limit":
      summaries = summaries.filter((c) => c.isOverLimit);
      break;
    case "advance":
      summaries = summaries.filter((c) => c.balanceDue < -0.009);
      break;
    default:
      break;
  }

  // Min/Max due amount filter
  const minDue = filters.minDue !== undefined && filters.minDue !== "" ? Number(filters.minDue) : NaN;
  const maxDue = filters.maxDue !== undefined && filters.maxDue !== "" ? Number(filters.maxDue) : NaN;
  if (Number.isFinite(minDue)) {
    summaries = summaries.filter((c) => c.balanceDue >= minDue);
  }
  if (Number.isFinite(maxDue)) {
    summaries = summaries.filter((c) => c.balanceDue <= maxDue);
  }

  // Sorting
  const sort = filters.sort ?? "highest_due";
  summaries.sort((a, b) => {
    switch (sort) {
      case "lowest_due":
        return a.balanceDue - b.balanceDue || a.name.localeCompare(b.name);
      case "name_asc":
        return a.name.localeCompare(b.name);
      case "newest":
        return b.createdAt.localeCompare(a.createdAt);
      case "recent": {
        const dateA = a.lastTransactionDate ?? "";
        const dateB = b.lastTransactionDate ?? "";
        return dateB.localeCompare(dateA) || a.name.localeCompare(b.name);
      }
      case "highest_due":
      default:
        return b.balanceDue - a.balanceDue || a.name.localeCompare(b.name);
    }
  });

  return summaries;
}

export async function fetchCustomerById(id: string): Promise<CustomerSummary | null> {
  const db = getDb();
  const [customerRows, aggRows] = await Promise.all([
    db.select().from(customers).where(eq(customers.id, id)).limit(1),
    db
      .select({
        totalCredit: sql<string>`COALESCE(SUM(CASE WHEN ${ledgerTransactions.type} = 'CREDIT_SALE' THEN ${ledgerTransactions.amount} ELSE 0 END), 0)`,
        totalPaid: sql<string>`COALESCE(SUM(CASE WHEN ${ledgerTransactions.type} = 'PAYMENT' THEN ${ledgerTransactions.amount} ELSE 0 END), 0)`,
        txCount: sql<string>`COUNT(*)`,
        lastTxDate: sql<string | null>`MAX(${ledgerTransactions.transactionDate})`,
        lastCreditDate: sql<string | null>`MAX(CASE WHEN ${ledgerTransactions.type} = 'CREDIT_SALE' THEN ${ledgerTransactions.transactionDate} ELSE NULL END)`,
        lastPaymentDate: sql<string | null>`MAX(CASE WHEN ${ledgerTransactions.type} = 'PAYMENT' THEN ${ledgerTransactions.transactionDate} ELSE NULL END)`,
      })
      .from(ledgerTransactions)
      .where(eq(ledgerTransactions.customerId, id)),
  ]);

  const c = customerRows[0];
  if (!c) return null;

  const agg = aggRows[0];
  const totalCredit = toNumber(agg?.totalCredit);
  const totalPaid = toNumber(agg?.totalPaid);
  const balanceDue = Math.round((totalCredit - totalPaid) * 100) / 100;
  const creditLimit = c.creditLimit !== null ? toNumber(c.creditLimit) : null;

  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    address: c.address,
    notes: c.notes,
    creditLimit,
    isArchived: Boolean(c.isArchived),
    archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
    archivedReason: c.archivedReason ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    totalCredit,
    totalPaid,
    balanceDue,
    transactionCount: Number(agg?.txCount ?? 0),
    lastTransactionDate: agg?.lastTxDate ?? null,
    lastCreditDate: agg?.lastCreditDate ?? null,
    lastPaymentDate: agg?.lastPaymentDate ?? null,
    isOverLimit: creditLimit !== null && creditLimit > 0 && balanceDue > creditLimit,
  };
}

async function attachSaleItems(txIds: string[]): Promise<Map<string, SaleItemDTO[]>> {
  const map = new Map<string, SaleItemDTO[]>();
  if (txIds.length === 0) return map;

  const db = getDb();
  const rows = await db
    .select()
    .from(creditSaleItems)
    .where(inArray(creditSaleItems.transactionId, txIds));

  for (const row of rows) {
    const existing = map.get(row.transactionId) ?? [];
    existing.push({
      id: row.id,
      medicineName: row.medicineName,
      quantity: toNumber(row.quantity),
      unitPrice: toNumber(row.unitPrice),
      lineTotal: toNumber(row.lineTotal),
    });
    map.set(row.transactionId, existing);
  }
  return map;
}

export async function fetchTransactions(
  filters: TransactionFilters = {}
): Promise<LedgerTransactionDTO[]> {
  const db = getDb();
  const conditions = [];

  if (filters.customerId) {
    conditions.push(eq(ledgerTransactions.customerId, filters.customerId));
  }
  if (filters.type && filters.type !== "all") {
    conditions.push(eq(ledgerTransactions.type, filters.type));
  }
  if (filters.paymentMethod && filters.paymentMethod !== "all") {
    conditions.push(eq(ledgerTransactions.paymentMethod, filters.paymentMethod));
  }
  if (filters.from) {
    conditions.push(gte(ledgerTransactions.transactionDate, filters.from));
  }
  if (filters.to) {
    conditions.push(lte(ledgerTransactions.transactionDate, filters.to));
  }

  const rows = await db
    .select({
      tx: ledgerTransactions,
      customerName: customers.name,
      customerPhone: customers.phone,
      customerEmail: customers.email,
      customerIsArchived: customers.isArchived,
    })
    .from(ledgerTransactions)
    .innerJoin(customers, eq(ledgerTransactions.customerId, customers.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(ledgerTransactions.transactionDate), desc(ledgerTransactions.createdAt))
    .limit(filters.limit ?? 500);

  const itemsMap = await attachSaleItems(rows.map((r) => r.tx.id));

  let result: LedgerTransactionDTO[] = rows.map((r) => ({
    id: r.tx.id,
    customerId: r.tx.customerId,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    customerEmail: r.customerEmail,
    customerIsArchived: Boolean(r.customerIsArchived),
    type: r.tx.type,
    amount: toNumber(r.tx.amount),
    transactionDate: r.tx.transactionDate,
    invoiceNumber: r.tx.invoiceNumber,
    paymentMethod: r.tx.paymentMethod,
    notes: r.tx.notes,
    createdAt: r.tx.createdAt.toISOString(),
    updatedAt: r.tx.updatedAt.toISOString(),
    items: itemsMap.get(r.tx.id) ?? [],
  }));

  const search = filters.search?.trim().toLowerCase();
  if (search) {
    result = result.filter((tx) => {
      const itemText = tx.items.map((i) => i.medicineName.toLowerCase()).join(" ");
      return (
        tx.customerName.toLowerCase().includes(search) ||
        (tx.customerPhone?.toLowerCase().includes(search) ?? false) ||
        (tx.invoiceNumber?.toLowerCase().includes(search) ?? false) ||
        (tx.notes?.toLowerCase().includes(search) ?? false) ||
        itemText.includes(search)
      );
    });
  }

  return result;
}

export async function fetchCustomerStatement(
  customerId: string,
  from?: string | null,
  to?: string | null
): Promise<CustomerStatementResponse | null> {
  const [customer, shop] = await Promise.all([
    fetchCustomerById(customerId),
    getShopSettings(),
  ]);

  if (!customer) return null;

  const db = getDb();

  // Compute opening balance for transactions strictly before `from`
  let openingBalance = 0;
  if (from) {
    const [openingRow] = await db
      .select({
        credit: sql<string>`COALESCE(SUM(CASE WHEN ${ledgerTransactions.type} = 'CREDIT_SALE' THEN ${ledgerTransactions.amount} ELSE 0 END), 0)`,
        paid: sql<string>`COALESCE(SUM(CASE WHEN ${ledgerTransactions.type} = 'PAYMENT' THEN ${ledgerTransactions.amount} ELSE 0 END), 0)`,
      })
      .from(ledgerTransactions)
      .where(
        and(
          eq(ledgerTransactions.customerId, customerId),
          lt(ledgerTransactions.transactionDate, from)
        )
      );
    openingBalance = Math.round((toNumber(openingRow?.credit) - toNumber(openingRow?.paid)) * 100) / 100;
  }

  const conditions = [eq(ledgerTransactions.customerId, customerId)];
  if (from) conditions.push(gte(ledgerTransactions.transactionDate, from));
  if (to) conditions.push(lte(ledgerTransactions.transactionDate, to));

  const rows = await db
    .select()
    .from(ledgerTransactions)
    .where(and(...conditions))
    .orderBy(asc(ledgerTransactions.transactionDate), asc(ledgerTransactions.createdAt));

  const itemsMap = await attachSaleItems(rows.map((r) => r.id));

  let running = openingBalance;
  let periodCredit = 0;
  let periodPaid = 0;

  const transactions: LedgerTransactionDTO[] = rows.map((tx) => {
    const amount = toNumber(tx.amount);
    if (tx.type === "CREDIT_SALE") {
      running += amount;
      periodCredit += amount;
    } else {
      running -= amount;
      periodPaid += amount;
    }
    running = Math.round(running * 100) / 100;

    return {
      id: tx.id,
      customerId: tx.customerId,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerEmail: customer.email,
      customerIsArchived: customer.isArchived,
      type: tx.type,
      amount,
      transactionDate: tx.transactionDate,
      invoiceNumber: tx.invoiceNumber,
      paymentMethod: tx.paymentMethod,
      notes: tx.notes,
      createdAt: tx.createdAt.toISOString(),
      updatedAt: tx.updatedAt.toISOString(),
      items: itemsMap.get(tx.id) ?? [],
      runningBalance: running,
    };
  });

  return {
    customer,
    shop,
    period: { from: from ?? null, to: to ?? null },
    openingBalance,
    periodCredit: Math.round(periodCredit * 100) / 100,
    periodPaid: Math.round(periodPaid * 100) / 100,
    closingBalance: running,
    transactions,
  };
}

export async function fetchDashboardSummary(periodDays = 30): Promise<DashboardSummaryResponse> {
  const safeDays = [7, 14, 30, 90].includes(periodDays) ? periodDays : 30;
  const today = startOfDay(new Date());
  const todayStr = format(today, "yyyy-MM-dd");
  const startStr = format(subDays(today, safeDays - 1), "yyyy-MM-dd");

  // Always include archived customers so pending dues remain counted in Total Outstanding Due
  const [shop, customerSummaries, periodTxs, recentTxs] = await Promise.all([
    getShopSettings(),
    fetchCustomerSummaries({ sort: "highest_due", archive: "all" }),
    fetchTransactions({ from: startStr, to: todayStr, limit: 2000 }),
    fetchTransactions({ limit: 8 }),
  ]);

  const totalOutstanding = Math.round(
    customerSummaries.reduce((sum, c) => sum + (c.balanceDue > 0 ? c.balanceDue : 0), 0) * 100
  ) / 100;
  const archivedCustomers = customerSummaries.filter((c) => c.isArchived).length;
  const activeCustomers = customerSummaries.length - archivedCustomers;
  const customersWithDue = customerSummaries.filter((c) => c.balanceDue > 0).length;
  const overLimitCount = customerSummaries.filter((c) => c.isOverLimit).length;

  let creditThisPeriod = 0;
  let collectedThisPeriod = 0;
  let creditToday = 0;
  let collectedToday = 0;

  const dailyBuckets = new Map<string, { credit: number; payment: number }>();
  const chartDays = safeDays <= 14 ? safeDays : safeDays === 30 ? 14 : 12;

  if (safeDays <= 30) {
    for (let i = chartDays - 1; i >= 0; i--) {
      const key = format(subDays(today, i), "yyyy-MM-dd");
      dailyBuckets.set(key, { credit: 0, payment: 0 });
    }
  } else {
    // 90-day view grouped by week buckets
    for (let i = 11; i >= 0; i--) {
      const key = format(subDays(today, i * 7), "yyyy-MM-dd");
      dailyBuckets.set(key, { credit: 0, payment: 0 });
    }
  }

  for (const tx of periodTxs) {
    if (tx.type === "CREDIT_SALE") {
      creditThisPeriod += tx.amount;
      if (tx.transactionDate === todayStr) creditToday += tx.amount;
    } else {
      collectedThisPeriod += tx.amount;
      if (tx.transactionDate === todayStr) collectedToday += tx.amount;
    }

    if (safeDays <= 30) {
      const bucket = dailyBuckets.get(tx.transactionDate);
      if (bucket) {
        if (tx.type === "CREDIT_SALE") bucket.credit += tx.amount;
        else bucket.payment += tx.amount;
      }
    } else {
      // Find closest bucket <= tx date
      const keys = Array.from(dailyBuckets.keys()).sort();
      let matched = keys[0];
      for (const k of keys) {
        if (k <= tx.transactionDate) matched = k;
      }
      const bucket = dailyBuckets.get(matched);
      if (bucket) {
        if (tx.type === "CREDIT_SALE") bucket.credit += tx.amount;
        else bucket.payment += tx.amount;
      }
    }
  }

  const chartData = Array.from(dailyBuckets.entries()).map(([dateKey, vals]) => ({
    date: dateKey,
    label: format(new Date(`${dateKey}T00:00:00`), "dd MMM"),
    credit: Math.round(vals.credit * 100) / 100,
    payment: Math.round(vals.payment * 100) / 100,
  }));

  const collectionRate =
    creditThisPeriod > 0
      ? Math.min(100, Math.round((collectedThisPeriod / creditThisPeriod) * 100))
      : collectedThisPeriod > 0
      ? 100
      : 0;

  return {
    shop,
    kpis: {
      totalOutstanding,
      totalCustomers: customerSummaries.length,
      activeCustomers,
      archivedCustomers,
      customersWithDue,
      creditThisPeriod: Math.round(creditThisPeriod * 100) / 100,
      collectedThisPeriod: Math.round(collectedThisPeriod * 100) / 100,
      netChangeThisPeriod: Math.round((creditThisPeriod - collectedThisPeriod) * 100) / 100,
      creditToday: Math.round(creditToday * 100) / 100,
      collectedToday: Math.round(collectedToday * 100) / 100,
      overLimitCount,
      collectionRate,
    },
    chartData,
    topDebtors: customerSummaries.filter((c) => c.balanceDue > 0).slice(0, 6),
    recentTransactions: recentTxs,
  };
}
