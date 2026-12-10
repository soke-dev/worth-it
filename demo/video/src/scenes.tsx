import React from 'react'
import { AbsoluteFill, Img, interpolate, useCurrentFrame } from 'remotion'
import { C, Chip, Coin, img, In, Kicker, MONO, Phone, Rec, SANS, Seg, SERIF, Sfx, Title, useSpring, Wordmark } from './kit'

export type SceneProps = { dur: number }

/* ── The usual layout: words on the left, the real app on the right ─── */

type StageProps = SceneProps & {
  kicker: string
  title: string
  accent: string
  line?: string
  chips: React.ReactNode[]
  segs: Seg[]
  zoom?: { scale: number; x: string; y: string; at?: number }
  coins?: ('SOL' | 'USDC' | 'SKR')[]
  /** Frame (from the scene start) where something lands, for a success chime. */
  ding?: number
}

const Stage: React.FC<StageProps> = ({ dur, kicker, title, accent, line, chips, segs, zoom, coins = [], ding }) => {
  const frame = useCurrentFrame()
  const disc = useSpring(2, { damping: 20 })
  const drift = Math.sin(frame / 22)
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      {/* A flat orange disc behind the phone, and a soft card edge, to give the frame some weight. */}
      <div style={{ position: 'absolute', right: 170, top: 150, width: 760, height: 760, borderRadius: 760, background: C.orange, transform: `scale(${disc})`, opacity: 0.95 }} />
      <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 820, background: C.soft, zIndex: -1 }} />
      <div style={{ position: 'absolute', left: 130, top: 0, bottom: 0, width: 820, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 34 }}>
        <In at={4} from="left">
          <Kicker>{kicker}</Kicker>
        </In>
        <In at={8} from="up" d={60}>
          <Title text={title} accent={accent} />
        </In>
        {line ? (
          <In at={14}>
            <div style={{ fontFamily: SANS, fontSize: 32, lineHeight: 1.4, color: C.muted, maxWidth: 720 }}>{line}</div>
          </In>
        ) : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, maxWidth: 780 }}>
          {chips.map((ch, k) => (
            <In key={k} at={22 + k * 9} from="up" d={24} sfx={k === 0 ? 'pop' : 'pop-low'}>
              {ch}
            </In>
          ))}
        </div>
      </div>
      <In at={0} from="right" d={140} style={{ position: 'absolute', right: 290, top: 80 }}>
        <Phone height={920}>
          <Rec segs={segs} dur={dur} zoom={zoom} />
        </Phone>
      </In>
      {coins.map((c, k) => (
        <In key={c} at={30 + k * 8} from="scale" style={{ position: 'absolute', right: [150, 760, 120][k], top: [170, 760, 640][k] }} sfx={k === 0 ? 'coin' : undefined}>
          <div style={{ transform: `translateY(${drift * (k % 2 ? 10 : -10)}px)` }}>
            <Coin sym={c} size={[120, 100, 86][k]} />
          </div>
        </In>
      ))}
      {ding ? <Sfx at={ding} name="success" volume={0.32} /> : null}
    </AbsoluteFill>
  )
}

const Tokens: React.FC<{ label: string }> = ({ label }) => (
  <Chip>
    <span style={{ display: 'flex' }}>
      {(['SOL', 'USDC', 'SKR'] as const).map((s, i) => (
        <Coin key={s} sym={s} size={34} style={{ marginLeft: i ? -10 : 0, boxShadow: 'none', borderWidth: 2 }} />
      ))}
    </span>
    {label}
  </Chip>
)

/* ── 1. Hook: a price tag in naira turns into coins ─────────────────── */

export const Hook: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const drop = useSpring(6, { damping: 9, stiffness: 70 })
  const swing = Math.sin(frame / 14) * 6 * Math.exp(-frame / 90)
  const photo = useSpring(0, { damping: 18 })
  const ask = useSpring(150, { damping: 14 })
  return (
    <AbsoluteFill style={{ background: C.soft }}>
      <Sfx at={8} name="thump" volume={0.4} />
      {/* A real moment: someone in a shop with their phone out. */}
      <div style={{ position: 'absolute', left: 120, top: 120, width: 600, height: 840, borderRadius: 40, overflow: 'hidden', transform: `translateX(${(1 - photo) * -200}px) rotate(${-3 + (1 - photo) * -6}deg)`, opacity: photo, boxShadow: '0 50px 100px -50px rgba(0,0,0,.6)' }}>
        <Img src={img('hero.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%' }} />
      </div>
      {/* The tag, hanging on its string. */}
      <div style={{ position: 'absolute', left: 900, top: -40, width: 760, height: 620, transformOrigin: '380px 0px', transform: `translateY(${(1 - drop) * -700}px) rotate(${swing}deg)` }}>
        <div style={{ position: 'absolute', left: 378, top: 0, width: 4, height: 210, background: '#8A867C' }} />
        <div style={{ position: 'absolute', left: 60, top: 200, width: 640, height: 360, borderRadius: 26, background: '#fff', boxShadow: '0 40px 80px -40px rgba(0,0,0,.45)', overflow: 'hidden' }}>
          <div style={{ height: 70, background: C.orange, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 34px', fontFamily: SANS, fontWeight: 800, fontSize: 28, letterSpacing: 2, color: C.ink }}>
            <span>IKEJA GADGETS</span>
            <span style={{ fontFamily: MONO, fontWeight: 500, fontSize: 22 }}>AUDIO</span>
          </div>
          <div style={{ padding: '26px 34px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 34, color: C.ink }}>Wireless headphones</span>
            <span style={{ fontFamily: SANS, fontWeight: 800, fontSize: 128, letterSpacing: -6, lineHeight: 1, color: C.ink }}>₦450,000</span>
          </div>
          <div style={{ position: 'absolute', left: 312, top: -16, width: 32, height: 32, borderRadius: 16, background: C.soft, border: '4px solid #8A867C' }} />
        </div>
      </div>
      {/* The same price, as the coins in your wallet. */}
      {(['SOL', 'USDC', 'SKR'] as const).map((s, k) => {
        const at = 70 + k * 16
        const p = useSpring(at, { damping: 11 })
        const x = [1010, 1250, 1490][k]
        return (
          <React.Fragment key={s}>
            <Sfx at={at} name="coin" volume={0.3} />
            <div style={{ position: 'absolute', left: x, top: 640 + (1 - p) * 120, opacity: p, transform: `scale(${0.5 + p * 0.5})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <Coin sym={s} size={120} />
              <span style={{ fontFamily: MONO, fontWeight: 600, fontSize: 30, color: C.ink }}>{s}</span>
            </div>
          </React.Fragment>
        )
      })}
      <div style={{ position: 'absolute', left: 900, right: 80, top: 860, opacity: ask, transform: `translateY(${(1 - ask) * 40}px)` }}>
        <Title text="Is it" accent="worth it?" size={96} />
      </div>
      <Sfx at={150} name="chime" volume={0.35} />
    </AbsoluteFill>
  )
}

/* ── 2–10. The app, from the screen recording ────────────────────────── */
// Segment times are seconds in public/recording.mp4, checked frame by frame. Phantom's warning screens
// (15–16s, 59s, 165–169s) are left out on purpose.

export const Connect: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Sign in" title="Your wallet," accent="your keys." line="Connect the wallet already on your phone. One approval and you're in." chips={[<Chip dark>Mobile Wallet Adapter</Chip>, <Chip>Sign in with Solana</Chip>, <Chip>No passwords</Chip>]} segs={[[0, 11], [17, 18.4]]} coins={['SOL']} />
)

export const Scan: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Scan" title="Any price, in" accent="your crypto." line="The tag is read on your phone. CoinGecko prices it in your tokens and checks your balance." chips={[<Tokens label="SOL · USDC · SKR" />, <Chip tone="ok">Wallet covers it</Chip>, <Chip>Live from CoinGecko</Chip>]} segs={[[101.5, 109]]} coins={['SOL', 'USDC', 'SKR']} />
)

export const History: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Price history" title="Last month" accent="vs today." chips={[<Chip>30-day history · CoinGecko</Chip>]} segs={[[108, 114]]} zoom={{ scale: 1.8, x: '50%', y: '66%', at: 8 }} />
)

export const Save: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Save" title="Save for it." accent="Watch it fill up." line="Set money aside as USDC so the price stops moving. It never leaves your wallet." chips={[<Chip dark>Stays in your wallet</Chip>, <Chip>Goals from a scan</Chip>]} segs={[[115.5, 131]]} coins={['USDC']} ding={Math.round(dur * 0.62)} />
)

export const Pay: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Pay" title="Any token in." accent="USDC out." line="Scan the shop's Solana Pay code and pay with what you hold. Worth It pays the network fee." chips={[<Chip dark>Solana Pay</Chip>, <Chip>Jupiter swap</Chip>, <Chip tone="ok">Gasless</Chip>]} segs={[[47, 58.6], [59.8, 69]]} coins={['SKR', 'USDC']} ding={Math.round(dur * 0.78)} />
)

export const Transfer: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Pay by transfer" title="No crypto at the shop?" accent="Paid in naira." line="Scan their bank sign. You pay in crypto; the shop gets an ordinary transfer." chips={[<Chip dark>Reads the bank sign</Chip>, <Chip>Money Moves payout</Chip>, <Chip tone="orange">₦500 → Nomba ••7928</Chip>]} segs={[[154.5, 163.8], [170, 177]]} ding={Math.round(dur * 0.86)} />
)

export const Proof: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="On chain" title="Settled on" accent="Solana." chips={[<Chip dark>Mainnet</Chip>, <Chip>Check it on Solscan</Chip>]} segs={[[180, 183.8]]} coins={['SOL']} />
)

export const Split: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Split" title="Split the bill." accent="No chasing." line="Every line on the receipt becomes an item. Friends pick theirs and pay in any token." chips={[<Chip dark>Scan the receipt</Chip>, <Chip>Share on WhatsApp</Chip>, <Chip tone="ok">Paid back in USDC</Chip>]} segs={[[70, 76], [84, 95]]} />
)

export const Wallet: React.FC<SceneProps> = ({ dur }) => (
  <Stage dur={dur} kicker="Wallet" title="Everything," accent="in one place." line="Live prices for every token, and every payment in your activity." chips={[<Chip>Prices · CoinGecko</Chip>, <Chip>Activity</Chip>, <Chip dark>Seeker Genesis: no fees</Chip>]} segs={[[213, 228]]} coins={['SKR', 'USDC', 'SOL']} />
)

/* ── 11. Close ──────────────────────────────────────────────────────── */

const Badge: React.FC<{ children: React.ReactNode; icon?: React.ReactNode }> = ({ children, icon }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14, height: 70, padding: icon ? '0 28px 0 14px' : '0 28px', borderRadius: 999, background: '#fff', border: `2px solid ${C.line}`, fontFamily: SANS, fontWeight: 600, fontSize: 26, color: C.ink }}>
    {icon}
    {children}
  </div>
)

export const Outro: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const mark = useSpring(4, { damping: 12 })
  const glow = interpolate(frame, [0, 60], [0, 1], { extrapolateRight: 'clamp' })
  return (
    <AbsoluteFill style={{ background: C.paper, alignItems: 'center', justifyContent: 'center' }}>
      <Sfx at={4} name="thump" volume={0.35} />
      <div style={{ position: 'absolute', left: -160, bottom: -200, width: 640, height: 640, borderRadius: 640, background: C.orange, opacity: glow }} />
      <div style={{ position: 'absolute', right: -120, top: -140, width: 420, height: 420, borderRadius: 420, background: C.soft }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40 }}>
        <div style={{ transform: `scale(${0.6 + mark * 0.4})`, opacity: mark }}>
          <Wordmark size={110} />
        </div>
        <In at={20}>
          <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 56, letterSpacing: -2.4, color: C.ink, textAlign: 'center' }}>
            See what the world costs <span style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 64 }}>in your crypto.</span>
          </div>
        </In>
        <In at={36} sfx="pop">
          <div style={{ height: 80, padding: '0 40px', borderRadius: 999, background: C.ink, color: '#fff', display: 'flex', alignItems: 'center', fontFamily: MONO, fontWeight: 600, fontSize: 34 }}>worth-it.up.railway.app</div>
        </In>
        <div style={{ display: 'flex', gap: 16, marginTop: 10 }}>
          <In at={52}>
            <Badge icon={<Coin sym="SOL" size={44} style={{ boxShadow: 'none', borderWidth: 0 }} />}>Built on Solana</Badge>
          </In>
          <In at={60}>
            <Badge>Prices by CoinGecko</Badge>
          </In>
          <In at={68}>
            <Badge icon={<Coin sym="SKR" size={44} style={{ boxShadow: 'none', borderWidth: 0 }} />}>Seeker ready</Badge>
          </In>
        </div>
      </div>
    </AbsoluteFill>
  )
}
