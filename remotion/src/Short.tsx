// One short = the 3D plate rendered by web/shorts + voiceover, sound cues and captions on top.
import React from 'react';
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, staticFile, useVideoConfig } from 'remotion';
import type { Caption } from '@remotion/captions';
import { Captions } from './Captions';

export type Cue = { src: string; startMs: number; endMs?: number; volume?: number };
export type ShortProps = Record<string, unknown> & {
  plate: string;
  captions: Caption[];
  vo?: string;
  cues?: Cue[];
};

const CueAudio: React.FC<{ cue: Cue }> = ({ cue }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const from = Math.round((cue.startMs / 1000) * fps);
  const len = cue.endMs ? Math.round(((cue.endMs - cue.startMs) / 1000) * fps) : durationInFrames - from;
  const v = cue.volume ?? 1;
  const fade = Math.min(10, Math.floor(len / 3));
  return (
    <Sequence from={from} durationInFrames={Math.max(1, len)} layout="none">
      <Audio
        src={staticFile(cue.src)}
        volume={f => (cue.endMs ? interpolate(f, [0, 3, len - fade, len], [0, v, v, 0], { extrapolateRight: 'clamp' }) : v)}
      />
    </Sequence>
  );
};

export const Short: React.FC<ShortProps> = ({ plate, captions, vo, cues = [] }) => (
  <AbsoluteFill style={{ backgroundColor: 'black' }}>
    <OffthreadVideo src={staticFile(plate)} muted />
    {vo ? <Audio src={staticFile(vo)} /> : null}
    {cues.map(c => <CueAudio key={c.src} cue={c} />)}
    <Captions captions={captions} />
  </AbsoluteFill>
);
