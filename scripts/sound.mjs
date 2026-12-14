// An offline, deterministic stereo synth. No audio libraries or sample packs.
import { writeFileSync } from 'node:fs'

const sr = 32000,
  tau = 2 * Math.PI
const { sin, cos, exp, floor, min, max, tanh } = Math
const hz = (n) => 440 * 2 ** ((n - 69) / 12)
const tracks = [
  ['forma', 120, [45, 41, 48, 43], [0, 7, 12, 15, 19, 14, 12, 7]], // glass
  ['rush', 144, [40, 40, 43, 38], [12, 0, 19, 0, 15, 0, 12, 19]], // break
  ['sol', 96, [41, 45, 43, 48], [16, 19, 23, 19, 12, 7, 14, 12]], // felt
]
const manifest = []
for (const [id, bpm, roots, notes] of tracks) {
  const rush = id === 'rush',
    sol = id === 'sol'
  const unit = 60 / bpm,
    seconds = unit * 32
  const N = Math.round(sr * seconds)
  const raw = Buffer.alloc(44 + N * 4)
  raw.write('RIFF')
  raw.writeUInt32LE(raw.length - 8, 4)
  raw.write('WAVEfmt ', 8)
  raw.writeUInt32LE(16, 16)
  raw.writeUInt16LE(1, 20)
  raw.writeUInt16LE(2, 22)
  raw.writeUInt32LE(sr, 24)
  raw.writeUInt32LE(sr * 4, 28)
  raw.writeUInt16LE(4, 32)
  raw.writeUInt16LE(16, 34)
  raw.write('data', 36)
  raw.writeUInt32LE(N * 4, 40)
  const sides = [new Float32Array(N), new Float32Array(N)]
  let seed = 1234
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  function voice(beat, len, pan, sample) {
    let prev = 0
    const start = Math.round(beat * unit * sr),
      size = Math.floor(len * sr)
    const L = Math.sqrt(1 - pan),
      R = Math.sqrt(1 + pan)
    for (let k = 0; k < size && k + start < N; k++) {
      const w = noise(),
        v = sample(k / sr, w, w - prev) * min(1, (size - k) / 600, k / 38)
      prev = w
      sides[0][k + start] += L * v
      sides[1][k + start] += R * v
    }
  }
  for (let b = 0; b < 32; b++) {
    const root = roots[floor(b / 8)]
    const major = sol ? b < 8 || b >= 24 : b >= 8 && !rush
    const chord = [0, major ? 4 : 3, 7, 14]
    if (b % 8 === 0) {
      for (const [j, note] of chord.entries()) {
        const f = hz(root + note + 12)
        voice(
          b,
          unit * 9,
          (j - 1.5) * 0.33,
          (t) =>
            (sin(tau * f * t) + 0.55 * sin(tau * f * 1.004 * t) + 0.23 * sin(tau * f * 2 * t)) *
            (rush ? 0.035 : 0.073) *
            min(1, t * 2) *
            (0.7 - 0.3 * cos((tau * t) / unit)) *
            min(1, (9 * unit - t) * 1.8),
        )
      }
      // Downbeat impact and filtered noise riser.
      let low = 0
      voice(
        b,
        1.25,
        0,
        (t, w) =>
          0.24 * exp(-3 * t) * (sin(tau * (42 * t + 18 * (1 - exp(-8 * t)))) + (low = 0.89 * low + 0.11 * w)),
      )
      if (b > 0)
        voice(
          b - 2,
          2 * unit,
          0.3,
          (t, w) => 0.14 * (t / (2 * unit)) ** 3 * (w + sin(tau * (260 * t + 140 * t * t))),
        )
    }
    const kick = (rush ? 0.83 : sol ? 0.41 : 0.68) * (b % 4 === 0 ? 1.23 : b % 2 ? 0.78 : 1)
    voice(
      b,
      0.39,
      0,
      (t, w) =>
        kick * exp(-11 * t) * (sin(tau * (48 * t + 2.8 * (1 - exp(-50 * t)))) + 0.43 * w * exp(-240 * t)),
    )
    if (b % 2 === 1)
      voice(
        b,
        0.28,
        -0.08,
        (t, w) => (sol ? 0.12 : 0.26) * (w * exp(-17 * t) + 0.7 * sin(tau * 183 * t) * exp(-23 * t)),
      )
    if (b < 31) {
      for (let i = 0; i < (rush ? 4 : 2); i++) {
        const gain = i === 1 ? 0.085 : 0.053
        voice(
          b + i / (rush ? 4 : 2),
          0.15,
          noise() * 0.48,
          (t, _, hp) => gain * hp * exp(-(i === 1 ? 33 : 62) * t),
        )
      }
    }
    const f = hz(root - 12 + (rush && b % 4 === 3 ? 7 : 0))
    voice(
      b,
      unit,
      0,
      (t) =>
        (rush ? 0.38 : 0.25) *
        tanh((sin(tau * f * t) + 0.27 * sin(tau * f * 2 * t)) * (rush ? 3 : 1.4)) *
        min(1, 8 * t) *
        exp(-1.3 * t),
    )
    const hits = sol ? [0] : rush ? [0, 0.25, 0.75] : [0, 0.5]
    for (const [k, offset] of hits.entries()) {
      const n = notes[(b * 3 + k) % 8]
      const p = hz(root + 12 + (major && n === 15 ? 16 : !major && n === 16 ? 15 : n))
      const amp = (k === 0 ? 0.161 : 0.084) * (b % 4 === 0 ? 1.3 : 1)
      voice(
        b + offset,
        sol ? 2 : 1.55,
        0.48 * sin(b * 1.7 + k),
        (t) =>
          amp *
          exp(-(rush ? 13 : sol ? 2.9 : 5.6) * t) *
          (sin(tau * p * t + exp(-9 * t) * (rush ? 3.1 : 0.7) * sin(tau * p * 2 * t)) +
            0.23 * sin(tau * p * 2.001 * t) +
            0.12 * sin(tau * p * 3 * t)) *
          min(1, t * 145),
      )
    }
  }
  let high = 0
  const samples = new Array(480).fill(0)
  for (let i = 0; i < N; i++) {
    for (let ch = 0; ch < 2; ch++) {
      const delay = i - Math.round(unit * (ch ? 0.75 : 1.5) * sr)
      const side = sides[ch]
      if (delay >= 0) side[i] += 0.185 * sides[1 - ch][delay]
      const v = 0.91 * tanh(side[i] * 1.38) * min(1, (N - i) / (sr * 0.28))
      raw.writeInt16LE(Math.round(v * 32767), 44 + i * 4 + ch * 2)
      const bucket = floor((i / N) * samples.length)
      samples[bucket] += v * v
      high = max(high, samples[bucket])
    }
  }
  manifest.push({
    id,
    bpm,
    frames: Math.round(seconds * 60),
    wave: samples.map((x) => Math.round(100 * (x / high) ** 0.46)),
  })
  writeFileSync('public/' + id + '.wav', raw)
}
writeFileSync('src/tracks.json', JSON.stringify(manifest) + '\n')
