import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrantLock — Transparent milestone funding",
  description: "Accountable funding for NGOs and community projects, powered by Stellar."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
