import type { FilamentType } from "./validators";

export interface GcodePatchDiff {
  lineNumber: number;
  original: string;
  updated: string;
  reason: string;
}

export interface PatchGcodeResult {
  patchedGcode: string;
  diffs: GcodePatchDiff[];
  patchCount: number;
}

interface PatchPrinterLimits {
  hotend_max_c: number;
  bed_max_c: number;
}

const ABS_ASA_MAX_FAN_PWM = 64; // ~25% of 255

function replaceSParam(code: string, newSValue: number): string {
  if (/S-?\d+(?:\.\d+)?/i.test(code)) {
    return code.replace(/S-?\d+(?:\.\d+)?/i, `S${newSValue}`);
  }
  return `${code.trim()} S${newSValue}`;
}

function getSParam(code: string): number | null {
  const m = code.match(/(?:^|[^A-Z])S(-?\d+(?:\.\d+)?)/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

/**
 * Deterministically patches unsafe G-code commands in-browser:
 * 1. Clamps M104/M109 hotend temperatures exceeding hotend_max_c (default 260 C).
 * 2. Clamps M140/M190 bed temperatures exceeding bed_max_c (default 100 C).
 * 3. Caps M106 fan speed at S64 (~25%) for ABS/ASA to reduce warping/delamination.
 * 4. Injects M420 S1 after the initial G28 homing command if neither G29 nor M420 S1 exists.
 */
export function patchGcodeSafely(options: {
  rawGcode: string;
  filamentType: FilamentType;
  printer: PatchPrinterLimits | null;
}): PatchGcodeResult {
  const { rawGcode, filamentType, printer } = options;
  const lineEnding = rawGcode.includes("\r\n") ? "\r\n" : "\n";
  const lines = rawGcode === "" ? [] : rawGcode.split(/\r\n|\r|\n/);

  const hotendMax = printer?.hotend_max_c ?? 260;
  const bedMax = printer?.bed_max_c ?? 100;
  const capAbsAsaFan = filamentType === "ABS" || filamentType === "ASA";

  const hasExistingLeveling = lines.some((line) => {
    const code = line.split(";")[0].trim();
    return /^G29(?![0-9.])/i.test(code) || /^M420(?![0-9.])/i.test(code);
  });

  const diffs: GcodePatchDiff[] = [];
  const outLines: string[] = [];
  let injectedM420 = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineNumber = i + 1;
    const semiIdx = rawLine.indexOf(";");
    const codePart = semiIdx >= 0 ? rawLine.slice(0, semiIdx) : rawLine;
    const commentPart = semiIdx >= 0 ? rawLine.slice(semiIdx) : "";
    const trimmedCode = codePart.trim();

    if (trimmedCode === "") {
      outLines.push(rawLine);
      continue;
    }

    // 1. Hotend temp limit clamp (M104 / M109)
    if (/^M10[49](?![0-9.])/i.test(trimmedCode)) {
      const temp = getSParam(trimmedCode);
      if (temp !== null && temp > hotendMax) {
        const clampedCode = replaceSParam(trimmedCode, hotendMax);
        const updatedLine = commentPart
          ? `${clampedCode} ${commentPart} ; SliceGuard clamped ${temp}C -> ${hotendMax}C`
          : `${clampedCode} ; SliceGuard clamped ${temp}C -> ${hotendMax}C`;
        diffs.push({
          lineNumber,
          original: rawLine,
          updated: updatedLine,
          reason: `Clamped hotend from ${temp} °C to printer limit ${hotendMax} °C`,
        });
        outLines.push(updatedLine);
        continue;
      }
    }

    // 2. Bed temp limit clamp (M140 / M190)
    if (/^M1[49]0(?![0-9.])/i.test(trimmedCode)) {
      const temp = getSParam(trimmedCode);
      if (temp !== null && temp > bedMax) {
        const clampedCode = replaceSParam(trimmedCode, bedMax);
        const updatedLine = commentPart
          ? `${clampedCode} ${commentPart} ; SliceGuard clamped bed ${temp}C -> ${bedMax}C`
          : `${clampedCode} ; SliceGuard clamped bed ${temp}C -> ${bedMax}C`;
        diffs.push({
          lineNumber,
          original: rawLine,
          updated: updatedLine,
          reason: `Clamped bed from ${temp} °C to printer limit ${bedMax} °C`,
        });
        outLines.push(updatedLine);
        continue;
      }
    }

    // 3. ABS / ASA cooling fan cap (M106 S > 64 or bare M106)
    if (capAbsAsaFan && /^M106(?![0-9.])/i.test(trimmedCode)) {
      const sVal = getSParam(trimmedCode);
      const effectiveS = sVal === null ? 255 : sVal;
      if (effectiveS > ABS_ASA_MAX_FAN_PWM) {
        const prevPct = Math.round((effectiveS / 255) * 100);
        const updatedCode = replaceSParam(trimmedCode, ABS_ASA_MAX_FAN_PWM);
        const updatedLine = commentPart
          ? `${updatedCode} ${commentPart} ; SliceGuard ${filamentType} fan cap -> 25%`
          : `${updatedCode} ; SliceGuard ${filamentType} fan cap -> 25%`;
        diffs.push({
          lineNumber,
          original: rawLine,
          updated: updatedLine,
          reason: `Capped ${filamentType} cooling fan from ${prevPct}% to 25% (S64)`,
        });
        outLines.push(updatedLine);
        continue;
      }
    }

    // 4. Inject M420 S1 after initial G28 if leveling missing
    outLines.push(rawLine);
    if (
      !hasExistingLeveling &&
      !injectedM420 &&
      /^G28(?![0-9.])/i.test(trimmedCode)
    ) {
      const injectedLine =
        "M420 S1 ; SliceGuard enabled saved bed leveling mesh";
      outLines.push(injectedLine);
      injectedM420 = true;
      diffs.push({
        lineNumber,
        original: rawLine,
        updated: `${rawLine}\n${injectedLine}`,
        reason: "Injected M420 S1 after G28 (no G29/M420 mesh command found)",
      });
    }
  }

  return {
    patchedGcode: outLines.join(lineEnding),
    diffs,
    patchCount: diffs.length,
  };
}
