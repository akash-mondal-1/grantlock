import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/config";
import type { OrgRole, Organisation, OrganisationMember } from "@/types/grantlock";
import { AuthGateError } from "./api-response";

export interface AuthenticatedOrgContext {
  user: User;
  organisation: Organisation;
  membership: OrganisationMember;
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
}

export async function getOptionalUserContext(): Promise<{
  configured: boolean;
  user: User | null;
  organisation: Organisation | null;
  membership: OrganisationMember | null;
}> {
  const { configured } = getSupabasePublicEnv();
  if (!configured) {
    return { configured: false, user: null, organisation: null, membership: null };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { configured: false, user: null, organisation: null, membership: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { configured: true, user: null, organisation: null, membership: null };
  }

  const { data: memberships } = await supabase
    .from("organisation_members")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  const membership = (memberships?.[0] as OrganisationMember | undefined) ?? null;
  if (!membership) {
    return { configured: true, user, organisation: null, membership: null };
  }

  const { data: org } = await supabase
    .from("organisations")
    .select("*")
    .eq("id", membership.organisation_id)
    .single();

  return {
    configured: true,
    user,
    organisation: (org as Organisation | null) ?? null,
    membership,
  };
}

export async function requireAuthenticatedContext(): Promise<AuthenticatedOrgContext> {
  const { configured } = getSupabasePublicEnv();
  if (!configured) {
    throw new AuthGateError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase environment variables are not configured.",
      503
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    throw new AuthGateError("SUPABASE_NOT_CONFIGURED", "Supabase unavailable.", 503);
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AuthGateError(
      "UNAUTHENTICATED",
      "Sign in with your GrantLock organisation account to perform this action.",
      401
    );
  }

  // Look up existing membership
  const { data: memberships } = await supabase
    .from("organisation_members")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  let membership = (memberships?.[0] as OrganisationMember | undefined) ?? null;
  let organisation: Organisation | null = null;

  if (membership) {
    const { data: org } = await supabase
      .from("organisations")
      .select("*")
      .eq("id", membership.organisation_id)
      .single();
    organisation = (org as Organisation | null) ?? null;
  }

  // Auto-provision default organisation on first authenticated workspace action
  if (!membership || !organisation) {
    const emailPrefix = (user.email ?? "ngo").split("@")[0].replace(/[^a-zA-Z0-9-]/g, "-");
    const slug = `${emailPrefix.toLowerCase()}-${user.id.slice(0, 8)}`;
    const defaultName =
      (user.user_metadata?.organisation_name as string | undefined)?.trim() ||
      `${emailPrefix} Foundation`;

    const { data: newOrg, error: orgErr } = await supabase
      .from("organisations")
      .insert({
        name: defaultName,
        slug,
        description: "Community organisation workspace on GrantLock.",
        verified_public: false,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (orgErr || !newOrg) {
      throw new AuthGateError(
        "ORG_PROVISION_FAILED",
        orgErr?.message || "Failed to provision organisation workspace.",
        500
      );
    }

    const { data: newMember, error: memErr } = await supabase
      .from("organisation_members")
      .insert({
        organisation_id: newOrg.id,
        user_id: user.id,
        role: "owner",
      })
      .select("*")
      .single();

    if (memErr || !newMember) {
      throw new AuthGateError(
        "ORG_PROVISION_FAILED",
        memErr?.message || "Failed to attach owner membership.",
        500
      );
    }

    organisation = newOrg as Organisation;
    membership = newMember as OrganisationMember;
  }

  return { user, organisation, membership, supabase };
}

export function assertOrgRole(
  membership: OrganisationMember,
  allowedRoles: OrgRole[],
  actionLabel = "this action"
) {
  if (!allowedRoles.includes(membership.role)) {
    throw new AuthGateError(
      "FORBIDDEN",
      `Role '${membership.role}' is not authorised to perform ${actionLabel}.`,
      403
    );
  }
}
