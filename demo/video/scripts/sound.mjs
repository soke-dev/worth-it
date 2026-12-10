// Synthesises every sound the films use, so nothing is borrowed or licensed:
// short effects in public/sfx/ and the music bed in public/music/worthit.wav, cut to the film's length.
// Adapted from the Sotechy and Money Moves films.
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const SR = 44100
const TAU = Math.PI * 2

/* ── Output ─────────────────────────────────────────────────────────── */

function writeWav(file, L, R = L) {
  const n = L.length
  const buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n * 4, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(SR, 24)
  buf.writeUInt32LE(SR * 4, 28)
  buf.writeUInt16LE(4, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4)
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4)
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, buf)
}

function normalise(chs, peak) {
  let m = 0
  for (const c of chs) for (const v of c) m = Math.max(m, Math.abs(v))
  if (m > 0) for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= peak / m
}

/* ── Building blocks ────────────────────────────────────────────────── */

// RBJ biquad, coefficients refreshed when the cutoff moves.
class Biquad {
  constructor(type, f, q = 0.707) {
    this.type = type
    this.q = q
    this.x1 = this.x2 = this.y1 = this.y2 = 0
    this.set(f)
  }
  set(f) {
    const w = (TAU * Math.min(f, SR * 0.45)) / SR
    const a = Math.sin(w) / (2 * this.q)
    const c = Math.cos(w)
    let b0, b1, b2
    if (this.type === 'lp') [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    else if (this.type === 'hp') [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    else [b0, b1, b2] = [a, 0, -a]
    const a0 = 1 + a
    this.b0 = b0 / a0
    this.b1 = b1 / a0
    this.b2 = b2 / a0
    this.a1 = (-2 * c) / a0
    this.a2 = (1 - a) / a0
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y
    return y
  }
}

// Freeverb: eight damped combs into four allpasses per side.
function reverb(L, R, { room = 0.84, damp = 0.35, wet = 0.3 } = {}) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]
  const alls = [556, 441, 341, 225]
  const side = (input, spread) => {
    const out = new Float32Array(input.length)
    const cs = combs.map((d) => ({ b: new Float32Array(d + spread), i: 0, s: 0 }))
    const as = alls.map((d) => ({ b: new Float32Array(d + spread), i: 0 }))
    for (let n = 0; n < input.length; n++) {
      const x = input[n] * 0.015
      let y = 0
      for (const c of cs) {
        const o = c.b[c.i]
        c.s = o * (1 - damp) + c.s * damp
        c.b[c.i] = x + c.s * room
        c.i = (c.i + 1) % c.b.length
        y += o
      }
      for (const a of as) {
        const o = a.b[a.i]
        a.b[a.i] = y + o * 0.5
        a.i = (a.i + 1) % a.b.length
        y = o - y
      }
      out[n] = y
    }
    return out
  }
  const wl = side(L, 0)
  const wr = side(R, 23)
  for (let n = 0; n < L.length; n++) {
    L[n] = L[n] * (1 - wet) + wl[n] * wet
    R[n] = R[n] * (1 - wet) + wr[n] * wet
  }
}

const noise = () => Math.random() * 2 - 1
const midi = (m) => 440 * 2 ** ((m - 69) / 12)
const blank = (sec) => [new Float32Array(Math.ceil(sec * SR)), new Float32Array(Math.ceil(sec * SR))]

// One cycle of a soft, rounded wave (odd and even harmonics rolling off fast).
const TABLE = 4096
const warm = new Float32Array(TABLE)
for (let i = 0; i < TABLE; i++) for (let h = 1; h <= 7; h++) warm[i] += Math.sin((TAU * h * i) / TABLE) / h ** 1.6

/* ── Effects ────────────────────────────────────────────────────────── */

function whoosh(sec = 0.5, lo = 300, hi = 4200) {
  const [L, R] = blank(sec + 0.15)
  const bl = new Biquad('bp', lo, 1.2)
  const br = new Biquad('bp', lo, 1.2)
  const n = Math.ceil(sec * SR)
  for (let i = 0; i < n; i++) {
    const t = i / n
    const env = Math.sin(Math.PI * Math.pow(t, 0.7)) ** 2
    const f = lo * (hi / lo) ** Math.sin((Math.PI / 2) * t)
    if (i % 32 === 0) {
      bl.set(f)
      br.set(f * 1.06)
    }
    const v = env
    L[i] = bl.run(noise()) * v * (1 - t * 0.6)
    R[i] = br.run(noise()) * v * (0.4 + t * 0.6)
  }
  normalise([L, R], 0.55)
  return [L, R]
}

function pop(f0 = 520, f1 = 980, sec = 0.16) {
  const [L] = blank(sec)
  let ph = 0
  for (let i = 0; i < L.length; i++) {
    const t = i / L.length
    ph += (TAU * (f0 + (f1 - f0) * Math.min(1, t * 3))) / SR
    L[i] = Math.sin(ph) * Math.exp(-t * 7) * Math.min(1, i / 60)
  }
  normalise([L], 0.6)
  return [L, L]
}

function tick() {
  const [L] = blank(0.05)
  for (let i = 0; i < L.length; i++) L[i] = Math.sin((TAU * 2400 * i) / SR) * Math.exp(-i / 300)
  normalise([L], 0.35)
  return [L, L]
}

function click() {
  const [L] = blank(0.07)
  const hp = new Biquad('hp', 2500)
  for (let i = 0; i < L.length; i++) L[i] = (hp.run(noise()) * 0.6 + Math.sin((TAU * 1700 * i) / SR)) * Math.exp(-i / 260)
  normalise([L], 0.45)
  return [L, L]
}

function bell(notes, gap, decay = 1.4, peak = 0.5) {
  const [L, R] = blank(gap * notes.length + decay)
  notes.forEach((m, k) => {
    const f = midi(m)
    const start = Math.round(k * gap * SR)
    for (let i = 0; start + i < L.length; i++) {
      const t = i / SR
      const env = Math.exp(-t * (3 / decay)) * Math.min(1, i / 40)
      const v = (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 4) + 0.12 * Math.sin(TAU * f * 3.98 * t) * Math.exp(-t * 8)) * env
      L[start + i] += v * (k % 2 ? 0.8 : 1)
      R[start + i] += v * (k % 2 ? 1 : 0.8)
    }
  })
  reverb(L, R, { wet: 0.25, room: 0.8 })
  normalise([L, R], peak)
  return [L, R]
}

function riser(sec = 1.3) {
  const [L, R] = blank(sec + 0.1)
  const bp = new Biquad('bp', 400, 2)
  let ph = 0
  const n = Math.ceil(sec * SR)
  for (let i = 0; i < n; i++) {
    const t = i / n
    if (i % 32 === 0) bp.set(400 + 5000 * t * t)
    ph += (TAU * (180 + 700 * t * t)) / SR
    const v = (bp.run(noise()) * 0.8 + Math.sin(ph) * 0.25) * t ** 1.8 * (i > n - 400 ? (n - i) / 400 : 1)
    L[i] = v
    R[i] = v
  }
  reverb(L, R, { wet: 0.3 })
  normalise([L, R], 0.45)
  return [L, R]
}

function thump() {
  const [L, R] = blank(1.6)
  let ph = 0
  for (let i = 0; i < L.length; i++) {
    const t = i / SR
    ph += (TAU * (40 + 90 * Math.exp(-t * 18))) / SR
    L[i] = Math.sin(ph) * Math.exp(-t * 3.2) + (i < 600 ? noise() * 0.2 * (1 - i / 600) : 0)
    R[i] = L[i]
  }
  reverb(L, R, { wet: 0.22, room: 0.88 })
  normalise([L, R], 0.7)
  return [L, R]
}

function swipe() {
  const [L, R] = blank(0.32)
  const bp = new Biquad('bp', 1800, 0.9)
  for (let i = 0; i < L.length; i++) {
    const t = i / L.length
    if (i % 32 === 0) bp.set(1400 + 2600 * t)
    const v = bp.run(noise()) * Math.sin(Math.PI * t) ** 1.5
    L[i] = v * (1 - t)
    R[i] = v * t
  }
  normalise([L, R], 0.4)
  return [L, R]
}

function typing(keys = 9, gap = 0.075) {
  const [L, R] = blank(keys * gap + 0.1)
  const hp = new Biquad('hp', 3000)
  for (let k = 0; k < keys; k++) {
    const s = Math.round((k * gap + Math.random() * 0.02) * SR)
    for (let i = 0; i < 600 && s + i < L.length; i++) {
      const v = hp.run(noise()) * Math.exp(-i / 90) * (0.7 + Math.random() * 0.3)
      L[s + i] += v
      R[s + i] += v * 0.9
    }
  }
  normalise([L, R], 0.3)
  return [L, R]
}

const sfx = {
  whoosh: whoosh(0.5),
  'whoosh-soft': whoosh(0.7, 200, 2200),
  pop: pop(),
  'pop-low': pop(330, 520, 0.18),
  tick: tick(),
  click: click(),
  chime: bell([76, 83], 0.09),
  success: bell([72, 76, 79, 84], 0.07, 1.6),
  coin: bell([83, 88], 0.06, 0.6, 0.4),
  riser: riser(),
  thump: thump(),
  swipe: swipe(),
  typing: typing(),
}
for (const [name, [L, R]] of Object.entries(sfx)) writeWav(path.join(root, 'public', 'sfx', `${name}.wav`), L, R)

/* ── Music beds ─────────────────────────────────────────────────────── */

const BEDS = {
  // Warm and moving, but quiet enough for the narration: the same voicing as the Money Moves demo.
  worthit: {
    bpm: 102,
    chords: [
      [43, 50, 54, 57, 62],
      [40, 47, 52, 55, 59],
      [36, 43, 48, 52, 55],
      [38, 45, 50, 54, 57],
    ],
    bright: 2100,
    kick: 0.12,
    kickFrom: 2,
  },
}

// Film length in seconds: the same scene arithmetic as src/film.tsx.
const FPS = 30
const TRANS = 14
const GAP = 20
const VO_AT = 10
const TAIL = 45
const timing = JSON.parse(fs.readFileSync(path.join(root, 'src', 'timing.json'), 'utf8'))
const ids = Object.keys(timing)
const frames = ids.reduce((sum, id, k) => sum + Math.ceil(timing[id] * FPS) + VO_AT + GAP + (k < ids.length - 1 ? TRANS : TAIL), 0)
const filmSeconds = (frames - TRANS * (ids.length - 1)) / FPS

function bed({ bpm, chords, bright, kick = 0.13, kickFrom = 2 }, sec) {
  const [L, R] = blank(sec)
  const beat = 60 / bpm
  const bar = beat * 4
  const n = L.length
  const padL = new Biquad('lp', bright, 0.6)
  const padR = new Biquad('lp', bright * 1.1, 0.6)
  const shakerHp = new Biquad('hp', 6500)

  // Pad: every chord tone on two detuned voices, crossfading bar to bar.
  const voices = []
  for (let b = 0; b * bar < sec + bar; b++) {
    const chord = chords[b % chords.length]
    for (const m of chord) for (const d of [-0.07, 0.07]) voices.push({ f: midi(m + 12) * 2 ** (d / 12), start: b * bar, len: bar, ph: Math.random(), pan: d > 0 ? 0.7 : 0.3 })
  }
  for (const v of voices) {
    const s0 = Math.floor(v.start * SR)
    const len = Math.floor((v.len + 1.2) * SR)
    const inc = (v.f * TABLE) / SR
    let ph = v.ph * TABLE
    for (let i = 0; i < len && s0 + i < n; i++) {
      const t = i / SR
      const env = Math.min(1, t / 0.5) * (t > v.len ? Math.exp(-(t - v.len) * 4) : 1)
      const x = warm[ph | 0] * env * 0.028
      ph = (ph + inc) % TABLE
      L[s0 + i] += x * (1 - v.pan)
      R[s0 + i] += x * v.pan
    }
  }
  for (let i = 0; i < n; i++) {
    L[i] = padL.run(L[i])
    R[i] = padR.run(R[i])
  }

  // Bass on beats one and three.
  for (let b = 0; b * bar < sec; b++) {
    const f = midi(chords[b % chords.length][0] - 12)
    for (const at of [0, 2]) {
      const s0 = Math.floor((b * bar + at * beat) * SR)
      for (let i = 0; i < beat * 2 * SR && s0 + i < n; i++) {
        const t = i / SR
        const x = Math.sin(TAU * f * t) * Math.min(1, t / 0.02) * Math.exp(-t * 1.6) * 0.16
        L[s0 + i] += x
        R[s0 + i] += x
      }
    }
  }

  // Plucked arpeggio in eighths, chord tones up an octave, ping-ponged.
  const eighth = beat / 2
  const arp = [1, 2, 3, 4, 3, 2, 4, 3]
  for (let k = 0; k * eighth < sec; k++) {
    const b = Math.floor((k * eighth) / bar)
    const chord = chords[b % chords.length]
    const f = midi(chord[arp[k % arp.length]] + 24)
    const s0 = Math.floor(k * eighth * SR)
    const vel = k % 2 ? 0.045 : 0.06
    for (let i = 0; i < 0.6 * SR && s0 + i < n; i++) {
      const t = i / SR
      const x = (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 9)) * Math.exp(-t * 6) * Math.min(1, i / 30) * vel
      L[s0 + i] += x * (k % 2 ? 0.45 : 1)
      R[s0 + i] += x * (k % 2 ? 1 : 0.45)
    }
  }

  // Soft shaker and a quiet kick, for forward motion without a beat that shouts.
  for (let k = 0; k * eighth < sec; k++) {
    const s0 = Math.floor(k * eighth * SR)
    const g = k % 2 ? 0.05 : 0.025
    for (let i = 0; i < 2200 && s0 + i < n; i++) {
      const x = shakerHp.run(noise()) * Math.exp(-i / 500) * g
      L[s0 + i] += x * 0.8
      R[s0 + i] += x
    }
    if (k % 4 === 0 && k * eighth >= bar * kickFrom) {
      let ph = 0
      for (let i = 0; i < 0.35 * SR && s0 + i < n; i++) {
        const t = i / SR
        ph += (TAU * (48 + 70 * Math.exp(-t * 30))) / SR
        const x = Math.sin(ph) * Math.exp(-t * 9) * kick
        L[s0 + i] += x
        R[s0 + i] += x
      }
    }
  }

  reverb(L, R, { wet: 0.32, room: 0.86, damp: 0.4 })

  // Fade in, fade out.
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const g = Math.min(1, t / 1.5) * Math.min(1, (sec - t) / 3)
    L[i] *= g
    R[i] *= g
  }
  normalise([L, R], 0.8)
  return [L, R]
}

const sec = filmSeconds + 0.5
const [L, R] = bed(BEDS.worthit, sec)
writeWav(path.join(root, 'public', 'music', 'worthit.wav'), L, R)
console.log('music', sec.toFixed(1) + 's')
