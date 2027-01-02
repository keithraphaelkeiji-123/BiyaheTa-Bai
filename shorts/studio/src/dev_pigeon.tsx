import React from "react";
import { Composition, registerRoot } from "remotion";
import { PigeonShort, PIGEON_FRAMES } from "./videos/pigeon/Pigeon";
registerRoot(() => <Composition id="PigeonShort" component={PigeonShort} durationInFrames={PIGEON_FRAMES} fps={30} width={1080} height={1920} />);
