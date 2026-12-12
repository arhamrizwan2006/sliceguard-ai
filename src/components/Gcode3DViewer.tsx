"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GCodeLoader } from "three/examples/jsm/loaders/GCodeLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Route,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export interface Gcode3DViewerProps {
  gcodeText: string;
  buildVolumeMm?: { x: number; y: number; z: number };
  dimensionsMm?: { x: number; y: number; z: number } | null;
}

const DEFAULT_BUILD_VOLUME_MM = { x: 220, y: 220, z: 250 } as const;

const EXTRUDED_COLOR = 0x4ade80; // green-400
const TRAVEL_COLOR = 0xf87171; // red-400

interface ModelBounds {
  /** World-space box of the extruded paths, before the model is centred. */
  box: THREE.Box3;
  /** Size of that box: x = width, y = height, z = depth. */
  size: THREE.Vector3;
}

function isLineSegments(
  child: THREE.Object3D,
): child is THREE.LineSegments {
  return child instanceof THREE.LineSegments;
}

function materialName(child: THREE.Object3D): string | null {
  if (!isLineSegments(child)) return null;
  const material = child.material;
  return Array.isArray(material) ? null : material.name;
}

/** Bounding box of the extruded paths only, so travel moves do not inflate the size. */
function getExtrudedBounds(model: THREE.Group): ModelBounds | null {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  model.traverse((child) => {
    if (isLineSegments(child) && materialName(child) === "extruded") {
      box.expandByObject(child);
    }
  });
  if (box.isEmpty()) return null;
  const size = new THREE.Vector3();
  box.getSize(size);
  return { box, size };
}

function disposeObject(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (isLineSegments(child)) {
      child.geometry.dispose();
      const material = child.material;
      if (Array.isArray(material)) {
        material.forEach((m) => m.dispose());
      } else {
        material.dispose();
      }
    } else if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const material = child.material;
      if (Array.isArray(material)) {
        material.forEach((m) => m.dispose());
      } else {
        material.dispose();
      }
    }
  });
}

export default function Gcode3DViewer({
  gcodeText,
  buildVolumeMm = DEFAULT_BUILD_VOLUME_MM,
  dimensionsMm = null,
}: Gcode3DViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelRef = useRef<THREE.Group | null>(null);
  const clipPlaneRef = useRef<THREE.Plane | null>(null);
  const boundsRef = useRef<ModelBounds | null>(null);
  const homeViewRef = useRef<{
    position: THREE.Vector3;
    target: THREE.Vector3;
  } | null>(null);
  const animationIdRef = useRef<number>(0);

  const [showTravel, setShowTravel] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [maxLayerPct, setMaxLayerPct] = useState(100);
  const [computedDims, setComputedDims] = useState<{
    x: number;
    y: number;
    z: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Build (or rebuild) the whole scene when the G-code or build volume changes.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (gcodeText.trim().length === 0) {
      setComputedDims(null);
      setError("Upload a .gcode file to see the 3D preview.");
      return;
    }

    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObserver: ResizeObserver | null = null;

    try {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x020617); // slate-950

      const camera = new THREE.PerspectiveCamera(
        45,
        container.clientWidth / Math.max(container.clientHeight, 1),
        0.1,
        10000,
      );

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.localClippingEnabled = true;
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      // Build plate: grid sized to the printer's X/Y build volume, 10 mm squares.
      const plateSize = Math.max(buildVolumeMm.x, buildVolumeMm.y);
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(plateSize, plateSize),
        new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      plate.rotation.x = -Math.PI / 2;
      plate.position.y = -0.01;
      scene.add(plate);

      const grid = new THREE.GridHelper(
        plateSize,
        Math.max(1, Math.round(plateSize / 10)),
        0x475569,
        0x1e293b,
      );
      scene.add(grid);

      // Parse with one LineSegments pair per layer so the layer slider can
      // clip smoothly and travel moves can be toggled separately.
      const loader = new GCodeLoader();
      loader.splitLayer = true;
      const model = loader.parse(gcodeText);
      model.traverse((child) => {
        if (!isLineSegments(child)) return;
        const material = child.material;
        if (Array.isArray(material)) return;
        if (!(material instanceof THREE.LineBasicMaterial)) return;
        if (material.name === "extruded") {
          material.color.setHex(EXTRUDED_COLOR);
        } else if (material.name === "path") {
          material.color.setHex(TRAVEL_COLOR);
        }
      });
      modelRef.current = model;

      const bounds = getExtrudedBounds(model);
      boundsRef.current = bounds;
      if (bounds === null) {
        setError("No extrusion paths found in this G-code.");
        setComputedDims(null);
      } else {
        setError(null);
        // GCodeLoader rotates the model -90° about X, so local Z becomes
        // world Y (height) and local Y becomes world Z (depth).
        setComputedDims({
          x: bounds.size.x,
          y: bounds.size.z,
          z: bounds.size.y,
        });
      }

      // Centre the model on the plate (X/Z) and rest its base on Y = 0.
      // The first layer sits at world Y = box.min.y (e.g. 0.3 mm), so the
      // model height after centring is exactly bounds.size.y.
      if (bounds !== null) {
        const centre = new THREE.Vector3();
        bounds.box.getCenter(centre);
        model.position.set(-centre.x, -bounds.box.min.y, -centre.z);
      }
      scene.add(model);

      // Clipping plane for the Max Layer slider: keep everything below the
      // plane (normal points down, constant is the world Y cutoff). After
      // centring the base is at Y = 0, so the cutoff is a fraction of the
      // model height.
      const clipPlane = new THREE.Plane(
        new THREE.Vector3(0, -1, 0),
        bounds !== null ? bounds.size.y : 0,
      );
      clipPlaneRef.current = clipPlane;
      model.traverse((child) => {
        if (!isLineSegments(child)) return;
        const material = child.material;
        if (Array.isArray(material)) return;
        material.clippingPlanes = [clipPlane];
      });

      // Fit the camera to the model (or to the build plate when empty).
      const fitSize =
        bounds !== null
          ? bounds.size
          : new THREE.Vector3(
              buildVolumeMm.x,
              buildVolumeMm.z,
              buildVolumeMm.y,
            );
      const target = new THREE.Vector3(
        0,
        fitSize.y / 2,
        0,
      );
      const maxDim = Math.max(fitSize.x, fitSize.y, fitSize.z, 1);
      const distance =
        (maxDim / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) *
        1.6;
      const direction = new THREE.Vector3(1, 0.7, 1).normalize();
      camera.position.copy(target).addScaledVector(direction, distance);
      camera.near = Math.max(distance / 100, 0.1);
      camera.far = distance * 100;
      camera.updateProjectionMatrix();
      homeViewRef.current = {
        position: camera.position.clone(),
        target: target.clone(),
      };

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.target.copy(target);
      controls.update();
      controlsRef.current = controls;

      const resize = () => {
        if (disposed || !renderer) return;
        const width = container.clientWidth;
        const height = container.clientHeight;
        if (width === 0 || height === 0) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);

      const animate = () => {
        if (disposed || !renderer || !controls) return;
        controls.update();
        renderer.render(scene, camera);
        animationIdRef.current = requestAnimationFrame(animate);
      };
      animate();

      // Cleanup for this build: dispose everything this effect created.
      return () => {
        disposed = true;
        cancelAnimationFrame(animationIdRef.current);
        resizeObserver?.disconnect();
        controls?.dispose();
        controlsRef.current = null;
        disposeObject(scene);
        scene.clear();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentElement === container) {
            container.removeChild(renderer.domElement);
          }
        }
        rendererRef.current = null;
        modelRef.current = null;
        clipPlaneRef.current = null;
        boundsRef.current = null;
        homeViewRef.current = null;
      };
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not render this G-code: ${err.message}`
          : "Could not render this G-code.",
      );
      setComputedDims(null);
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gcodeText, buildVolumeMm.x, buildVolumeMm.y, buildVolumeMm.z]);

  // Travel Moves toggle: hide/show the red travel (non-extruding) lines.
  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;
    model.traverse((child) => {
      if (isLineSegments(child) && materialName(child) === "path") {
        child.visible = showTravel;
      }
    });
  }, [showTravel]);

  // Auto-Rotate toggle.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.2;
  }, [autoRotate]);

  // Max Layer slider: move the clipping plane smoothly from 10% to 100%
  // of the model height. The model base sits at world Y = 0.
  useEffect(() => {
    const clipPlane = clipPlaneRef.current;
    const bounds = boundsRef.current;
    if (!clipPlane || !bounds) return;
    clipPlane.constant = bounds.size.y * (maxLayerPct / 100);
  }, [maxLayerPct]);

  const dims = dimensionsMm ?? computedDims;

  const resetView = () => {
    const controls = controlsRef.current;
    const home = homeViewRef.current;
    if (!controls || !home) return;
    controls.target.copy(home.target);
    controls.object.position.copy(home.position);
    controls.update();
  };

  const panScreenSpace = (dx: number, dy: number) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cam = controls.object;
    cam.updateMatrixWorld();
    const distance = cam.position.distanceTo(controls.target);
    const step = Math.max(distance * 0.14, 3);
    const right = new THREE.Vector3()
      .setFromMatrixColumn(cam.matrixWorld, 0)
      .normalize();
    const up = new THREE.Vector3()
      .setFromMatrixColumn(cam.matrixWorld, 1)
      .normalize();
    const delta = new THREE.Vector3()
      .addScaledVector(right, dx * step)
      .addScaledVector(up, dy * step);
    cam.position.add(delta);
    controls.target.add(delta);
    controls.update();
  };

  const zoomCamera = (zoomIn: boolean) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cam = controls.object;
    const offset = cam.position.clone().sub(controls.target);
    const currentDist = offset.length();
    const factor = zoomIn ? 0.78 : 1.28;
    const nextDist = Math.max(5, Math.min(2500, currentDist * factor));
    offset.setLength(nextDist);
    cam.position.copy(controls.target).add(offset);
    controls.update();
  };

  const toggleButtonClass = (active: boolean) =>
    `pointer-events-auto flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium shadow-sm transition-colors ${
      active
        ? "bg-cyan-500 text-white"
        : "bg-slate-900/80 text-slate-200 hover:bg-slate-800"
    }`;

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
      <div ref={containerRef} className="absolute inset-0" aria-label="3D G-code preview" />

      {/* Top HUD: Non-overlapping flex header */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-slate-900/80 px-2 py-1 text-xs text-slate-200 backdrop-blur">
            <span className="font-semibold text-cyan-300">X</span>{" "}
            <span className="tabular-nums">
              {dims ? dims.x.toFixed(1) : "—"} mm
            </span>{" "}
            <span className="text-slate-400">Width</span>
          </span>
          <span className="rounded-md bg-slate-900/80 px-2 py-1 text-xs text-slate-200 backdrop-blur">
            <span className="font-semibold text-cyan-300">Y</span>{" "}
            <span className="tabular-nums">
              {dims ? dims.y.toFixed(1) : "—"} mm
            </span>{" "}
            <span className="text-slate-400">Depth</span>
          </span>
          <span className="rounded-md bg-slate-900/80 px-2 py-1 text-xs text-slate-200 backdrop-blur">
            <span className="font-semibold text-cyan-300">Z</span>{" "}
            <span className="tabular-nums">
              {dims ? dims.z.toFixed(1) : "—"} mm
            </span>{" "}
            <span className="text-slate-400">Height</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={resetView}
            className="pointer-events-auto flex items-center gap-1.5 rounded-md bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-sm backdrop-blur transition-colors hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset View
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((value) => !value)}
            aria-pressed={autoRotate}
            className={toggleButtonClass(autoRotate)}
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            Auto-Rotate
          </button>
          <button
            type="button"
            onClick={() => setShowTravel((value) => !value)}
            aria-pressed={showTravel}
            className={toggleButtonClass(showTravel)}
          >
            <Route className="h-3.5 w-3.5" aria-hidden="true" />
            Travel Moves
          </button>
        </div>
      </div>

      {/* Bottom-right: Camera Pan D-Pad & Zoom Controls */}
      <div
        aria-label="Camera pan and zoom controls"
        className="absolute bottom-[92px] right-3 z-10 flex items-end gap-1.5"
      >
        <div className="grid grid-cols-3 gap-0.5 rounded-lg border border-slate-700/70 bg-slate-900/85 p-1 shadow-sm backdrop-blur">
          <span />
          <button
            type="button"
            onClick={() => panScreenSpace(0, 1)}
            aria-label="Pan camera up"
            title="Pan up"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-200 transition-colors hover:bg-slate-700"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span />
          <button
            type="button"
            onClick={() => panScreenSpace(-1, 0)}
            aria-label="Pan camera left"
            title="Pan left"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-200 transition-colors hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Center camera view"
            title="Center view"
            className="flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold text-cyan-300 transition-colors hover:bg-slate-700"
          >
            •
          </button>
          <button
            type="button"
            onClick={() => panScreenSpace(1, 0)}
            aria-label="Pan camera right"
            title="Pan right"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-200 transition-colors hover:bg-slate-700"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span />
          <button
            type="button"
            onClick={() => panScreenSpace(0, -1)}
            aria-label="Pan camera down"
            title="Pan down"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-200 transition-colors hover:bg-slate-700"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span />
        </div>

        <div className="flex flex-col gap-0.5 rounded-lg border border-slate-700/70 bg-slate-900/85 p-1 shadow-sm backdrop-blur">
          <button
            type="button"
            onClick={() => zoomCamera(true)}
            aria-label="Zoom in"
            title="Zoom in"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-200 transition-colors hover:bg-slate-700"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => zoomCamera(false)}
            aria-label="Zoom out"
            title="Zoom out"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-200 transition-colors hover:bg-slate-700"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Bottom: Max Layer slider with Step Backward/Forward buttons */}
      <div className="absolute inset-x-3 bottom-3 z-10 rounded-lg bg-slate-900/85 p-3 shadow-sm backdrop-blur">
        <div className="mb-1.5 flex items-center justify-between text-xs text-slate-200">
          <span className="flex items-center gap-1.5 font-medium">
            <Layers className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            Max Layer
          </span>
          <span className="tabular-nums font-semibold text-cyan-300">
            {maxLayerPct}%
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMaxLayerPct((v) => Math.max(10, v - 1))}
            disabled={maxLayerPct <= 10}
            aria-label="Step layer backward"
            title="Step layer backward (-1%)"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-40"
          >
            <Minus className="h-3 w-3" aria-hidden="true" />
          </button>
          <input
            id="viewer-max-layer"
            name="maxLayerPct"
            type="range"
            min={10}
            max={100}
            step={1}
            value={maxLayerPct}
            onChange={(event) => setMaxLayerPct(Number(event.target.value))}
            aria-label="Max layer height shown"
            className="w-full accent-cyan-400"
          />
          <button
            type="button"
            onClick={() => setMaxLayerPct((v) => Math.min(100, v + 1))}
            disabled={maxLayerPct >= 100}
            aria-label="Step layer forward"
            title="Step layer forward (+1%)"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-40"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-slate-400 tabular-nums">
          <span>10%</span>
          <span>100%</span>
        </div>
      </div>

      {error !== null && (
        <div className="pointer-events-none absolute inset-x-3 top-20 z-10 flex justify-center">
          <p className="rounded-md bg-red-950/90 px-3 py-1.5 text-xs text-red-200">
            {error}
          </p>
        </div>
      )}
    </div>
  );
}
