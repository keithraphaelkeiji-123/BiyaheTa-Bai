// Compositions: one per short.
// - stories with a voiceover read stories/<id>/timing.json (written by scripts/make-voice.py)
// - the silent "power" sample reads src/captions/power.json
import React from 'react';
import { Composition } from 'remotion';
import { Short, type Cue } from './Short';
import type { Caption } from '@remotion/captions';
import power from './captions/power.json';
import oneRule from '../../stories/one-rule/timing.json';
import oneRuleStory from '../../stories/one-rule-story/timing.json';
import stolenPower from '../../stories/stolen-power/timing.json';

type Entry = { id: string; fps: number; durationMs: number; plate: string; captions: Caption[]; vo?: string; cues?: Cue[]; endCard?: { text: string; startMs: number }; captionMode?: 'phrase' | 'word'; badge?: string };

const SHORTS: Entry[] = [
  power,
  { ...oneRule, vo: oneRule.audio.vo, cues: oneRule.cues },
  { ...oneRuleStory, vo: oneRuleStory.audio.vo, cues: oneRuleStory.cues, endCard: oneRuleStory.endCard, captionMode: 'word' as const, badge: '1.' },
  { ...stolenPower, vo: stolenPower.audio.vo, cues: stolenPower.cues, endCard: stolenPower.endCard, captionMode: 'word' as const, badge: '2.' },
];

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
        defaultProps={{ plate: s.plate, captions: s.captions, vo: s.vo, cues: s.cues, endCard: s.endCard, captionMode: s.captionMode, badge: s.badge }}
      />
    ))}
  </>
);
