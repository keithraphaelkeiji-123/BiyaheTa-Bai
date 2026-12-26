import React from "react";
import { Composition, registerRoot } from "remotion";
import { SnailShort, SNAIL_FRAMES } from "./videos/snail/Snail";
registerRoot(() => <Composition id="SnailShort" component={SnailShort} durationInFrames={SNAIL_FRAMES} fps={30} width={1080} height={1920} />);
