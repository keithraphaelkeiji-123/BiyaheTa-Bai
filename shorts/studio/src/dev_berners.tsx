import React from "react";
import { Composition, registerRoot } from "remotion";
import { BernersShort, BERNERS_FRAMES } from "./videos/berners/Berners";
registerRoot(() => <Composition id="BernersShort" component={BernersShort} durationInFrames={BERNERS_FRAMES} fps={30} width={1080} height={1920} />);
