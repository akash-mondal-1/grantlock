import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { TrustlessWorkError } from "@/lib/trustless-work/errors";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(
  code: string,
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    { ok: false, error: { code, message, ...(details ? { details } : {}) } },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError(
      "VALIDATION_ERROR",
      error.issues[0]?.message || "Request validation failed.",
      400,
      error.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    );
  }

  if (error instanceof TrustlessWorkError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  if (error instanceof AuthGateError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  return jsonError(
    "INTERNAL_ERROR",
    error instanceof Error ? error.message : "An unexpected server error occurred.",
    500
  );
}

export class AuthGateError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 401) {
    super(message);
    this.name = "AuthGateError";
    this.code = code;
    this.statusCode = statusCode;
  }
}
