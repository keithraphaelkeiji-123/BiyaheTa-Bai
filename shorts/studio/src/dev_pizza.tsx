import React from "react";
import { Composition, registerRoot } from "remotion";
import { PizzaShort, PIZZA_FRAMES } from "./videos/pizza/Pizza";
registerRoot(() => <Composition id="PizzaShort" component={PizzaShort} durationInFrames={PIZZA_FRAMES} fps={30} width={1080} height={1920} />);
