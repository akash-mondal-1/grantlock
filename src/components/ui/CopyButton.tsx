"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function shortenMiddle(value: string, start = 6, end = 5): string {
  if (!value) return "";
  if (value.length <= start + end + 3) return value;
  return `${value.slice(0, start)}…${value.slice(-end)}`;
}

export function CopyButton({
  value,
  label,
  shorten = true,
  className = "",
}: {
  value: string;
  label?: string;
  shorten?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${value}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 ${className}`}
    >
      <span>{label ?? (shorten ? shortenMiddle(value) : value)}</span>
      {copied ? (
        <Check size={13} className="text-emerald-600" />
      ) : (
        <Copy size={13} className="text-slate-400" />
      )}
    </button>
  );
}
