import React from "react";
import { Composition, registerRoot } from "remotion";
import { ToledoShort, TOLEDO_FRAMES } from "./videos/toledo/Toledo";
registerRoot(() => <Composition id="ToledoShort" component={ToledoShort} durationInFrames={TOLEDO_FRAMES} fps={30} width={1080} height={1920} />);
