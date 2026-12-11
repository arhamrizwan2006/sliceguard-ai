export const FILAMENT_DENSITY_G_CM3: Record<string, number> = {
  PLA: 1.24,
  PETG: 1.27,
  ABS: 1.04,
  ASA: 1.07,
  TPU: 1.21,
};

const FILAMENT_RADIUS_MM = 1.75 / 2;
const FILAMENT_AREA_MM2 = Math.PI * FILAMENT_RADIUS_MM * FILAMENT_RADIUS_MM;

export function estimateFilamentWeightGrams(
  extrudedFilamentMm: number,
  filamentType = "PLA"
): number {
  const density = FILAMENT_DENSITY_G_CM3[filamentType.toUpperCase()] ?? 1.24;
  const volumeCm3 = (Math.max(0, extrudedFilamentMm) * FILAMENT_AREA_MM2) / 1000;
  return round2(volumeCm3 * density);
}

export interface GcodeTelemetry {
  slicerHeader: string | null;
  lineCount: number;
  maxZHeightMm: number;
  partDimensionsMm?: {
    x: number;
    y: number;
    z: number;
  };
  estimatedLayerCount: number;
  hotendTempsC: number[];
  bedTempsC: number[];
  maxPrintSpeedMmMin: number;
  maxTravelSpeedMmMin: number;
  fanSpeedsPct: number[];
  retractionCount: number;
  minRetractionMm: number | null;
  maxRetractionMm: number | null;
  hasAutoBedLeveling: boolean;
  extrudedFilamentMm?: number;
  estimatedWeightGrams?: number;
  peakVolumetricFlowMm3s?: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function getParam(code: string, letter: string): number | null {
  const match = code.match(
    new RegExp(`(?:^|[^A-Z])${letter}(-?\\d+(?:\\.\\d+)?)`, "i")
  );
  if (!match) {
    return null;
  }
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function sortedUnique(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

export function parseGcodeText(
  rawText: string,
  filamentType = "PLA"
): GcodeTelemetry {
  const lines = rawText === "" ? [] : rawText.split(/\r\n|\r|\n/);

  let slicerHeader: string | null = null;
  let maxZHeightMm = 0;
  let lastX: number | null = null;
  let lastY: number | null = null;
  let lastE = 0;
  let lastFeedMmMin = 0;
  let isRelativeExtrusion = false;
  let extrudedFilamentMm = 0;
  let peakVolumetricFlowMm3s = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let layerMarkerCount = 0;
  const hotendTemps: number[] = [];
  const bedTemps: number[] = [];
  let maxPrintSpeedMmMin = 0;
  let maxTravelSpeedMmMin = 0;
  const fanSpeeds: number[] = [];
  let retractionCount = 0;
  const retractionDistances: number[] = [];
  let hasAutoBedLeveling = false;

  for (const line of lines) {
    const trimmed = line.trim();

    // Slicer header: first comment mentioning a known slicer.
    if (slicerHeader === null && trimmed.startsWith(";")) {
      const lower = trimmed.toLowerCase();
      if (
        lower.includes("cura") ||
        lower.includes("prusaslicer") ||
        lower.includes("orcaslicer") ||
        lower.includes("bambu") ||
        lower.includes("simplify3d")
      ) {
        slicerHeader = trimmed;
      }
    }

    // Layer markers are comments, so check the full line.
    if (trimmed.includes(";LAYER:") || trimmed.includes(";LAYER_CHANGE")) {
      layerMarkerCount += 1;
    }

    // Code before the first ";" — comments cannot hold commands.
    const code = line.split(";")[0].trim();
    if (code === "") {
      continue;
    }

    if (/^M82(?![0-9.])/i.test(code)) {
      isRelativeExtrusion = false;
      continue;
    }

    if (/^M83(?![0-9.])/i.test(code)) {
      isRelativeExtrusion = true;
      continue;
    }

    if (/^G92(?![0-9.])/i.test(code)) {
      const resetE = getParam(code, "E");
      if (resetE !== null) {
        lastE = resetE;
      }
      continue;
    }

    if (/^G29(?![0-9.])/i.test(code)) {
      hasAutoBedLeveling = true;
    }

    if (/^G10(?![0-9.])/i.test(code)) {
      retractionCount += 1;
      continue;
    }

    if (/^M104(?![0-9.])/i.test(code) || /^M109(?![0-9.])/i.test(code)) {
      const temp = getParam(code, "S");
      if (temp !== null && temp > 0) {
        hotendTemps.push(temp);
      }
      continue;
    }

    if (/^M140(?![0-9.])/i.test(code) || /^M190(?![0-9.])/i.test(code)) {
      const temp = getParam(code, "S");
      if (temp !== null && temp > 0) {
        bedTemps.push(temp);
      }
      continue;
    }

    if (/^M106(?![0-9.])/i.test(code)) {
      const s = getParam(code, "S");
      if (s !== null && s >= 0) {
        fanSpeeds.push(Math.round((s / 255) * 100));
      }
      continue;
    }

    if (/^G[01](?![0-9.])/i.test(code)) {
      const z = getParam(code, "Z");
      if (z !== null && z > 0 && z < 1000) {
        if (z > maxZHeightMm) {
          maxZHeightMm = z;
        }
      }

      const x = getParam(code, "X");
      const y = getParam(code, "Y");
      const e = getParam(code, "E");
      const f = getParam(code, "F");
      const hasXY = x !== null || y !== null;
      if (f !== null && f > 0) {
        lastFeedMmMin = f;
      }

      const deltaE =
        e === null ? 0 : isRelativeExtrusion ? e : e - lastE;

      if (hasXY && deltaE > 0 && deltaE <= 100) {
        extrudedFilamentMm += deltaE;

        const targetX = x ?? lastX;
        const targetY = y ?? lastY;
        if (lastX !== null && lastY !== null && targetX !== null && targetY !== null) {
          const dx = targetX - lastX;
          const dy = targetY - lastY;
          const distMm = Math.hypot(dx, dy);
          const feedMmS = (f !== null && f > 0 ? f : lastFeedMmMin) / 60;
          if (distMm > 0.05 && feedMmS > 0) {
            const timeSec = distMm / feedMmS;
            const flowMm3s = (deltaE * FILAMENT_AREA_MM2) / timeSec;
            if (flowMm3s > peakVolumetricFlowMm3s && flowMm3s <= 120) {
              peakVolumetricFlowMm3s = flowMm3s;
            }
          }
        }
      }

      if (e !== null) {
        lastE = isRelativeExtrusion ? lastE + e : e;
      }

      if (hasXY && deltaE > 0) {
        for (const px of [lastX, x]) {
          if (px !== null && px >= -500 && px <= 1500) {
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
          }
        }
        for (const py of [lastY, y]) {
          if (py !== null && py >= -500 && py <= 1500) {
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
        }
      }

      if (x !== null) lastX = x;
      if (y !== null) lastY = y;

      if (hasXY && f !== null && f > 0) {
        if (e !== null && e > 0) {
          if (f > maxPrintSpeedMmMin) {
            maxPrintSpeedMmMin = f;
          }
        } else {
          if (f > maxTravelSpeedMmMin) {
            maxTravelSpeedMmMin = f;
          }
        }
      }

      // Retraction: negative E, no X/Y, distance 0 < |E| <= 15.
      if (!hasXY && e !== null && e < 0) {
        const distance = Math.abs(e);
        if (distance > 0 && distance <= 15) {
          retractionCount += 1;
          retractionDistances.push(round2(distance));
        }
      }
    }
  }

  const estimatedLayerCount =
    layerMarkerCount > 0
      ? layerMarkerCount
      : Math.round(round2(maxZHeightMm) / 0.2);

  const hasXBounds = Number.isFinite(minX) && Number.isFinite(maxX) && maxX >= minX;
  const hasYBounds = Number.isFinite(minY) && Number.isFinite(maxY) && maxY >= minY;
  const totalExtrudedMm = round2(extrudedFilamentMm);

  return {
    slicerHeader,
    lineCount: lines.length,
    maxZHeightMm: round2(maxZHeightMm),
    partDimensionsMm: {
      x: hasXBounds ? round2(maxX - minX) : 0,
      y: hasYBounds ? round2(maxY - minY) : 0,
      z: round2(maxZHeightMm),
    },
    estimatedLayerCount,
    hotendTempsC: sortedUnique(hotendTemps),
    bedTempsC: sortedUnique(bedTemps),
    maxPrintSpeedMmMin,
    maxTravelSpeedMmMin,
    fanSpeedsPct: sortedUnique(fanSpeeds),
    retractionCount,
    minRetractionMm:
      retractionDistances.length > 0
        ? Math.min(...retractionDistances)
        : null,
    maxRetractionMm:
      retractionDistances.length > 0
        ? Math.max(...retractionDistances)
        : null,
    hasAutoBedLeveling,
    extrudedFilamentMm: totalExtrudedMm,
    estimatedWeightGrams: estimateFilamentWeightGrams(
      totalExtrudedMm,
      filamentType
    ),
    peakVolumetricFlowMm3s: round2(peakVolumetricFlowMm3s),
  };
}
