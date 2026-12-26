import React from "react";
import { Composition, registerRoot } from "remotion";
import { MeatShort, MEAT_FRAMES } from "./videos/meat/Meat";
registerRoot(() => <Composition id="MeatShort" component={MeatShort} durationInFrames={MEAT_FRAMES} fps={30} width={1080} height={1920} />);
