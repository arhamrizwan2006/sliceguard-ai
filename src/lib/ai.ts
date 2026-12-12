import { generateText, Output, type ModelMessage, type UserModelMessage } from "ai";
import { google } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { z } from "zod";
import { pool } from "./db";
import type { GcodeTelemetry } from "./gcode-parser";
import {
  PRINT_AUDIT_PROMPT_VERSION,
  PRINT_AUDIT_SYSTEM_PROMPT,
  PROJECT_ADVISOR_PROMPT_VERSION,
  PROJECT_ADVISOR_SYSTEM_PROMPT,
} from "./prompts";
import {
  PrintAuditOutputSchema,
  ProjectAdvisorOutputSchema,
  type CopilotChatInput,
  type FilamentType,
  type PrintAuditOutput,
  type ProjectAdvisorOutput,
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

export interface RunProjectDesignAdvisorParams {
  projectGoal: string;
  environmentTags: string[];
  partDimensionsMm?: { x: number; y: number; z: number } | null;
  selectedFilament?: FilamentType | null;
  selectedPrinterId?: string | null;
  printers: PrinterProfileContext[];
  useOpenRouter: boolean;
}

export interface RunProjectDesignAdvisorResult {
  recommendation: ProjectAdvisorOutput;
  modelVersion: string;
}

export interface RunCopilotChatParams {
  userId: string;
  messages: CopilotChatInput["messages"];
  printers: PrinterProfileContext[];
  useOpenRouter: boolean;
}

export interface RunCopilotChatResult {
  reply: string;
  modelVersion: string;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_OPENROUTER_MODEL = "nvidia/nemotron-3-super-120b-a12b:free";
const FALLBACK_OPENROUTER_MODEL = "openrouter/free";
const COPILOT_PROMPT_VERSION = "sliceguard-copilot-v1";

function getGeminiModelId(): string {
  return process.env.AI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function getPrimaryOpenRouterModelId(): string {
  return process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
}

function createOpenRouterClient() {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured.");
  }
  return createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
    headers: {
      "HTTP-Referer": "https://sliceguard-ai.vercel.app",
      "X-Title": "SliceGuard AI",
    },
  });
}

function stripThinkBlocks(rawText: string): string {
  return rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

/**
 * Extracts and parses a JSON object from an LLM response that may contain
 * `<think>...</think>` blocks, markdown code fences, or conversational wrapping.
 */
export function extractJsonObject(rawText: string): unknown {
  const withoutThink = stripThinkBlocks(rawText);
  const fenced = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : withoutThink;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("No JSON object found in model output.");
  }
  const sliced = candidate.slice(start, end + 1);
  return JSON.parse(sliced);
}

async function generateValidatedViaOpenRouter<T>(options: {
  modelId: string;
  system: string;
  content: UserModelMessage["content"];
  schema: z.ZodType<T>;
  schemaHint: string;
}): Promise<{ data: T; modelId: string }> {
  const openrouter = createOpenRouterClient();

  const callModel = async (
    targetModel: string,
    msgContent: UserModelMessage["content"]
  ) => {
    const res = await generateText({
      model: openrouter(targetModel),
      system: `${options.system}\n\nIMPORTANT: Respond with ONLY a valid JSON object matching this exact schema (no markdown commentary):\n${options.schemaHint}`,
      messages: [{ role: "user", content: msgContent }],
    });
    const parsedJson = extractJsonObject(res.text);
    return {
      data: options.schema.parse(parsedJson),
      modelId: targetModel,
    };
  };

  try {
    return await callModel(options.modelId, options.content);
  } catch (primaryErr) {
    // Always try secondary openrouter/free fallback when primary :free hits 429 or schema errors
    if (options.modelId !== FALLBACK_OPENROUTER_MODEL) {
      try {
        return await callModel(FALLBACK_OPENROUTER_MODEL, options.content);
      } catch (fallbackErr) {
        if (
          Array.isArray(options.content) &&
          options.content.some((p) => p.type === "image")
        ) {
          const textOnly = options.content
            .filter((p): p is { type: "text"; text: string } => p.type === "text")
            .map((p) => p.text)
            .join("\n");
          return await callModel(FALLBACK_OPENROUTER_MODEL, textOnly);
        }
        throw fallbackErr;
      }
    }
    throw primaryErr;
  }
}

const PRINT_AUDIT_SCHEMA_HINT = `{
  "riskScore": number (0..100 integer),
  "riskLevel": "low" | "medium" | "high" | "critical",
  "diagnosisSummary": string,
  "failureModes": [{ "mode": string, "severity": "low" | "medium" | "high", "zZoneMm": string | null, "evidence": string }] (1..5 items),
  "slicerFixes": [{ "parameter": string, "currentValue": string, "recommendedValue": string, "reason": string }] (1..6 items)
}`;

const ADVISOR_SCHEMA_HINT = `{
  "recommendedFilament": {
    "primary": "PLA" | "PETG" | "ABS" | "ASA" | "TPU",
    "runnerUp": "PLA" | "PETG" | "ABS" | "ASA" | "TPU",
    "mismatchWarning": string | null,
    "reasoning": string
  },
  "recommendedPrinter": {
    "printerId": string | null,
    "printerName": string,
    "fitStatus": "fits" | "tight" | "exceeds" | "unverified",
    "reasoning": string
  },
  "designRecommendations": [
    {
      "category": "Orientation & Strength" | "Walls & Infill" | "Tolerances & Geometry" | "Bed Adhesion",
      "guidance": string,
      "rationale": string
    }
  ] (4..6 items covering all 4 categories),
  "recommendedSlicerProfile": {
    "layerHeightMm": string,
    "wallLoops": string,
    "infillPct": string,
    "infillPattern": string,
    "nozzleTempC": string,
    "bedTempC": string,
    "coolingFanPct": string,
    "speedMmS": string
  }
}`;

function serializePrintersContext(printers: PrinterProfileContext[]) {
  if (printers.length === 0) {
    return "No saved printer profiles for this user.";
  }
  return printers.map((p) => ({
    id: p.id,
    name: p.name,
    nozzleMm: Number(p.nozzle_mm),
    hotendMaxC: p.hotend_max_c,
    bedMaxC: p.bed_max_c,
    buildVolumeMm: {
      x: p.build_x_mm,
      y: p.build_y_mm,
      z: p.build_z_mm,
    },
    notes: p.notes,
  }));
}

async function fetchRecentAnalyses(userId: string) {
  const recentResult = await pool.query<RecentAnalysisRow>(
    `SELECT id, file_name, filament_type, risk_score, risk_level, diagnosis_summary, failure_modes, created_at
     FROM print_analyses
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 3`,
    [userId]
  );

  return recentResult.rows.map((row) => ({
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
  }));
}

export async function runPrintPreflightAudit({
  userId,
  fileName,
  filamentType,
  telemetry,
  printer,
  photoDataUrl,
}: RunPrintPreflightAuditParams): Promise<RunPrintPreflightAuditResult> {
  const geminiModelId = getGeminiModelId();
  const primaryOpenRouterModel = getPrimaryOpenRouterModelId();

  const historyContext = await fetchRecentAnalyses(userId);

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

  let audit: PrintAuditOutput;
  let usedModelId = geminiModelId;

  try {
    const result = await generateText({
      model: google(geminiModelId),
      system: PRINT_AUDIT_SYSTEM_PROMPT,
      output: Output.object({
        schema: PrintAuditOutputSchema,
      }),
      messages: [{ role: "user", content }],
    });
    audit = PrintAuditOutputSchema.parse(result.output);
  } catch (geminiErr) {
    if (!process.env.OPENROUTER_API_KEY?.trim()) {
      throw geminiErr;
    }
    const fallbackTarget = photoDataUrl
      ? FALLBACK_OPENROUTER_MODEL
      : primaryOpenRouterModel;
    const fallback = await generateValidatedViaOpenRouter({
      modelId: fallbackTarget,
      system: PRINT_AUDIT_SYSTEM_PROMPT,
      content: photoDataUrl ? content : promptText,
      schema: PrintAuditOutputSchema,
      schemaHint: PRINT_AUDIT_SCHEMA_HINT,
    });
    audit = fallback.data;
    usedModelId = fallback.modelId;
  }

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
    modelVersion: `${usedModelId}:${PRINT_AUDIT_PROMPT_VERSION}`,
  };
}

export async function runProjectDesignAdvisor({
  projectGoal,
  environmentTags,
  partDimensionsMm,
  selectedFilament,
  selectedPrinterId,
  printers,
  useOpenRouter,
}: RunProjectDesignAdvisorParams): Promise<RunProjectDesignAdvisorResult> {
  const geminiModelId = getGeminiModelId();
  const primaryOpenRouterModel = getPrimaryOpenRouterModelId();

  const userPrompt = [
    `Evaluate the following 3D-printing project and return filament, saved-printer matching, DfAM design guidance, and slicer parameters.`,
    ``,
    `Project Goal: ${projectGoal}`,
    `Environment & Structural Tags: ${environmentTags.length > 0 ? environmentTags.join(", ") : "None specified"}`,
    `Pre-Selected Filament (by user, check for mismatches): ${selectedFilament ?? "None"}`,
    `Pre-Selected Printer ID (by user): ${selectedPrinterId ?? "None"}`,
    `Part Dimensions (mm): ${partDimensionsMm ? JSON.stringify(partDimensionsMm) : "Not measured / not provided"}`,
    ``,
    `User Saved Printer Profiles:`,
    JSON.stringify(serializePrintersContext(printers), null, 2),
  ].join("\n");

  const runGemini = async () => {
    const result = await generateText({
      model: google(geminiModelId),
      system: PROJECT_ADVISOR_SYSTEM_PROMPT,
      output: Output.object({
        schema: ProjectAdvisorOutputSchema,
      }),
      messages: [{ role: "user", content: userPrompt }],
    });
    return {
      data: ProjectAdvisorOutputSchema.parse(result.output),
      modelId: geminiModelId,
    };
  };

  let recommendation: ProjectAdvisorOutput;
  let usedModelId = geminiModelId;

  if (useOpenRouter) {
    try {
      // Try OPENROUTER_MODEL (Nemotron 3 Super) -> fallback openrouter/free -> fallback Gemini
      const orRes = await generateValidatedViaOpenRouter({
        modelId: primaryOpenRouterModel,
        system: PROJECT_ADVISOR_SYSTEM_PROMPT,
        content: userPrompt,
        schema: ProjectAdvisorOutputSchema,
        schemaHint: ADVISOR_SCHEMA_HINT,
      });
      recommendation = orRes.data;
      usedModelId = orRes.modelId;
    } catch {
      const gemRes = await runGemini();
      recommendation = gemRes.data;
      usedModelId = gemRes.modelId;
    }
  } else {
    try {
      const gemRes = await runGemini();
      recommendation = gemRes.data;
      usedModelId = gemRes.modelId;
    } catch (geminiErr) {
      if (!process.env.OPENROUTER_API_KEY?.trim()) {
        throw geminiErr;
      }
      const orRes = await generateValidatedViaOpenRouter({
        modelId: primaryOpenRouterModel,
        system: PROJECT_ADVISOR_SYSTEM_PROMPT,
        content: userPrompt,
        schema: ProjectAdvisorOutputSchema,
        schemaHint: ADVISOR_SCHEMA_HINT,
      });
      recommendation = orRes.data;
      usedModelId = orRes.modelId;
    }
  }

  // Deterministic volume verification when matching a saved printer + part dimensions
  if (partDimensionsMm && recommendation.recommendedPrinter.printerId) {
    const matched = printers.find(
      (p) => p.id === recommendation.recommendedPrinter.printerId
    );
    if (matched) {
      const exceedsX = partDimensionsMm.x > matched.build_x_mm;
      const exceedsY = partDimensionsMm.y > matched.build_y_mm;
      const exceedsZ = partDimensionsMm.z > matched.build_z_mm;
      if (exceedsX || exceedsY || exceedsZ) {
        recommendation.recommendedPrinter.fitStatus = "exceeds";
      }
    }
  }

  return {
    recommendation,
    modelVersion: `${usedModelId}:${PROJECT_ADVISOR_PROMPT_VERSION}`,
  };
}

export async function runCopilotChat({
  userId,
  messages,
  printers,
  useOpenRouter,
}: RunCopilotChatParams): Promise<RunCopilotChatResult> {
  const geminiModelId = getGeminiModelId();
  const primaryOpenRouterModel = getPrimaryOpenRouterModelId();
  const historyContext = await fetchRecentAnalyses(userId);

  const systemPrompt = [
    `You are SliceGuard AI Copilot (${COPILOT_PROMPT_VERSION}), an expert FDM 3D-printing, CAD/DfAM, slicer tuning, and print-failure troubleshooting assistant.`,
    `Give concise, quantitative, well-formatted Markdown answers with exact temperatures (°C), print speeds (mm/s and mm/min), cooling fan %, retraction lengths (mm), wall loops, infill %, and orientation guidance.`,
    `Always respect physical hardware limits when recommending temperatures (e.g., stock PTFE hotends max 250–260 °C vs. all-metal > 260 °C).`,
    ``,
    `User's Saved Printer Fleet:`,
    JSON.stringify(serializePrintersContext(printers), null, 2),
    ``,
    `User's Recent Pre-Flight Audits:`,
    JSON.stringify(historyContext, null, 2),
  ].join("\n");

  const aiMessages: ModelMessage[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const callGemini = async () => {
    const res = await generateText({
      model: google(geminiModelId),
      system: systemPrompt,
      messages: aiMessages,
    });
    return {
      reply: stripThinkBlocks(res.text),
      modelId: geminiModelId,
    };
  };

  const callOpenRouterWithFallback = async () => {
    const openrouter = createOpenRouterClient();
    try {
      const res = await generateText({
        model: openrouter(primaryOpenRouterModel),
        system: systemPrompt,
        messages: aiMessages,
      });
      const text = stripThinkBlocks(res.text);
      if (!text) throw new Error("Empty OpenRouter response.");
      return { reply: text, modelId: primaryOpenRouterModel };
    } catch {
      const res = await generateText({
        model: openrouter(FALLBACK_OPENROUTER_MODEL),
        system: systemPrompt,
        messages: aiMessages,
      });
      const text = stripThinkBlocks(res.text);
      if (!text) throw new Error("Empty OpenRouter fallback response.");
      return { reply: text, modelId: FALLBACK_OPENROUTER_MODEL };
    }
  };

  let out: { reply: string; modelId: string };
  if (useOpenRouter) {
    try {
      out = await callOpenRouterWithFallback();
    } catch {
      out = await callGemini();
    }
  } else {
    try {
      out = await callGemini();
    } catch (geminiErr) {
      if (!process.env.OPENROUTER_API_KEY?.trim()) {
        throw geminiErr;
      }
      out = await callOpenRouterWithFallback();
    }
  }

  return {
    reply: out.reply,
    modelVersion: `${out.modelId}:${COPILOT_PROMPT_VERSION}`,
  };
}
