import React from "react";
import { Composition, registerRoot } from "remotion";
import { LakeShort, LAKE_FRAMES } from "./videos/lake/Lake";
registerRoot(() => <Composition id="LakeShort" component={LakeShort} durationInFrames={LAKE_FRAMES} fps={30} width={1080} height={1920} />);
