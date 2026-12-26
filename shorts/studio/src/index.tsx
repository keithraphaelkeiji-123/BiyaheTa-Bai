import React from "react";
import { Composition, registerRoot } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { LakeShort, LAKE_FRAMES } from "./videos/lake/Lake";
import { SeaShort, SEA_FRAMES } from "./videos/sea/Sea";
import { MolShort, MOL_FRAMES } from "./videos/mol/Mol";
import { DanceShort, DANCE_FRAMES } from "./videos/dance/Dance";
import { StinkShort, STINK_FRAMES } from "./videos/stink/Stink";
import { SpyShort, SPY_FRAMES } from "./videos/spy/Spy";
import { PigShort, PIG_FRAMES } from "./videos/pig/Pig";
import { BostonShort, BOSTON_FRAMES } from "./videos/boston/Boston";
import { MoonShort, MOON_FRAMES } from "./videos/moon/Moon";
import { MikeShort, MIKE_FRAMES } from "./videos/mike/Mike";
import { BucketShort, BUCKET_FRAMES } from "./videos/bucket/Bucket";
import { SwapShort, SWAP_FRAMES } from "./videos/swap/Swap";
import { KittyShort, KITTY_FRAMES } from "./videos/kitty/Kitty";
import { ToledoShort, TOLEDO_FRAMES } from "./videos/toledo/Toledo";
import { FloodShort, FLOOD_FRAMES } from "./videos/flood/Flood";
import { MinceShort, MINCE_FRAMES } from "./videos/mince/Mince";
import { BunyanShort, BUNYAN_FRAMES } from "./videos/bunyan/Bunyan";
import { StorkShort, STORK_FRAMES } from "./videos/stork/Stork";
import { MeatShort, MEAT_FRAMES } from "./videos/meat/Meat";
import { CornflakesShort, CORN_FRAMES } from "./videos/cornflakes/Cornflakes";
import { MarathonShort, MARA_FRAMES } from "./videos/marathon/Marathon";
import { PigeonShort, PIGEON_FRAMES } from "./videos/pigeon/Pigeon";
import { WhaleShort, WHALE_FRAMES } from "./videos/whale/Whale";
import { GhostShort, GHOST_FRAMES } from "./videos/ghost/Ghost";
import { GiantShort, GIANT_FRAMES } from "./videos/giant/Giant";
import { KettleShort, KETTLE_FRAMES } from "./videos/kettle/Kettle";
import { MonaShort, MONA_FRAMES } from "./videos/monalisa/Mona";
import { EiffelShort, EIFFEL_FRAMES } from "./videos/eiffel/Eiffel";
import { ZanzibarShort, ZANZIBAR_FRAMES } from "./videos/zanzibar/Zanzibar";
import { BalloonShort, BALLOON_FRAMES } from "./videos/balloon/Balloon";
import { NortonShort, NORTON_FRAMES } from "./videos/norton/Norton";
import { WojtekShort, WOJTEK_FRAMES } from "./videos/wojtek/Wojtek";
import { TogoShort, TOGO_FRAMES } from "./videos/togo/Togo";
import { SmallsShort, SMALLS_FRAMES } from "./videos/smalls/Smalls";
import { SafariShort, SAFARI_FRAMES } from "./videos/safari/Safari";
import { LaplandShort, LAPLAND_FRAMES } from "./videos/lapland/Lapland";
import { PragueShort, PRAGUE_FRAMES } from "./videos/prague/Prague";
import { SynodShort, SYNOD_FRAMES } from "./videos/synod/Synod";
import { AtomShort, ATOM_FRAMES } from "./videos/atom/Atom";
import { ShipShort, SHIP_FRAMES } from "./videos/ship/Ship";
import { LighthouseShort, LIGHTHOUSE_FRAMES } from "./videos/lighthouse/Lighthouse";

const Root: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="LakeShort" component={LakeShort} durationInFrames={LAKE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SeaShort" component={SeaShort} durationInFrames={SEA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MolShort" component={MolShort} durationInFrames={MOL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="DanceShort" component={DanceShort} durationInFrames={DANCE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="StinkShort" component={StinkShort} durationInFrames={STINK_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SpyShort" component={SpyShort} durationInFrames={SPY_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PigShort" component={PigShort} durationInFrames={PIG_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BostonShort" component={BostonShort} durationInFrames={BOSTON_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MoonShort" component={MoonShort} durationInFrames={MOON_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MikeShort" component={MikeShort} durationInFrames={MIKE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BucketShort" component={BucketShort} durationInFrames={BUCKET_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SwapShort" component={SwapShort} durationInFrames={SWAP_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="KittyShort" component={KittyShort} durationInFrames={KITTY_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ToledoShort" component={ToledoShort} durationInFrames={TOLEDO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="FloodShort" component={FloodShort} durationInFrames={FLOOD_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MinceShort" component={MinceShort} durationInFrames={MINCE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BunyanShort" component={BunyanShort} durationInFrames={BUNYAN_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="StorkShort" component={StorkShort} durationInFrames={STORK_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MeatShort" component={MeatShort} durationInFrames={MEAT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CornflakesShort" component={CornflakesShort} durationInFrames={CORN_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="MarathonShort" component={MarathonShort} durationInFrames={MARA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PigeonShort" component={PigeonShort} durationInFrames={PIGEON_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="WhaleShort" component={WhaleShort} durationInFrames={WHALE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="GhostShort" component={GhostShort} durationInFrames={GHOST_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="GiantShort" component={GiantShort} durationInFrames={GIANT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="KettleShort" component={KettleShort} durationInFrames={KETTLE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="MonaShort" component={MonaShort} durationInFrames={MONA_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="EiffelShort" component={EiffelShort} durationInFrames={EIFFEL_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="BalloonShort" component={BalloonShort} durationInFrames={BALLOON_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="NortonShort" component={NortonShort} durationInFrames={NORTON_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="WojtekShort" component={WojtekShort} durationInFrames={WOJTEK_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="TogoShort" component={TogoShort} durationInFrames={TOGO_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="SmallsShort" component={SmallsShort} durationInFrames={SMALLS_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="ZanzibarShort" component={ZanzibarShort} durationInFrames={ZANZIBAR_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SafariShort" component={SafariShort} durationInFrames={SAFARI_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="LaplandShort" component={LaplandShort} durationInFrames={LAPLAND_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PragueShort" component={PragueShort} durationInFrames={PRAGUE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SynodShort" component={SynodShort} durationInFrames={SYNOD_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ShipShort" component={ShipShort} durationInFrames={SHIP_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="AtomShort" component={AtomShort} durationInFrames={ATOM_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="LighthouseShort" component={LighthouseShort} durationInFrames={LIGHTHOUSE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);
