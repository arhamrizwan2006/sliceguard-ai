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
  partDimensionsMm: z
    .object({
      x: z.number().nonnegative(),
      y: z.number().nonnegative(),
      z: z.number().nonnegative(),
    })
    .optional(),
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
  extrudedFilamentMm: z.number().nonnegative().optional(),
  estimatedWeightGrams: z.number().nonnegative().optional(),
  peakVolumetricFlowMm3s: z.number().nonnegative().optional(),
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

export const ADVISOR_ENV_TAGS = [
  "Outdoor / UV",
  "High Heat > 60°C",
  "Sub-Zero / Cold",
  "Waterproof / Moisture",
  "Chemical / Fuel Contact",
  "High Load-Bearing",
  "Impact / Vibration",
  "Flexible / Snap-Fit",
  "Precision Tolerance (±0.1mm)",
  "Food-Safe Contact",
  "Electronics / ESD Safe",
  "Lightweight / Thin-Wall",
] as const;

export const ProjectAdvisorInputSchema = z.object({
  projectGoal: z.string().trim().min(3).max(800),
  environmentTags: z.array(z.string().trim().min(1).max(60)).max(16).default([]),
  partDimensionsMm: z
    .object({
      x: z.number().nonnegative().max(2000),
      y: z.number().nonnegative().max(2000),
      z: z.number().nonnegative().max(2000),
    })
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  selectedFilament: FilamentTypeSchema.nullable()
    .optional()
    .transform((v) => v ?? null),
  selectedPrinterId: z
    .string()
    .uuid()
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  useOpenRouter: z.boolean().optional().default(false),
});

export type ProjectAdvisorInput = z.infer<typeof ProjectAdvisorInputSchema>;

export const DESIGN_RECOMMENDATION_CATEGORIES = [
  "Orientation & Strength",
  "Walls & Infill",
  "Tolerances & Geometry",
  "Bed Adhesion",
] as const;

export const ProjectAdvisorOutputSchema = z.object({
  recommendedFilament: z.object({
    primary: FilamentTypeSchema,
    runnerUp: FilamentTypeSchema,
    mismatchWarning: z.string().nullable(),
    reasoning: z.string(),
  }),
  recommendedPrinter: z.object({
    printerId: z.string().nullable(),
    printerName: z.string(),
    fitStatus: z.enum(["fits", "tight", "exceeds", "unverified"]),
    reasoning: z.string(),
  }),
  designRecommendations: z
    .array(
      z.object({
        category: z.enum(DESIGN_RECOMMENDATION_CATEGORIES),
        guidance: z.string(),
        rationale: z.string(),
      })
    )
    .min(4)
    .max(6),
  recommendedSlicerProfile: z.object({
    layerHeightMm: z.string(),
    wallLoops: z.string(),
    infillPct: z.string(),
    infillPattern: z.string(),
    nozzleTempC: z.string(),
    bedTempC: z.string(),
    coolingFanPct: z.string(),
    speedMmS: z.string(),
  }),
});

export type ProjectAdvisorOutput = z.infer<typeof ProjectAdvisorOutputSchema>;

export const CopilotMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
});

export const CopilotChatInputSchema = z.object({
  messages: z.array(CopilotMessageSchema).min(1).max(20),
  useOpenRouter: z.boolean().optional().default(false),
});

export type CopilotChatInput = z.infer<typeof CopilotChatInputSchema>;
