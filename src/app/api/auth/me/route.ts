import { getSessionUser } from "@/lib/auth";
import { handleApiError, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return jsonNoStore({ user: null }, { status: 401 });
    }
    return jsonNoStore({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
