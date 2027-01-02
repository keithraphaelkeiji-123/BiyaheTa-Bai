import React from "react";
import { Composition, registerRoot } from "remotion";
import { FloodShort, FLOOD_FRAMES } from "./videos/flood/Flood";
registerRoot(() => <Composition id="FloodShort" component={FloodShort} durationInFrames={FLOOD_FRAMES} fps={30} width={1080} height={1920} />);
