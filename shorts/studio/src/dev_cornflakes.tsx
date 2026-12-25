import React from "react";
import { Composition, registerRoot } from "remotion";
import { CornflakesShort, CORN_FRAMES } from "./videos/cornflakes/Cornflakes";
registerRoot(() => <Composition id="CornflakesShort" component={CornflakesShort} durationInFrames={CORN_FRAMES} fps={30} width={1080} height={1920} />);
