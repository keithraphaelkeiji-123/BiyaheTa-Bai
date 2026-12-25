import React from "react";
import { Composition, registerRoot } from "remotion";
import { Speedcam } from "./videos/speedcam/Speedcam";
registerRoot(() => <Composition id="Speedcam" component={Speedcam} durationInFrames={1} fps={30} width={1080} height={1920} />);
