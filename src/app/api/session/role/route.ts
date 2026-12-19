import { NextResponse } from "next/server";
import { currentAccess } from "@/lib/route-access";

export async function GET() {
  const access = await currentAccess();
  return NextResponse.json(access ? { role: access.role } : { error: "Unauthorized" }, {
    status: access ? 200 : 401,
    headers: { "Cache-Control": "private, no-store" },
  });
}
