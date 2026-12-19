import { guardWorkspace } from "@/lib/route-access";
import { redirect } from "next/navigation";

export default async function AdvisorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await guardWorkspace();
  const sp = await searchParams;
  const params = new URLSearchParams();
  params.set("copilot", "open");
  if (typeof sp.printerId === "string" && sp.printerId) {
    params.set("printerId", sp.printerId);
  }
  if (typeof sp.filament === "string" && sp.filament) {
    params.set("filament", sp.filament);
  }
  redirect(`/inspect?${params.toString()}`);
}
