import { loadFont as geist } from '@remotion/google-fonts/Geist'
import { loadFont as geistMono } from '@remotion/google-fonts/GeistMono'
import { loadFont as serif } from '@remotion/google-fonts/InstrumentSerif'
import React from 'react'
import { Html5Audio, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'

/* ── Brand ──────────────────────────────────────────────────────────── */

export const C = { ink: '#121212', ink2: '#3A3833', muted: '#6B6860', paper: '#FFFFFF', soft: '#F5F4F0', line: '#E8E6DF', orange: '#FF5B1F', orangeInk: '#B83A0B', ok: '#1F6B34', okBg: '#E3F4D9' }

// Geist has no naira sign, so that one character comes from Segoe UI.
if (typeof document !== 'undefined' && !document.getElementById('naira-face')) {
  const s = document.createElement('style')
  s.id = 'naira-face'
  s.textContent =
    "@font-face{font-family:Naira;src:local('Segoe UI Semibold'),local('Segoe UI');unicode-range:U+20A6;font-weight:100 650}" +
    "@font-face{font-family:Naira;src:local('Segoe UI Bold'),local('Arial Bold');unicode-range:U+20A6;font-weight:651 900}"
  document.head.appendChild(s)
}
const opts = { subsets: ['latin'] as ['latin'] }
export const SANS = `Naira, ${geist('normal', { weights: ['400', '500', '600', '700', '800'], ...opts }).fontFamily}`
export const MONO = `Naira, ${geistMono('normal', { weights: ['500', '600'], ...opts }).fontFamily}`
export const SERIF = serif('italic', { weights: ['400'], ...opts }).fontFamily

export const FPS = 30
export const REC = staticFile('recording.mp4')
export const img = (f: string) => staticFile(`img/${f}`)

/* ── Motion ─────────────────────────────────────────────────────────── */

export const useSpring = (at: number, config: Partial<{ damping: number; stiffness: number; mass: number }> = {}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return spring({ frame: frame - at, fps, config: { damping: 15, stiffness: 120, ...config } })
}

/** Fades and slides its children in at a frame, optionally with a sound. */
export const In: React.FC<{ at: number; from?: 'up' | 'left' | 'right' | 'scale'; d?: number; sfx?: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, from = 'up', d = 40, sfx, children, style }) => {
  const p = useSpring(at)
  const t = from === 'up' ? `translateY(${(1 - p) * d}px)` : from === 'left' ? `translateX(${-(1 - p) * d}px)` : from === 'right' ? `translateX(${(1 - p) * d}px)` : `scale(${0.7 + p * 0.3})`
  return (
    <div style={{ opacity: Math.min(1, p * 1.4), transform: t, ...style }}>
      {sfx ? <Sfx at={at} name={sfx} volume={0.35} /> : null}
      {children}
    </div>
  )
}

export const Sfx: React.FC<{ at: number; name: string; volume?: number }> = ({ at, name, volume = 0.4 }) => (
  <Sequence from={Math.max(0, Math.round(at))} layout="none">
    <Html5Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
  </Sequence>
)

/* ── Pieces ─────────────────────────────────────────────────────────── */

/** The coin tag: a price tag whose end is a coin. */
export const LogoMark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <rect width="100" height="100" rx="24" fill={C.orange} />
    <g transform="translate(50 50) scale(0.8) translate(-50 -50)">
      <g transform="translate(3.5 0) rotate(-18 50 50)">
        <path d="M8 50 L31 25 H60 A25 25 0 0 1 60 75 H31 Z" fill={C.ink} />
        <circle cx="29" cy="50" r="5.5" fill={C.orange} />
        <circle cx="60" cy="50" r="12.5" fill="none" stroke={C.orange} strokeWidth="4.5" />
      </g>
    </g>
  </svg>
)

export const Wordmark: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.3 }}>
    <LogoMark size={size * 1.25} />
    <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: size, letterSpacing: -size * 0.045, color: C.ink }}>
      worth it<span style={{ color: C.orange }}>.</span>
    </span>
  </div>
)

const COIN: Record<string, string> = { SOL: 'sol.png', USDC: 'usdc.png', SKR: 'skr.jpg' }
export const Coin: React.FC<{ sym: 'SOL' | 'USDC' | 'SKR'; size: number; style?: React.CSSProperties }> = ({ sym, size, style }) => (
  <Img src={img(COIN[sym])} style={{ width: size, height: size, borderRadius: size, objectFit: 'cover', background: '#000', padding: sym === 'SOL' ? size * 0.18 : 0, boxSizing: 'border-box', boxShadow: '0 18px 36px -18px rgba(0,0,0,.5)', border: `${Math.max(3, size * 0.05)}px solid #fff`, ...style }} />
)

export const Chip: React.FC<{ children: React.ReactNode; dark?: boolean; tone?: 'ok' | 'orange' }> = ({ children, dark, tone }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 12,
      height: 58,
      padding: '0 24px',
      borderRadius: 999,
      fontFamily: SANS,
      fontWeight: 600,
      fontSize: 25,
      whiteSpace: 'nowrap',
      background: dark ? C.ink : tone === 'ok' ? C.okBg : tone === 'orange' ? C.orange : '#fff',
      color: dark ? '#fff' : tone === 'ok' ? C.ok : C.ink,
      border: dark || tone ? 'none' : `2px solid ${C.line}`,
      boxShadow: '0 14px 30px -22px rgba(20,20,10,.35)',
    }}
  >
    {children}
  </div>
)

/** A phone with the real screen recording playing inside it. */
export const Phone: React.FC<{ height: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ height, children, style }) => {
  const bezel = height * 0.018
  const screenH = height - bezel * 2
  const screenW = screenH * (886 / 1920)
  return (
    <div style={{ width: screenW + bezel * 2, height, borderRadius: height * 0.072, background: '#0d0d0d', padding: bezel, boxSizing: 'border-box', boxShadow: '0 60px 120px -50px rgba(0,0,0,.55), 0 0 0 2px #2a2a2a inset', ...style }}>
      <div style={{ position: 'relative', width: screenW, height: screenH, borderRadius: height * 0.058, overflow: 'hidden', background: '#fff' }}>{children}</div>
    </div>
  )
}

export type Seg = [number, number]

/**
 * Plays parts of the recording back to back, sped up or slowed together so they fill `dur` frames.
 * `zoom` pushes in on part of the screen (origin as CSS percentages).
 */
export const Rec: React.FC<{ segs: Seg[]; dur: number; zoom?: { scale: number; x: string; y: string; at?: number } }> = ({ segs, dur, zoom }) => {
  const frame = useCurrentFrame()
  const total = segs.reduce((s, [a, b]) => s + (b - a), 0)
  const rate = Math.min(4, Math.max(0.6, (total * FPS) / dur))
  const z = zoom ? interpolate(frame, [zoom.at ?? 10, (zoom.at ?? 10) + 30], [1, zoom.scale], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1
  let at = 0
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `scale(${z})`, transformOrigin: zoom ? `${zoom.x} ${zoom.y}` : 'center' }}>
      {segs.map(([a, b], k) => {
        const f = Math.max(1, Math.round(((b - a) * FPS) / rate))
        const from = at
        at += f
        const len = k === segs.length - 1 ? Math.max(f, dur - from) : f
        return (
          <Sequence key={k} from={from} durationInFrames={len} layout="none">
            <OffthreadVideo src={REC} muted startFrom={Math.round(a * FPS)} playbackRate={rate} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          </Sequence>
        )
      })}
    </div>
  )
}

/** A big headline with one word set in the italic serif, like the app's own titles. */
export const Title: React.FC<{ text: string; accent: string; size?: number; center?: boolean }> = ({ text, accent, size = 84, center }) => (
  <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: size, lineHeight: 1.04, letterSpacing: -size * 0.045, color: C.ink, textAlign: center ? 'center' : 'left' }}>
    {text}{' '}
    <span style={{ fontFamily: SERIF, fontWeight: 400, fontSize: size * 1.12, letterSpacing: -size * 0.01 }}>{accent}</span>
  </div>
)

export const Kicker: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, fontFamily: SANS, fontWeight: 600, fontSize: 26, color: C.orangeInk }}>
    <span style={{ width: 12, height: 12, borderRadius: 6, background: C.orange }} />
    {children}
  </div>
)
