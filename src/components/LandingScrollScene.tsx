"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

const STAGES = [
  { id: 0, label: "01 HERO" },
  { id: 1, label: "02 TOOLPATH" },
  { id: 2, label: "03 THERMAL" },
  { id: 3, label: "04 BLUEPRINT" },
] as const;

function getStageIndex(p: number): number {
  if (p < 0.25) return 0;
  if (p < 0.56) return 1;
  if (p < 0.82) return 2;
  return 3;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function createSoftParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.35, "rgba(34, 211, 238, 0.85)");
  grad.addColorStop(0.65, "rgba(234, 88, 12, 0.35)");
  grad.addColorStop(1, "rgba(7, 11, 20, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export default function LandingScrollScene() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeStage, setActiveStage] = useState<number>(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prevHtmlBg = document.documentElement.style.backgroundColor;
    const prevBodyBg = document.body.style.backgroundColor;
    document.documentElement.style.backgroundColor = "#070b14";
    document.body.style.backgroundColor = "#070b14";

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x070b14, 1);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.0085);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 260);
    camera.position.set(14.5, 13.5, 24.5);

    const disposables: {
      geometries: THREE.BufferGeometry[];
      materials: THREE.Material[];
      textures: THREE.Texture[];
    } = {
      geometries: [],
      materials: [],
      textures: [],
    };

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposables.materials.push(m);
      return m;
    };

    // ===============================================================
    // Lighting (High-contrast directional + hemisphere + rim + nozzle)
    // ===============================================================
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 1.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.25);
    keyLight.position.set(22, 34, 24);
    scene.add(keyLight);

    const orangeRimLight = new THREE.DirectionalLight(0xea580c, 1.65);
    orangeRimLight.position.set(-22, 16, -12);
    scene.add(orangeRimLight);

    const topAccentLight = new THREE.DirectionalLight(0x22d3ee, 1.1);
    topAccentLight.position.set(0, 28, -18);
    scene.add(topAccentLight);

    const nozzlePointLight = new THREE.PointLight(0x22d3ee, 9.5, 32, 1.35);
    scene.add(nozzlePointLight);

    // ===============================================================
    // 1. Heated Build Plate (220x220mm -> 22x22 units)
    // ===============================================================
    const bedGroup = new THREE.Group();
    scene.add(bedGroup);

    const bedSlabGeo = trackGeo(new THREE.BoxGeometry(23.0, 0.5, 23.0));
    const bedSlabMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111a2e,
        emissive: 0x09152b,
        emissiveIntensity: 0.45,
        metalness: 0.65,
        roughness: 0.3,
      })
    );
    const bedSlab = new THREE.Mesh(bedSlabGeo, bedSlabMat);
    bedSlab.position.y = -0.26;
    bedGroup.add(bedSlab);

    const bedEdgeGeo = trackGeo(new THREE.EdgesGeometry(bedSlabGeo));
    const bedEdgeMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.88,
      })
    );
    const bedEdge = new THREE.LineSegments(bedEdgeGeo, bedEdgeMat);
    bedEdge.position.copy(bedSlab.position);
    bedGroup.add(bedEdge);

    // 220x220mm technical grid
    const grid = new THREE.GridHelper(22, 22, 0x22d3ee, 0x1e3a5f);
    grid.position.y = 0.02;
    const gridMaterials = Array.isArray(grid.material)
      ? grid.material
      : [grid.material];
    gridMaterials.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.8;
      trackMat(m);
    });
    trackGeo(grid.geometry);
    bedGroup.add(grid);

    // Glowing orange origin corner coordinate axes
    const originPoints = [
      new THREE.Vector3(-10.8, 0.04, 10.8),
      new THREE.Vector3(-6.0, 0.04, 10.8),
      new THREE.Vector3(-10.8, 0.04, 10.8),
      new THREE.Vector3(-10.8, 0.04, 6.0),
    ];
    const originGeo = trackGeo(
      new THREE.BufferGeometry().setFromPoints(originPoints)
    );
    const originMat = trackMat(
      new THREE.LineBasicMaterial({ color: 0xea580c })
    );
    bedGroup.add(new THREE.LineSegments(originGeo, originMat));

    // 4 Corner Leveling Knobs / Screws
    const knobGeo = trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 0.34, 18));
    const springGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 10));
    const screwMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.8,
        roughness: 0.25,
      })
    );
    const knobRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xea580c,
        emissive: 0x9a3412,
        emissiveIntensity: 0.45,
        metalness: 0.55,
        roughness: 0.35,
      })
    );
    const corners: Array<[number, number]> = [
      [-9.6, -9.6],
      [9.6, -9.6],
      [-9.6, 9.6],
      [9.6, 9.6],
    ];
    corners.forEach(([cx, cz]) => {
      const spring = new THREE.Mesh(springGeo, screwMat);
      spring.position.set(cx, -0.78, cz);
      bedGroup.add(spring);

      const knob = new THREE.Mesh(knobGeo, knobRingMat);
      knob.position.set(cx, -1.16, cz);
      bedGroup.add(knob);
    });

    // ===============================================================
    // 2. Glowing Stepped Calibration Test Piece (#ea580c + #22d3ee)
    // ===============================================================
    const partGroup = new THREE.Group();
    scene.add(partGroup);

    const cyanRingMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.98,
      })
    );
    const orangeRingMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0xea580c,
        transparent: true,
        opacity: 0.96,
      })
    );
    const activeThermalMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 1.0,
      })
    );
    const coreShellMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0891b2,
        emissiveIntensity: 0.38,
        transparent: true,
        opacity: 0.24,
        roughness: 0.25,
        metalness: 0.35,
      })
    );

    const totalRings = 34;
    for (let i = 0; i < totalRings; i++) {
      const y = 0.14 + i * 0.2;
      let radius = 3.8;
      let sides = 4;
      if (i >= 12 && i < 24) {
        radius = 2.75;
        sides = 8;
      } else if (i >= 24) {
        radius = 1.65;
        sides = 24;
      }

      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= sides; s++) {
        const angle = (s / sides) * Math.PI * 2 + (sides === 4 ? Math.PI / 4 : 0);
        pts.push(
          new THREE.Vector3(
            Math.cos(angle) * radius,
            y,
            Math.sin(angle) * radius
          )
        );
      }
      const ringGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      const isTopActive = i >= 24;
      const mat = isTopActive
        ? activeThermalMat
        : i % 3 === 0
          ? orangeRingMat
          : cyanRingMat;
      partGroup.add(new THREE.Line(ringGeo, mat));
    }

    // Translucent internal glowing tiers
    const tier1Geo = trackGeo(new THREE.BoxGeometry(5.1, 2.2, 5.1));
    const tier1 = new THREE.Mesh(tier1Geo, coreShellMat);
    tier1.position.y = 1.2;
    partGroup.add(tier1);

    const tier2Geo = trackGeo(new THREE.CylinderGeometry(2.5, 2.5, 2.2, 8));
    const tier2 = new THREE.Mesh(tier2Geo, coreShellMat);
    tier2.position.y = 3.45;
    partGroup.add(tier2);

    const tier3Geo = trackGeo(new THREE.CylinderGeometry(1.55, 1.55, 1.9, 24));
    const tier3 = new THREE.Mesh(tier3Geo, coreShellMat);
    tier3.position.y = 5.6;
    partGroup.add(tier3);

    // ===============================================================
    // 3. Articulated Metal Gantry + Extruder Toolhead & Brass Nozzle
    // ===============================================================
    const gantryGroup = new THREE.Group();
    scene.add(gantryGroup);

    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x263449,
        emissive: 0x0f172a,
        emissiveIntensity: 0.3,
        metalness: 0.78,
        roughness: 0.25,
      })
    );
    const frameEdgeMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.42,
      })
    );
    const railMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.9,
        roughness: 0.2,
      })
    );
    const brassNozzleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.25,
        metalness: 0.85,
        roughness: 0.16,
      })
    );

    const addFramePart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pos: [number, number, number],
      parent: THREE.Object3D = gantryGroup,
      withEdge = true
    ) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      parent.add(mesh);
      if (withEdge) {
        const edge = new THREE.LineSegments(
          trackGeo(new THREE.EdgesGeometry(geo)),
          frameEdgeMat
        );
        edge.position.copy(mesh.position);
        parent.add(edge);
      }
      return mesh;
    };

    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.95, 22.8, 0.95));
    addFramePart(pillarGeo, frameMat, [-12.2, 11.1, -1.2]);
    addFramePart(pillarGeo, frameMat, [12.2, 11.1, -1.2]);

    const screwRodGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 22.0, 10));
    addFramePart(screwRodGeo, railMat, [-11.2, 10.8, -1.2], gantryGroup, false);
    addFramePart(screwRodGeo, railMat, [11.2, 10.8, -1.2], gantryGroup, false);

    const topBarGeo = trackGeo(new THREE.BoxGeometry(25.6, 0.95, 1.05));
    addFramePart(topBarGeo, frameMat, [0, 22.4, -1.2]);

    // Moving X-Axis Beam
    const xBeamGroup = new THREE.Group();
    xBeamGroup.position.set(0, 9.6, 0);
    gantryGroup.add(xBeamGroup);

    const xRailGeo = trackGeo(new THREE.BoxGeometry(24.0, 0.72, 0.75));
    addFramePart(xRailGeo, railMat, [0, 0.6, -1.2], xBeamGroup);

    // Extruder Toolhead Carriage
    const toolheadGroup = new THREE.Group();
    toolheadGroup.position.set(0, 0, 0);
    xBeamGroup.add(toolheadGroup);

    const shroudGeo = trackGeo(new THREE.BoxGeometry(2.2, 2.6, 2.1));
    addFramePart(shroudGeo, frameMat, [0, 0.1, -0.35], toolheadGroup);

    // Orange accent badge strip on front of extruder shroud
    const accentPlateGeo = trackGeo(new THREE.BoxGeometry(1.75, 0.36, 0.14));
    const accentPlateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xea580c,
        emissive: 0xea580c,
        emissiveIntensity: 0.7,
        metalness: 0.4,
        roughness: 0.3,
      })
    );
    addFramePart(accentPlateGeo, accentPlateMat, [0, 0.65, 0.72], toolheadGroup, false);

    // Heatsink cooling fins
    const finGeo = trackGeo(new THREE.BoxGeometry(1.35, 0.12, 1.35));
    for (let f = 0; f < 4; f++) {
      addFramePart(finGeo, railMat, [0, -1.0 - f * 0.21, 0], toolheadGroup, false);
    }

    // Heater block & Brass Nozzle cone
    const heaterBlockGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.48, 1.0));
    addFramePart(heaterBlockGeo, railMat, [0, -1.92, 0], toolheadGroup, false);

    const nozzleGeo = trackGeo(new THREE.ConeGeometry(0.28, 0.68, 16));
    const nozzleMesh = new THREE.Mesh(nozzleGeo, brassNozzleMat);
    nozzleMesh.rotation.x = Math.PI;
    nozzleMesh.position.set(0, -2.48, 0);
    toolheadGroup.add(nozzleMesh);

    // ===============================================================
    // 4. Floating Micro-Particle Embers / Toolpath Dust
    // ===============================================================
    const particleCount = 150;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 34;
      particlePositions[i * 3 + 1] = Math.random() * 19 + 0.5;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const particlesGeo = trackGeo(new THREE.BufferGeometry());
    particlesGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(particlePositions, 3)
    );
    const particleTexture = createSoftParticleTexture();
    if (particleTexture) {
      disposables.textures.push(particleTexture);
    }
    const particlesMat = trackMat(
      new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.45,
        map: particleTexture ?? undefined,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const particles = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particles);

    // ===============================================================
    // 5. Dramatic 4-Stage Scroll Camera Interpolation
    // ===============================================================
    const colCyan = new THREE.Color(0x22d3ee);
    const colOrange = new THREE.Color(0xea580c);
    const colCrimson = new THREE.Color(0xef4444);
    const colEmerald = new THREE.Color(0x10b981);
    const workingColor = new THREE.Color();

    const computeScrollProgress = (): number => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      return clamp01(window.scrollY / maxScroll);
    };

    let targetP = computeScrollProgress();
    let currentP = targetP;
    let lastReportedStage = getStageIndex(targetP);
    setActiveStage(lastReportedStage);

    const onScroll = () => {
      targetP = computeScrollProgress();
    };

    const getWaypoints = () => {
      // On desktop (>=1024px), shift lookAt.x slightly left so the printer frames prominently on the right half
      const desktopBias =
        typeof window !== "undefined" && window.innerWidth >= 1024 ? -4.8 : 0;
      return [
        {
          // Stage 1: Wide 3/4 establishing shot (right-half hero framing on desktop)
          pos: new THREE.Vector3(14.0 + desktopBias * 0.4, 13.8, 24.5),
          look: new THREE.Vector3(desktopBias, 5.2, 0),
        },
        {
          // Stage 2: Smooth macro zoom onto brass nozzle & glowing calibration layer rings
          pos: new THREE.Vector3(4.9, 8.1, 6.2),
          look: new THREE.Vector3(0, 6.2, 0),
        },
        {
          // Stage 3: Low side-angle sweep across heated bed during thermal guardrail test
          pos: new THREE.Vector3(-12.2, 3.3, 8.8),
          look: new THREE.Vector3(0, 4.6, 0),
        },
        {
          // Stage 4: Elevated architectural blueprint overview showing finished part on grid
          pos: new THREE.Vector3(0.05, 31.0, 8.6),
          look: new THREE.Vector3(0, 1.5, 0),
        },
      ];
    };

    let stageWaypoints = getWaypoints();

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      stageWaypoints = getWaypoints();
      if (prefersReducedMotion) {
        renderer.render(scene, camera);
      }
    };

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    const nozzleWorldPos = new THREE.Vector3();

    const updateSceneAt = (p: number, elapsedSec: number) => {
      let sIdx = 0;
      let localT = 0;
      if (p < 0.25) {
        sIdx = 0;
        localT = p / 0.25;
      } else if (p < 0.56) {
        sIdx = 1;
        localT = (p - 0.25) / (0.56 - 0.25);
      } else if (p < 0.82) {
        sIdx = 2;
        localT = (p - 0.56) / (0.82 - 0.56);
      } else {
        sIdx = 3;
        localT = (p - 0.82) / (1.0 - 0.82);
      }

      const fromWp = stageWaypoints[Math.min(sIdx, 3)];
      const toWp = stageWaypoints[Math.min(sIdx + 1, 3)];
      const easedT = localT * localT * (3 - 2 * localT);

      desiredPos.lerpVectors(fromWp.pos, toWp.pos, easedT);
      desiredLook.lerpVectors(fromWp.look, toWp.look, easedT);

      // Gentle breathing sway in Stage 1
      const swayWeight = clamp01(1 - p / 0.35);
      if (swayWeight > 0 && !prefersReducedMotion) {
        desiredPos.x += Math.sin(elapsedSec * 0.5) * 1.2 * swayWeight;
        desiredPos.y += Math.cos(elapsedSec * 0.38) * 0.55 * swayWeight;
      }

      camera.position.copy(desiredPos);
      camera.lookAt(desiredLook);

      // Extruder carriage scan across calibration top layers
      const scanX = prefersReducedMotion
        ? 0
        : Math.sin(elapsedSec * 1.15) * 1.45;
      toolheadGroup.position.x = scanX;
      xBeamGroup.position.y = lerp(9.35, 9.65, clamp01(p * 1.2));

      nozzleMesh.getWorldPosition(nozzleWorldPos);
      nozzlePointLight.position.set(
        nozzleWorldPos.x,
        nozzleWorldPos.y - 0.35,
        nozzleWorldPos.z + 0.35
      );

      // Stage 3 Thermal Sweep: cyan -> warning orange/red -> safe emerald
      if (p < 0.56) {
        workingColor.copy(colCyan);
      } else if (p < 0.65) {
        workingColor.copy(colCyan).lerp(colOrange, (p - 0.56) / 0.09);
      } else if (p < 0.73) {
        workingColor.copy(colOrange).lerp(colCrimson, (p - 0.65) / 0.08);
      } else if (p < 0.83) {
        workingColor.copy(colCrimson).lerp(colEmerald, (p - 0.73) / 0.1);
      } else {
        workingColor
          .copy(colEmerald)
          .lerp(colCyan, clamp01((p - 0.83) / 0.17) * 0.35);
      }

      brassNozzleMat.emissive.copy(workingColor);
      activeThermalMat.color.copy(workingColor);
      nozzlePointLight.color.copy(workingColor);
      particles.rotation.y = elapsedSec * 0.045;
    };

    window.addEventListener("resize", onResize, { passive: true });

    let rafId = 0;
    if (prefersReducedMotion) {
      updateSceneAt(0, 0);
      renderer.render(scene, camera);
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
      const startTime = performance.now();
      let prevTime = startTime;

      const animate = (now: number) => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.1, Math.max(0.001, (now - prevTime) * 0.001));
        prevTime = now;
        const alpha = 1 - Math.exp(-dt * 4.2);
        currentP += (targetP - currentP) * alpha;

        const nextStage = getStageIndex(currentP);
        if (nextStage !== lastReportedStage) {
          lastReportedStage = nextStage;
          setActiveStage(nextStage);
        }

        const elapsedSec = (now - startTime) * 0.001;
        updateSceneAt(currentP, elapsedSec);
        renderer.render(scene, camera);
      };

      rafId = requestAnimationFrame(animate);
    }

    return () => {
      document.documentElement.style.backgroundColor = prevHtmlBg;
      document.body.style.backgroundColor = prevBodyBg;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);

      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      disposables.textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-[#070b14] opacity-100"
      />

      {/* Scroll Stage Indicator Pill (xl screens) */}
      <aside
        aria-label="3D scene scroll stage indicator"
        className="pointer-events-none fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-1.5 rounded-2xl border border-white/15 bg-slate-950/60 px-3 py-3 backdrop-blur-md shadow-xl xl:flex"
      >
        {STAGES.map((stage) => {
          const active = activeStage === stage.id;
          return (
            <div
              key={stage.id}
              className={`flex items-center gap-2 rounded-lg px-2 py-1 font-mono text-[10px] font-semibold tracking-wider transition-all ${
                active ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full transition-colors ${
                  active ? "bg-cyan-400" : "bg-slate-600"
                }`}
              />
              <span>{stage.label}</span>
            </div>
          );
        })}
      </aside>
    </>
  );
}
