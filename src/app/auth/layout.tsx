import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in, register an account, or verify your email with a 6-digit OTP on SliceGuard AI.",
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return children;
}
