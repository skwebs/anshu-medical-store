import { destroyCurrentSession } from "@/lib/auth";
import { handleApiError, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await destroyCurrentSession(request);
    return jsonNoStore({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
