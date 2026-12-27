import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DatabaseNotConfiguredError } from "@/db";
import { UnauthorizedError } from "@/lib/auth";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
} as const;

export function jsonNoStore<T>(data: T, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  for (const [k, v] of Object.entries(NO_STORE_HEADERS)) {
    headers.set(k, v);
  }
  return NextResponse.json(data, {
    ...init,
    headers,
  });
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function extractPgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const obj = current as { code?: unknown; cause?: unknown };
    if (typeof obj.code === "string" && obj.code.length > 0) {
      return obj.code;
    }
    current = obj.cause;
  }
  return undefined;
}

export function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const causeMsg =
      error.cause instanceof Error ? ` (${error.cause.message})` : "";
    return `${error.message}${causeMsg}`;
  }
  return String(error ?? "");
}

export function isSchemaError(error: unknown): boolean {
  const code = extractPgErrorCode(error);
  return code === "42P01" || code === "42703";
}

export function isConnectionError(error: unknown): boolean {
  const code = extractPgErrorCode(error);
  if (
    code &&
    ["ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT", "ECONNRESET", "28P01", "28000", "08006", "08001"].includes(
      code
    )
  ) {
    return true;
  }
  const msg = extractErrorMessage(error).toLowerCase();
  return (
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("timeout") ||
    msg.includes("econnrefused") ||
    msg.includes("enotfound") ||
    msg.includes("password authentication failed") ||
    msg.includes("read-only")
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return jsonNoStore(
      { error: "Please sign in to continue.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  if (error instanceof DatabaseNotConfiguredError) {
    return jsonNoStore(
      {
        error: error.message,
        code: "DB_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  if (error instanceof ZodError) {
    const first = error.issues[0];
    return jsonNoStore(
      {
        error: first?.message ?? "Validation failed",
        code: "VALIDATION_ERROR",
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  const pgCode = extractPgErrorCode(error);
  if (pgCode === "23505") {
    return jsonNoStore(
      { error: "A record with this value already exists.", code: "DUPLICATE" },
      { status: 409 }
    );
  }
  if (pgCode === "22P02") {
    return jsonNoStore(
      { error: "Invalid identifier or value format.", code: "INVALID_INPUT" },
      { status: 400 }
    );
  }
  if (pgCode === "23503") {
    return jsonNoStore(
      { error: "Referenced record does not exist.", code: "FOREIGN_KEY_ERROR" },
      { status: 400 }
    );
  }
  if (pgCode === "42P01" || pgCode === "42703") {
    console.error("[API Schema Error]", error);
    return jsonNoStore(
      {
        error: "Database schema is out of date. Run `npm run db:push` and restart.",
        code: "SCHEMA_MISMATCH",
      },
      { status: 503 }
    );
  }
  if (pgCode === "25006") {
    console.error("[API Read-Only DB Error]", error);
    return jsonNoStore(
      {
        error: "Database is currently in read-only mode. Writes are blocked.",
        code: "DB_READ_ONLY",
      },
      { status: 503 }
    );
  }
  if (isConnectionError(error)) {
    console.error("[API DB Connection Error]", error);
    return jsonNoStore(
      {
        error: "Unable to reach NeonDB right now. Check your network and DATABASE_URL.",
        code: "DB_CONNECTION_ERROR",
      },
      { status: 503 }
    );
  }

  console.error("[API Error]", error);
  return jsonNoStore(
    {
      error: "An unexpected server error occurred. Check the server terminal logs.",
      code: "INTERNAL_ERROR",
    },
    { status: 500 }
  );
}
