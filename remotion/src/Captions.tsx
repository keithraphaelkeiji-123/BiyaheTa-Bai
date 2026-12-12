// Shorts-style captions (see docs/style-guide.md): white bold rounded sans with a black outline,
// centred just below the middle; words pop in with a spring as they are spoken and the line grows.
import React, { useMemo } from 'react';
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { createTikTokStyleCaptions, type Caption, type TikTokPage } from '@remotion/captions';
import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

loadFont({ family: 'Montserrat', url: staticFile('fonts/montserrat-latin-700-normal.woff2'), weight: '700' });

export type CaptionStyle = {
  top: string;          // vertical position of the first line
  fontSize: number;
  stroke: number;       // outline width in px
  maxWidth: number;     // lines wrap at this width
};

export const defaultStyle: CaptionStyle = { top: '57%', fontSize: 92, stroke: 9, maxWidth: 940 };

const Page: React.FC<{ page: TikTokPage; style: CaptionStyle }> = ({ page, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = page.startMs + (frame / fps) * 1000;
  const spoken = page.tokens.filter(t => t.fromMs <= nowMs);

  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <div
        style={{
          position: 'absolute',
          top: style.top,
          maxWidth: style.maxWidth,
          textAlign: 'center',
          fontFamily: 'Montserrat, sans-serif',
          fontWeight: 700,
          fontSize: style.fontSize,
          lineHeight: 1.04,
          letterSpacing: '-0.01em',
          color: 'white',
          WebkitTextStroke: `${style.stroke}px black`,
          paintOrder: 'stroke fill',
          textShadow: '0 6px 18px rgba(0,0,0,0.35)',
        }}
      >
        {spoken.map((t, i) => {
          const local = ((t.fromMs - page.startMs) / 1000) * fps;
          const pop = spring({ frame: frame - local, fps, config: { damping: 11, stiffness: 230, mass: 0.55 } });
          return (
            <React.Fragment key={t.fromMs}>
              {i > 0 ? ' ' : null}
              <span
                style={{
                  display: 'inline-block',
                  transformOrigin: '50% 70%',
                  transform: `scale(${interpolate(pop, [0, 1], [0.55, 1])})`,
                  opacity: interpolate(pop, [0, 0.35], [0, 1], { extrapolateRight: 'clamp' }),
                }}
              >
                {t.text.trim()}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// "word" mode: one word on screen at a time (the "In This Town" compilation style)
const WordCaptions: React.FC<{ captions: Caption[] }> = ({ captions }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const i = captions.findIndex((c, k) => c.startMs <= ms && (k + 1 === captions.length ? ms < c.endMs + 500 : ms < captions[k + 1].startMs));
  if (i < 0) return null;
  const c = captions[i];
  const pop = spring({ frame: frame - (c.startMs / 1000) * fps, fps, config: { damping: 12, stiffness: 260, mass: 0.5 } });
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: '66%', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 80,
        color: 'white', WebkitTextStroke: '8px black', paintOrder: 'stroke fill', textShadow: '0 5px 14px rgba(0,0,0,0.4)',
        transform: `scale(${interpolate(pop, [0, 1], [0.7, 1])})` }}>{c.text.trim()}</div>
    </AbsoluteFill>
  );
};

export const Captions: React.FC<{ captions: Caption[]; style?: CaptionStyle; combineWithinMs?: number; mode?: 'phrase' | 'word' }> = (props) =>
  props.mode === 'word' ? <WordCaptions captions={props.captions} /> : <PhraseCaptions {...props} />;

const PhraseCaptions: React.FC<{ captions: Caption[]; style?: CaptionStyle; combineWithinMs?: number }> = ({
  captions,
  style = defaultStyle,
  combineWithinMs = 3000,
}) => {
  const { fps, durationInFrames } = useVideoConfig();
  const { pages } = useMemo(
    () => createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: combineWithinMs }),
    [captions, combineWithinMs],
  );
  return (
    <AbsoluteFill>
      {pages.map((page, i) => {
        const from = Math.round((page.startMs / 1000) * fps);
        const next = pages[i + 1];
        // a page stays up until the next one; the last one clears ~1 s after its last word (room for an end card)
        const lastWordEnd = page.tokens[page.tokens.length - 1].toMs;
        const until = next ? Math.round((next.startMs / 1000) * fps) : Math.min(durationInFrames, Math.round(((lastWordEnd + 1000) / 1000) * fps));
        return (
          <Sequence key={page.startMs} from={from} durationInFrames={Math.max(1, until - from)} layout="none">
            <Page page={page} style={style} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
