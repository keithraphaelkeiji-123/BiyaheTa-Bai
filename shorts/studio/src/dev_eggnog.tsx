import React from "react";
import { Composition, registerRoot } from "remotion";
import { EggnogShort, EGGNOG_FRAMES } from "./videos/eggnog/Eggnog";
registerRoot(() => <Composition id="EggnogShort" component={EggnogShort} durationInFrames={EGGNOG_FRAMES} fps={30} width={1080} height={1920} />);
