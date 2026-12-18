import { NextResponse } from "next/server";
import { normalizeUserRole, requireAdmin } from "@/lib/admin";
import { pool } from "@/lib/db";
import {
  DAILY_QUOTA_LIMIT,
  FILAMENT_TYPES,
  RISK_LEVELS,
  type FilamentType,
  type RiskLevel,
} from "@/lib/validators";

export const runtime = "nodejs";

function extractMaxNumber(arr: unknown): number {
  if (!Array.isArray(arr)) return 0;
  let max = 0;
  for (const item of arr) {
    if (typeof item === "number" && Number.isFinite(item) && item > max) {
      max = item;
    }
  }
  return max;
}

function didTriggerThermalGuardrail(
  telemetry: unknown,
  hotendMaxC: number | null,
  bedMaxC: number | null
): boolean {
  if (!telemetry || typeof telemetry !== "object") return false;
  const obj = telemetry as Record<string, unknown>;
  const maxHotend = extractMaxNumber(obj.hotendTempsC);
  const maxBed = extractMaxNumber(obj.bedTempsC);
  if (hotendMaxC !== null && maxHotend > hotendMaxC) return true;
  if (bedMaxC !== null && maxBed > bedMaxC) return true;
  return false;
}

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  try {
    const [kpiRes, chartRes, usersListRes, recentAuditsRes] = await Promise.all([
      pool.query<{
        total_users: number;
        verified_users: number;
        total_printers: number;
        total_audits: number;
        critical_catches: number;
        avg_risk_score: number;
        total_feedback: number;
        accurate_count: number;
        inaccurate_count: number;
        today_requests: number;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM "user") AS total_users,
           (SELECT COUNT(*)::int FROM "user" WHERE "emailVerified" = true) AS verified_users,
           (SELECT COUNT(*)::int FROM printer_profiles) AS total_printers,
           (SELECT COUNT(*)::int FROM print_analyses) AS total_audits,
           (SELECT COUNT(*)::int FROM print_analyses WHERE risk_level = 'critical') AS critical_catches,
           (SELECT COALESCE(ROUND(AVG(risk_score))::int, 0) FROM print_analyses) AS avg_risk_score,
           (SELECT COUNT(*)::int FROM analysis_feedback) AS total_feedback,
           (SELECT COUNT(*)::int FROM analysis_feedback WHERE was_accurate = true) AS accurate_count,
           (SELECT COUNT(*)::int FROM analysis_feedback WHERE was_accurate = false) AS inaccurate_count,
           (SELECT COALESCE(SUM(request_count), 0)::int FROM daily_usage WHERE usage_date = CURRENT_DATE) AS today_requests`
      ),
      pool.query<{
        risk_json: Array<{ level: RiskLevel; count: number }> | null;
        filament_json: Array<{ filament: FilamentType; count: number }> | null;
        volume_json: Array<{ date: string; label: string; count: number }> | null;
      }>(
        `SELECT
           (SELECT COALESCE(json_agg(t), '[]'::json)
            FROM (
              SELECT risk_level AS level, COUNT(*)::int AS count
              FROM print_analyses
              GROUP BY risk_level
            ) t) AS risk_json,
           (SELECT COALESCE(json_agg(t), '[]'::json)
            FROM (
              SELECT filament_type AS filament, COUNT(*)::int AS count
              FROM print_analyses
              GROUP BY filament_type
            ) t) AS filament_json,
           (SELECT COALESCE(json_agg(t ORDER BY t.date ASC), '[]'::json)
            FROM (
              SELECT TO_CHAR(d::date, 'YYYY-MM-DD') AS date,
                     TO_CHAR(d::date, 'Mon DD') AS label,
                     COALESCE(COUNT(a.id), 0)::int AS count
              FROM generate_series(
                CURRENT_DATE - INTERVAL '13 days',
                CURRENT_DATE,
                INTERVAL '1 day'
              ) AS d
              LEFT JOIN print_analyses a
                ON DATE(a.created_at) = d::date
              GROUP BY d::date
            ) t) AS volume_json`
      ),
      pool.query<{
        id: string;
        name: string | null;
        email: string;
        email_verified: boolean;
        role: string | null;
        created_at: Date;
        printer_count: number;
        audit_count: number;
        daily_quota_used: number;
      }>(
        `SELECT u.id,
                u.name,
                u.email,
                u."emailVerified" AS email_verified,
                u.role,
                u."createdAt" AS created_at,
                COALESCE(p.cnt, 0)::int AS printer_count,
                COALESCE(a.cnt, 0)::int AS audit_count,
                COALESCE(du.request_count, 0)::int AS daily_quota_used
         FROM "user" u
         LEFT JOIN (
           SELECT user_id, COUNT(*)::int AS cnt
           FROM printer_profiles
           GROUP BY user_id
         ) p ON p.user_id = u.id
         LEFT JOIN (
           SELECT user_id, COUNT(*)::int AS cnt
           FROM print_analyses
           GROUP BY user_id
         ) a ON a.user_id = u.id
         LEFT JOIN daily_usage du
           ON du.user_id = u.id AND du.usage_date = CURRENT_DATE
         ORDER BY u."createdAt" DESC`
      ),
      pool.query<{
        id: string;
        file_name: string;
        filament_type: FilamentType;
        risk_score: number;
        risk_level: RiskLevel;
        model_version: string;
        created_at: Date;
        parsed_telemetry: unknown;
        user_name: string | null;
        user_email: string;
        printer_name: string | null;
        hotend_max_c: number | null;
        bed_max_c: number | null;
      }>(
        `SELECT a.id,
                a.file_name,
                a.filament_type,
                a.risk_score,
                a.risk_level,
                a.model_version,
                a.created_at,
                a.parsed_telemetry,
                u.name AS user_name,
                u.email AS user_email,
                pr.name AS printer_name,
                pr.hotend_max_c,
                pr.bed_max_c
         FROM print_analyses a
         INNER JOIN "user" u ON u.id = a.user_id
         LEFT JOIN printer_profiles pr ON pr.id = a.printer_id
         ORDER BY a.created_at DESC
         LIMIT 30`
      ),
    ]);

    const kpiRow = kpiRes.rows[0];
    const totalUsers = kpiRow?.total_users ?? 0;
    const verifiedUsers = kpiRow?.verified_users ?? 0;
    const totalPrinters = kpiRow?.total_printers ?? 0;
    const totalAnalyses = kpiRow?.total_audits ?? 0;
    const criticalCatches = kpiRow?.critical_catches ?? 0;
    const avgRiskScore = kpiRow?.avg_risk_score ?? 0;

    const totalFeedbackCount = kpiRow?.total_feedback ?? 0;
    const feedbackAccurateCount = kpiRow?.accurate_count ?? 0;
    const feedbackInaccurateCount = kpiRow?.inaccurate_count ?? 0;
    const feedbackAccuracyPct =
      totalFeedbackCount > 0
        ? Math.round((feedbackAccurateCount / totalFeedbackCount) * 100)
        : null;

    const todayRequests = kpiRow?.today_requests ?? 0;

    const chartRow = chartRes.rows[0];
    const riskRows = Array.isArray(chartRow?.risk_json) ? chartRow.risk_json : [];
    const filamentRows = Array.isArray(chartRow?.filament_json)
      ? chartRow.filament_json
      : [];
    const volumeRows = Array.isArray(chartRow?.volume_json)
      ? chartRow.volume_json
      : [];

    const riskMap = new Map<RiskLevel, number>(
      riskRows.map((r) => [r.level, r.count])
    );
    const riskDistribution = RISK_LEVELS.map((level) => ({
      level,
      label: level.charAt(0).toUpperCase() + level.slice(1),
      count: riskMap.get(level) ?? 0,
    }));

    const filamentMap = new Map<FilamentType, number>(
      filamentRows.map((f) => [f.filament, f.count])
    );
    const filamentDistribution = FILAMENT_TYPES.map((filament) => ({
      filament,
      count: filamentMap.get(filament) ?? 0,
    }));

    const dailyAuditVolume = volumeRows.map((row) => ({
      date: row.date,
      label: row.label,
      count: row.count,
    }));

    const users = usersListRes.rows.map((u) => ({
      id: u.id,
      name: u.name ?? "Unnamed User",
      email: u.email,
      emailVerified: Boolean(u.email_verified),
      role: normalizeUserRole(u.role),
      createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at),
      printerCount: u.printer_count,
      auditCount: u.audit_count,
      dailyQuotaUsed: u.daily_quota_used,
      dailyQuotaLimit: DAILY_QUOTA_LIMIT,
    }));

    const recentAudits = recentAuditsRes.rows.map((a) => ({
      id: a.id,
      fileName: a.file_name,
      filamentType: a.filament_type,
      riskScore: a.risk_score,
      riskLevel: a.risk_level,
      modelVersion: a.model_version,
      createdAt: a.created_at instanceof Date ? a.created_at.toISOString() : String(a.created_at),
      userName: a.user_name ?? "Unnamed User",
      userEmail: a.user_email,
      printerName: a.printer_name ?? null,
      thermalGuardrailTriggered: didTriggerThermalGuardrail(
        a.parsed_telemetry,
        a.hotend_max_c,
        a.bed_max_c
      ),
    }));

    return NextResponse.json({
      currentAdminId: gate.user.id,
      kpis: {
        totalUsers,
        verifiedUsers,
        totalPrinters,
        totalAnalyses,
        criticalCatches,
        avgRiskScore,
        feedbackAccuracyPct,
        feedbackAccurateCount,
        feedbackInaccurateCount,
        totalFeedbackCount,
        todayRequests,
      },
      charts: {
        riskDistribution,
        filamentDistribution,
        dailyAuditVolume,
      },
      users,
      recentAudits,
    });
  } catch (error) {
    console.error("GET /api/admin/overview failed:", error);
    return NextResponse.json(
      { error: "Failed to load admin overview telemetry." },
      { status: 500 }
    );
  }
}
