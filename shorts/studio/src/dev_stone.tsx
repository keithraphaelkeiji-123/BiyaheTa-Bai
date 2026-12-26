import React from "react";
import { Composition, registerRoot } from "remotion";
import { StoneShort, STONE_FRAMES } from "./videos/stone/Stone";
registerRoot(() => <Composition id="StoneShort" component={StoneShort} durationInFrames={STONE_FRAMES} fps={30} width={1080} height={1920} />);
