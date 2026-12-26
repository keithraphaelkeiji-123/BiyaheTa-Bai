import React from "react";
import { Composition, registerRoot } from "remotion";
import { IslandShort, ISLAND_FRAMES } from "./videos/island/Island";
registerRoot(() => <Composition id="IslandShort" component={IslandShort} durationInFrames={ISLAND_FRAMES} fps={30} width={1080} height={1920} />);
