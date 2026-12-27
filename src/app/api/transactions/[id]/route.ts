import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { creditSaleItems, ledgerTransactions } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { updateTransactionSchema } from "@/lib/validators";
import { handleApiError, isValidUuid } from "@/lib/api-helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid transaction ID" }, { status: 400 });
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
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const hasItems = existing.type === "CREDIT_SALE" && parsed.items !== undefined;
    const items = hasItems ? parsed.items ?? [] : [];
    const itemsTotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);

    const nextAmount =
      hasItems && items.length > 0 && itemsTotal > 0
        ? itemsTotal
        : parsed.amount !== undefined
        ? parsed.amount
        : Number(existing.amount);

    const [updated] = await db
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

    if (hasItems) {
      await db.delete(creditSaleItems).where(eq(creditSaleItems.transactionId, id));
      if (items.length > 0) {
        await db.insert(creditSaleItems).values(
          items.map((item) => ({
            transactionId: id,
            medicineName: item.medicineName,
            quantity: item.quantity.toFixed(2),
            unitPrice: item.unitPrice.toFixed(2),
            lineTotal: (item.quantity * item.unitPrice).toFixed(2),
          }))
        );
      }
    }

    return NextResponse.json({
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
      return NextResponse.json({ error: "Invalid transaction ID" }, { status: 400 });
    }

    const db = getDb();
    const [deleted] = await db
      .delete(ledgerTransactions)
      .where(eq(ledgerTransactions.id, id))
      .returning({ id: ledgerTransactions.id });

    if (!deleted) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    return handleApiError(error);
  }
}
