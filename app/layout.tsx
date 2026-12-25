import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Danish Furniture House | Billing System",
  description:
    "Danish Furniture House — Proprietor: Md Rahmat | Chhatapur, Supaul, Bihar - 852137. Complete Furniture & Electronics Billing, PDF Invoice & Khata App.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Danish Billing",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f0d0b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[#0f0d0b] text-[#f8f5f0] antialiased selection:bg-[#d4a853]/30">
        {children}
      </body>
    </html>
  );
}
