"use client";

import { useEffect, useState } from "react";

export function getTierColorTokens(level: string, score: number) {
  const normalized = level.toLowerCase();
  if (normalized === "critical" || score >= 85) {
    return {
      stroke: "#DC2626",
      track: "#FEE2E2",
      text: "text-red-700",
      badge: "border-red-200 bg-red-100 text-red-800",
      fillBg: "bg-red-50/80 border-red-200",
      label: "Critical",
    };
  }
  if (normalized === "high" || score >= 65) {
    return {
      stroke: "#EA580C",
      track: "#FFEDD5",
      text: "text-orange-700",
      badge: "border-orange-200 bg-orange-100 text-orange-800",
      fillBg: "bg-orange-50/80 border-orange-200",
      label: "High",
    };
  }
  if (normalized === "medium" || score >= 35) {
    return {
      stroke: "#D97706",
      track: "#FEF3C7",
      text: "text-amber-700",
      badge: "border-amber-200 bg-amber-100 text-amber-800",
      fillBg: "bg-amber-50/80 border-amber-200",
      label: "Medium",
    };
  }
  return {
    stroke: "#059669",
    track: "#D1FAE5",
    text: "text-emerald-700",
    badge: "border-emerald-200 bg-emerald-100 text-emerald-800",
    fillBg: "bg-emerald-50/80 border-emerald-200",
    label: "Low",
  };
}

interface RiskGaugeSvgProps {
  score: number;
  level: string;
  size?: number;
  strokeWidth?: number;
  animateOnMount?: boolean;
}

/** Animated circular SVG risk gauge reusable for /inspect (full) and /history (compact). */
export function RiskGaugeSvg({
  score,
  level,
  size = 104,
  strokeWidth = 9,
  animateOnMount = true,
}: RiskGaugeSvgProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const [displayScore, setDisplayScore] = useState(animateOnMount ? 0 : clamped);

  useEffect(() => {
    if (!animateOnMount) {
      setDisplayScore(clamped);
      return;
    }
    setDisplayScore(0);
    const id = requestAnimationFrame(() => {
      setDisplayScore(clamped);
    });
    return () => cancelAnimationFrame(id);
  }, [clamped, animateOnMount]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (displayScore / 100) * circumference;
  const tokens = getTierColorTokens(level, clamped);
  const isCompact = size <= 64;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Risk score ${clamped} out of 100 (${tokens.label})`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tokens.track}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tokens.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 750ms cubic-bezier(0.16, 1, 0.3, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`${isCompact ? "text-xs" : "text-xl"} font-extrabold ${tokens.text}`}>
          {clamped}
        </span>
        {!isCompact && (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            / 100
          </span>
        )}
      </div>
    </div>
  );
}

type FailureModeItem = {
  mode: string;
  severity: string;
  zZone?: string | null;
  description?: string | null;
};

type ZoneKey = "first" | "mid" | "upper";

function classifyFailureZones(m: FailureModeItem): ZoneKey[] {
  const z = (m.zZone ?? "").toLowerCase();
  const text = `${m.mode} ${m.description ?? ""}`.toLowerCase();
  const hits = new Set<ZoneKey>();

  if (
    /layer\s*0|layer\s*1|first\s*layer|bed|adhesion|0\.0|0-0\.4|0\s*to\s*0\.4|0\.2|0\.3|brim|level/i.test(
      `${z} ${text}`
    )
  ) {
    hits.add("first");
  }
  if (/upper|top|overhang|bridge|roof|tall|tower|spire|heat\s*creep/i.test(`${z} ${text}`)) {
    hits.add("upper");
  }
  if (
    /mid|all\s*layer|entire|full|thermal|hotend|ptfe|retraction|string|extrud|speed|delamin|warp/i.test(
      `${z} ${text}`
    )
  ) {
    hits.add("mid");
  }

  // Numeric range heuristic e.g. "12-40 mm" or "Z = 25"
  const numMatch = z.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const val = Number(numMatch[1]);
    if (val <= 0.6) hits.add("first");
    else if (val >= 20) hits.add("upper");
    else hits.add("mid");
  }

  if (hits.size === 0) hits.add("mid");
  return Array.from(hits);
}

function severityRank(s: string): number {
  const n = s.toLowerCase();
  if (n === "critical") return 4;
  if (n === "high") return 3;
  if (n === "medium") return 2;
  return 1;
}

interface ZHeightZoneVisualizerProps {
  failureModes: FailureModeItem[];
  maxZHeightMm?: number;
}

/** SVG vertical print-bed cross-section highlighting flagged Z-height print zones. */
export function ZHeightZoneVisualizer({
  failureModes,
  maxZHeightMm,
}: ZHeightZoneVisualizerProps) {
  const zoneStatus: Record<ZoneKey, { rank: number; level: string; modes: string[] }> = {
    first: { rank: 0, level: "low", modes: [] },
    mid: { rank: 0, level: "low", modes: [] },
    upper: { rank: 0, level: "low", modes: [] },
  };

  for (const m of failureModes) {
    const rank = severityRank(m.severity);
    for (const zk of classifyFailureZones(m)) {
      zoneStatus[zk].modes.push(m.mode);
      if (rank > zoneStatus[zk].rank) {
        zoneStatus[zk].rank = rank;
        zoneStatus[zk].level = m.severity;
      }
    }
  }

  const zones: Array<{
    key: ZoneKey;
    label: string;
    range: string;
    y: number;
    h: number;
  }> = [
    {
      key: "upper",
      label: "Upper / Overhangs",
      range: maxZHeightMm && maxZHeightMm > 1 ? `Top → ${maxZHeightMm} mm` : "Upper Layers",
      y: 22,
      h: 64,
    },
    {
      key: "mid",
      label: "Mid-Print Layers",
      range: "Core Body / Infill",
      y: 92,
      h: 72,
    },
    {
      key: "first",
      label: "First Layer",
      range: "Z = 0–0.4 mm",
      y: 170,
      h: 36,
    },
  ];

  function zoneFill(rank: number, level: string) {
    if (rank === 0) return { fill: "#ECFDF5", stroke: "#10B981", badge: "Clear", text: "text-emerald-700 bg-emerald-50 border-emerald-200" };
    const tokens = getTierColorTokens(level, rank * 25);
    if (tokens.label === "Critical") return { fill: "#FEE2E2", stroke: "#DC2626", badge: "Critical", text: tokens.badge };
    if (tokens.label === "High") return { fill: "#FFEDD5", stroke: "#EA580C", badge: "High", text: tokens.badge };
    if (tokens.label === "Medium") return { fill: "#FEF3C7", stroke: "#D97706", badge: "Medium", text: tokens.badge };
    return { fill: "#ECFDF5", stroke: "#059669", badge: "Low", text: tokens.badge };
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">Z-height failure zones</h3>
        {typeof maxZHeightMm === "number" && maxZHeightMm > 0 && (
          <span className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-slate-600">
            Max Z: {maxZHeightMm} mm
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Cross-section of print height showing which vertical bands need attention.
      </p>

      <div className="mt-4 grid min-w-0 items-center gap-4 sm:grid-cols-[132px_minmax(0,1fr)]">
        <svg
          viewBox="0 0 132 224"
          className="mx-auto h-52 w-32 shrink-0"
          role="img"
          aria-label="Vertical print Z-height cross-section diagram"
        >
          {/* Vertical Z axis scale */}
          <line x1="16" y1="22" x2="16" y2="206" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="12" y="16" fontSize="9" fontWeight="700" fill="#64748B" textAnchor="middle">
            +Z
          </text>
          <circle cx="16" cy="22" r="2.5" fill="#EA580C" />

          {zones.map((z) => {
            const st = zoneStatus[z.key];
            const palette = zoneFill(st.rank, st.level);
            return (
              <g key={z.key}>
                <rect
                  x="28"
                  y={z.y}
                  width="92"
                  height={z.h}
                  rx="8"
                  fill={palette.fill}
                  stroke={palette.stroke}
                  strokeWidth={st.rank > 0 ? 2 : 1.2}
                />
                <text
                  x="74"
                  y={z.y + z.h / 2 + 3}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#0F172A"
                >
                  {z.key === "first" ? "Layer 0–1" : z.key === "mid" ? "Mid Layers" : "Upper Zones"}
                </text>
              </g>
            );
          })}

          {/* Heated Print Bed Base */}
          <rect x="20" y="210" width="108" height="10" rx="3" fill="#0F172A" />
          <line x1="26" y1="213" x2="122" y2="213" stroke="#EA580C" strokeWidth="1.5" />
        </svg>

        <div className="min-w-0 space-y-2.5 overflow-hidden">
          {zones.map((z) => {
            const st = zoneStatus[z.key];
            const palette = zoneFill(st.rank, st.level);
            return (
              <div
                key={z.key}
                className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 transition-colors hover:border-orange-300/70"
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-bold text-slate-900">{z.label}</span>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${palette.text}`}>
                    {palette.badge}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{z.range}</p>
                {st.modes.length > 0 && (
                  <p
                    className="mt-1 min-w-0 break-words whitespace-normal line-clamp-2 text-[11px] font-medium leading-snug text-slate-700"
                    title={st.modes.join(", ")}
                  >
                    {st.modes[0]}
                    {st.modes.length > 1 ? ` (+${st.modes.length - 1})` : ""}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
