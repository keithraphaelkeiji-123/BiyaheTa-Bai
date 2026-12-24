import React from "react";
import { Composition, registerRoot } from "remotion";
import { BankShort, BANK_FRAMES } from "./videos/bank/Bank";
registerRoot(() => <Composition id="BankShort" component={BankShort} durationInFrames={BANK_FRAMES} fps={30} width={1080} height={1920} />);
