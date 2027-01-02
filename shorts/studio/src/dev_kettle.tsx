import React from "react";
import { Composition, registerRoot } from "remotion";
import { KettleShort, KETTLE_FRAMES } from "./videos/kettle/Kettle";
registerRoot(() => <Composition id="KettleShort" component={KettleShort} durationInFrames={KETTLE_FRAMES} fps={30} width={1080} height={1920} />);
