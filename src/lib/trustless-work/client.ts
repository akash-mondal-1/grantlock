import { TrustlessWorkError, mapTrustlessWorkHttpError } from "./errors";
import type {
  ApproveMilestonePayload,
  ChangeMilestoneStatusPayload,
  DeployMultiReleaseEscrowPayload,
  EscrowBalanceItem,
  FundEscrowPayload,
  IndexedEscrowState,
  ReleaseMilestoneFundsPayload,
  SendTransactionResponse,
  UnsignedTransactionResponse,
} from "./types";

const DEFAULT_TESTNET_URL = "https://dev.api.trustlesswork.com";
const REQUEST_TIMEOUT_MS = 20_000;

export class TrustlessWorkClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(baseUrl?: string, apiKey?: string) {
    if (typeof window !== "undefined") {
      throw new Error("TrustlessWorkClient must only be instantiated on the server.");
    }

    const resolvedKey = (apiKey ?? process.env.TRUSTLESS_WORK_API_KEY ?? "").trim();
    if (!resolvedKey) {
      throw new TrustlessWorkError(
        "MISSING_API_KEY",
        "TRUSTLESS_WORK_API_KEY is not configured on the server.",
        503,
        false
      );
    }

    this.apiKey = resolvedKey;
    this.baseUrl = (baseUrl ?? process.env.TRUSTLESS_WORK_BASE_URL ?? DEFAULT_TESTNET_URL).replace(
      /\/+$/,
      ""
    );
  }

  private async request<T>(
    path: string,
    init: { method: "GET" | "POST" | "PUT"; body?: unknown }
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: init.method,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-api-key": this.apiKey,
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: controller.signal,
        cache: "no-store",
      });

      const rawText = await response.text();
      let parsed: unknown = null;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          parsed = { message: rawText };
        }
      }

      if (!response.ok) {
        const msg =
          typeof parsed === "object" && parsed !== null && "message" in parsed
            ? String((parsed as { message: unknown }).message)
            : `Upstream returned HTTP ${response.status}`;
        throw mapTrustlessWorkHttpError(response.status, msg);
      }

      return parsed as T;
    } catch (error) {
      if (error instanceof TrustlessWorkError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new TrustlessWorkError(
          "NETWORK_ERROR",
          "Trustless Work API timed out. Please retry.",
          504,
          true
        );
      }
      throw new TrustlessWorkError(
        "NETWORK_ERROR",
        error instanceof Error ? error.message : "Failed to reach Trustless Work API.",
        502,
        true
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async deployMultiRelease(
    payload: DeployMultiReleaseEscrowPayload
  ): Promise<UnsignedTransactionResponse> {
    return this.request<UnsignedTransactionResponse>("/deployer/multi-release", {
      method: "POST",
      body: payload,
    });
  }

  async fundMultiReleaseEscrow(
    payload: FundEscrowPayload
  ): Promise<UnsignedTransactionResponse> {
    return this.request<UnsignedTransactionResponse>("/escrow/multi-release/fund-escrow", {
      method: "POST",
      body: payload,
    });
  }

  async changeMilestoneStatus(
    payload: ChangeMilestoneStatusPayload
  ): Promise<UnsignedTransactionResponse> {
    return this.request<UnsignedTransactionResponse>(
      "/escrow/multi-release/change-milestone-status",
      {
        method: "POST",
        body: payload,
      }
    );
  }

  async approveMilestone(
    payload: ApproveMilestonePayload
  ): Promise<UnsignedTransactionResponse> {
    return this.request<UnsignedTransactionResponse>(
      "/escrow/multi-release/approve-milestone",
      {
        method: "POST",
        body: payload,
      }
    );
  }

  async releaseMilestoneFunds(
    payload: ReleaseMilestoneFundsPayload
  ): Promise<UnsignedTransactionResponse> {
    return this.request<UnsignedTransactionResponse>(
      "/escrow/multi-release/release-milestone-funds",
      {
        method: "POST",
        body: payload,
      }
    );
  }

  async sendTransaction(signedXdr: string): Promise<SendTransactionResponse> {
    return this.request<SendTransactionResponse>("/helper/send-transaction", {
      method: "POST",
      body: { signedXdr },
    });
  }

  async getEscrowsByContractIds(
    contractIds: string[],
    validateOnChain = true
  ): Promise<IndexedEscrowState[]> {
    const params = new URLSearchParams();
    for (const id of contractIds) {
      params.append("contractIds[]", id);
    }
    params.set("validateOnChain", String(validateOnChain));

    const data = await this.request<IndexedEscrowState[] | { data?: IndexedEscrowState[] }>(
      `/helper/get-escrow-by-contract-ids?${params.toString()}`,
      { method: "GET" }
    );
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.data)) return data.data;
    return [];
  }

  async getMultipleEscrowBalances(addresses: string[]): Promise<EscrowBalanceItem[]> {
    const params = new URLSearchParams();
    for (const addr of addresses) {
      params.append("addresses[]", addr);
    }
    const data = await this.request<EscrowBalanceItem[]>(
      `/helper/get-multiple-escrow-balance?${params.toString()}`,
      { method: "GET" }
    );
    return Array.isArray(data) ? data : [];
  }

  async updateIndexerFromTxHash(txHash: string): Promise<{ status: string; message: string }> {
    return this.request<{ status: string; message: string }>("/indexer/update-from-txhash", {
      method: "PUT",
      body: { txHash },
    });
  }
}
