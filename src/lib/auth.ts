import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { headers } from "next/headers";
import nodemailer from "nodemailer";
import { pool } from "./db";
import { buildOtpEmailTemplate } from "./email";

function normalizeOriginUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/\/+$/, "");
}

const trustedOrigins = Array.from(
  new Set(
    [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "https://sliceguard-ai.vercel.app",
      normalizeOriginUrl(process.env.BETTER_AUTH_URL),
      normalizeOriginUrl(process.env.NEXT_PUBLIC_APP_URL),
      process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
        : undefined,
      process.env.VERCEL_URL?.trim()
        ? `https://${process.env.VERCEL_URL.trim()}`
        : undefined,
    ].filter((origin): origin is string => Boolean(origin))
  )
);

async function sendOtpViaGmail(email: string, otp: string, type: string) {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();
  const { subject, html, text } = buildOtpEmailTemplate(type, otp);

  if (!gmailUser || !gmailPass) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Email delivery is unavailable: GMAIL_USER or GMAIL_APP_PASSWORD is not configured."
      );
    }
    console.info(`[SliceGuard AI Dev OTP] type=${type} email=${email} code=${otp}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: gmailUser,
      pass: gmailPass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  await transporter.sendMail({
    from: `SliceGuard AI <${gmailUser}>`,
    to: email,
    subject,
    text,
    html,
  });
}

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: true,
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 600,
      allowedAttempts: 5,
      sendVerificationOnSignUp: true,
      overrideDefaultEmailVerification: true,
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendOtpViaGmail(email, otp, type);
      },
    }),
    nextCookies(),
  ],
});

export async function getAuthenticatedUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session?.user ?? null;
}
