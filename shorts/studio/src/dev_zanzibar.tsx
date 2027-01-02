import React from "react";
import { Composition, registerRoot } from "remotion";
import { ZanzibarShort, ZANZIBAR_FRAMES } from "./videos/zanzibar/Zanzibar";
registerRoot(() => <Composition id="ZanzibarShort" component={ZanzibarShort} durationInFrames={ZANZIBAR_FRAMES} fps={30} width={1080} height={1920} />);
