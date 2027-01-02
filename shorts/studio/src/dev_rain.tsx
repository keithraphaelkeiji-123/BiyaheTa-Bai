import React from "react";
import { Composition, registerRoot } from "remotion";
import { RainShort, RAIN_FRAMES } from "./videos/rain/Rain";
registerRoot(() => <Composition id="RainShort" component={RainShort} durationInFrames={RAIN_FRAMES} fps={30} width={1080} height={1920} />);
