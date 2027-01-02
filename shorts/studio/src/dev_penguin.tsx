import React from "react";
import { Composition, registerRoot } from "remotion";
import { PenguinShort, PENGUIN_FRAMES } from "./videos/penguin/Penguin";
registerRoot(() => <Composition id="PenguinShort" component={PenguinShort} durationInFrames={PENGUIN_FRAMES} fps={30} width={1080} height={1920} />);
