import { requireAuth } from "@/lib/auth";
import { fetchDashboardSummary } from "@/lib/ledger-queries";
import { handleApiError, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(request.url);
    const periodParam = Number(searchParams.get("period") ?? "30");
    const data = await fetchDashboardSummary(periodParam);
    return jsonNoStore(data);
  } catch (error) {
    return handleApiError(error);
  }
}
