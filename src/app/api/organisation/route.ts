import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  getOptionalUserContext,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { stellarPublicKeySchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const updateOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(""),
  primary_wallet: stellarPublicKeySchema.nullable().optional(),
  verified_public: z.boolean().default(false),
});

export async function GET() {
  try {
    const ctx = await getOptionalUserContext();
    return jsonOk({
      configured: ctx.configured,
      authenticated: Boolean(ctx.user),
      user: ctx.user ? { id: ctx.user.id, email: ctx.user.email } : null,
      organisation: ctx.organisation,
      membership: ctx.membership,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner"], "updating organisation settings");

    const body = updateOrgSchema.parse(await req.json());
    const { data, error } = await ctx.supabase
      .from("organisations")
      .update({
        name: body.name,
        description: body.description,
        primary_wallet: body.primary_wallet ?? null,
        verified_public: body.verified_public,
      })
      .eq("id", ctx.organisation.id)
      .select("*")
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return jsonOk({ organisation: data });
  } catch (error) {
    return handleApiError(error);
  }
}
