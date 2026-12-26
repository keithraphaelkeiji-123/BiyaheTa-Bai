import React from "react";
import { Composition, registerRoot } from "remotion";
import { CayleyShort, CAYLEY_FRAMES } from "./videos/cayley/Cayley";
registerRoot(() => <Composition id="CayleyShort" component={CayleyShort} durationInFrames={CAYLEY_FRAMES} fps={30} width={1080} height={1920} />);
