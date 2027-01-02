import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorriganShort, CORRIGAN_FRAMES } from "./videos/corrigan/Corrigan";
registerRoot(() => <Composition id="CorriganShort" component={CorriganShort} durationInFrames={CORRIGAN_FRAMES} fps={30} width={1080} height={1920} />);
