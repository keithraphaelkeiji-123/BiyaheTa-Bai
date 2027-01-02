import React from "react";
import { Composition, registerRoot } from "remotion";
import { MarathonShort, MARA_FRAMES } from "./videos/marathon/Marathon";
registerRoot(() => <Composition id="MarathonShort" component={MarathonShort} durationInFrames={MARA_FRAMES} fps={30} width={1080} height={1920} />);
