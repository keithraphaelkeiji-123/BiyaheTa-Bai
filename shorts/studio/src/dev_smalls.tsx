import React from "react";
import { Composition, registerRoot } from "remotion";
import { SmallsShort, SMALLS_FRAMES } from "./videos/smalls/Smalls";
registerRoot(() => <Composition id="SmallsShort" component={SmallsShort} durationInFrames={SMALLS_FRAMES} fps={30} width={1080} height={1920} />);
