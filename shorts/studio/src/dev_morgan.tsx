import React from "react";
import { Composition, registerRoot } from "remotion";
import { MorganShort, MORGAN_FRAMES } from "./videos/morgan/Morgan";
registerRoot(() => <Composition id="MorganShort" component={MorganShort} durationInFrames={MORGAN_FRAMES} fps={30} width={1080} height={1920} />);
