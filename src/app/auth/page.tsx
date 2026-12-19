"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  minLength?: number;
  hasError?: boolean;
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength = 8,
  hasError = false,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="font-label text-label-md text-slate-300">{label}</span>
      <div className="relative flex items-center">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full bg-canvas-raised text-ink-primary placeholder-[#9CA3AF] border rounded-lg pl-3.5 pr-11 py-2 text-body-md focus:bg-slate-900 focus:outline-none transition-colors ${
            hasError
              ? "border-[#DC2626] focus:border-[#DC2626]"
              : "border-slate-700 focus:border-[#EA580C]"
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-2.5 p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-slate-700/60 transition-colors focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
        >
          {visible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </label>
  );
}

type AuthStep =
  | "credentials"
  | "verify-otp"
  | "forgot-email"
  | "forgot-reset";

function AuthFormInner() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const verifyParam = searchParams.get("verify");

  const { data: activeSession } = authClient.useSession();

  const [isSignIn, setIsSignIn] = useState(true);
  const [step, setStep] = useState<AuthStep>("credentials");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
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

  const signUpMismatch =
    !isSignIn && confirmPassword.length > 0 && password !== confirmPassword;
  const signUpBlocked =
    !isSignIn && (password.length < 8 || password !== confirmPassword);

  const resetMismatch =
    resetConfirmPassword.length > 0 && resetPassword !== resetConfirmPassword;
  const resetBlocked =
    resetPassword.length < 8 || resetPassword !== resetConfirmPassword;

  async function handlePostAuthRedirect() {
    const response = await fetch("/api/session/role", { cache: "no-store" });
    if (!response.ok) {
      setError("Could not confirm account access. Please sign in again.");
      setSubmitting(false);
      return;
    }
    const { role } = await response.json();
    const next = new URL(nextParam || "/", window.location.origin);
    const allowed = ["/", "/inspect", "/printers", "/dashboard", "/history", "/settings", "/advisor"];
    const destination = next.origin === window.location.origin && allowed.includes(next.pathname)
      ? next.pathname + next.search
      : "/";
    // Start with a fresh route cache when switching accounts.
    window.location.replace(role === "admin" ? "/admin" : destination);
  }

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isSignIn && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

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
        const trimmedName =
          name.trim() || normalizedEmail.split("@")[0] || "Maker";

        const res = await authClient.signUp.email({
          email: normalizedEmail,
          password,
          name: trimmedName,
        });

        if (res.error) {
          setError(res.error.message || "Could not create account.");
          setSubmitting(false);
          return;
        }

        setOtpEmail(normalizedEmail);
        setOtpCode("");
        setStep("verify-otp");
        setNotice(
          "Account created. Enter the 6-digit verification code sent to your email."
        );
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
          setError(
            loginRes.error.message ||
              "Email verified. Please sign in to continue."
          );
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

  async function handleForgotEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || resending) return;
    setError(null);
    setNotice(null);

    const normalizedEmail = resetEmail.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Enter your account email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.emailOtp.requestPasswordReset({
        email: normalizedEmail,
      });
      if (res.error) {
        setError(
          res.error.message || "Could not send password reset code."
        );
        return;
      }

      setResetEmail(normalizedEmail);
      setResetOtp("");
      setResetPassword("");
      setResetConfirmPassword("");
      setStep("forgot-reset");
      setNotice(
        `A 6-digit password reset code has been sent to ${normalizedEmail}.`
      );
    } catch {
      setError("Failed to request password reset code.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedOtp = resetOtp.trim();
    if (!/^\d{6}$/.test(trimmedOtp)) {
      setError("Enter the 6-digit numeric reset code.");
      return;
    }

    if (resetPassword !== resetConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    const normalizedEmail = resetEmail.trim().toLowerCase();
    try {
      const res = await authClient.emailOtp.resetPassword({
        email: normalizedEmail,
        otp: trimmedOtp,
        password: resetPassword,
      });
      if (res.error) {
        setError(
          res.error.message || "Invalid or expired reset code."
        );
        return;
      }

      setEmail(normalizedEmail);
      setPassword("");
      setConfirmPassword("");
      setResetOtp("");
      setResetPassword("");
      setResetConfirmPassword("");
      setIsSignIn(true);
      setStep("credentials");
      setNotice(
        "Password reset successfully. Sign in with your new password."
      );
    } catch {
      setError("Could not reset password. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendResetOtp() {
    const normalizedEmail = resetEmail.trim().toLowerCase();
    if (!normalizedEmail || resending || submitting) return;
    setError(null);
    setNotice(null);
    setResending(true);

    try {
      const res = await authClient.emailOtp.requestPasswordReset({
        email: normalizedEmail,
      });
      if (res.error) {
        setError(res.error.message || "Could not resend reset code.");
      } else {
        setNotice(
          `A fresh 6-digit password reset code has been sent to ${normalizedEmail}.`
        );
      }
    } catch {
      setError("Network error while resending code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-canvas-base bg-engineering-grid px-4 py-8">
      <div className="w-full max-w-md flex flex-col gap-6">
        <Link
          href="/"
          className="flex items-center justify-center gap-2.5 text-ink-primary hover:opacity-90 transition-opacity"
        >
          <span className="w-9 h-9 rounded-lg bg-primary text-canvas-base flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-md text-ink-primary">
            SliceGuard AI
          </span>
        </Link>

        <main className="glass-card rounded-xl p-6 sm:p-8 flex flex-col gap-6 shadow-sm transition-all duration-200 hover:shadow-md">
          {step === "verify-otp" ? (
            <>
              <header className="flex flex-col gap-1 text-center items-center">
                <span className="w-10 h-10 rounded-full bg-emerald-950/50 border border-emerald-800 flex items-center justify-center text-safe mb-1">
                  <MailCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <h1 className="font-headline text-headline-md text-ink-primary">
                  Verify your email
                </h1>
                <p className="font-body text-body-md text-slate-300">
                  Enter the 6-digit code sent to{" "}
                  <span className="text-ink-primary font-semibold">
                    {otpEmail}
                  </span>
                  .
                </p>
              </header>

              {error && (
                <div
                  role="alert"
                  className="bg-red-950/50 text-danger border border-red-800 rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="bg-emerald-950/50 text-safe border border-emerald-800 rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {notice}
                </div>
              )}

              <form
                onSubmit={handleVerifyOtpSubmit}
                className="flex flex-col gap-4"
              >
                <label htmlFor="verify-otp-code" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-slate-300">
                    6-Digit Verification Code
                  </span>
                  <input
                    id="verify-otp-code"
                    name="otpCode"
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
                    className="bg-canvas-raised text-ink-primary placeholder-[#9CA3AF] border border-slate-700 rounded-lg px-4 py-2.5 font-mono text-mono-lg tracking-[0.35em] text-center focus:border-[#EA580C] focus:bg-slate-900 focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 btn-primary px-6 py-2.5 rounded-lg font-label text-label-lg transition-colors disabled:opacity-60 shadow-sm"
                >
                  {submitting && (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {submitting ? "Verifying..." : "Verify & Continue"}
                  </span>
                </button>
              </form>

              <footer className="border-t border-slate-700 pt-4 flex items-center justify-between gap-2 text-body-sm">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                  className="text-orange-400 hover:text-danger hover:underline font-label text-label-md disabled:opacity-50"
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
                  className="text-slate-300 hover:text-ink-primary font-body text-body-sm"
                >
                  Use another email
                </button>
              </footer>
            </>
          ) : step === "forgot-email" ? (
            <>
              <header className="flex flex-col gap-1 text-center items-center">
                <span className="w-10 h-10 rounded-full bg-orange-950/50 border border-orange-800 flex items-center justify-center text-orange-400 mb-1">
                  <KeyRound className="w-5 h-5" aria-hidden="true" />
                </span>
                <h1 className="font-headline text-headline-md text-ink-primary">
                  Reset your password
                </h1>
                <p className="font-body text-body-md text-slate-300">
                  Enter your account email and we will send a 6-digit reset
                  code.
                </p>
              </header>

              {error && (
                <div
                  role="alert"
                  className="bg-red-950/50 text-danger border border-red-800 rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              <form
                onSubmit={handleForgotEmailSubmit}
                className="flex flex-col gap-4"
              >
                <label htmlFor="forgot-email" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-slate-300">
                    Email
                  </span>
                  <input
                    id="forgot-email"
                    name="resetEmail"
                    type="email"
                    required
                    autoComplete="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="bg-canvas-raised text-ink-primary placeholder-[#9CA3AF] border border-slate-700 rounded-lg px-3.5 py-2 text-body-md focus:border-[#EA580C] focus:bg-slate-900 focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 btn-primary px-6 py-2.5 rounded-lg font-label text-label-lg transition-colors disabled:opacity-60 shadow-sm"
                >
                  {submitting && (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>{submitting ? "Sending Code..." : "Send Reset Code"}</span>
                </button>
              </form>

              <footer className="border-t border-slate-700 pt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setStep("credentials");
                    setIsSignIn(true);
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-slate-300 hover:text-ink-primary font-label text-label-md"
                >
                  Back to Sign In
                </button>
              </footer>
            </>
          ) : step === "forgot-reset" ? (
            <>
              <header className="flex flex-col gap-1 text-center items-center">
                <span className="w-10 h-10 rounded-full bg-orange-950/50 border border-orange-800 flex items-center justify-center text-orange-400 mb-1">
                  <KeyRound className="w-5 h-5" aria-hidden="true" />
                </span>
                <h1 className="font-headline text-headline-md text-ink-primary">
                  Set new password
                </h1>
                <p className="font-body text-body-md text-slate-300">
                  Enter the 6-digit code sent to{" "}
                  <span className="text-ink-primary font-semibold">
                    {resetEmail}
                  </span>
                  .
                </p>
              </header>

              {error && (
                <div
                  role="alert"
                  className="bg-red-950/50 text-danger border border-red-800 rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="bg-emerald-950/50 text-safe border border-emerald-800 rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {notice}
                </div>
              )}

              <form
                onSubmit={handleResetPasswordSubmit}
                className="flex flex-col gap-4"
              >
                <label htmlFor="reset-otp-code" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-slate-300">
                    6-Digit Reset Code
                  </span>
                  <input
                    id="reset-otp-code"
                    name="resetOtp"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    autoComplete="one-time-code"
                    value={resetOtp}
                    onChange={(e) =>
                      setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="123456"
                    className="bg-canvas-raised text-ink-primary placeholder-[#9CA3AF] border border-slate-700 rounded-lg px-4 py-2.5 font-mono text-mono-lg tracking-[0.35em] text-center focus:border-[#EA580C] focus:bg-slate-900 focus:outline-none"
                  />
                </label>

                <PasswordInput
                  id="reset-new-password"
                  label="New password"
                  value={resetPassword}
                  onChange={setResetPassword}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                />

                <div>
                  <PasswordInput
                    id="reset-confirm-password"
                    label="Confirm new password"
                    value={resetConfirmPassword}
                    onChange={setResetConfirmPassword}
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                    hasError={resetMismatch}
                  />
                  {resetMismatch && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-danger"
                    >
                      Passwords do not match.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || resetBlocked}
                  className="w-full inline-flex items-center justify-center gap-2 btn-primary px-6 py-2.5 rounded-lg font-label text-label-lg transition-colors disabled:opacity-60 shadow-sm"
                >
                  {submitting && (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {submitting ? "Updating Password..." : "Reset Password"}
                  </span>
                </button>
              </form>

              <footer className="border-t border-slate-700 pt-4 flex items-center justify-between gap-2 text-body-sm">
                <button
                  type="button"
                  onClick={handleResendResetOtp}
                  disabled={resending}
                  className="text-orange-400 hover:text-danger hover:underline font-label text-label-md disabled:opacity-50"
                >
                  {resending ? "Sending..." : "Resend Code"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep("credentials");
                    setIsSignIn(true);
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-slate-300 hover:text-ink-primary font-body text-body-sm"
                >
                  Back to Sign In
                </button>
              </footer>
            </>
          ) : (
            <>
              <header className="flex flex-col gap-1 text-center">
                <h1 className="font-headline text-headline-md text-ink-primary">
                  {isSignIn
                    ? "Sign in to SliceGuard AI"
                    : "Create your SliceGuard AI account"}
                </h1>
                <p className="font-body text-body-md text-slate-300">
                  Inspect G-code files, manage printer profiles, and track print
                  risk.
                </p>
              </header>

              {error && (
                <div
                  role="alert"
                  className="bg-red-950/50 text-danger border border-red-800 rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="bg-emerald-950/50 text-safe border border-emerald-800 rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {notice}
                </div>
              )}

              <form
                onSubmit={handleCredentialsSubmit}
                className="flex flex-col gap-4"
              >
                {!isSignIn && (
                  <label htmlFor="auth-name" className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-slate-300">
                      Name
                    </span>
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="bg-canvas-raised text-ink-primary placeholder-[#9CA3AF] border border-slate-700 rounded-lg px-3.5 py-2 text-body-md focus:border-[#EA580C] focus:bg-slate-900 focus:outline-none"
                    />
                  </label>
                )}

                <label htmlFor="auth-email" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-slate-300">
                    Email
                  </span>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="bg-canvas-raised text-ink-primary placeholder-[#9CA3AF] border border-slate-700 rounded-lg px-3.5 py-2 text-body-md focus:border-[#EA580C] focus:bg-slate-900 focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-1">
                  <PasswordInput
                    id="auth-password"
                    label="Password"
                    value={password}
                    onChange={setPassword}
                    placeholder={
                      isSignIn ? "Enter your password" : "Minimum 8 characters"
                    }
                    autoComplete={
                      isSignIn ? "current-password" : "new-password"
                    }
                  />
                  {isSignIn && (
                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(email.trim());
                          setError(null);
                          setNotice(null);
                          setStep("forgot-email");
                        }}
                        className="text-xs font-medium text-orange-400 hover:text-danger hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                </div>

                {!isSignIn && (
                  <div>
                    <PasswordInput
                      id="auth-confirm-password"
                      label="Confirm password"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      hasError={signUpMismatch}
                    />
                    {signUpMismatch && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-danger"
                      >
                        Passwords do not match.
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || signUpBlocked}
                  className="w-full inline-flex items-center justify-center gap-2 btn-primary px-6 py-2.5 rounded-lg font-label text-label-lg transition-colors mt-1 disabled:opacity-60 shadow-sm"
                >
                  {submitting && (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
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

              <footer className="border-t border-slate-700 pt-4 text-center">
                <p className="font-body text-body-md text-slate-300">
                  <span>
                    {isSignIn
                      ? "Don't have an account?"
                      : "Already have an account?"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignIn((prev) => !prev);
                      setConfirmPassword("");
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-orange-400 hover:text-danger hover:underline font-label text-label-md ml-1.5"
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
            className="font-body text-body-sm text-slate-300 hover:text-ink-primary"
          >
            ← Back to SliceGuard AI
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
        <div className="min-h-screen flex items-center justify-center bg-canvas-base bg-engineering-grid text-slate-300 font-body text-body-md">
          Loading...
        </div>
      }
    >
      <AuthFormInner />
    </Suspense>
  );
}
