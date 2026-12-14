import { AbsoluteFill, Html5Audio, Img, spring, useCurrentFrame } from 'remotion'
import type { CSSProperties } from 'react'

export const FPS = 60
export const palettes = {
  Iris: { hue: 264, ink: '#b399ff' },
  Ocean: { hue: 201, ink: '#54caff' },
  Mint: { hue: 144, ink: '#5ce5a0' },
  Solar: { hue: 34, ink: '#ffb951' },
  Ember: { hue: 9, ink: '#ff5031' },
  Rose: { hue: 321, ink: '#fd79c5' },
}
export type Palette = keyof typeof palettes
export type Mark = 'fold' | 'bolt' | 'bloom' | 'none' | 'custom'
export type Scene = {
  beat: number
  line: string
  move: 'lift' | 'slide' | 'zoom' | 'turn'
  still?: number
}
export type Blueprint = {
  headline: string
  tagline: string
  style: 'forma' | 'rush' | 'sol'
  mark: Mark
  palette: Palette
  tightness: number
  snap: number
  frames: number
  beats: number[]
  scenes: Scene[]
}
export type Media = { audio: string; art: string; logo?: string; stills?: string[] }

export function BrandMark({ mark, size, logo }: { mark: Mark; size: number; logo?: string }) {
  if (mark === 'none') return null
  if (mark === 'custom' && logo) {
    return <Img src={logo} style={{ width: size, height: size, objectFit: 'contain' }} />
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="currentColor" aria-hidden>
      {mark === 'fold' ? (
        <path d="M3 35 50 9l47 26-47 26ZM3 53l11-6 36 20 36-20 11 6-47 26ZM3 71l11-6 36 20 36-20 11 6-47 26Z" />
      ) : mark === 'bolt' ? (
        <path d="M0 85 34 15h18L18 85zm26 0 34-70h18L44 85zm26 0 34-70h14L70 85z" />
      ) : (
        Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x="46"
            y="2"
            width="8"
            height="39"
            rx="2"
            transform={'rotate(' + i * 30 + ' 50 50)'}
          />
        ))
      )}
    </svg>
  )
}

export function response(frame: number, b: Pick<Blueprint, 'tightness' | 'snap'>) {
  return spring({
    frame: Math.max(0, frame),
    fps: FPS,
    config: {
      stiffness: 112 + 3.6 * b.tightness,
      damping: 23 - 0.125 * b.snap,
      mass: 1,
    },
  })
}

export function beatAt(beats: number[], frame: number) {
  return Math.max(
    0,
    beats.findLastIndex((f) => frame >= f),
  )
}

const { sin, cos, min, max } = Math
const full: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' }
const center: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center' }
const font = "'Geist Variable', Arial, sans-serif"
const mono: CSSProperties = {
  font: '500 22px monospace',
  letterSpacing: '0.13em',
  textTransform: 'uppercase',
}
function fit(text: string, width: number, cap: number) {
  const em = [...text].reduce(
    (n, c) =>
      n +
      (/\s|[iljftI.,!]/.test(c)
        ? 0.36
        : /[WMwm]/.test(c)
          ? 1
          : /[a-z0-9]/.test(c)
            ? 0.62
            : /[A-Z]/.test(c)
              ? 0.78
              : 1.12),
    0,
  )
  return min(cap, width / max(1, em))
}

function Surface({
  b,
  image,
  frame,
  kick,
  act,
}: {
  b: Blueprint
  image: string
  frame: number
  kick: number
  act: number
}) {
  const time = frame / FPS
  const base = { forma: 264, rush: 9, sol: 34 }[b.style]
  const palette = palettes[b.palette]
  const hue = palette.hue - base
  const filter = hue === 0 ? undefined : 'hue-rotate(' + hue + 'deg)'
  if (b.style === 'rush') {
    const run = (frame / 44) % 1
    return (
      <AbsoluteFill style={{ background: '#120e0e' }}>
        <Img
          src={image}
          style={{
            ...full,
            filter,
            transform:
              'scale(' +
              (1.16 + kick * 0.08) +
              ') translateX(' +
              (5 - 10 * run) +
              '%) scaleY(' +
              (act % 2 ? -1 : 1) +
              ')',
          }}
        />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              height: 2 + (i % 3) * 3,
              width: 140 + i * 74,
              background: '#fff',
              opacity: 0.65,
              left: ((i * 0.372 + run * 2) % 1) * 3000 - 900,
              top: 90 + i * 146,
              transform: 'rotate(-13deg)',
            }}
          />
        ))}
        <div style={{ ...full, background: 'radial-gradient(ellipse,#0e010035,transparent 67%)' }} />
        <div
          style={{
            position: 'absolute',
            left: 95,
            bottom: 75,
            width: 193,
            height: 48,
            background:
              'repeating-linear-gradient(90deg,white 0px 4px,transparent 4px 8px,white 8px 10px,transparent 10px 15px)',
          }}
        />
        <div style={{ position: 'absolute', right: 86, bottom: 81, ...mono }}>
          S / {String(frame).padStart(4, '0')}
        </div>
      </AbsoluteFill>
    )
  }
  if (b.style === 'sol') {
    const x = 960 + sin(time * 0.37) * 167,
      y = 480 + cos(time * 0.52) * 45
    return (
      <AbsoluteFill style={{ background: '#ffdbac', filter }}>
        <Img
          src={image}
          style={{ ...full, transform: 'scale(1.12) translateX(' + -sin(time * 0.37) * 4 + '%)' }}
        />
        <div
          style={{
            position: 'absolute',
            left: x - 392,
            top: y - 392,
            width: 784,
            height: 784,
            borderRadius: '50%',
            transform: 'scale(' + (1 + 0.026 * kick) + ')',
            background: 'linear-gradient(170deg,#fff7cd 3%,#ffce7c 37%,#ff6732 78%)',
            mixBlendMode: 'multiply',
          }}
        />
        {[0, 1].map((i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - 533,
              top: y - 533,
              width: 1066,
              height: 1066,
              borderRadius: '50%',
              border: '2px solid #fff5d6aa',
              transform: 'rotate(' + (i * 56 + time * 8 - 25) + 'deg) scaleY(.55)',
            }}
          />
        ))}
      </AbsoluteFill>
    )
  }
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 47% 62%,#19122b,#04030a 66%)' }}>
      <AbsoluteFill style={{ filter, mixBlendMode: 'screen' }}>
        {[1, -1].map((side) => {
          const roll = side * (3.5 * sin(time * 0.74) + kick * 1.4)
          const slide = side > 0 ? 257 : -330
          return (
            <Img
              key={side}
              src={image}
              style={{
                ...full,
                mixBlendMode: 'screen',
                opacity: side > 0 ? 1 : 0.91,
                transform:
                  'perspective(2100px) translateY(' +
                  (slide + side * 46 * sin(time * 1.1)) +
                  'px) rotate(' +
                  (roll + (side > 0 ? 0 : 180)) +
                  'deg) rotateY(' +
                  sin(time * 0.66) * 9 * side +
                  'deg) scale(' +
                  (1.24 + kick * 0.046 + sin(time * 0.89) * 0.056) +
                  ')',
              }}
            />
          )
        })}
      </AbsoluteFill>
      <div
        style={{
          ...full,
          background: 'radial-gradient(ellipse at center, #06030bcc 0%, #08041388 25%, transparent 59%)',
        }}
      />
      {Array.from({ length: 44 }, (_, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: ((i * 1537) % 1943) + 34 * sin(time + i),
            top: ((i * 741) % 1109) + 36 * cos(time * 0.69 + i * 2),
            background: 'white',
            opacity: 0.32 + 0.32 * cos(i + time * 1.6),
            width: 1 + (i % 4),
            height: 1 + (i % 4),
            borderRadius: 9,
          }}
        />
      ))}
    </AbsoluteFill>
  )
}

export function Artwork({ b, media, frame }: { b: Blueprint; media: Media; frame: number }) {
  const beat = beatAt(b.beats, frame)
  const age = frame - b.beats[beat]
  const act = Math.max(
    0,
    b.scenes.findLastIndex((s) => s.beat <= beat),
  )
  const scene = b.scenes[act]
  const since = frame - b.beats[scene.beat]
  const entrance = response(since, b)
  const exitFrame = b.beats[b.scenes[act + 1]?.beat] ?? b.frames
  const leaving = max(0, 1 - (exitFrame - frame) / min(13, (exitFrame - b.beats[scene.beat]) / 3))
  const kick = 1 - response(age, b)
  const strength = 0.42 + b.snap / 112
  const hero = !scene.line
  const still = scene.still === undefined ? null : media.stills?.[scene.still]
  const rush = b.style === 'rush',
    sol = b.style === 'sol'
  const label = rush ? b.headline.toUpperCase() : b.headline
  const shift = ((act === 0 ? 0 : 1 - entrance) + leaving ** 2) * strength
  const motion = {
    slide: 'translateX(' + -540 * shift + 'px)',
    zoom: 'scale(' + max(0.2, 1 - 0.53 * shift) + ')',
    turn: 'perspective(1400px) rotateY(' + shift * 74 + 'deg)',
    lift: 'translateY(' + shift * 244 + 'px)',
  }[scene.move]
  const size = fit(label, 1280, rush ? 382 : sol ? 272 : 294)
  const icon = b.mark !== 'none' && (
    <BrandMark mark={b.mark} size={size * (rush ? 0.74 : 0.87)} logo={media.logo} />
  )
  const title = (
    <div
      style={{
        ...center,
        gap: size * 0.13,
        fontFamily: sol ? 'Georgia, "Times New Roman", serif' : font,
        fontSize: size,
        lineHeight: 1.07,
        letterSpacing: rush ? '-.054em' : sol ? '-.045em' : '-.054em',
        fontWeight: rush ? 900 : sol ? 400 : 590,
        transform: rush ? 'skewX(-14deg) rotate(-6deg)' : undefined,
      }}
    >
      {icon}
      <span>{label}</span>
    </div>
  )
  const sub = (
    <div
      style={{
        fontSize: fit(b.tagline, 1360, rush ? 40 : 49),
        fontWeight: rush ? 740 : 390,
        opacity: 0.91,
        marginTop: rush ? 62 : 34,
        letterSpacing: rush ? '.1em' : '.008em',
        textTransform: rush ? 'uppercase' : undefined,
        maxWidth: 1460,
        textAlign: 'center',
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
      }}
    >
      {b.tagline}
    </div>
  )
  return (
    <div
      data-artwork={b.style}
      data-frame={frame}
      style={{
        ...full,
        overflow: 'hidden',
        background: '#080709',
        color: sol ? '#301616' : 'white',
        fontFamily: font,
        whiteSpace: 'nowrap',
      }}
    >
      <Surface b={b} image={media.art} frame={frame} kick={kick * strength} act={act} />
      {!hero && <div style={{ ...full, background: sol ? '#fff6dc50' : '#0805105c' }} />}
      <div
        style={{
          ...full,
          ...center,
          flexDirection: 'column',
          opacity: 1 - leaving ** 2 * 0.83,
          transform:
            motion + ' scale(' + (1 + kick * 0.048 * strength + (0.5 - b.tightness / 100) * 0.03) + ')',
        }}
      >
        {hero ? (
          <>
            {title}
            {sub}
          </>
        ) : (
          <>
            <div style={{ position: 'absolute', top: 160, transform: 'translateY(-50%) scale(.31)' }}>
              {title}
            </div>
            <div style={{ ...center, gap: 76, width: '90%' }}>
              <div
                style={{
                  fontFamily: sol ? 'Georgia, serif' : font,
                  fontWeight: rush ? 920 : sol ? 400 : 600,
                  fontStyle: rush ? 'italic' : 'normal',
                  textTransform: rush ? 'uppercase' : undefined,
                  letterSpacing: '-.055em',
                  lineHeight: 1.02,
                  fontSize: fit(
                    rush ? scene.line.toUpperCase() : scene.line,
                    still ? 1340 : 2460,
                    still ? 128 : 188,
                  ),
                  maxWidth: still ? 728 : 1570,
                  textAlign: still ? 'left' : 'center',
                  textWrap: 'balance',
                  whiteSpace: 'normal',
                  overflowWrap: 'anywhere',
                }}
              >
                {scene.line}
              </div>
              {still && (
                <Img
                  src={still}
                  style={{
                    width: 854,
                    height: 487,
                    borderRadius: 22,
                    objectFit: 'contain',
                    background: '#131313',
                    boxShadow: '0 44px 90px #0005',
                    transform: 'perspective(1400px) rotateY(' + (-9 + entrance * 6) + 'deg)',
                  }}
                />
              )}
            </div>
            <div style={{ position: 'absolute', bottom: 162, transform: 'scale(.8)' }}>{sub}</div>
          </>
        )}
      </div>
    </div>
  )
}

export function Reel({ blueprint, media }: { blueprint: Blueprint; media: Media }) {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill>
      <Artwork b={blueprint} media={media} frame={frame} />
      <Html5Audio src={media.audio} />
    </AbsoluteFill>
  )
}
