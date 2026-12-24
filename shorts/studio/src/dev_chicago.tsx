import React from "react";
import { Composition, registerRoot } from "remotion";
import { ChicagoShort, CHICAGO_FRAMES } from "./videos/chicago/Chicago";
registerRoot(() => <Composition id="ChicagoShort" component={ChicagoShort} durationInFrames={CHICAGO_FRAMES} fps={30} width={1080} height={1920} />);
