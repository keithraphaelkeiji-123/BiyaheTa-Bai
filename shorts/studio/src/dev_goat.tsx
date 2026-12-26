import React from "react";
import { Composition, registerRoot } from "remotion";
import { GoatShort, GOAT_FRAMES } from "./videos/goat/Goat";
registerRoot(() => <Composition id="GoatShort" component={GoatShort} durationInFrames={GOAT_FRAMES} fps={30} width={1080} height={1920} />);
