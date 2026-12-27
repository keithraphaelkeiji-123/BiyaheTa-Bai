import React from "react";
import { Composition, registerRoot } from "remotion";
import { PainlessShort, PAINLESS_FRAMES } from "./videos/painless/Painless";
registerRoot(() => <Composition id="PainlessShort" component={PainlessShort} durationInFrames={PAINLESS_FRAMES} fps={30} width={1080} height={1920} />);
