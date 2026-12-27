import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { fetchCustomerStatement } from "@/lib/ledger-queries";
import { handleApiError, isValidUuid } from "@/lib/api-helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const rawFrom = searchParams.get("from");
    const rawTo = searchParams.get("to");
    const from = rawFrom && DATE_RE.test(rawFrom) ? rawFrom : null;
    const to = rawTo && DATE_RE.test(rawTo) ? rawTo : null;

    const statement = await fetchCustomerStatement(id, from, to);
    if (!statement) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    return NextResponse.json(statement);
  } catch (error) {
    return handleApiError(error);
  }
}
