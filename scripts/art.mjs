import sharp from 'sharp'

// A ruled surface of fine optical fibers. Trace the visible folds from back to
// front at subpixel resolution, with anisotropic bands of reflected light.
const W = 2800,
  H = 1600
const { sin, cos, abs, pow, exp, max, min, PI } = Math
const g = (t, spread) => exp(-(t * t) / (spread * spread))
let seed = 491252
const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
const raw = { width: W, height: H, channels: 3 }
async function silk() {
  const data = Buffer.alloc(W * H * 3)
  for (let i = 0; i < W; i++) {
    const x = i / W
    let last = 0
    for (let j = 0; j <= 5000; j++) {
      const t = j / 5000
      const s = x + 0.18 * (t - 0.5)
      const a = sin(s * 6.4 + 1.8 + t * 2.9)
      const y =
        0.727 +
        0.22 * sin(s * 5.4 - 1.02) +
        0.225 * a +
        0.18 * sin(s * 4.5 + 1.5) * (t - 0.5) +
        0.137 * cos(t * 5 + s * 5.9) +
        0.035 * t
      const next = Math.round(y * H)
      if (j === 0) {
        last = next
        continue
      }
      if (last === next) continue
      const top = min(last, next),
        bot = max(last, next)
      last = next
      if (top >= H || bot < 0) continue
      const v = t * 8.4 + x * 5.55 + 0.94 * sin(x * 7 + 1.2 * t)
      const r = pow(0.5 + 0.5 * cos(v - 0.2), 4)
      const b = pow(0.5 + 0.5 * sin(v * 1.46 + 0.9), 2)
      const edge = g(t, 0.021) + g(t - 1, 0.028)
      const lit = g(t - 0.27 - 0.22 * cos(x * 5.9 + 1), 0.14) + g(t - 0.81 - 0.15 * sin(x * 7), 0.084)
      const shine =
        pow(0.5 + 0.5 * cos(v - 0.04), 22) + 0.55 * g(t - 0.54 - 0.36 * cos(x * 3.7), 0.036) + edge
      const groove = t * 92 + 3 * sin(x * 4 + t * 7) + 0.1 * sin(t * 298)
      const ridge = pow(0.5 + 0.5 * cos(groove * PI * 2), 4)
      const fine = pow(0.5 + 0.5 * sin(groove * PI * 6), 6)
      const tone = 0.6 + 0.34 * ridge + 0.12 * fine + 0.12 * sin(t * 1519) + 0.05 * sin(t * 345)
      const fade = 0.42 + 0.67 * (0.5 + 0.5 * cos(8 * x - 1.55 + t * 4))
      const hot = pow(0.5 + 0.5 * sin(x * 6 + 1 - t * 5), 3)
      const spec =
        g(t - 0.86 + 0.24 * sin(x * 9), 0.082) +
        0.72 * g(t - 0.12 - 0.25 * cos(x * 8), 0.039) +
        g(t - 0.52 + 0.25 * cos(x * 6), 0.09)
      const l = 0.6 + 0.4 * sin(x * 16 + t * 8)
      const R = (10 + 123 * r + 66 * hot + 102 * lit + 155 * shine + ridge * 55 + 185 * spec) * tone * fade
      const G = (4 + 50 * b + 42 * r + 74 * lit + 200 * shine + ridge * 35 + 147 * spec) * tone * fade
      const B =
        (52 + 180 * r + 140 * b + 160 * lit + 92 * shine + ridge * 63 + 138 * spec) * tone * fade + 36 * l
      for (let k = max(top, 0); k < min(H, bot); k++) {
        const p = (k * W + i) * 3
        const grain = rand() * 8 - 4
        data[p] = min(255, max(0, R + grain))
        data[p + 1] = min(255, max(0, G + grain))
        data[p + 2] = min(255, max(0, B + grain))
      }
    }
  }
  const glow = await sharp(data, { raw }).blur(58).raw().toBuffer()
  for (let i = 0; i < data.length; i++) data[i] = min(255, data[i] + 0.34 * glow[i])
  await sharp(data, { raw }).resize(2240).webp({ quality: 94 }).toFile('public/silk.webp')
  await sharp(data, { raw }).resize(880).png().toFile('.work/silk.png')
}
async function landscapes() {
  const sky = Buffer.alloc(W * H * 3),
    ink = Buffer.alloc(W * H * 3)
  const mix = (a, b, s) => a.map((c, i) => c + (b[i] - c) * min(1, max(0, s)))
  const pixel = (buf, index, rgb, noise) =>
    rgb.forEach((v, j) => (buf[index + j] = max(0, min(255, v + noise))))
  for (let i = 0; i < W; i++) {
    const x = i / W
    const hills = [
      0.68 + 0.065 * sin(6.5 * x - 0.8) + 0.012 * sin(31 * x) + 0.009 * cos(51 * x),
      0.76 + 0.085 * sin(5 * x - 1.7) + 0.018 * sin(16 * x),
      0.79 + 0.084 * sin(6.7 * x + 0.8) + 0.025 * cos(13 * x),
      0.89 + 0.093 * sin(6.45 * x - 2.4) + 0.026 * cos(14 * x),
    ]
    for (let j = 0; j < H; j++) {
      const y = j / H,
        p = (j * W + i) * 3
      const v = y + 0.095 * sin(x * 4.9)
      let col = mix([104, 155, 162], [250, 222, 178], v * 1.86 + 0.1)
      col = mix(col, [255, 164, 109], (y - 0.44) * 3.6)
      const d = Math.hypot((x - 0.5) * 1.75, y - 0.485)
      col = mix(col, [255, 211, 141], 0.55 * g(d, 0.39))
      for (let k = 0; k < 4; k++) {
        if (y < hills[k] + sin(x * 60 + k * 7) * 0.002 + sin(x * 170 + k * 26) * 0.001 + rand() * 0.001)
          continue
        col = mix(
          [
            [216, 118, 78],
            [188, 91, 61],
            [131, 57, 49],
            [48, 39, 43],
          ][k],
          [
            [249, 169, 105],
            [241, 132, 75],
            [211, 83, 46],
            [132, 59, 46],
          ][k],
          0.78 + 0.48 * sin(x * 5 + k * 2.4) - 6 * (y - hills[k]),
        )
      }
      pixel(sky, p, col, (rand() - 0.5) * 31)
      const rx = x - 1.22,
        ry = y - 0.21
      const angle = Math.atan2(ry, -rx),
        a = angle * 190
      const streak =
        sin(a + sin(a * 3) * 0.7) + 0.55 * cos(a * 2.82) + 0.45 * sin(a * 10.3) + 0.3 * cos(a * 31.5)
      const streak2 = sin(angle * 21) + 0.52 * cos(angle * 7) + 0.21 * sin(angle * 81)
      const t = 0.32 + 0.48 * streak2 + 0.17 * streak + 0.98 * x - 0.37 * y - 0.85 * g(angle + 0.09, 0.087)
      let paint = mix([14, 11, 12], [255, 53, 12], t * 1.64)
      paint = mix(paint, [255, 140, 57], (t - 1.35) * 1.27)
      pixel(ink, p, paint, (rand() - 0.5) * 27)
    }
  }
  await sharp(sky, { raw }).resize(2048).webp({ quality: 83 }).toFile('public/dunes.webp')
  await sharp(ink, { raw }).resize(2048).webp({ quality: 82 }).toFile('public/speed.webp')
}
await Promise.all([silk(), landscapes()])
await sharp('public/icon.svg').resize(240).png().toFile('verification/launch-icon.png')
