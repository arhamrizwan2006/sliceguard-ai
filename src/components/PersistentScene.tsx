"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

const PrinterScene = dynamic(() => import("./PrinterScene"), { ssr: false });

interface SceneState {
  stage: number;
  interactionLock: boolean;
  setInteractionLock: (active: boolean) => void;
}

export const SceneContext = createContext<SceneState | null>(null);

export function useScene() {
  const state = useContext(SceneContext);
  if (!state) throw new Error("SceneContext requires PersistentScene");
  return state;
}

// Keep the renderer outside AccountShell and the route tree, including during
// account refreshes. An admin-only visit never needs to start Three.js.
export function PersistentScene({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const admin = pathname.startsWith("/admin");
  const [started, setStarted] = useState(!admin);
  const [stage, setStage] = useState(0);
  const [interactionLock, setInteractionLock] = useState(false);
  const state = useMemo(() => ({ stage, interactionLock, setInteractionLock }), [stage, interactionLock]);

  useEffect(() => {
    if (!admin) setStarted(true);
    if (pathname !== "/inspect") setInteractionLock(false);
  }, [admin, pathname]);

  return (
    <SceneContext.Provider value={state}>
      <div className="scene-backdrop" aria-hidden="true" hidden={admin}>
        {started && (
          <PrinterScene
            pathname={pathname}
            interactionLock={interactionLock && pathname === "/inspect"}
            onStage={setStage}
          />
        )}
        <div className="scene-scrim" />
      </div>
      {children}
    </SceneContext.Provider>
  );
}

// Observe events without capturing the pointer away from OrbitControls.
export function ViewerInteractionBoundary({ children }: { children: ReactNode }) {
  const { setInteractionLock } = useScene();
  const pointers = useRef(new Set<number>());

  useEffect(() => {
    const active = pointers.current;
    function release(event: PointerEvent) {
      if (active.delete(event.pointerId) && !active.size) setInteractionLock(false);
    }
    function reset() {
      active.clear();
      setInteractionLock(false);
    }
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
      reset();
    };
  }, [setInteractionLock]);

  return (
    <div onPointerDownCapture={event => {
      pointers.current.add(event.pointerId);
      setInteractionLock(true);
    }}>
      {children}
    </div>
  );
}
