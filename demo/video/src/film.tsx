import { linearTiming, TransitionSeries } from '@remotion/transitions'
import { fade } from '@remotion/transitions/fade'
import { slide } from '@remotion/transitions/slide'
import React from 'react'
import { AbsoluteFill, Easing, Html5Audio, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion'
import { C, FPS, SANS, Sfx } from './kit'
import { Connect, History, Hook, Outro, Pay, Proof, Save, SceneProps, Scan, Split, Transfer, Wallet } from './scenes'
import timing from './timing.json'

/* The same arithmetic lives in scripts/sound.mjs, which cuts the music to fit. */
export const TRANS = 14
const GAP = 20
const VO_AT = 10
const TAIL = 45

const SCENES: { id: keyof typeof timing; C: React.FC<SceneProps>; tr?: 'fade' | 'slide' }[] = [
  { id: 'hook', C: Hook },
  { id: 'connect', C: Connect, tr: 'slide' },
  { id: 'scan', C: Scan },
  { id: 'history', C: History, tr: 'fade' },
  { id: 'save', C: Save },
  { id: 'pay', C: Pay },
  { id: 'transfer', C: Transfer },
  { id: 'proof', C: Proof, tr: 'fade' },
  { id: 'split', C: Split },
  { id: 'wallet', C: Wallet },
  { id: 'outro', C: Outro, tr: 'fade' },
]

const frames = SCENES.map((s, k) => Math.ceil(timing[s.id] * FPS) + VO_AT + GAP + (k < SCENES.length - 1 ? TRANS : TAIL))
const starts = frames.map((_, k) => frames.slice(0, k).reduce((a, b) => a + b - TRANS, 0))
export const FILM_FRAMES = frames.reduce((a, b) => a + b, 0) - TRANS * (SCENES.length - 1)

/** A thin progress line along the bottom, so viewers feel the pace. */
const Progress: React.FC = () => {
  const frame = useCurrentFrame()
  const w = interpolate(frame, [0, FILM_FRAMES], [0, 100])
  return <div style={{ position: 'absolute', left: 0, bottom: 0, height: 6, width: `${w}%`, background: C.orange }} />
}

export const Film: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper, fontFamily: SANS }}>
    <TransitionSeries>
      {SCENES.flatMap((s, k) => {
        const out = [
          <TransitionSeries.Sequence key={s.id} durationInFrames={frames[k]}>
            <s.C dur={frames[k]} />
            <Sequence from={VO_AT} layout="none">
              <Html5Audio src={staticFile(`vo/${s.id}.mp3`)} volume={1} />
            </Sequence>
          </TransitionSeries.Sequence>,
        ]
        const next = SCENES[k + 1]
        if (next) {
          out.push(
            <TransitionSeries.Transition
              key={`${s.id}-t`}
              presentation={(next.tr === 'fade' ? fade() : slide({ direction: k % 2 ? 'from-left' : 'from-right' })) as never}
              timing={linearTiming({ durationInFrames: TRANS, easing: Easing.bezier(0.76, 0, 0.24, 1) })}
            />,
          )
        }
        return out
      })}
    </TransitionSeries>
    {starts.slice(1).map((at, k) => (
      <Sfx key={k} at={at - 4} name={SCENES[k + 1].tr === 'fade' ? 'whoosh-soft' : 'whoosh'} volume={0.3} />
    ))}
    <Html5Audio src={staticFile('music/worthit.wav')} volume={0.16} />
    <Progress />
  </AbsoluteFill>
)
