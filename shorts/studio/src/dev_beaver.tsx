import React from "react";
import { Composition, registerRoot } from "remotion";
import { BeaverShort, BEAVER_FRAMES } from "./videos/beaver/Beaver";
registerRoot(() => <Composition id="BeaverShort" component={BeaverShort} durationInFrames={BEAVER_FRAMES} fps={30} width={1080} height={1920} />);
