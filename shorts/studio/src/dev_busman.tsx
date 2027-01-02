import React from "react";
import { Composition, registerRoot } from "remotion";
import { BusmanShort, BUSMAN_FRAMES } from "./videos/busman/Busman";
registerRoot(() => <Composition id="BusmanShort" component={BusmanShort} durationInFrames={BUSMAN_FRAMES} fps={30} width={1080} height={1920} />);
