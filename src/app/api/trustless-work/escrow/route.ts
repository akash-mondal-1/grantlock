import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import { fetchEscrowStateFromTrustlessWork } from "@/lib/trustless-work/escrow-service";
import { isValidSorobanContractId } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const contractId = req.nextUrl.searchParams.get("contractId")?.trim() ?? "";
    if (!isValidSorobanContractId(contractId)) {
      return jsonError("INVALID_CONTRACT_ID", "Provide a valid Soroban contract ID (C...).", 400);
    }

    const result = await fetchEscrowStateFromTrustlessWork(contractId, true);
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
