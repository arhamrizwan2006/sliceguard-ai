import type { Metadata } from "next";
import { Schibsted_Grotesk, Commissioner } from "next/font/google";
import "./globals.css";

const schibstedGrotesk = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-schibsted-grotesk",
  display: "swap",
});

const commissioner = Commissioner({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-commissioner",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HaggleLab — Global Marketplace Negotiation Simulator",
  description:
    "Browse real-world marketplace listings and practice bargaining with adaptive AI sellers across 9 regions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${schibstedGrotesk.variable} ${commissioner.variable}`}
    >
      <body className="bg-[#F7F8FA] text-[#111827] font-body antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
