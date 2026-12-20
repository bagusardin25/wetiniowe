import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import NigeriaBackdrop from "@/components/NigeriaBackdrop";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3210"),
  ),
  title: "WetinIOwe — your inflow no be your income",
  description:
    "Upload your bank statement and see which money Nigeria's 2026 tax law actually counts as income, what you owe, and how to file by 31 March 2027.",
  openGraph: {
    title: "WetinIOwe — your inflow no be your income",
    description: "See what the new Nigerian tax law actually counts, from your own bank statement. Runs in your browser.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "WetinIOwe — your inflow no be your income",
    description: "See what Nigeria's 2026 tax law actually counts, from your own bank statement.",
  },
};

export const viewport: Viewport = {
  themeColor: "#f6f1e7",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${geist.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full text-ink">
        <NigeriaBackdrop />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
