import React from "react";
import { Composition, registerRoot } from "remotion";
import { MoonShort, MOON_FRAMES } from "./videos/moon/Moon";
registerRoot(() => <Composition id="MoonShort" component={MoonShort} durationInFrames={MOON_FRAMES} fps={30} width={1080} height={1920} />);
