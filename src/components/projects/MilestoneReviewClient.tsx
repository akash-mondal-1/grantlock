"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  LoaderCircle,
  Lock,
  XCircle,
} from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge, milestoneTone } from "@/components/ui/StatusBadge";
import type { EvidenceRecord, Milestone, Project } from "@/types/grantlock";

export function MilestoneReviewClient({
  project,
  milestones,
  evidence,
  userRole,
}: {
  project: Project;
  milestones: Milestone[];
  evidence: EvidenceRecord[];
  userRole: string;
}) {
  const router = useRouter();
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingUrlId, setLoadingUrlId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [publicUpdates, setPublicUpdates] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const canReview = userRole === "owner" || userRole === "reviewer";

  async function handleInspectEvidence(evId: string) {
    setLoadingUrlId(evId);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/evidence?evidenceId=${encodeURIComponent(evId)}`
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Failed to generate signed URL.");
      }
      setSignedUrls((prev) => ({ ...prev, [evId]: json.data.signedUrl }));
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not load private evidence.",
      });
    } finally {
      setLoadingUrlId(null);
    }
  }

  async function handleReview(
    milestoneId: string,
    decision: "approved" | "rejected"
  ) {
    setSubmittingId(milestoneId);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/milestones/${milestoneId}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            reason: reasons[milestoneId] ?? "",
            public_update: publicUpdates[milestoneId] ?? "",
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Review submission failed.");
      }
      setBanner({
        tone: "success",
        text:
          decision === "approved"
            ? "Milestone approved in GrantLock. Return to the project page to sign on-chain approval & release."
            : "Milestone rejected with reason recorded. Provider can upload revised evidence.",
      });
      router.refresh();
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not record review.",
      });
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/projects/${project.id}`}
          className="text-xs font-semibold text-brand hover:underline"
        >
          ← Back to {project.name}
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
          <Lock size={12} className="text-emerald-600" />
          Private Reviewer Access (120s signed URLs)
        </span>
      </div>

      {banner && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-medium ${
            banner.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {!canReview && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          Your organisation role is <strong>{userRole}</strong>. Only{" "}
          <strong>owner</strong> or <strong>reviewer</strong> roles can approve or
          reject milestones.
        </div>
      )}

      <div className="space-y-5">
        {milestones.map((m) => {
          const items = evidence.filter((e) => e.milestone_id === m.id);
          const isBusy = submittingId === m.id;

          return (
            <section
              key={m.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-brand">
                      M{String(m.sequence).padStart(2, "0")}
                    </span>
                    <h2 className="text-base font-bold text-ink">{m.title}</h2>
                    <StatusBadge tone={milestoneTone(m.status)} label={m.status} />
                  </div>
                  <p className="mt-1.5 text-xs text-muted">{m.description}</p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums text-base font-bold text-ink">
                    {Number(m.amount).toLocaleString()} {project.asset_code}
                  </p>
                  {m.submitted_at && (
                    <p className="text-[11px] text-muted" suppressHydrationWarning>
                      Submitted {new Date(m.submitted_at).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>

              {/* Private Evidence List */}
              <div className="mt-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Submitted Private Evidence ({items.length})
                </h3>
                {items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-muted">
                    No delivery evidence uploaded for this milestone yet.
                  </p>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <FileText size={14} className="text-brand" />
                          <span className="font-semibold text-ink">{item.file_name}</span>
                          <span className="text-[11px] text-muted">
                            ({(item.byte_size / 1024).toFixed(1)} KB · {item.mime_type})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-muted">SHA-256:</span>
                          <CopyButton
                            value={item.sha256_hash}
                            label={item.sha256_hash.slice(0, 20) + "…"}
                          />
                          <span className="text-[11px] text-muted" suppressHydrationWarning>
                            Uploaded {new Date(item.created_at).toLocaleString()}
                          </span>
                        </div>
                        {item.notes && (
                          <p className="text-xs text-slate-700">Note: {item.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {signedUrls[item.id] ? (
                          <a
                            href={signedUrls[item.id]}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Open private file (120s)
                            <ExternalLink size={12} />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleInspectEvidence(item.id)}
                            disabled={loadingUrlId === item.id}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50"
                          >
                            {loadingUrlId === item.id ? (
                              <LoaderCircle size={13} className="animate-spin" />
                            ) : (
                              <Eye size={13} />
                            )}
                            Generate signed view URL
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Manual Review Controls */}
              {canReview && m.evidence_hash && m.status !== "released" && (
                <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Public transparency update (optional, shown to donors)
                    </label>
                    <input
                      type="text"
                      value={publicUpdates[m.id] ?? m.public_update ?? ""}
                      onChange={(e) =>
                        setPublicUpdates((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      placeholder="e.g., Independent engineer verified pump installation."
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-brand"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Rejection reason (required only if rejecting)
                    </label>
                    <input
                      type="text"
                      value={reasons[m.id] ?? ""}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      placeholder="Explain what evidence is missing or invalid"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-brand"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleReview(m.id, "approved")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <LoaderCircle size={13} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={14} />
                      )}
                      Approve milestone
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleReview(m.id, "rejected")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <XCircle size={14} />
                      Reject with reason
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
