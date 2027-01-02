import React from "react";
import { Composition, registerRoot } from "remotion";
import { StorkShort, STORK_FRAMES } from "./videos/stork/Stork";
registerRoot(() => <Composition id="StorkShort" component={StorkShort} durationInFrames={STORK_FRAMES} fps={30} width={1080} height={1920} />);
