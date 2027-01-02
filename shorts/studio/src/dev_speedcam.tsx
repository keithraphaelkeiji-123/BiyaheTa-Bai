import React from "react";
import { Composition, registerRoot } from "remotion";
import { N } from "./videos/speedcam/act";
import { Speedcam } from "./videos/speedcam/Speedcam";
registerRoot(() => <Composition id="Speedcam" component={Speedcam} durationInFrames={N} fps={30} width={1080} height={1920} />);
