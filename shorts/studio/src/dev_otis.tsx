import React from "react";
import { Composition, registerRoot } from "remotion";
import { OtisShort, OTIS_FRAMES } from "./videos/otis/Otis";
registerRoot(() => <Composition id="OtisShort" component={OtisShort} durationInFrames={OTIS_FRAMES} fps={30} width={1080} height={1920} />);
