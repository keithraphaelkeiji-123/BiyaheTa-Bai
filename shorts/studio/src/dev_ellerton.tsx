import React from "react";
import { Composition, registerRoot } from "remotion";
import { EllertonShort, ELLERTON_FRAMES } from "./videos/ellerton/Ellerton";
registerRoot(() => <Composition id="EllertonShort" component={EllertonShort} durationInFrames={ELLERTON_FRAMES} fps={30} width={1080} height={1920} />);
