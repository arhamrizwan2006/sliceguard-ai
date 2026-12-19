"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  Layers,
  Loader2,
  MessageSquare,
  Minus,
  Printer as PrinterIcon,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  ADVISOR_ENV_TAGS,
  DAILY_QUOTA_LIMIT,
  FILAMENT_TYPES,
  type FilamentType,
  type ProjectAdvisorOutput,
} from "@/lib/validators";

type CopilotMode = "chat" | "dfam";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  modelVersion?: string;
};

type PrinterOption = {
  id: string;
  name: string;
  build_x_mm: number;
  build_y_mm: number;
  build_z_mm: number;
};

const QUICK_STARTERS = [
  "Best filament for outdoor heat",
  "Fix ABS corner warping",
  "Strong robot arm print settings",
  "Tune TPU stringing",
] as const;

function parseFilamentParam(raw: string | null): FilamentType | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  return (FILAMENT_TYPES as readonly string[]).includes(upper)
    ? (upper as FilamentType)
    : null;
}

function fitStatusBadge(
  status: ProjectAdvisorOutput["recommendedPrinter"]["fitStatus"]
) {
  switch (status) {
    case "fits":
      return "border-emerald-400/25 bg-emerald-400/10 text-safe";
    case "tight":
      return "border-amber-400/25 bg-amber-400/10 text-warn";
    case "exceeds":
      return "border-red-400/25 bg-red-400/10 text-danger";
    default:
      return "border-white/10 bg-slate-800/70 text-slate-200";
  }
}

function triggerMarkdownDownload(filename: string, markdown: string) {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function withUnit(raw: string, unit: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "—") return trimmed || "—";
  if (unit === "°C") {
    if (/°\s*C/i.test(trimmed)) return trimmed;
    if (trimmed.endsWith("°")) return `${trimmed}C`;
    if (/c$/i.test(trimmed)) return `${trimmed.slice(0, -1).trim()} °C`;
    return `${trimmed} °C`;
  }
  if (unit === "%") {
    return trimmed.includes("%") ? trimmed : `${trimmed}%`;
  }
  if (unit === "mm/s") {
    return /mm\/(?:s|min)/i.test(trimmed) ? trimmed : `${trimmed} mm/s`;
  }
  if (unit === "mm") {
    return /mm$/i.test(trimmed) ? trimmed : `${trimmed} mm`;
  }
  return `${trimmed} ${unit}`;
}

function formatModelBadge(modelVersion: string): string {
  const base = modelVersion.split(":")[0].trim().toLowerCase();
  if (base === "openrouter/free") return "OpenRouter Free (Fallback)";
  if (base.includes("nemotron-3-super")) return "NVIDIA Nemotron 3 Super";
  if (base.includes("gemini-3.5-flash-lite")) return "Gemini 3.5 Flash-Lite";
  return modelVersion.split(":")[0];
}

function splitTableRow(line: string): string[] {
  const cleaned = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return cleaned.split("|").map((c) => c.trim());
}

function isTableDivider(line: string): boolean {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);
}

/** GFM-aware Markdown renderer supporting pipe tables, horizontal rules, task lists, headings, bold, and code. */
function FormattedMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);

  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={idx} className="font-semibold text-ink-primary">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={idx}
            className="rounded bg-slate-800/70 px-1 py-0.5 font-mono text-[11px] text-slate-100"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      blocks.push(<div key={`sp-${i}`} className="h-1" />);
      i += 1;
      continue;
    }

    // GFM Pipe Table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      const rows: string[][] = [];
      let r = i + 2;
      while (r < lines.length && lines[r].trim().includes("|") && !isTableDivider(lines[r])) {
        rows.push(splitTableRow(lines[r]));
        r += 1;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-lg border border-white/10 bg-canvas-raised"
        >
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="border-b border-white/10 bg-slate-800/70 text-slate-200">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-1.5 font-semibold">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 bg-slate-900">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="align-top">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 text-slate-200">
                      {renderInline(row[cIdx] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      i = r;
      continue;
    }

    // Horizontal Rule
    if (/^([-*_])(?:\s*\1){2,}$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-2 border-white/10" />);
      i += 1;
      continue;
    }

    // Task Checkbox (- [ ] / - [x])
    const taskMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      const checked = taskMatch[1].toLowerCase() === "x";
      blocks.push(
        <div key={`task-${i}`} className="flex items-start gap-2 pl-1 text-xs text-slate-200">
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[9px] font-bold ${
              checked
                ? "border-primary bg-primary text-canvas-base"
                : "border-slate-700 bg-slate-900"
            }`}
          >
            {checked ? "✓" : ""}
          </span>
          <span>{renderInline(taskMatch[2])}</span>
        </div>
      );
      i += 1;
      continue;
    }

    // Headings
    if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push(
        <p key={`h-${i}`} className="pt-1 text-xs font-bold text-ink-primary">
          {renderInline(trimmed.replace(/^#{1,3}\s+/, ""))}
        </p>
      );
      i += 1;
      continue;
    }

    // Standard bullet / numbered lists
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      blocks.push(
        <p key={`li-${i}`} className="pl-2.5 text-xs text-slate-200">
          {renderInline(trimmed)}
        </p>
      );
      i += 1;
      continue;
    }

    blocks.push(<p key={`p-${i}`}>{renderInline(trimmed)}</p>);
    i += 1;
  }

  return <div className="space-y-1.5 text-xs leading-relaxed text-slate-200">{blocks}</div>;
}

function CopilotUrlSync({
  onOpenFromUrl,
}: {
  onOpenFromUrl: (opts: {
    open: boolean;
    mode?: CopilotMode;
    printerId?: string | null;
    filament?: FilamentType | null;
  }) => void;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  useEffect(() => {
    const copilotParam = searchParams.get("copilot");
    const tabParam = searchParams.get("copilotMode");
    const printerId = searchParams.get("printerId");
    const filament = parseFilamentParam(searchParams.get("filament"));
    if (copilotParam === "open" || copilotParam === "dfam") {
      onOpenFromUrl({
        open: true,
        mode:
          tabParam === "chat"
            ? "chat"
            : tabParam === "dfam" || copilotParam === "dfam" || printerId
              ? "dfam"
              : undefined,
        printerId,
        filament,
      });
    } else {
      onOpenFromUrl({ open: false });
    }
  }, [pathname, searchParams, onOpenFromUrl]);

  return null;
}

// AccountShell remounts this component on account changes. Chat, printer data
// and planner inputs live only in React state, never in browser storage.
export function AiCopilotLayoutShell({
  accountId,
  children,
}: {
  accountId?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isSignedIn = Boolean(accountId);
  const preference = "sliceguard:copilot:open:" + (accountId ?? "guest");
  const [isOpen, setIsOpen] = useState(false);
  const [linked, setLinked] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const minimize = useRef<HTMLButtonElement>(null);

  function toggleDrawer(open: boolean) {
    setIsOpen(open);
    try {
      localStorage.setItem(preference, String(open));
    } catch {
      // The drawer still works when the browser blocks local storage.
    }
    if (!open && linked) {
      setLinked(false);
      const url = new URL(window.location.href);
      url.searchParams.delete("copilot");
      url.searchParams.delete("copilotMode");
      window.history.replaceState(null, "", url);
    }
    const focusTarget = open ? minimize : launcher;
    requestAnimationFrame(() => focusTarget.current?.focus({ preventScroll: true }));
  }

  const [mode, setMode] = useState<CopilotMode>("chat");
  const [useOpenRouter, setUseOpenRouter] = useState(false);
  const [printers, setPrinters] = useState<PrinterOption[]>([]);
  const [remainingQuota, setRemainingQuota] = useState<number | null>(null);

  // Chat sub-mode state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // DfAM Planner state
  const [projectGoal, setProjectGoal] = useState("");
  const [envTags, setEnvTags] = useState<string[]>([]);
  const [dimX, setDimX] = useState("");
  const [dimY, setDimY] = useState("");
  const [dimZ, setDimZ] = useState("");
  const [selectedFilament, setSelectedFilament] = useState<string>("");
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>("");
  const [dfamLoading, setDfamLoading] = useState(false);
  const [dfamError, setDfamError] = useState<string | null>(null);
  const [dfamResult, setDfamResult] = useState<ProjectAdvisorOutput | null>(null);
  const [dfamModelVersion, setDfamModelVersion] = useState<string | null>(null);
  const [copiedPreset, setCopiedPreset] = useState(false);
  const dfamReportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onQuotaUpdated(e: Event) {
      const detail = (e as CustomEvent<{ remainingQuota?: number }>).detail;
      if (detail && typeof detail.remainingQuota === "number") {
        setRemainingQuota(detail.remainingQuota);
      }
    }
    window.addEventListener("sliceguard:quota-updated", onQuotaUpdated);
    return () =>
      window.removeEventListener("sliceguard:quota-updated", onQuotaUpdated);
  }, []);

  useEffect(() => {
    if (!dfamResult) return;
    const t = setTimeout(() => {
      dfamReportRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
    return () => clearTimeout(t);
  }, [dfamResult]);

  useEffect(() => {
    // A deep link takes precedence over a saved closed preference.
    if (linked) {
      setIsOpen(true);
      return;
    }
    try {
      setIsOpen(pathname !== "/" && localStorage.getItem(preference) === "true");
    } catch {
      if (pathname === "/") setIsOpen(false);
    }
  }, [pathname, preference, linked]);

  useEffect(() => {
    if (!isOpen || !isSignedIn) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch("/api/printers", { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.printers)) {
          setPrinters(d.printers as PrinterOption[]);
        }
      })
      .catch(() => undefined);

    fetch("/api/stats", { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (
          d &&
          typeof d.dailyQuotaLimit === "number" &&
          typeof d.dailyQuotaUsed === "number"
        ) {
          setRemainingQuota(Math.max(0, d.dailyQuotaLimit - d.dailyQuotaUsed));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [isOpen, isSignedIn, pathname]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatLoading]);

  const handleOpenFromUrl = useRef(
    (opts: {
      open: boolean;
      mode?: CopilotMode;
      printerId?: string | null;
      filament?: FilamentType | null;
    }) => {
      setLinked(opts.open);
      if (opts.mode) setMode(opts.mode);
      if (opts.printerId) setSelectedPrinterId(opts.printerId);
      if (opts.filament) setSelectedFilament(opts.filament);
    }
  ).current;

  async function sendChatPrompt(textToSend?: string) {
    const prompt = (textToSend ?? chatInput).trim();
    if (!prompt || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: prompt,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setChatInput("");
    setChatError(null);
    setChatLoading(true);

    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.slice(-12).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          useOpenRouter,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.reply) {
        setChatError(
          res.status === 401
            ? "Sign in to chat with AI Copilot."
            : data?.error
              ? String(data.error)
              : "Could not get a copilot response."
        );
        return;
      }
      if (typeof data.remainingQuota === "number") {
        setRemainingQuota(data.remainingQuota);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: String(data.reply),
          modelVersion:
            typeof data.modelVersion === "string" ? data.modelVersion : undefined,
        },
      ]);
    } catch {
      setChatError("Network error contacting AI Copilot.");
    } finally {
      setChatLoading(false);
    }
  }

  function handleDownloadChat() {
    if (messages.length === 0) return;
    const md = [
      `# SliceGuard AI Copilot — Engineering Session`,
      `Exported: ${new Date().toISOString()}`,
      ``,
      ...messages.map((m) =>
        m.role === "user"
          ? `## User\n\n${m.content}\n`
          : `## SliceGuard AI Copilot${m.modelVersion ? ` (${m.modelVersion})` : ""}\n\n${m.content}\n`
      ),
    ].join("\n");
    triggerMarkdownDownload("sliceguard-copilot-chat.md", md);
  }

  function toggleEnvTag(tag: string) {
    setEnvTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleDfamSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (projectGoal.trim().length < 3) {
      setDfamError("Describe your project goal (at least 3 characters).");
      return;
    }
    setDfamLoading(true);
    setDfamError(null);
    setCopiedPreset(false);

    const parsedDims =
      dimX && dimY && dimZ
        ? {
            x: Math.max(0, Number(dimX)),
            y: Math.max(0, Number(dimY)),
            z: Math.max(0, Number(dimZ)),
          }
        : null;

    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectGoal: projectGoal.trim(),
          environmentTags: envTags,
          partDimensionsMm: parsedDims,
          selectedFilament: selectedFilament || null,
          selectedPrinterId: selectedPrinterId || null,
          useOpenRouter,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.recommendation) {
        setDfamError(
          res.status === 401
            ? "Sign in to run DfAM Planner."
            : data?.error
              ? String(data.error)
              : "DfAM Planner failed. Please try again."
        );
        return;
      }
      setDfamResult(data.recommendation as ProjectAdvisorOutput);
      setDfamModelVersion(
        typeof data.modelVersion === "string" ? data.modelVersion : null
      );
      if (typeof data.remainingQuota === "number") {
        setRemainingQuota(data.remainingQuota);
      }
    } catch {
      setDfamError("Network error calling DfAM Planner.");
    } finally {
      setDfamLoading(false);
    }
  }

  async function handleCopySlicerPreset() {
    if (!dfamResult) return;
    const p = dfamResult.recommendedSlicerProfile;
    const text = [
      `SliceGuard AI Slicer Baseline (${dfamResult.recommendedFilament.primary})`,
      `Printer: ${dfamResult.recommendedPrinter.printerName}`,
      `Layer Height: ${p.layerHeightMm}`,
      `Wall Loops: ${p.wallLoops}`,
      `Infill: ${p.infillPct} (${p.infillPattern})`,
      `Nozzle Temp: ${p.nozzleTempC}`,
      `Bed Temp: ${p.bedTempC}`,
      `Cooling Fan: ${p.coolingFanPct}`,
      `Print Speed: ${p.speedMmS}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedPreset(true);
      setTimeout(() => setCopiedPreset(false), 2000);
    } catch {
      setDfamError("Could not copy preset to clipboard.");
    }
  }

  function handleDownloadDfamReport() {
    if (!dfamResult) return;
    const p = dfamResult.recommendedSlicerProfile;
    const md = [
      `# SliceGuard AI — Engineering DfAM & Material Report`,
      `Generated: ${new Date().toISOString()}`,
      dfamModelVersion ? `Engine: ${dfamModelVersion}` : "",
      ``,
      `## Project Brief`,
      `- **Goal:** ${projectGoal}`,
      `- **Environment Tags:** ${envTags.length ? envTags.join(", ") : "None"}`,
      dimX || dimY || dimZ
        ? `- **Dimensions:** ${dimX || "?"} x ${dimY || "?"} x ${dimZ || "?"} mm`
        : "",
      ``,
      `## Recommended Filament: ${dfamResult.recommendedFilament.primary}`,
      `- **Runner-Up:** ${dfamResult.recommendedFilament.runnerUp}`,
      dfamResult.recommendedFilament.mismatchWarning
        ? `- **Mismatch Warning:** ${dfamResult.recommendedFilament.mismatchWarning}`
        : "",
      `- **Reasoning:** ${dfamResult.recommendedFilament.reasoning}`,
      ``,
      `## Saved Printer Fleet Match: ${dfamResult.recommendedPrinter.printerName} (${dfamResult.recommendedPrinter.fitStatus.toUpperCase()})`,
      `${dfamResult.recommendedPrinter.reasoning}`,
      ``,
      `## Slicer Baseline Target`,
      `| Setting | Target |`,
      `|---|---|`,
      `| Layer Height | ${p.layerHeightMm} |`,
      `| Wall Loops | ${p.wallLoops} |`,
      `| Infill | ${p.infillPct} (${p.infillPattern}) |`,
      `| Nozzle Temp | ${p.nozzleTempC} |`,
      `| Bed Temp | ${p.bedTempC} |`,
      `| Cooling Fan | ${p.coolingFanPct} |`,
      `| Print Speed | ${p.speedMmS} |`,
      ``,
      `## CAD & DfAM Engineering Rules`,
      ...dfamResult.designRecommendations.map(
        (r) => `### ${r.category}\n- **Guidance:** ${r.guidance}\n- **Rationale:** ${r.rationale}\n`
      ),
    ]
      .filter(Boolean)
      .join("\n");

    triggerMarkdownDownload("sliceguard-dfam-report.md", md);
  }

  const targetPrinterId =
    dfamResult?.recommendedPrinter.printerId || selectedPrinterId || "";
  const applyToInspectHref = dfamResult
    ? `/inspect?filament=${encodeURIComponent(dfamResult.recommendedFilament.primary)}${
        targetPrinterId
          ? `&printerId=${encodeURIComponent(targetPrinterId)}`
          : ""
      }`
    : "/inspect";

  return (
    <div
      className={
        isOpen
          ? "min-w-0 overflow-x-clip transition-[padding] duration-200 motion-reduce:transition-none xl:pr-[420px]"
          : "min-w-0 overflow-x-clip transition-[padding] duration-200 motion-reduce:transition-none"
      }
    >
      <Suspense fallback={null}>
        <CopilotUrlSync onOpenFromUrl={handleOpenFromUrl} />
      </Suspense>

      {children}

      {/* Floating Collapsed Circle Launcher */}
      {!isOpen && (
        <button
          type="button"
          ref={launcher}
          onClick={() => toggleDrawer(true)}
          aria-label="Open AI Copilot"
          className="group fixed bottom-20 right-2 z-50 flex h-11 w-11 min-[1400px]:right-6 items-center justify-center rounded-full border border-orange-400/25 bg-primary text-canvas-base shadow-lg transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2"
        >
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          <Sparkles
            className="absolute right-2.5 top-2.5 h-3 w-3 text-canvas-base"
            aria-hidden="true"
          />
          <span className="pointer-events-none absolute -top-9 right-0 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
            AI Copilot
          </span>
        </button>
      )}

      {/* Docked Right-Side Engineering Copilot Drawer */}
      {isOpen && (
        <aside
          onKeyDown={event => {
            if (event.key === "Escape") toggleDrawer(false);
          }}
          aria-label="AI Copilot"
          className="fixed bottom-0 right-0 top-14 z-40 flex w-full xl:top-0 flex-col border-l border-white/10 bg-canvas-raised text-ink-primary shadow-2xl sm:w-[420px]"
        >
          {/* Drawer Header */}
          <div className="border-b border-white/10 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-canvas-base">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-ink-primary">
                    AI Copilot
                  </h2>
                  <p className="truncate text-[11px] text-ink-secondary">
                    {isSignedIn
                      ? "Grounded in your saved printers and recent audits"
                      : "Sign in to use saved printers and audits"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                ref={minimize}
                onClick={() => toggleDrawer(false)}
                aria-label="Minimize AI Copilot"
                title="Minimize AI Copilot"
                className="shrink-0 rounded-md border border-white/10 p-1.5 text-ink-secondary transition-colors hover:bg-slate-700 hover:text-white"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Engine Toggle & Mode Switcher */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Copilot sub-mode"
                className="grid grid-cols-2 rounded-lg border border-white/10 bg-canvas-raised p-0.5 text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "chat"}
                  onClick={() => setMode("chat")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    mode === "chat"
                      ? "bg-slate-700 text-orange-200 shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <MessageSquare className="h-3 w-3" aria-hidden="true" />
                  AI Chat
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "dfam"}
                  onClick={() => setMode("dfam")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors ${
                    mode === "dfam"
                      ? "bg-slate-700 text-orange-200 shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Compass className="h-3 w-3" aria-hidden="true" />
                  DfAM Planner
                </button>
              </div>

              <div
                role="radiogroup"
                aria-label="AI Engine"
                className="inline-flex rounded-lg border border-white/10 bg-canvas-raised p-0.5 text-[11px]"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={!useOpenRouter}
                  onClick={() => setUseOpenRouter(false)}
                  className={`rounded-md px-2 py-1 font-semibold transition-colors ${
                    !useOpenRouter
                      ? "bg-slate-700 text-ink-primary shadow-sm"
                      : "text-ink-secondary hover:text-slate-100"
                  }`}
                >
                  Gemini 3.5
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={useOpenRouter}
                  onClick={() => setUseOpenRouter(true)}
                  className={`rounded-md px-2 py-1 font-semibold transition-colors ${
                    useOpenRouter
                      ? "bg-slate-700 text-orange-200 shadow-sm"
                      : "text-ink-secondary hover:text-slate-100"
                  }`}
                >
                  Nemotron 3
                </button>
              </div>
            </div>
          </div>

          {/* Drawer Content Area */}
          {mode === "chat" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Messages List */}
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-canvas-raised p-4">
                    <p className="text-xs font-bold text-ink-primary">
                      Ask anything about FDM printing, CAD tolerances, or slicer tuning
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      {isSignedIn
                        ? "Grounded in your saved printers and recent audits. Try a starter:"
                        : "Sign in to ground answers in your saved printers and audit history. Try a starter:"}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {QUICK_STARTERS.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          onClick={() => void sendChatPrompt(starter)}
                          className="rounded-md border border-white/10 bg-slate-900 px-2.5 py-1.5 text-left text-xs font-medium text-slate-200 transition-colors hover:border-primary/50 hover:text-orange-200"
                        >
                          {starter}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleDownloadChat}
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-canvas-raised px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-primary/50 hover:text-orange-200"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        Download Chat / Report (.md)
                      </button>
                    </div>
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl border p-3 ${
                          m.role === "user"
                            ? "ml-6 border-orange-400/25 bg-orange-400/10"
                            : "mr-3 border-white/10 bg-slate-900"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                          <span>
                            {m.role === "user" ? "You" : "SliceGuard Copilot"}
                          </span>
                          {m.modelVersion && (
                            <span className="truncate font-mono normal-case">
                              {formatModelBadge(m.modelVersion)}
                            </span>
                          )}
                        </div>
                        {m.role === "user" ? (
                          <p className="text-xs leading-relaxed text-slate-100">
                            {m.content}
                          </p>
                        ) : (
                          <FormattedMarkdown content={m.content} />
                        )}
                      </div>
                    ))}
                  </>
                )}

                {chatLoading && (
                  <div className="mr-3 flex items-center gap-2 rounded-xl border border-white/10 bg-canvas-raised p-3 text-xs text-slate-300">
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-orange-300"
                      aria-hidden="true"
                    />
                    Thinking with{" "}
                    {useOpenRouter ? "NVIDIA Nemotron 3 Super" : "Gemini 3.5"}…
                  </div>
                )}

                {chatError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-400/25 bg-red-400/10 p-2.5 text-xs text-danger"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    {chatError}
                  </div>
                )}
                <div ref={chatBottomRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendChatPrompt();
                }}
                className="border-t border-white/10 bg-canvas-raised p-3"
              >
                <label htmlFor="copilot-chat-input" className="sr-only">
                  Ask AI Copilot
                </label>
                <textarea
                  id="copilot-chat-input"
                  name="chatPrompt"
                  autoComplete="off"
                  rows={3}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendChatPrompt();
                    }
                  }}
                  placeholder="Ask about warping, nozzle temps, tolerances, infill strength… (Enter to send)"
                  className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-ink-primary focus:border-primary focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-secondary">
                    {useOpenRouter
                      ? "NVIDIA Nemotron 3 Super"
                      : "Gemini 3.5 Flash-Lite"}
                  </span>
                  <button
                    type="submit"
                    disabled={chatLoading || !chatInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-canvas-base transition-colors hover:bg-primary-hover disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Send
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* Full DfAM Spec Builder Sub-Mode */
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <form onSubmit={handleDfamSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="copilot-goal"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
                  >
                    Project Goal
                  </label>
                  <textarea
                    id="copilot-goal"
                    name="projectGoal"
                    autoComplete="off"
                    rows={3}
                    value={projectGoal}
                    onChange={(e) => setProjectGoal(e.target.value)}
                    placeholder="e.g. Outdoor UV-exposed drone battery bracket with M4 press-fit inserts"
                    required
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Operating Environment Tags (12)
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ADVISOR_ENV_TAGS.map((tag) => {
                      const active = envTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleEnvTag(tag)}
                          aria-pressed={active}
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? "border-primary bg-orange-400/10 text-orange-300"
                              : "border-white/10 bg-canvas-raised text-slate-200 hover:border-primary/40"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Dimensions mm (optional)
                  </span>
                  <div className="mt-1 grid grid-cols-3 gap-1.5">
                    <input
                      id="copilot-dim-x"
                      name="dimX"
                      type="number"
                      min="0"
                      step="any"
                      value={dimX}
                      onChange={(e) => setDimX(e.target.value)}
                      placeholder="X (mm)"
                      aria-label="Part width X in mm"
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs tabular-nums focus:border-primary focus:outline-none"
                    />
                    <input
                      id="copilot-dim-y"
                      name="dimY"
                      type="number"
                      min="0"
                      step="any"
                      value={dimY}
                      onChange={(e) => setDimY(e.target.value)}
                      placeholder="Y (mm)"
                      aria-label="Part depth Y in mm"
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs tabular-nums focus:border-primary focus:outline-none"
                    />
                    <input
                      id="copilot-dim-z"
                      name="dimZ"
                      type="number"
                      min="0"
                      step="any"
                      value={dimZ}
                      onChange={(e) => setDimZ(e.target.value)}
                      placeholder="Z (mm)"
                      aria-label="Part height Z in mm"
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs tabular-nums focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="copilot-fil"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
                    >
                      Filament
                    </label>
                    <select
                      id="copilot-fil"
                      name="selectedFilament"
                      value={selectedFilament}
                      onChange={(e) => setSelectedFilament(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                    >
                      <option value="">Auto-pick</option>
                      {FILAMENT_TYPES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="copilot-prn"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-300"
                    >
                      Saved Printer
                    </label>
                    <select
                      id="copilot-prn"
                      name="selectedPrinterId"
                      value={selectedPrinterId}
                      onChange={(e) => setSelectedPrinterId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                    >
                      <option value="">Auto-match fleet</option>
                      {printers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {dfamError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-400/25 bg-red-400/10 p-2.5 text-xs text-danger"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    {dfamError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={dfamLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-canvas-base transition-colors hover:bg-primary-hover disabled:opacity-50"
                >
                  {dfamLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {dfamLoading
                    ? "Running DfAM Planner…"
                    : "Run DfAM Planner"}
                </button>
              </form>

              {dfamResult && (
                <div ref={dfamReportRef} className="space-y-3 border-t border-white/10 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-primary">
                      Engineering Report
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadDfamReport}
                      className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-canvas-raised px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-primary/50 hover:text-orange-200"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      Download Full Report (.md)
                    </button>
                  </div>

                  {/* Filament Card */}
                  <div className="rounded-xl border border-white/10 bg-canvas-raised p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                        <Layers className="h-3 w-3 text-orange-300" />
                        Recommended Filament
                      </span>
                      <span className="rounded bg-primary px-2 py-0.5 text-xs font-bold text-canvas-base">
                        {dfamResult.recommendedFilament.primary}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-secondary">
                      Runner-up:{" "}
                      <strong className="text-slate-100">
                        {dfamResult.recommendedFilament.runnerUp}
                      </strong>
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                      {dfamResult.recommendedFilament.reasoning}
                    </p>
                  </div>

                  {dfamResult.recommendedFilament.mismatchWarning && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-400/25 bg-red-400/10 p-3 text-xs text-danger"
                    >
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                      <div>
                        <p className="font-bold">Filament Mismatch</p>
                        <p className="mt-0.5">
                          {dfamResult.recommendedFilament.mismatchWarning}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Fleet Match Card */}
                  <div className="rounded-xl border border-white/10 bg-canvas-raised p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                        <PrinterIcon className="h-3 w-3 text-orange-300" />
                        Fleet Match
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${fitStatusBadge(
                          dfamResult.recommendedPrinter.fitStatus
                        )}`}
                      >
                        {dfamResult.recommendedPrinter.fitStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-ink-primary">
                      {dfamResult.recommendedPrinter.printerName}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {dfamResult.recommendedPrinter.reasoning}
                    </p>
                  </div>

                  {/* Slicer Baseline Table */}
                  <div className="glass-card rounded-2xl p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink-primary">
                        Slicer Baseline Table
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopySlicerPreset()}
                        className="inline-flex items-center gap-1 rounded border border-white/10 bg-canvas-raised px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-primary/50 hover:text-orange-200"
                      >
                        {copiedPreset ? (
                          <>
                            <Check className="h-3 w-3 text-safe" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Slicer Preset
                          </>
                        )}
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                      {[
                        ["Layer", withUnit(dfamResult.recommendedSlicerProfile.layerHeightMm, "mm")],
                        ["Walls", dfamResult.recommendedSlicerProfile.wallLoops],
                        ["Infill", `${withUnit(dfamResult.recommendedSlicerProfile.infillPct, "%")} (${dfamResult.recommendedSlicerProfile.infillPattern})`],
                        ["Nozzle", withUnit(dfamResult.recommendedSlicerProfile.nozzleTempC, "°C")],
                        ["Bed", withUnit(dfamResult.recommendedSlicerProfile.bedTempC, "°C")],
                        ["Fan", withUnit(dfamResult.recommendedSlicerProfile.coolingFanPct, "%")],
                        ["Speed", withUnit(dfamResult.recommendedSlicerProfile.speedMmS, "mm/s")],
                      ].map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded border border-white/10 bg-canvas-raised px-2 py-1"
                        >
                          <span className="text-ink-secondary">{k}: </span>
                          <span className="font-mono font-semibold tabular-nums text-ink-primary">
                            {v}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 4-Category CAD/DfAM Rules */}
                  <div className="space-y-2">
                    <p className="flex items-center gap-1 text-xs font-bold text-ink-primary">
                      <Wrench className="h-3.5 w-3.5 text-orange-300" />
                      CAD &amp; DfAM Rules
                    </p>
                    {dfamResult.designRecommendations.map((r, i) => (
                      <div
                        key={`${r.category}-${i}`}
                        className="rounded-lg border border-white/10 bg-canvas-raised p-2.5 text-xs"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                          {r.category}
                        </p>
                        <p className="mt-0.5 font-semibold text-ink-primary">
                          {r.guidance}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                          {r.rationale}
                        </p>
                      </div>
                    ))}
                  </div>

                  <Link
                    href={applyToInspectHref}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-canvas-base transition-colors hover:bg-primary-hover"
                  >
                    Apply to Inspect
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Drawer Quota Footer */}
          {remainingQuota !== null && (
            <div className="flex items-center justify-between border-t border-white/10 bg-canvas-raised px-4 py-2 text-[11px] tabular-nums text-ink-secondary">
              <span>Daily AI quota remaining</span>
              <span className="font-semibold text-slate-100">
                {remainingQuota} / {DAILY_QUOTA_LIMIT}
              </span>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
