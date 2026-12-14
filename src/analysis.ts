export function encodeWav(samples: Float32Array, rate: number) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const word = (p: number, s: string) => [...s].forEach((c, i) => view.setUint8(p + i, c.charCodeAt(0)))
  const u32 = (p: number, n: number) => view.setUint32(p, n, true)
  const u16 = (p: number, n: number) => view.setUint16(p, n, true)
  word(0, 'RIFF')
  u32(4, buffer.byteLength - 8)
  word(8, 'WAVEfmt ')
  u32(16, 16)
  u16(20, 1)
  u16(22, 1)
  u32(24, rate)
  u32(28, rate * 2)
  u16(32, 2)
  u16(34, 16)
  word(36, 'data')
  u32(40, buffer.byteLength - 44)
  samples.forEach((v, i) => view.setInt16(44 + 2 * i, Math.round(32767 * Math.min(1, Math.max(-1, v))), true))
  return new Blob([buffer], { type: 'audio/wav' })
}

// Inter-frame energy flux combines attacks in the full signal and a
// high-passed copy. Use normalized autocorrelation to estimate the pulse,
// then align each predicted beat to a strong local transient.
export function analyze(samples: Float32Array, rate: number, frames: number) {
  const energy: number[] = [],
    wave = new Array<number>(480).fill(0)
  let prev = 0
  for (let f = 0; f < frames; f++) {
    let sum = 0,
      hp = 0,
      n = 0
    for (
      let i = Math.floor((rate * f) / 60);
      i < Math.min(samples.length, Math.floor((rate * (f + 1)) / 60));
      i++
    ) {
      const v = samples[i]
      sum += v * v
      hp += (v - prev) ** 2
      prev = v
      wave[Math.floor((i / samples.length) * wave.length)] += v * v
      n++
    }
    energy.push(Math.sqrt((sum + 0.42 * hp) / Math.max(1, n)))
  }
  const high = Math.max(...wave, 0.000001)
  const flux = energy.map((e, i) => Math.max(0, e - ((energy[i - 1] || 0) + (energy[i - 2] || 0)) * 0.5))
  const peak = Math.max(...flux)
  const onsets = flux.flatMap((v, i) =>
    v > Math.max(0.002, peak * 0.14) && v > (flux[i - 1] || 0) && v >= (flux[i + 1] || 0) ? [i] : [],
  )
  let period = 30,
    best = 0
  for (let lag = 20; lag <= 50; lag++) {
    let dot = 0,
      norm = 0,
      other = 0
    for (let i = lag + 1; i < frames - 1; i++) {
      const a = flux[i],
        b = flux[i - lag] + 0.45 * (flux[i - lag - 1] + flux[i - lag + 1])
      dot += a * b
      norm += a * a
      other += b * b
    }
    const score = dot / Math.sqrt(norm * other + 1e-12)
    if (score > best) {
      best = score
      period = lag
    }
  }
  const reliable = onsets.length >= 3 && best > 0.16
  if (!reliable) period = 30
  const beats = [0]
  let phase = 0,
    loudest = 0
  if (reliable)
    for (let f = 0; f < period; f++) {
      let score = 0
      for (let i = f; i < frames; i += period) score += flux[i]
      if (score > loudest) {
        loudest = score
        phase = f
      }
    }
  for (let f = phase < period / 2 ? phase + period : phase; f < frames; f += period) {
    let at = f
    for (let j = Math.max(0, f - 4); j < Math.min(frames, f + 5); j++) if (flux[j] > flux[at]) at = j
    if (at > beats.at(-1)! + 7 && at < frames - 3) beats.push(at)
  }
  return {
    beats,
    onsets: onsets.slice(0, 150),
    bpm: Math.round(3600 / period),
    reliable,
    wave: wave.map((v) => Math.round(Math.sqrt(v / high) * 100)),
  }
}
