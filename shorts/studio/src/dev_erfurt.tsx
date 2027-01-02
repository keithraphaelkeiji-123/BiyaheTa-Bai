import React from "react";
import { Composition, registerRoot } from "remotion";
import { ErfurtShort, ERFURT_FRAMES } from "./videos/erfurt/Erfurt";
registerRoot(() => <Composition id="ErfurtShort" component={ErfurtShort} durationInFrames={ERFURT_FRAMES} fps={30} width={1080} height={1920} />);
