"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { AiCopilotLayoutShell } from "./AiCopilotDrawer";

type Account = { id: string; name: string; role: "admin" | "user" } | null;
const AccountContext = createContext<Account>(null);
export const useAccount = () => useContext(AccountContext);

export function AccountShell({ account, children }: { account: Account; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { data, isPending, error } = authClient.useSession();
  const changed = !isPending && !error && data?.user.id !== account?.id;

  useEffect(() => {
    if (changed && path !== "/auth") router.refresh();
  }, [changed, path, router]);

  if (changed && path !== "/auth") return <div className="min-h-screen" aria-busy="true" />;

  const personal = account?.role !== "admin" && path !== "/admin" && path !== "/auth";
  return (
    <AccountContext.Provider value={account}>
      {personal ? (
        <AiCopilotLayoutShell key={account?.id ?? "guest"} accountId={account?.id}>
          {children}
        </AiCopilotLayoutShell>
      ) : children}
    </AccountContext.Provider>
  );
}
