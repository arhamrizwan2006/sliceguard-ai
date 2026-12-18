import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (
    url.pathname.includes("/sign-in") ||
    url.pathname.includes("/sign-up")
  ) {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`auth:${ip}`, 30, 60_000);
    if (!limit.allowed) {
      return new Response(
        JSON.stringify({ error: "Too many authentication attempts. Please wait a minute." }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(limit.retryAfterSeconds),
          },
        }
      );
    }
  }
  return handler.POST(request);
}
