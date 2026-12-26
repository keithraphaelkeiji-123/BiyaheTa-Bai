import React from "react";
import { Composition, registerRoot } from "remotion";
import { VasaShort, VASA_FRAMES } from "./videos/vasa/Vasa";
registerRoot(() => <Composition id="VasaShort" component={VasaShort} durationInFrames={VASA_FRAMES} fps={30} width={1080} height={1920} />);
