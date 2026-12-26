import React from "react";
import { Composition, registerRoot } from "remotion";
import { DerbyShort, DERBY_FRAMES } from "./videos/derby/Derby";
registerRoot(() => <Composition id="DerbyShort" component={DerbyShort} durationInFrames={DERBY_FRAMES} fps={30} width={1080} height={1920} />);
