import React from "react";
import { Composition, registerRoot } from "remotion";
import { TogoShort, TOGO_FRAMES } from "./videos/togo/Togo";
registerRoot(() => <Composition id="TogoShort" component={TogoShort} durationInFrames={TOGO_FRAMES} fps={30} width={1080} height={1920} />);
