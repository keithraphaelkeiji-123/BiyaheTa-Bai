import React from "react";
import { Composition, registerRoot } from "remotion";
import { MonaShort, MONA_FRAMES } from "./videos/monalisa/Mona";
registerRoot(() => <Composition id="MonaShort" component={MonaShort} durationInFrames={MONA_FRAMES} fps={30} width={1080} height={1920} />);
