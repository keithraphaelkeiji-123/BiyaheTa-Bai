import React from "react";
import { Composition, registerRoot } from "remotion";
import { GiantShort, GIANT_FRAMES } from "./videos/giant/Giant";
registerRoot(() => <Composition id="GiantShort" component={GiantShort} durationInFrames={GIANT_FRAMES} fps={30} width={1080} height={1920} />);
