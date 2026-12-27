import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DatabaseNotConfiguredError } from "@/db";
import { UnauthorizedError } from "@/lib/auth";

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function handleApiError(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json(
      { error: "Please sign in to continue.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  if (error instanceof DatabaseNotConfiguredError) {
    return NextResponse.json(
      {
        error: error.message,
        code: "DB_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      {
        error: first?.message ?? "Validation failed",
        code: "VALIDATION_ERROR",
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  // Handle Postgres unique violation
  const pgCode =
    (error as { code?: string; cause?: { code?: string } })?.code ??
    (error as { cause?: { code?: string } })?.cause?.code;
  if (pgCode === "23505") {
    return NextResponse.json(
      { error: "A record with this value already exists.", code: "DUPLICATE" },
      { status: 409 }
    );
  }
  if (pgCode === "22P02") {
    return NextResponse.json(
      { error: "Invalid identifier format.", code: "INVALID_INPUT" },
      { status: 400 }
    );
  }

  console.error("[API Error]", error);
  return NextResponse.json(
    { error: "An unexpected server error occurred.", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
