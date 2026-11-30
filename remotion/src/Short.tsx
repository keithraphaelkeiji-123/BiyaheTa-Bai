// One short = the 3D plate rendered by web/shorts + Remotion captions on top.
import React from 'react';
import { AbsoluteFill, OffthreadVideo, staticFile } from 'remotion';
import type { Caption } from '@remotion/captions';
import { Captions } from './Captions';

export type ShortProps = Record<string, unknown> & { plate: string; captions: Caption[] };

export const Short: React.FC<ShortProps> = ({ plate, captions }) => (
  <AbsoluteFill style={{ backgroundColor: 'black' }}>
    <OffthreadVideo src={staticFile(plate)} />
    <Captions captions={captions} />
  </AbsoluteFill>
);
