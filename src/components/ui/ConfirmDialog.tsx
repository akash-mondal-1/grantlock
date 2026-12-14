"use client";

import React from "react";
import { AlertTriangle, LoaderCircle, X } from "lucide-react";

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  confirmLabel = "Confirm & Sign",
  cancelLabel = "Cancel",
  tone = "brand",
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  details?: Array<{ label: string; value: string; mono?: boolean }>;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "brand" | "danger" | "emerald";
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const btnClasses =
    tone === "danger"
      ? "bg-red-600 hover:bg-red-700 text-white"
      : tone === "emerald"
        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
        : "bg-brand hover:bg-brand-hover text-white";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <AlertTriangle size={20} />
            </span>
            <div>
              <h3 id="confirm-dialog-title" className="text-base font-semibold text-ink">
                {title}
              </h3>
              <p className="text-xs text-muted">Stellar Testnet Action</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-4 text-sm leading-6 text-slate-600">{description}</p>

        {details && details.length > 0 && (
          <dl className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-1">
            {details.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                <dt className="font-medium text-slate-500">{item.label}</dt>
                <dd
                  className={`text-right font-semibold text-ink ${
                    item.mono ? "font-mono text-[11px]" : ""
                  }`}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${btnClasses}`}
          >
            {busy && <LoaderCircle size={16} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
