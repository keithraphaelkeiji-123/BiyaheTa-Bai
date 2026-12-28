import React from "react";
import { Composition, registerRoot } from "remotion";
import { SubwayShort, SUBWAY_FRAMES } from "./videos/subway/Subway";
registerRoot(() => <Composition id="SubwayShort" component={SubwayShort} durationInFrames={SUBWAY_FRAMES} fps={30} width={1080} height={1920} />);
