import React from "react";
import { Composition, registerRoot } from "remotion";
import { HabakkukShort, HABAKKUK_FRAMES } from "./videos/habakkuk/Habakkuk";
registerRoot(() => <Composition id="HabakkukShort" component={HabakkukShort} durationInFrames={HABAKKUK_FRAMES} fps={30} width={1080} height={1920} />);
