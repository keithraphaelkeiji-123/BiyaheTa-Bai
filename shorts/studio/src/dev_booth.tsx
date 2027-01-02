import React from "react";
import { Composition, registerRoot } from "remotion";
import { BoothShort, BOOTH_FRAMES } from "./videos/booth/Booth";
registerRoot(() => <Composition id="BoothShort" component={BoothShort} durationInFrames={BOOTH_FRAMES} fps={30} width={1080} height={1920} />);
