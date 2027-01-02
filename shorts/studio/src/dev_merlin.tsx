import React from "react";
import { Composition, registerRoot } from "remotion";
import { MerlinShort, MERLIN_FRAMES } from "./videos/merlin/Merlin";
registerRoot(() => <Composition id="MerlinShort" component={MerlinShort} durationInFrames={MERLIN_FRAMES} fps={30} width={1080} height={1920} />);
