import React from "react";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-slate-200 bg-slate-50 text-slate-700",
  brand: "border-blue-200 bg-blue-50 text-blue-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-red-200 bg-red-50 text-red-700",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-400",
  brand: "bg-blue-600",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
};

export function StatusBadge({
  tone = "neutral",
  label,
  dot = true,
  className = "",
}: {
  tone?: BadgeTone;
  label: string;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`} />}
      {label}
    </span>
  );
}

export function milestoneTone(status: string): BadgeTone {
  switch (status) {
    case "released":
    case "approved":
      return "success";
    case "submitted":
      return "warning";
    case "rejected":
      return "danger";
    default:
      return "neutral";
  }
}

export function projectTone(status: string): BadgeTone {
  switch (status) {
    case "completed":
    case "active":
    case "funded":
      return "success";
    case "deployed":
      return "brand";
    case "paused":
      return "warning";
    default:
      return "neutral";
  }
}
