import { NextRequest } from "next/server";
import { checkAccountTrustline } from "@/lib/stellar/horizon";
import {
  SUPPORTED_TESTNET_ASSETS,
  isValidStellarPublicKey,
} from "@/lib/validation/schemas";
import { jsonError, jsonOk } from "@/lib/security/api-response";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.trim() ?? "";
  const assetParam = (req.nextUrl.searchParams.get("asset")?.trim() ?? "USDC").toUpperCase();

  if (!isValidStellarPublicKey(address)) {
    return jsonError("INVALID_ADDRESS", "Provide a valid Stellar public key (G...).", 400);
  }

  if (assetParam !== "USDC" && assetParam !== "EURC") {
    return jsonError("UNSUPPORTED_ASSET", "Supported Testnet assets are USDC and EURC.", 400);
  }

  const asset = SUPPORTED_TESTNET_ASSETS[assetParam];
  const status = await checkAccountTrustline(address, asset.code, asset.issuer);

  return jsonOk({
    address,
    asset: asset.code,
    issuer: asset.issuer,
    ...status,
  });
}
