import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { headers } from "next/headers";
import nodemailer from "nodemailer";
import { pool } from "./db";

const trustedOrigins = [
  process.env.NODE_ENV !== "production" ? "http://localhost:3000" : undefined,
  process.env.BETTER_AUTH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
    : undefined,
].filter((origin): origin is string => Boolean(origin && origin.trim()));

async function sendOtpViaGmail(email: string, otp: string, type: string) {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();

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
  });

  const subject =
    type === "email-verification"
      ? "Your SliceGuard AI 6-digit verification code"
      : type === "forget-password"
        ? "Your SliceGuard AI password reset code"
        : "Your SliceGuard AI security code";

  const text =
    type === "forget-password"
      ? `Your SliceGuard AI password reset code is ${otp}. It expires in 10 minutes.`
      : `Your SliceGuard AI verification code is ${otp}. It expires in 10 minutes.`;

  await transporter.sendMail({
    from: `SliceGuard AI <${gmailUser}>`,
    to: email,
    subject,
    text,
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
