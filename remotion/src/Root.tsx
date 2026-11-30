// Every short has a caption file in src/captions/<id>.json (Remotion Caption[] format, word timings in ms).
import React from 'react';
import { Composition } from 'remotion';
import { Short } from './Short';
import power from './captions/power.json';

const SHORTS = [power];

export const RemotionRoot: React.FC = () => (
  <>
    {SHORTS.map(s => (
      <Composition
        key={s.id}
        id={s.id}
        component={Short}
        width={1080}
        height={1920}
        fps={s.fps}
        durationInFrames={Math.round((s.durationMs / 1000) * s.fps)}
        defaultProps={{ plate: s.plate, captions: s.captions }}
      />
    ))}
  </>
);
