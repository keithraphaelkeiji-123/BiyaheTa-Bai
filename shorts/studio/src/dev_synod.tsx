import React from "react";
import { Composition, registerRoot } from "remotion";
import { SynodShort, SYNOD_FRAMES } from "./videos/synod/Synod";
registerRoot(() => <Composition id="SynodShort" component={SynodShort} durationInFrames={SYNOD_FRAMES} fps={30} width={1080} height={1920} />);
