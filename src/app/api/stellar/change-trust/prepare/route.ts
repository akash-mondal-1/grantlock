import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  HorizonOperationError,
  buildChangeTrustUnsignedXdr,
} from "@/lib/stellar/horizon";
import {
  SUPPORTED_TESTNET_ASSETS,
  stellarPublicKeySchema,
} from "@/lib/validation/schemas";

export const runtime = "nodejs";

const prepareSchema = z.object({
  address: stellarPublicKeySchema,
  assetCode: z.enum(["USDC", "EURC"]).default("USDC"),
});

export async function POST(req: NextRequest) {
  try {
    const { address, assetCode } = prepareSchema.parse(await req.json());
    const asset = SUPPORTED_TESTNET_ASSETS[assetCode];

    const built = await buildChangeTrustUnsignedXdr({
      accountAddress: address,
      assetCode: asset.code,
      assetIssuer: asset.issuer,
    });

    return jsonOk({
      address,
      assetCode: asset.code,
      assetIssuer: asset.issuer,
      ...built,
    });
  } catch (error) {
    if (error instanceof HorizonOperationError) {
      return jsonError(error.code, error.message, error.statusCode);
    }
    return handleApiError(error);
  }
}
