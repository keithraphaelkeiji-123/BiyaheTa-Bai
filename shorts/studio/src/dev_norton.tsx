import React from "react";
import { Composition, registerRoot } from "remotion";
import { NortonShort, NORTON_FRAMES } from "./videos/norton/Norton";
registerRoot(() => <Composition id="NortonShort" component={NortonShort} durationInFrames={NORTON_FRAMES} fps={30} width={1080} height={1920} />);
