import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import {
  sanitizeFileName,
  sha256Hex,
  verifyEvidenceFileSignature,
} from "@/lib/security/crypto";
import { EVIDENCE_BUCKET } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isValidStellarPublicKey, uuidSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
]);
const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawProjectId } = await context.params;
    const projectId = uuidSchema.parse(rawProjectId);
    const rawEvidenceId = req.nextUrl.searchParams.get("evidenceId")?.trim();
    const evidenceId = rawEvidenceId ? uuidSchema.parse(rawEvidenceId) : null;
    const ctx = await requireAuthenticatedContext();

    // Verify project belongs to caller's organisation
    const { data: project } = await ctx.supabase
      .from("projects")
      .select("id, organisation_id")
      .eq("id", projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    if (!evidenceId) {
      const { data: list, error } = await ctx.supabase
        .from("evidence")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return jsonOk({ evidence: list ?? [] });
    }

    const { data: item, error: itemErr } = await ctx.supabase
      .from("evidence")
      .select("*")
      .eq("id", evidenceId)
      .eq("project_id", projectId)
      .single();

    if (itemErr || !item) {
      return jsonError("NOT_FOUND", "Evidence record not found.", 404);
    }

    const expectedPrefix = `${ctx.organisation.id}/${projectId}/`;
    if (!item.object_path.startsWith(expectedPrefix)) {
      return jsonError("FORBIDDEN", "Evidence object path outside organisation boundary.", 403);
    }

    const storageClient = createSupabaseAdminClient() ?? ctx.supabase;
    const { data: signed, error: signErr } = await storageClient.storage
      .from(item.storage_bucket || EVIDENCE_BUCKET)
      .createSignedUrl(item.object_path, 120);

    if (signErr || !signed?.signedUrl) {
      return jsonError(
        "SIGNED_URL_ERROR",
        signErr?.message || "Failed to generate short-lived signed URL.",
        502
      );
    }

    return jsonOk({
      evidence: item,
      signedUrl: signed.signedUrl,
      expiresInSeconds: 120,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawProjectId } = await context.params;
    const projectId = uuidSchema.parse(rawProjectId);
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner", "provider"], "uploading milestone evidence");

    const { data: project } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found in your organisation.", 404);
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const rawMilestoneId = String(formData.get("milestoneId") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000);
    const uploaderWallet = String(formData.get("uploaderWallet") ?? "").trim();

    if (!rawMilestoneId) {
      return jsonError("VALIDATION_ERROR", "milestoneId is required.", 400);
    }
    const milestoneId = uuidSchema.parse(rawMilestoneId);

    if (uploaderWallet && !isValidStellarPublicKey(uploaderWallet)) {
      return jsonError("VALIDATION_ERROR", "Invalid uploader Stellar wallet address.", 400);
    }

    if (!(file instanceof File)) {
      return jsonError("VALIDATION_ERROR", "An evidence file is required.", 400);
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return jsonError(
        "UNSUPPORTED_FILE_TYPE",
        "Allowed evidence formats: PDF, PNG, JPEG, WebP, or plain text.",
        400
      );
    }

    if (file.size <= 0 || file.size > MAX_EVIDENCE_BYTES) {
      return jsonError(
        "INVALID_FILE_SIZE",
        "Evidence file must be between 1 byte and 10 MB.",
        400
      );
    }

    const { data: milestone } = await ctx.supabase
      .from("milestones")
      .select("*")
      .eq("id", milestoneId)
      .eq("project_id", projectId)
      .single();

    if (!milestone) {
      return jsonError("NOT_FOUND", "Milestone not found for this project.", 404);
    }

    if (milestone.status === "released") {
      return jsonError(
        "MILESTONE_LOCKED",
        "Cannot upload new evidence for an already released milestone.",
        409
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!verifyEvidenceFileSignature(buffer, file.type)) {
      return jsonError(
        "INVALID_FILE_SIGNATURE",
        "Uploaded file contents do not match the declared file type.",
        400
      );
    }
    const hash = sha256Hex(buffer);
    const safeName = sanitizeFileName(file.name);
    const objectPath = `${ctx.organisation.id}/${projectId}/${milestoneId}/${Date.now()}-${safeName}`;

    const storageClient = createSupabaseAdminClient() ?? ctx.supabase;
    const { error: uploadErr } = await storageClient.storage
      .from(EVIDENCE_BUCKET)
      .upload(objectPath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return jsonError(
        "EVIDENCE_UPLOAD_FAILED",
        `Private evidence storage upload failed: ${uploadErr.message}. Ensure private bucket '${EVIDENCE_BUCKET}' exists.`,
        502
      );
    }

    const { data: evidenceRow, error: evErr } = await ctx.supabase
      .from("evidence")
      .insert({
        project_id: projectId,
        milestone_id: milestoneId,
        uploaded_by: ctx.user.id,
        uploader_wallet: uploaderWallet || null,
        storage_bucket: EVIDENCE_BUCKET,
        object_path: objectPath,
        file_name: safeName,
        mime_type: file.type,
        byte_size: file.size,
        sha256_hash: hash,
        notes,
        review_status: "pending",
      })
      .select("*")
      .single();

    if (evErr || !evidenceRow) {
      await storageClient.storage.from(EVIDENCE_BUCKET).remove([objectPath]);
      throw new Error(evErr?.message || "Failed to save evidence metadata.");
    }

    const nowIso = new Date().toISOString();
    const { data: updatedMilestone, error: msErr } = await ctx.supabase
      .from("milestones")
      .update({
        status: "submitted",
        evidence_object_path: objectPath,
        evidence_hash: hash,
        rejection_reason: null,
        submitted_at: nowIso,
      })
      .eq("id", milestoneId)
      .select("*")
      .single();

    if (msErr) throw new Error(msErr.message);

    await ctx.supabase.from("audit_events").insert([
      {
        project_id: projectId,
        milestone_id: milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: uploaderWallet || null,
        event_type: "evidence_uploaded",
        is_public: false,
        details: {
          evidence_id: evidenceRow.id,
          sha256_hash: hash,
          file_name: safeName,
          byte_size: file.size,
        },
      },
      {
        project_id: projectId,
        milestone_id: milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: uploaderWallet || null,
        event_type: "milestone_submitted",
        is_public: Boolean(project.is_public),
        details: {
          milestone_sequence: milestone.sequence,
          evidence_hash: hash,
        },
      },
    ]);

    return jsonOk(
      {
        evidence: evidenceRow,
        milestone: updatedMilestone,
        sha256Hash: hash,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
