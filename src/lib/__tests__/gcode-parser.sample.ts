import { parseGcodeText } from "../gcode-parser";
import type { GcodeTelemetry } from "../gcode-parser";

export const SAMPLE_GCODE = `;Generated with Cura_SteamEngine 5.8.0
M104 S245
M140 S100
G29 ; auto bed leveling
M106 S255
;LAYER:0
G1 Z0.2 F3000
G1 X10 Y10 E0.5 F1800
G1 X50 Y10 E1.5 F1800
G0 X0 Y0 F6000
;LAYER:1
G1 Z0.4 F3000
G1 X10 Y10 E2.5 F1800
G1 X50 Y50 E3.5 F2400
G10
G1 E-1.2 F1800
G1 E-0.8 F1800
;LAYER:2
G1 Z0.6 F3000
G1 X10 Y10 E4.0 F1800
M106 S128
G1 X60 Y10 E5.0 F3000`;

export function verifySampleParser(): boolean {
  const result: GcodeTelemetry = parseGcodeText(SAMPLE_GCODE);

  const expected: GcodeTelemetry = {
    slicerHeader: ";Generated with Cura_SteamEngine 5.8.0",
    lineCount: 22,
    maxZHeightMm: 0.6,
    estimatedLayerCount: 3,
    hotendTempsC: [245],
    bedTempsC: [100],
    maxPrintSpeedMmMin: 3000,
    maxTravelSpeedMmMin: 6000,
    fanSpeedsPct: [50, 100],
    retractionCount: 3,
    minRetractionMm: 0.8,
    maxRetractionMm: 1.2,
    hasAutoBedLeveling: true,
  };

  const mismatches: string[] = [];
  (Object.keys(expected) as (keyof GcodeTelemetry)[]).forEach((key) => {
    const actual = JSON.stringify(result[key]);
    const wanted = JSON.stringify(expected[key]);
    if (actual !== wanted) {
      mismatches.push(`${key}: got ${actual}, expected ${wanted}`);
    }
  });

  if (mismatches.length > 0) {
    throw new Error(`Sample parser check failed: ${mismatches.join("; ")}`);
  }

  return true;
}
