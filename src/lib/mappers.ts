import type { GcodeTelemetry } from "./gcode-parser";
import type { FilamentType, PrintAuditOutput, RiskLevel } from "./validators";

export interface PrinterRow {
  id: string;
  user_id: string;
  name: string;
  nozzle_mm: string | number;
  hotend_max_c: number;
  bed_max_c: number;
  build_x_mm: number;
  build_y_mm: number;
  build_z_mm: number;
  notes: string | null;
  created_at: Date | string;
}

export interface PrinterDto {
  id: string;
  userId: string;
  name: string;
  nozzleMm: number;
  hotendMaxC: number;
  bedMaxC: number;
  buildXMm: number;
  buildYMm: number;
  buildZMm: number;
  notes: string | null;
  createdAt: string;
}

export interface FeedbackRow {
  id: string;
  analysis_id: string;
  user_id: string;
  was_accurate: boolean;
  actual_outcome: string | null;
  created_at: Date | string;
}

export interface FeedbackDto {
  id: string;
  analysisId: string;
  userId?: string;
  wasAccurate: boolean;
  actualOutcome: string | null;
  createdAt: string;
}

export interface AnalysisRow {
  id: string;
  user_id: string;
  printer_id: string | null;
  printer_name?: string | null;
  file_name: string;
  filament_type: FilamentType;
  parsed_telemetry: GcodeTelemetry;
  photo_data_url: string | null;
  risk_score: number;
  risk_level: RiskLevel;
  diagnosis_summary: string;
  failure_modes: PrintAuditOutput["failureModes"];
  slicer_fixes: PrintAuditOutput["slicerFixes"];
  model_version: string;
  created_at: Date | string;
  feedback_id?: string | null;
  feedback_was_accurate?: boolean | null;
  feedback_actual_outcome?: string | null;
  feedback_created_at?: Date | string | null;
}

export interface AnalysisDto {
  id: string;
  userId: string;
  printerId: string | null;
  printerName: string | null;
  fileName: string;
  filamentType: FilamentType;
  telemetry: GcodeTelemetry;
  photoDataUrl: string | null;
  riskScore: number;
  riskLevel: RiskLevel;
  diagnosisSummary: string;
  failureModes: PrintAuditOutput["failureModes"];
  slicerFixes: PrintAuditOutput["slicerFixes"];
  modelVersion: string;
  createdAt: string;
  feedback: FeedbackDto | null;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export function mapPrinterRow(row: PrinterRow): PrinterDto {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    nozzleMm: Number(row.nozzle_mm),
    hotendMaxC: row.hotend_max_c,
    bedMaxC: row.bed_max_c,
    buildXMm: row.build_x_mm,
    buildYMm: row.build_y_mm,
    buildZMm: row.build_z_mm,
    notes: row.notes,
    createdAt: toIsoString(row.created_at),
  };
}

export function mapFeedbackRow(row: FeedbackRow): FeedbackDto {
  return {
    id: row.id,
    analysisId: row.analysis_id,
    userId: row.user_id,
    wasAccurate: row.was_accurate,
    actualOutcome: row.actual_outcome,
    createdAt: toIsoString(row.created_at),
  };
}

export function mapAnalysisRow(row: AnalysisRow): AnalysisDto {
  const feedback: FeedbackDto | null =
    row.feedback_id &&
    row.feedback_was_accurate !== null &&
    row.feedback_was_accurate !== undefined &&
    row.feedback_created_at
      ? {
          id: row.feedback_id,
          analysisId: row.id,
          wasAccurate: row.feedback_was_accurate,
          actualOutcome: row.feedback_actual_outcome ?? null,
          createdAt: toIsoString(row.feedback_created_at),
        }
      : null;

  return {
    id: row.id,
    userId: row.user_id,
    printerId: row.printer_id,
    printerName: row.printer_name ?? null,
    fileName: row.file_name,
    filamentType: row.filament_type,
    telemetry: row.parsed_telemetry,
    photoDataUrl: row.photo_data_url,
    riskScore: row.risk_score,
    riskLevel: row.risk_level,
    diagnosisSummary: row.diagnosis_summary,
    failureModes: row.failure_modes,
    slicerFixes: row.slicer_fixes,
    modelVersion: row.model_version,
    createdAt: toIsoString(row.created_at),
    feedback,
  };
}
