import type { Metadata } from "next";
import { Schibsted_Grotesk, Commissioner } from "next/font/google";
import { AiCopilotLayoutShell } from "@/components/AiCopilotDrawer";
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
  metadataBase: new URL("https://sliceguard-ai.vercel.app"),
  title: {
    default: "SliceGuard AI — Pre-Flight G-Code Failure Inspection",
    template: "%s | SliceGuard AI",
  },
  description:
    "Upload FDM 3D-printer .gcode files for instant browser telemetry extraction, hardware thermal guardrail checks, and AI slicer diagnostics before you print.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "SliceGuard AI — Pre-Flight G-Code Failure Inspection",
    description:
      "Upload FDM 3D-printer .gcode files for instant browser telemetry extraction, hardware thermal guardrail checks, and AI slicer diagnostics before you print.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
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
      <body className="bg-[#FAFAFA] text-[#0F172A] font-body antialiased min-h-screen">
        <AiCopilotLayoutShell>{children}</AiCopilotLayoutShell>
      </body>
    </html>
  );
}
