import { z } from "zod";
import type { GcodeTelemetry } from "./gcode-parser";

export const DAILY_QUOTA_LIMIT = 20;

export const FILAMENT_TYPES = ["PLA", "PETG", "ABS", "ASA", "TPU"] as const;
export const FilamentTypeSchema = z.enum(FILAMENT_TYPES);
export type FilamentType = z.infer<typeof FilamentTypeSchema>;

export const SPEED_UNITS = ["mm/min", "mm/s"] as const;
export const SpeedUnitSchema = z.enum(SPEED_UNITS);
export type SpeedUnit = z.infer<typeof SpeedUnitSchema>;

export const RISK_LEVELS = ["low", "medium", "high", "critical"] as const;
export const RiskLevelSchema = z.enum(RISK_LEVELS);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const UuidSchema = z.string().uuid();

export const PreferencesPatchSchema = z
  .object({
    defaultFilament: FilamentTypeSchema.optional(),
    speedUnit: SpeedUnitSchema.optional(),
  })
  .refine(
    (data) => data.defaultFilament !== undefined || data.speedUnit !== undefined,
    { message: "At least one preference field is required." }
  );

export const GcodeTelemetrySchema = z.object({
  slicerHeader: z.string().nullable(),
  lineCount: z.number().int().nonnegative(),
  maxZHeightMm: z.number().nonnegative(),
  estimatedLayerCount: z.number().int().nonnegative(),
  hotendTempsC: z.array(z.number().nonnegative()),
  bedTempsC: z.array(z.number().nonnegative()),
  maxPrintSpeedMmMin: z.number().nonnegative(),
  maxTravelSpeedMmMin: z.number().nonnegative(),
  fanSpeedsPct: z.array(z.number().nonnegative()),
  retractionCount: z.number().int().nonnegative(),
  minRetractionMm: z.number().nonnegative().nullable(),
  maxRetractionMm: z.number().nonnegative().nullable(),
  hasAutoBedLeveling: z.boolean(),
}) satisfies z.ZodType<GcodeTelemetry>;

export const PrinterInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  nozzleMm: z.number().min(0.1).max(2.0),
  hotendMaxC: z.number().int().min(150).max(500),
  bedMaxC: z.number().int().min(0).max(200),
  buildXMm: z.number().int().min(50).max(1000),
  buildYMm: z.number().int().min(50).max(1000),
  buildZMm: z.number().int().min(50).max(1000),
  notes: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type PrinterInput = z.infer<typeof PrinterInputSchema>;

export const PrinterPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    nozzleMm: z.number().min(0.1).max(2.0),
    hotendMaxC: z.number().int().min(150).max(500),
    bedMaxC: z.number().int().min(0).max(200),
    buildXMm: z.number().int().min(50).max(1000),
    buildYMm: z.number().int().min(50).max(1000),
    buildZMm: z.number().int().min(50).max(1000),
    notes: z
      .string()
      .trim()
      .max(300)
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update.",
  });

export type PrinterPatchInput = z.infer<typeof PrinterPatchSchema>;

export const CreateAnalysisInputSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  filamentType: FilamentTypeSchema,
  printerId: z
    .string()
    .uuid()
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  telemetry: GcodeTelemetrySchema,
  photoDataUrl: z
    .string()
    .startsWith("data:image/jpeg;base64,")
    .max(1_500_000)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

export type CreateAnalysisInput = z.infer<typeof CreateAnalysisInputSchema>;

export const FeedbackInputSchema = z.object({
  wasAccurate: z.boolean(),
  actualOutcome: z
    .string()
    .trim()
    .max(400)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type FeedbackInput = z.infer<typeof FeedbackInputSchema>;

export const FailureModeSchema = z.object({
  mode: z.string(),
  severity: z.enum(["low", "medium", "high"]),
  zZoneMm: z.string().nullable(),
  evidence: z.string(),
});

export const SlicerFixSchema = z.object({
  parameter: z.string(),
  currentValue: z.string(),
  recommendedValue: z.string(),
  reason: z.string(),
});

export const PrintAuditOutputSchema = z.object({
  riskScore: z.number().int().min(0).max(100),
  riskLevel: RiskLevelSchema,
  diagnosisSummary: z.string(),
  failureModes: z.array(FailureModeSchema).min(1).max(5),
  slicerFixes: z.array(SlicerFixSchema).min(1).max(6),
});

export type PrintAuditOutput = z.infer<typeof PrintAuditOutputSchema>;
