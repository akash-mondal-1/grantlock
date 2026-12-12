import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrantLock — Transparent milestone funding",
  description: "Evidence-based milestone funding and transparent escrow tracking for community projects.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
