import { generateText, Output, type UserModelMessage } from "ai";
import { google } from "@ai-sdk/google";
import { pool } from "./db";
import type { GcodeTelemetry } from "./gcode-parser";
import {
  PRINT_AUDIT_PROMPT_VERSION,
  PRINT_AUDIT_SYSTEM_PROMPT,
} from "./prompts";
import {
  PrintAuditOutputSchema,
  type FilamentType,
  type PrintAuditOutput,
} from "./validators";

export interface PrinterProfileContext {
  id: string;
  name: string;
  nozzle_mm: number | string;
  hotend_max_c: number;
  bed_max_c: number;
  build_x_mm: number;
  build_y_mm: number;
  build_z_mm: number;
  notes: string | null;
}

interface RecentAnalysisRow {
  id: string;
  file_name: string;
  filament_type: string;
  risk_score: number;
  risk_level: string;
  diagnosis_summary: string;
  failure_modes: unknown;
  created_at: Date | string;
}

export interface RunPrintPreflightAuditParams {
  userId: string;
  fileName: string;
  filamentType: FilamentType;
  telemetry: GcodeTelemetry;
  printer: PrinterProfileContext | null;
  photoDataUrl?: string | null;
}

export interface RunPrintPreflightAuditResult {
  audit: PrintAuditOutput;
  modelVersion: string;
}

export async function runPrintPreflightAudit({
  userId,
  fileName,
  filamentType,
  telemetry,
  printer,
  photoDataUrl,
}: RunPrintPreflightAuditParams): Promise<RunPrintPreflightAuditResult> {
  const modelId = process.env.AI_MODEL?.trim() || "gemini-3.5-flash-lite";

  const recentResult = await pool.query<RecentAnalysisRow>(
    `SELECT id, file_name, filament_type, risk_score, risk_level, diagnosis_summary, failure_modes, created_at
     FROM print_analyses
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 3`,
    [userId]
  );

  const printerContext = printer
    ? {
        id: printer.id,
        name: printer.name,
        nozzleMm: Number(printer.nozzle_mm),
        hotendMaxC: printer.hotend_max_c,
        bedMaxC: printer.bed_max_c,
        buildVolumeMm: {
          x: printer.build_x_mm,
          y: printer.build_y_mm,
          z: printer.build_z_mm,
        },
        notes: printer.notes,
      }
    : "No saved printer profile selected (assume standard 0.40 mm nozzle, 260 C hotend limit, 100 C bed limit, 220x220x250 mm build volume).";

  const historyContext =
    recentResult.rows.length > 0
      ? recentResult.rows.map((row) => ({
          fileName: row.file_name,
          filamentType: row.filament_type,
          riskScore: row.risk_score,
          riskLevel: row.risk_level,
          diagnosisSummary: row.diagnosis_summary,
          failureModes: row.failure_modes,
          createdAt:
            row.created_at instanceof Date
              ? row.created_at.toISOString()
              : String(row.created_at),
        }))
      : [];

  const promptText = [
    `Perform a pre-flight FDM print risk audit for the following sliced G-code file.`,
    ``,
    `Target Print:`,
    `- File Name: ${fileName}`,
    `- Selected Filament: ${filamentType}`,
    `- Optional Photo Attached: ${photoDataUrl ? "Yes (inspect the attached JPEG image for bed prep, nozzle, first-layer, or filament issues)" : "No"}`,
    ``,
    `Printer Hardware Limits:`,
    JSON.stringify(printerContext, null, 2),
    ``,
    `Parsed G-Code Telemetry:`,
    JSON.stringify(telemetry, null, 2),
    ``,
    `User's Last ${historyContext.length} Print Analyses (Historical Context):`,
    JSON.stringify(historyContext, null, 2),
  ].join("\n");

  const content: UserModelMessage["content"] = photoDataUrl
    ? [
        { type: "text", text: promptText },
        { type: "image", image: photoDataUrl, mediaType: "image/jpeg" },
      ]
    : [{ type: "text", text: promptText }];

  const result = await generateText({
    model: google(modelId),
    system: PRINT_AUDIT_SYSTEM_PROMPT,
    output: Output.object({
      schema: PrintAuditOutputSchema,
    }),
    messages: [
      {
        role: "user",
        content,
      },
    ],
  });

  const audit: PrintAuditOutput = {
    ...result.output,
  };

  // Deterministic post-AI safety guardrail: exceeding printer's hotend or bed thermal limit is always critical.
  const maxHotendTemp = Math.max(0, ...telemetry.hotendTempsC);
  const maxBedTemp = Math.max(0, ...telemetry.bedTempsC);
  if (
    printer &&
    (maxHotendTemp > printer.hotend_max_c || maxBedTemp > printer.bed_max_c)
  ) {
    audit.riskLevel = "critical";
    audit.riskScore = Math.max(audit.riskScore, 92);
  }

  return {
    audit,
    modelVersion: `${modelId}:${PRINT_AUDIT_PROMPT_VERSION}`,
  };
}
