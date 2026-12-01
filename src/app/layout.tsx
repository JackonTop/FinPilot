import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FinPilot", template: "%s | FinPilot" },
  icons: { icon: "/brand/finpilot-mark.svg", apple: "/brand/finpilot-icon.svg" },
  description: "Không gian quản lý tài chính cá nhân dành cho người trẻ Việt Nam.",
};

export const viewport: Viewport = { themeColor: "#0a0e15" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
