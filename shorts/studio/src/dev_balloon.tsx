import React from "react";
import { Composition, registerRoot } from "remotion";
import { BalloonShort, BALLOON_FRAMES } from "./videos/balloon/Balloon";
registerRoot(() => <Composition id="BalloonShort" component={BalloonShort} durationInFrames={BALLOON_FRAMES} fps={30} width={1080} height={1920} />);
