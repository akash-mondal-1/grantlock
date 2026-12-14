export type TrustlessWorkErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "RATE_LIMITED"
  | "BAD_REQUEST"
  | "UPSTREAM_ERROR"
  | "NETWORK_ERROR"
  | "INVALID_RESPONSE";

export class TrustlessWorkError extends Error {
  readonly code: TrustlessWorkErrorCode;
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(
    code: TrustlessWorkErrorCode,
    message: string,
    statusCode = 500,
    retryable = false
  ) {
    super(message);
    this.name = "TrustlessWorkError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export function mapTrustlessWorkHttpError(
  status: number,
  bodyMessage?: string
): TrustlessWorkError {
  const safeMsg = bodyMessage?.trim() || "Trustless Work request failed.";

  if (status === 401 || status === 403) {
    return new TrustlessWorkError(
      "INVALID_API_KEY",
      "Trustless Work rejected the server API key. Verify TRUSTLESS_WORK_API_KEY for Testnet.",
      502,
      false
    );
  }
  if (status === 429) {
    return new TrustlessWorkError(
      "RATE_LIMITED",
      "Trustless Work API rate limit reached. Please wait a moment and try again.",
      429,
      true
    );
  }
  if (status >= 400 && status < 500) {
    return new TrustlessWorkError("BAD_REQUEST", safeMsg, 400, false);
  }
  return new TrustlessWorkError("UPSTREAM_ERROR", safeMsg, 502, true);
}
