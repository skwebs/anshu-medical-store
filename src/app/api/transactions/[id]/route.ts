import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { creditSaleItems, ledgerTransactions } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { updateTransactionSchema } from "@/lib/validators";
import { handleApiError, isValidUuid, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonNoStore({ error: "Invalid transaction ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateTransactionSchema.parse(body);

    const db = getDb();
    const [existing] = await db
      .select()
      .from(ledgerTransactions)
      .where(eq(ledgerTransactions.id, id))
      .limit(1);

    if (!existing) {
      return jsonNoStore({ error: "Transaction not found" }, { status: 404 });
    }

    const replaceItems = existing.type === "CREDIT_SALE" && parsed.items !== undefined;
    const items = replaceItems ? parsed.items ?? [] : [];
    const itemsTotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);

    if (replaceItems && items.length > 0 && itemsTotal <= 0) {
      return jsonNoStore(
        { error: "Itemized bill total must be greater than ₹0." },
        { status: 400 }
      );
    }

    const nextAmount =
      replaceItems && items.length > 0
        ? itemsTotal
        : parsed.amount !== undefined
        ? parsed.amount
        : Number(existing.amount);

    if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
      return jsonNoStore(
        { error: "Transaction amount must be greater than ₹0." },
        { status: 400 }
      );
    }

    const updateTxQuery = db
      .update(ledgerTransactions)
      .set({
        amount: (Math.round(nextAmount * 100) / 100).toFixed(2),
        transactionDate: parsed.transactionDate ?? existing.transactionDate,
        invoiceNumber:
          existing.type === "CREDIT_SALE"
            ? parsed.invoiceNumber !== undefined
              ? parsed.invoiceNumber
              : existing.invoiceNumber
            : null,
        paymentMethod:
          existing.type === "PAYMENT"
            ? parsed.paymentMethod ?? existing.paymentMethod
            : null,
        notes: parsed.notes !== undefined ? parsed.notes : existing.notes,
        updatedAt: new Date(),
      })
      .where(eq(ledgerTransactions.id, id))
      .returning();

    let updated;
    if (replaceItems) {
      const deleteItemsQuery = db
        .delete(creditSaleItems)
        .where(eq(creditSaleItems.transactionId, id));

      if (items.length > 0) {
        const insertItemsQuery = db.insert(creditSaleItems).values(
          items.map((item) => ({
            transactionId: id,
            medicineName: item.medicineName,
            quantity: item.quantity.toFixed(2),
            unitPrice: item.unitPrice.toFixed(2),
            lineTotal: (item.quantity * item.unitPrice).toFixed(2),
          }))
        );
        const [txRows] = await db.batch([
          updateTxQuery,
          deleteItemsQuery,
          insertItemsQuery,
        ]);
        updated = txRows[0];
      } else if (parsed.amount !== undefined) {
        // Explicit switch to lump-sum credit bill (amount provided)
        const [txRows] = await db.batch([updateTxQuery, deleteItemsQuery]);
        updated = txRows[0];
      } else {
        // Preserve existing itemized rows if caller sent items: [] without a replacement amount
        const txRows = await updateTxQuery;
        updated = txRows[0];
      }
    } else {
      const txRows = await updateTxQuery;
      updated = txRows[0];
    }

    if (!updated) {
      return jsonNoStore({ error: "Transaction not found" }, { status: 404 });
    }

    return jsonNoStore({
      transaction: {
        ...updated,
        amount: Number(updated.amount),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonNoStore({ error: "Invalid transaction ID" }, { status: 400 });
    }

    const db = getDb();
    const [deleted] = await db
      .delete(ledgerTransactions)
      .where(eq(ledgerTransactions.id, id))
      .returning({ id: ledgerTransactions.id });

    if (!deleted) {
      return jsonNoStore({ error: "Transaction not found" }, { status: 404 });
    }

    return jsonNoStore({ ok: true, id: deleted.id });
  } catch (error) {
    return handleApiError(error);
  }
}
