import React from "react";
import { Composition, registerRoot } from "remotion";
import { TurkShort, TURK_FRAMES } from "./videos/turk/Turk";
registerRoot(() => <Composition id="TurkShort" component={TurkShort} durationInFrames={TURK_FRAMES} fps={30} width={1080} height={1920} />);
