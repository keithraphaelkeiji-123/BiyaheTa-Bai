import React from "react";
import { Composition, registerRoot } from "remotion";
import { WojtekShort, WOJTEK_FRAMES } from "./videos/wojtek/Wojtek";
registerRoot(() => <Composition id="WojtekShort" component={WojtekShort} durationInFrames={WOJTEK_FRAMES} fps={30} width={1080} height={1920} />);
