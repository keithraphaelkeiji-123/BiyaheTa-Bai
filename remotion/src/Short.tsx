// One short = the 3D plate rendered by web/shorts + voiceover, sound cues and captions on top.
import React from 'react';
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Caption } from '@remotion/captions';
import { Captions } from './Captions';

export type Cue = { src: string; startMs: number; endMs?: number; volume?: number; duck?: number[][]; duckTo?: number };
export type ShortProps = Record<string, unknown> & {
  plate: string;
  captions: Caption[];
  vo?: string;
  cues?: Cue[];
  endCard?: { text: string; startMs: number };
  captionMode?: 'phrase' | 'word';
  badge?: string;
};

// "PART 2?" style end card: big outlined text that slams in
const EndCard: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 9, stiffness: 180, mass: 0.7 } });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 170, letterSpacing: '-0.02em', color: '#ffd23f',
        WebkitTextStroke: '14px black', paintOrder: 'stroke fill', textShadow: '0 10px 30px rgba(0,0,0,0.45)',
        transform: `scale(${interpolate(pop, [0, 1], [2.2, 1])}) rotate(${interpolate(pop, [0, 1], [-8, -3])}deg)`,
        opacity: interpolate(pop, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
      }}>{text}</div>
    </AbsoluteFill>
  );
};

const CueAudio: React.FC<{ cue: Cue }> = ({ cue }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const from = Math.round((cue.startMs / 1000) * fps);
  const len = cue.endMs ? Math.round(((cue.endMs - cue.startMs) / 1000) * fps) : durationInFrames - from;
  const v = cue.volume ?? 1;
  const fade = Math.min(10, Math.floor(len / 3));
  // ducking: dip toward duckTo while any listed span (e.g. a voice line) is playing, with ~0.2 s ramps
  const duckAt = (f: number) => {
    if (!cue.duck) return 1;
    const ms = cue.startMs + (f / fps) * 1000;
    let k = 0;
    for (const [a, b] of cue.duck) k = Math.max(k, Math.min(1, (ms - a + 200) / 200, (b + 350 - ms) / 200));
    return 1 - (1 - (cue.duckTo ?? 0.5)) * Math.max(0, k);
  };
  return (
    <Sequence from={from} durationInFrames={Math.max(1, len)} layout="none">
      <Audio
        src={staticFile(cue.src)}
        volume={f => (cue.endMs ? interpolate(f, [0, 3, len - fade, len], [0, v, v, 0], { extrapolateRight: 'clamp' }) : v) * duckAt(f)}
      />
    </Sequence>
  );
};

export const Short: React.FC<ShortProps> = ({ plate, captions, vo, cues = [], endCard, captionMode, badge }) => (
  <AbsoluteFill style={{ backgroundColor: 'black' }}>
    <OffthreadVideo src={staticFile(plate)} muted />
    {vo ? <Audio src={staticFile(vo)} /> : null}
    {cues.map(c => <CueAudio key={c.src} cue={c} />)}
    <Captions captions={captions} mode={captionMode} />
    {badge ? (
      <div style={{ position: 'absolute', left: 54, top: 70, fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 110,
        color: 'white', WebkitTextStroke: '8px black', paintOrder: 'stroke fill', textShadow: '0 6px 16px rgba(0,0,0,0.4)' }}>{badge}</div>
    ) : null}
    {endCard ? (
      <Sequence from={Math.round((endCard.startMs / 1000) * 30)} layout="none">
        <EndCard text={endCard.text} />
      </Sequence>
    ) : null}
  </AbsoluteFill>
);
