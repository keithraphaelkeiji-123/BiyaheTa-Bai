import React from "react";
import { Composition, registerRoot } from "remotion";
import { CrushShort, CRUSH_FRAMES } from "./videos/crush/Crush";
registerRoot(() => <Composition id="CrushShort" component={CrushShort} durationInFrames={CRUSH_FRAMES} fps={30} width={1080} height={1920} />);
