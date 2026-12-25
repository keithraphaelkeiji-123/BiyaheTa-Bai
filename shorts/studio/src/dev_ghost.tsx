import React from "react";
import { Composition, registerRoot } from "remotion";
import { GhostShort, GHOST_FRAMES } from "./videos/ghost/Ghost";
registerRoot(() => <Composition id="GhostShort" component={GhostShort} durationInFrames={GHOST_FRAMES} fps={30} width={1080} height={1920} />);
