import React from "react";
import { Composition, registerRoot } from "remotion";
import { HatShort, HAT_FRAMES } from "./videos/hat/Hat";
registerRoot(() => <Composition id="HatShort" component={HatShort} durationInFrames={HAT_FRAMES} fps={30} width={1080} height={1920} />);
