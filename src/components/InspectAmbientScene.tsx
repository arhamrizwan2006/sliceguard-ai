"use client";

import { useEffect, useRef } from "react";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Projected {
  x: number;
  y: number;
  depth: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function projectPoint(
  p: Vec3,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  scale: number,
  camDist: number
): Projected {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Rotate around Y (revolving turntable)
  const rx = p.x * cosY - p.z * sinY;
  const rz = p.x * sinY + p.z * cosY;

  // Rotate around X (camera elevation pitch)
  const ry = p.y * cosP - rz * sinP;
  const finalZ = p.y * sinP + rz * cosP;

  const perspective = camDist / Math.max(6, camDist + finalZ);
  return {
    x: cx + rx * scale * perspective,
    y: cy - ry * scale * perspective,
    depth: finalZ,
  };
}

export default function InspectAmbientScene() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const computeScroll = (): number => {
      const maxS = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      return clamp01(window.scrollY / maxS);
    };

    let targetScroll = computeScroll();
    let currentScroll = targetScroll;

    const onScroll = () => {
      targetScroll = computeScroll();
    };

    // Build-plate & calibration wireframe ring definitions
    const buildGridLines: Array<[Vec3, Vec3]> = [];
    const halfGrid = 9;
    for (let i = -halfGrid; i <= halfGrid; i += 2) {
      buildGridLines.push([
        { x: i, y: -3.2, z: -halfGrid },
        { x: i, y: -3.2, z: halfGrid },
      ]);
      buildGridLines.push([
        { x: -halfGrid, y: -3.2, z: i },
        { x: halfGrid, y: -3.2, z: i },
      ]);
    }

    // Metal gantry frame wireframe
    const gantryEdges: Array<[Vec3, Vec3]> = [
      // Left Z pillar
      [{ x: -9.5, y: -3.2, z: -1 }, { x: -9.5, y: 8.5, z: -1 }],
      // Right Z pillar
      [{ x: 9.5, y: -3.2, z: -1 }, { x: 9.5, y: 8.5, z: -1 }],
      // Top crossbar
      [{ x: -9.8, y: 8.5, z: -1 }, { x: 9.8, y: 8.5, z: -1 }],
      // Base rail back
      [{ x: -9.8, y: -3.2, z: -9.2 }, { x: 9.8, y: -3.2, z: -9.2 }],
      // Base rail front
      [{ x: -9.8, y: -3.2, z: 9.2 }, { x: 9.8, y: -3.2, z: 9.2 }],
    ];

    const getLayerRadiusAndSides = (yVal: number): { r: number; sides: number } => {
      if (yVal < -0.5) return { r: 3.7, sides: 4 };
      if (yVal < 2.1) return { r: 2.65, sides: 8 };
      return { r: 1.55, sides: 18 };
    };

    const makePolygonPoints = (yVal: number, r: number, sides: number): Vec3[] => {
      const pts: Vec3[] = [];
      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2 + (sides === 4 ? Math.PI / 4 : 0);
        pts.push({
          x: Math.cos(angle) * r,
          y: yVal,
          z: Math.sin(angle) * r,
        });
      }
      return pts;
    };

    const drawFrame = (elapsedSec: number) => {
      ctx.clearRect(0, 0, width, height);

      // Keep wireframe prominently framed in background margins & center-right
      const isWide = width >= 1024;
      const cx = isWide ? width * 0.56 : width * 0.5;
      const cy = height * (0.56 - currentScroll * 0.05);
      const scale = Math.min(width, height) * (0.036 + currentScroll * 0.007);
      const camDist = 36 - currentScroll * 5;
      const yaw = 0.55 + elapsedSec * 0.24 + currentScroll * 0.65;
      const pitch = 0.36 + currentScroll * 0.32;

      const proj = (v: Vec3) => projectPoint(v, yaw, pitch, cx, cy, scale, camDist);

      // 1. Subtle build plate grid lines (slate)
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
      ctx.beginPath();
      for (const [a, b] of buildGridLines) {
        const pa = proj(a);
        const pb = proj(b);
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();

      // 2. Gantry frame wireframe + subtle cyan bed border
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = "rgba(100, 116, 139, 0.28)";
      ctx.beginPath();
      for (const [a, b] of gantryEdges) {
        const pa = proj(a);
        const pb = proj(b);
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();

      // Bed perimeter highlight in subtle cyan
      const bedCorners: Vec3[] = [
        { x: -9, y: -3.2, z: -9 },
        { x: 9, y: -3.2, z: -9 },
        { x: 9, y: -3.2, z: 9 },
        { x: -9, y: -3.2, z: 9 },
      ];
      ctx.strokeStyle = "rgba(8, 145, 178, 0.32)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      bedCorners.forEach((c, idx) => {
        const p = proj(c);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.stroke();

      // 3. Stepped calibration wireframe rings
      const minY = -3.0;
      const maxY = 4.6;
      const ringCount = 15;
      for (let i = 0; i < ringCount; i++) {
        const yVal = minY + (i / (ringCount - 1)) * (maxY - minY);
        const { r, sides } = getLayerRadiusAndSides(yVal);
        const ringPts = makePolygonPoints(yVal, r, sides);
        ctx.strokeStyle =
          i % 4 === 0
            ? "rgba(8, 145, 178, 0.34)"
            : "rgba(100, 116, 139, 0.26)";
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ringPts.forEach((pt, idx) => {
          const p = proj(pt);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.stroke();
      }

      // 4. Sweeping Orange (#EA580C) Horizontal Laser-Scan Ring + Glowing Dots
      const laserNorm = prefersReducedMotion
        ? 0.55
        : (Math.sin(elapsedSec * 1.15) + 1) * 0.5;
      const laserY = minY + laserNorm * (maxY - minY);
      const { r: laserR, sides: laserSides } = getLayerRadiusAndSides(laserY);
      const laserPts = makePolygonPoints(laserY, laserR + 0.12, laserSides);
      const projectedLaser = laserPts.map(proj);

      // Horizontal laser scan plane outline
      const planeR = 5.4;
      const scanPlane = makePolygonPoints(laserY, planeR, 4).map(proj);
      ctx.fillStyle = "rgba(234, 88, 12, 0.045)";
      ctx.strokeStyle = "rgba(234, 88, 12, 0.24)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      scanPlane.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Active orange laser ring
      ctx.strokeStyle = "rgba(234, 88, 12, 0.78)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      projectedLaser.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.stroke();

      // Glowing intersection nodes on active laser ring
      for (const p of projectedLaser) {
        ctx.fillStyle = "rgba(234, 88, 12, 0.25)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#EA580C";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Cyan (#0891B2) Telemetry Coordinate Crosshairs at active laser vertex
      const trackNode = projectedLaser[0];
      if (trackNode) {
        ctx.strokeStyle = "rgba(8, 145, 178, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(trackNode.x - 14, trackNode.y);
        ctx.lineTo(trackNode.x - 5, trackNode.y);
        ctx.moveTo(trackNode.x + 5, trackNode.y);
        ctx.lineTo(trackNode.x + 14, trackNode.y);
        ctx.moveTo(trackNode.x, trackNode.y - 14);
        ctx.lineTo(trackNode.x, trackNode.y - 5);
        ctx.moveTo(trackNode.x, trackNode.y + 5);
        ctx.lineTo(trackNode.x, trackNode.y + 14);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(trackNode.x, trackNode.y, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    window.addEventListener("resize", resize, { passive: true });

    let rafId = 0;
    if (prefersReducedMotion) {
      drawFrame(0);
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
      const startTime = performance.now();
      let prevTime = startTime;

      const animate = (now: number) => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.1, Math.max(0.001, (now - prevTime) * 0.001));
        prevTime = now;
        const alpha = 1 - Math.exp(-dt * 4.5);
        currentScroll += (targetScroll - currentScroll) * alpha;
        drawFrame((now - startTime) * 0.001);
      };

      rafId = requestAnimationFrame(animate);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
