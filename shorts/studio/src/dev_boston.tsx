import React from "react";
import { Composition, registerRoot } from "remotion";
import { BostonShort, BOSTON_FRAMES } from "./videos/boston/Boston";
registerRoot(() => <Composition id="BostonShort" component={BostonShort} durationInFrames={BOSTON_FRAMES} fps={30} width={1080} height={1920} />);
