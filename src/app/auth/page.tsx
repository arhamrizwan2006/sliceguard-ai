"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Handshake, Loader2, MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import {
  COUNTRY_OPTIONS,
  COUNTRY_TO_CURRENCY,
  type CountryCode,
} from "@/lib/currency";

function AuthFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const scenarioParam = searchParams.get("scenario");
  const nextParam = searchParams.get("next");
  const verifyParam = searchParams.get("verify");

  const { data: activeSession } = authClient.useSession();

  const [isSignIn, setIsSignIn] = useState(true);
  const [step, setStep] = useState<"credentials" | "verify-otp">("credentials");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState<CountryCode>("PK");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (
      verifyParam === "1" &&
      activeSession?.user &&
      activeSession.user.emailVerified !== true &&
      step === "credentials"
    ) {
      setOtpEmail(activeSession.user.email);
      setStep("verify-otp");
      setNotice("Please enter the 6-digit verification code sent to your email.");
    }
  }, [verifyParam, activeSession, step]);

  async function handlePostAuthRedirect() {
    if (scenarioParam) {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId: scenarioParam, timedChallenge: false }),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/negotiate/${data.session.id}`);
        router.refresh();
        return;
      }
    }
    router.push(nextParam || "/");
    router.refresh();
  }

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    const normalizedEmail = email.trim();

    try {
      if (isSignIn) {
        const res = await authClient.signIn.email({
          email: normalizedEmail,
          password,
        });
        if (res.error) {
          const errStatus = (res.error as { status?: number }).status;
          const errCode = (res.error as { code?: string }).code ?? "";
          const errMsg = res.error.message ?? "";
          const isUnverifiedError =
            errStatus === 403 ||
            errCode === "EMAIL_NOT_VERIFIED" ||
            /not verified|verify/i.test(errMsg);

          if (isUnverifiedError) {
            const otpRes = await authClient.emailOtp.sendVerificationOtp({
              email: normalizedEmail,
              type: "email-verification",
            });
            setOtpEmail(normalizedEmail);
            setOtpCode("");
            setStep("verify-otp");
            if (otpRes.error) {
              setError(
                otpRes.error.message ||
                  "Your email is not verified. Could not send verification code."
              );
            } else {
              setNotice(
                "Your email is not verified yet. A 6-digit verification code has been sent."
              );
            }
            setSubmitting(false);
            return;
          }

          setError(res.error.message || "Invalid email or password.");
          setSubmitting(false);
          return;
        }

        if (res.data?.user && res.data.user.emailVerified !== true) {
          await authClient.emailOtp.sendVerificationOtp({
            email: normalizedEmail,
            type: "email-verification",
          });
          setOtpEmail(normalizedEmail);
          setOtpCode("");
          setStep("verify-otp");
          setNotice("A 6-digit verification code has been sent to your email.");
          setSubmitting(false);
          return;
        }

        await handlePostAuthRedirect();
      } else {
        const trimmedName = name.trim() || normalizedEmail.split("@")[0] || "Negotiator";
        const selectedCurrency = COUNTRY_TO_CURRENCY[country];

        const res = await authClient.signUp.email({
          email: normalizedEmail,
          password,
          name: trimmedName,
          country,
          currency: selectedCurrency,
        });

        if (res.error) {
          setError(res.error.message || "Could not create account.");
          setSubmitting(false);
          return;
        }

        setOtpEmail(normalizedEmail);
        setOtpCode("");
        setStep("verify-otp");
        setNotice("Account created. Enter the 6-digit verification code sent to your email.");
        setSubmitting(false);
      }
    } catch {
      setError("Authentication request failed. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleVerifyOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(trimmedOtp)) {
      setError("Enter the 6-digit numeric verification code.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.emailOtp.verifyEmail({
        email: otpEmail,
        otp: trimmedOtp,
      });

      if (res.error) {
        setError(res.error.message || "Invalid or expired verification code.");
        setSubmitting(false);
        return;
      }

      if (!res.data?.token && password) {
        const loginRes = await authClient.signIn.email({
          email: otpEmail,
          password,
        });
        if (loginRes.error) {
          setError(loginRes.error.message || "Email verified. Please sign in to continue.");
          setStep("credentials");
          setIsSignIn(true);
          setSubmitting(false);
          return;
        }
      }

      await handlePostAuthRedirect();
    } catch {
      setError("Could not verify code. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleResendOtp() {
    if (!otpEmail || resending) return;
    setError(null);
    setNotice(null);
    setResending(true);

    try {
      const res = await authClient.emailOtp.sendVerificationOtp({
        email: otpEmail,
        type: "email-verification",
      });
      if (res.error) {
        setError(res.error.message || "Could not resend verification code.");
      } else {
        setNotice("A fresh 6-digit verification code has been sent.");
      }
    } catch {
      setError("Network error while resending code.");
    } finally {
      setResending(false);
    }
  }

  const selectedCurrency = COUNTRY_TO_CURRENCY[country];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F8FA] px-4 py-8">
      <div className="w-full max-w-md flex flex-col gap-6">
        {/* Brand Mark */}
        <Link
          href="/"
          className="flex items-center justify-center gap-2.5 text-[#111827] hover:opacity-90 transition-opacity"
        >
          <span className="w-9 h-9 rounded-lg bg-[#F97316] text-white flex items-center justify-center shadow-sm">
            <Handshake className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-md text-[#111827]">
            HaggleLab
          </span>
        </Link>

        {/* Auth Card */}
        <main className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 flex flex-col gap-6 shadow-sm">
          {step === "verify-otp" ? (
            <>
              <header className="flex flex-col gap-1 text-center items-center">
                <span className="w-10 h-10 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#059669] mb-1">
                  <MailCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <h1 className="font-headline text-headline-md text-[#111827]">
                  Verify your email
                </h1>
                <p className="font-body text-body-md text-[#4B5563]">
                  Enter the 6-digit code sent to{" "}
                  <span className="text-[#111827] font-semibold">{otpEmail}</span>.
                </p>
              </header>

              {error && (
                <div
                  role="alert"
                  className="bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {notice}
                </div>
              )}

              <form onSubmit={handleVerifyOtpSubmit} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-[#4B5563]">
                    6-Digit Verification Code
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    autoComplete="one-time-code"
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="123456"
                    className="bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-4 py-2.5 font-mono text-mono-lg tracking-[0.35em] text-center focus:border-[#F97316] focus:bg-white focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white px-6 py-2.5 rounded-lg font-label text-label-lg transition-colors disabled:opacity-60 shadow-sm"
                >
                  {submitting && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>{submitting ? "Verifying..." : "Verify & Continue"}</span>
                </button>
              </form>

              <footer className="border-t border-[#E5E7EB] pt-4 flex items-center justify-between gap-2 text-body-sm">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                  className="text-[#F97316] hover:text-[#EA580C] hover:underline font-label text-label-md disabled:opacity-50"
                >
                  {resending ? "Sending..." : "Resend Code"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep("credentials");
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-[#4B5563] hover:text-[#111827] font-body text-body-sm"
                >
                  Use another email
                </button>
              </footer>
            </>
          ) : (
            <>
              <header className="flex flex-col gap-1 text-center">
                <h1 className="font-headline text-headline-md text-[#111827]">
                  {isSignIn
                    ? "Sign in to HaggleLab"
                    : "Create your HaggleLab account"}
                </h1>
                <p className="font-body text-body-md text-[#4B5563]">
                  Save your negotiation sessions and track Deal Score progress.
                </p>
              </header>

              {error && (
                <div
                  role="alert"
                  className="bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleCredentialsSubmit} className="flex flex-col gap-4">
                {!isSignIn && (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-[#4B5563]">
                        Name
                      </span>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Mercer"
                        className="bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-md text-[#4B5563]">
                          Country &amp; Currency
                        </span>
                        <span className="font-mono text-mono-sm text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                          {selectedCurrency}
                        </span>
                      </div>
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value as CountryCode)}
                        className="bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
                      >
                        {COUNTRY_OPTIONS.map((opt) => (
                          <option key={opt.country} value={opt.country}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#4B5563]">
                    Email
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@hagglelab.com"
                    className="bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#4B5563]">
                    Password
                  </span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete={isSignIn ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      isSignIn ? "Enter your password" : "Minimum 8 characters"
                    }
                    className="bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white px-6 py-2.5 rounded-lg font-label text-label-lg transition-colors mt-1 disabled:opacity-60 shadow-sm"
                >
                  {submitting && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? isSignIn
                        ? "Signing In..."
                        : "Creating Account..."
                      : isSignIn
                      ? "Sign In"
                      : "Create Account"}
                  </span>
                </button>
              </form>

              <footer className="border-t border-[#E5E7EB] pt-4 text-center">
                <p className="font-body text-body-md text-[#4B5563]">
                  <span>
                    {isSignIn
                      ? "Don't have an account?"
                      : "Already have an account?"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignIn((prev) => !prev);
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-[#F97316] hover:text-[#EA580C] hover:underline font-label text-label-md ml-1.5"
                  >
                    {isSignIn ? "Create Account" : "Sign In"}
                  </button>
                </p>
              </footer>
            </>
          )}
        </main>

        <div className="text-center">
          <Link
            href="/"
            className="font-body text-body-sm text-[#4B5563] hover:text-[#111827]"
          >
            ← Back to Marketplace
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] text-[#4B5563] font-body text-body-md">
          Loading...
        </div>
      }
    >
      <AuthFormInner />
    </Suspense>
  );
}
