import React from "react";
import { Composition, registerRoot } from "remotion";
import { BatbombShort, BATBOMB_FRAMES } from "./videos/batbomb/Batbomb";
registerRoot(() => <Composition id="BatbombShort" component={BatbombShort} durationInFrames={BATBOMB_FRAMES} fps={30} width={1080} height={1920} />);
