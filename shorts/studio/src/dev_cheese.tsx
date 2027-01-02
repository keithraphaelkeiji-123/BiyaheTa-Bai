import React from "react";
import { Composition, registerRoot } from "remotion";
import { CheeseShort, CHEESE_FRAMES } from "./videos/cheese/Cheese";
registerRoot(() => <Composition id="CheeseShort" component={CheeseShort} durationInFrames={CHEESE_FRAMES} fps={30} width={1080} height={1920} />);
