import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { fetchDashboardSummary } from "@/lib/ledger-queries";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(request: Request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(request.url);
    const periodParam = Number(searchParams.get("period") ?? "30");
    const data = await fetchDashboardSummary(periodParam);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
