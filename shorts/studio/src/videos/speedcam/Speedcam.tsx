// One frame: Max, a nervous driver, passes a speed camera in a yellow car. Same picture chain as our shorts
// (ink -> lens blur -> bloom + tone map + grade); numbers come from /style.md.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, getInputProps, useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { StillCanvas } from "../../StillCanvas";
import { InkPass, noInkFallback } from "../crush/ink";
import { LensBlur } from "../crush/lensblur";
import { GradeEffect } from "../crush/grade";
import { whiteAt } from "./act";
import { Scene, GRADE, FOCUS, BLUR } from "./scene";

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();
const Inner: React.FC<{ f: number }> = ({ f }) => {
  const { camera, scene } = useThree(), cam = camera as THREE.PerspectiveCamera;
  const world = useMemo(() => new Scene(4096), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, { color: "#1e1226", widthNear: 4.2, widthFar: 2.6, creaseScale: 0.6, grow: 1 }), lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE, 1),
  }), [cam, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  world.update(cam, scene, f);
  noInkFallback(world.root);
  cam.getWorldDirection(fwd);
  fx.lens.focus = FOCUS.clone().sub(cam.position).dot(fwd);
  fx.lens.cInf = BLUR;
  return (
    <>
      <primitive object={world.root} dispose={null} />
      <EffectComposer multisampling={4}>
        <primitive object={fx.ink} dispose={null} />
        <primitive object={fx.lens.pre} dispose={null} />
        <primitive object={fx.lens.main} dispose={null} />
        <primitive object={fx.bloom} dispose={null} />
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.grade} dispose={null} />
      </EffectComposer>
    </>
  );
};
export const Speedcam: React.FC = () => {
  const f = useCurrentFrame(), dpr = (getInputProps() as { dpr?: number }).dpr ?? 1;
  return (
    <AbsoluteFill style={{ background: "#10162a" }}>
      <StillCanvas k="base" f={f} width={1080} height={1920} dpr={dpr} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1 }} camera={{ fov: 40, near: 0.2, far: 1500 }}>
        <Inner f={f} />
      </StillCanvas>
      <AbsoluteFill style={{ background: "#fffdf4", opacity: whiteAt(f) }} />
    </AbsoluteFill>
  );
};
