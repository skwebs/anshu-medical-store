import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { creditSaleItems, customers, ledgerTransactions } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { fetchTransactions } from "@/lib/ledger-queries";
import { createTransactionSchema } from "@/lib/validators";
import { handleApiError, isValidUuid, jsonNoStore } from "@/lib/api-helpers";
import type { TransactionFilters } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(request.url);
    const customerIdParam = searchParams.get("customerId");
    const rawLimit = Number(searchParams.get("limit") ?? "300");

    const filters: TransactionFilters = {
      search: searchParams.get("search") ?? undefined,
      type: (searchParams.get("type") as TransactionFilters["type"]) ?? "all",
      customerId: customerIdParam && isValidUuid(customerIdParam) ? customerIdParam : undefined,
      from: searchParams.get("from") || undefined,
      to: searchParams.get("to") || undefined,
      paymentMethod:
        (searchParams.get("paymentMethod") as TransactionFilters["paymentMethod"]) ?? "all",
      limit: Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 1000) : 300,
    };

    const transactions = await fetchTransactions(filters);
    return jsonNoStore({ transactions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await requireAuth();
    const body = await request.json();
    const parsed = createTransactionSchema.parse(body);

    const db = getDb();

    // Ensure customer exists
    const [customer] = await db
      .select({
        id: customers.id,
        name: customers.name,
        isArchived: customers.isArchived,
      })
      .from(customers)
      .where(eq(customers.id, parsed.customerId))
      .limit(1);

    if (!customer) {
      return jsonNoStore({ error: "Customer not found" }, { status: 404 });
    }

    if (parsed.type === "CREDIT_SALE" && customer.isArchived) {
      return jsonNoStore(
        {
          error: `${customer.name} is archived. Restore this customer before recording a new credit sale. Payments can still be accepted.`,
          code: "CUSTOMER_ARCHIVED",
        },
        { status: 409 }
      );
    }

    const items = parsed.type === "CREDIT_SALE" ? parsed.items ?? [] : [];
    const computedItemsTotal = items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    const finalAmount =
      parsed.type === "CREDIT_SALE" && items.length > 0 && computedItemsTotal > 0
        ? Math.round(computedItemsTotal * 100) / 100
        : Math.round((parsed.amount ?? 0) * 100) / 100;

    if (finalAmount <= 0) {
      return jsonNoStore(
        { error: "Transaction amount must be greater than ₹0" },
        { status: 400 }
      );
    }

    const txId = crypto.randomUUID();
    const insertTxQuery = db
      .insert(ledgerTransactions)
      .values({
        id: txId,
        customerId: parsed.customerId,
        type: parsed.type,
        amount: finalAmount.toFixed(2),
        transactionDate: parsed.transactionDate,
        invoiceNumber: parsed.type === "CREDIT_SALE" ? parsed.invoiceNumber : null,
        paymentMethod: parsed.type === "PAYMENT" ? parsed.paymentMethod ?? "CASH" : null,
        notes: parsed.notes,
        createdBy: authUser.id,
      })
      .returning();

    let createdTx;
    let savedItems: {
      id: string;
      medicineName: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }[] = [];

    if (items.length > 0) {
      const insertItemsQuery = db
        .insert(creditSaleItems)
        .values(
          items.map((item) => ({
            transactionId: txId,
            medicineName: item.medicineName,
            quantity: item.quantity.toFixed(2),
            unitPrice: item.unitPrice.toFixed(2),
            lineTotal: (item.quantity * item.unitPrice).toFixed(2),
          }))
        )
        .returning();

      const [txRows, itemRows] = await db.batch([insertTxQuery, insertItemsQuery]);
      createdTx = txRows[0];
      savedItems = itemRows.map((i) => ({
        id: i.id,
        medicineName: i.medicineName,
        quantity: Number(i.quantity),
        unitPrice: Number(i.unitPrice),
        lineTotal: Number(i.lineTotal),
      }));
    } else {
      const txRows = await insertTxQuery;
      createdTx = txRows[0];
    }

    if (!createdTx) {
      return jsonNoStore(
        { error: "Transaction could not be saved.", code: "WRITE_FAILED" },
        { status: 500 }
      );
    }

    return jsonNoStore(
      {
        transaction: {
          ...createdTx,
          amount: Number(createdTx.amount),
          customerName: customer.name,
          items: savedItems,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
