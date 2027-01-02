import React from "react";
import { Composition, registerRoot } from "remotion";
import { MinceShort, MINCE_FRAMES } from "./videos/mince/Mince";
registerRoot(() => <Composition id="MinceShort" component={MinceShort} durationInFrames={MINCE_FRAMES} fps={30} width={1080} height={1920} />);
