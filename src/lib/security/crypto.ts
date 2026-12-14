import { createHash } from "node:crypto";

export function sha256Hex(data: ArrayBuffer | Uint8Array | Buffer): string {
  const buf = Buffer.isBuffer(data)
    ? data
    : data instanceof Uint8Array
      ? Buffer.from(data)
      : Buffer.from(data);
  return createHash("sha256").update(buf).digest("hex");
}

export function sanitizeFileName(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  return base || "evidence.bin";
}
