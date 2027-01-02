import React from "react";
import { Composition, registerRoot } from "remotion";
import { ZeglenShort, ZEGLEN_FRAMES } from "./videos/zeglen/Zeglen";
registerRoot(() => <Composition id="ZeglenShort" component={ZeglenShort} durationInFrames={ZEGLEN_FRAMES} fps={30} width={1080} height={1920} />);
