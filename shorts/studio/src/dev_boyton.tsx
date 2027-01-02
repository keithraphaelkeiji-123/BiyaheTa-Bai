import React from "react";
import { Composition, registerRoot } from "remotion";
import { BoytonShort, BOYTON_FRAMES } from "./videos/boyton/Boyton";
registerRoot(() => <Composition id="BoytonShort" component={BoytonShort} durationInFrames={BOYTON_FRAMES} fps={30} width={1080} height={1920} />);
