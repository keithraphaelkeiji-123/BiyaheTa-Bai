// A replacement for @remotion/three's <ThreeCanvas> for heavy scenes on a CPU renderer. It fixes two things:
// 1. ThreeCanvas opens its delayRender handle in a useState initialiser. When React drops a half-done first render and starts over
//    (common when the machine is busy), the first handle is never closed and the frame waits until the timeout. Here the
//    handle is kept per layer outside React, so a restart finds the same one.
// 2. The default frame loop redraws the whole scene non-stop while Remotion waits. Here each frame is drawn exactly once.
import React, { useLayoutEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { continueRender, delayRender, Internals } from "remotion";

const pending = new Map<string, number>();
const hold = (k: string) => { if (!pending.has(k)) pending.set(k, delayRender(`canvas ${k}`)); };
const release = (k: string) => { const h = pending.get(k); if (h !== undefined) { pending.delete(k); continueRender(h); } };

const FixSize: React.FC<{ width: number; height: number }> = ({ width, height }) => {
  const { set, setSize: s0 } = useThree(), [setSize] = useState(() => s0);
  useLayoutEffect(() => { setSize(width, height); set({ setSize: () => null }); return () => set({ setSize }); }, [setSize, width, height, set]);
  return null;
};
/** last child: runs after the scene and the effect chain are in place, then draws once */
const DrawOnce: React.FC<{ k: string; f: number }> = ({ k, f }) => {
  const advance = useThree((s) => s.advance), first = useRef(true);
  useLayoutEffect(() => {
    hold(k); let id = 0, n = first.current ? 3 : 1; first.current = false; // the first draw waits for the canvas size and the effect chain
    const go = () => { if (--n > 0) { id = requestAnimationFrame(go); return; } advance(performance.now()); release(k); };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
  }, [f, k, advance]);
  useLayoutEffect(() => () => release(k), [k]);
  return null;
};
export const StillCanvas: React.FC<{ k: string; f: number; width: number; height: number; children: React.ReactNode } & Omit<React.ComponentProps<typeof Canvas>, "children">> = ({ k, f, width, height, children, style, ...rest }) => {
  const contexts = Internals.useRemotionContexts(), mounted = useRef(false);
  if (!mounted.current) hold(k);
  useLayoutEffect(() => { mounted.current = true; }, []);
  return (
    <Canvas style={{ width, height, ...(style ?? {}) }} frameloop="never" {...rest}>
      <FixSize width={width} height={height} />
      <Internals.RemotionContextProvider contexts={contexts}>{children}<DrawOnce k={k} f={f} /></Internals.RemotionContextProvider>
    </Canvas>
  );
};
