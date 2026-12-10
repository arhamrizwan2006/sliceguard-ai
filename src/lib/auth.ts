import { APIError, betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { headers } from "next/headers";
import nodemailer from "nodemailer";
import { isValidCountryCurrencyPair } from "./currency";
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
    console.info(`[HaggleLab Dev OTP] type=${type} email=${email} code=${otp}`);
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
      ? "Your HaggleLab 6-digit verification code"
      : "Your HaggleLab security code";

  const text = `Your HaggleLab verification code is ${otp}. It expires in 10 minutes.`;

  await transporter.sendMail({
    from: `HaggleLab <${gmailUser}>`,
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
  user: {
    additionalFields: {
      country: {
        type: "string",
        required: false,
        input: true,
      },
      currency: {
        type: "string",
        required: false,
        defaultValue: "PKR",
        input: true,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const rawCountry =
            typeof user.country === "string" ? user.country.trim() : "";
          const rawCurrency =
            typeof user.currency === "string" ? user.currency.trim() : "";

          if (!rawCountry && !rawCurrency) {
            return {
              data: {
                ...user,
                country: "PK",
                currency: "PKR",
              },
            };
          }

          if (!isValidCountryCurrencyPair(rawCountry, rawCurrency)) {
            throw new APIError("BAD_REQUEST", {
              message: "Invalid or mismatched country and currency pair.",
            });
          }

          return {
            data: {
              ...user,
              country: rawCountry,
              currency: rawCurrency,
            },
          };
        },
      },
    },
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
