import { memo, useMemo, useRef, useState, type PointerEvent } from 'react'
import { AudioLines, Activity, Music2 } from 'lucide-react'
import { beatAt, response, type Blueprint } from './Reel'
import type { Project } from './projects'

const pad = (n: number) => String(n).padStart(2, '0')
export const time = (f: number) =>
  pad(Math.floor(f / 3600)) +
  ':' +
  pad(Math.floor(f / 60) % 60) +
  '.' +
  pad(Math.floor(((f % 60) / 60) * 100))

const Wave = memo(({ wave, progress }: { wave: number[]; progress: number }) => {
  const path = useMemo(() => {
    const w = Array.from({ length: 240 }, (_, i) => Math.max(wave[2 * i], wave[2 * i + 1], 2))
    return w.map((h, i) => 'M' + (i * 4 + 2) + ' ' + (50 - h * 0.48) + 'v' + h * 0.96).join('')
  }, [wave])
  const graph = (
    <svg viewBox="0 0 960 100" preserveAspectRatio="none" aria-hidden>
      <path d={path} stroke="currentColor" strokeWidth="2.55" />
    </svg>
  )
  return (
    <div className="wave">
      {graph}
      <div style={{ clipPath: 'inset(0 ' + (100 - progress) + '% 0 0)' }}>{graph}</div>
    </div>
  )
})

export function Timeline({
  project,
  frame,
  seek,
}: {
  project: Project
  frame: number
  seek: (n: number) => void
}) {
  const { beats, frames } = project.blueprint
  const current = beatAt(beats, frame)
  const progress = (frame / (frames - 1)) * 100
  const track = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number>()
  const point = (e: PointerEvent) => {
    const { left, width } = track.current!.getBoundingClientRect()
    return Math.round(Math.max(0, Math.min(1, (e.clientX - left) / width)) * (frames - 1))
  }
  const jump = (e: PointerEvent) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-beat]')
    if (target) seek(Number(target.dataset.beat))
    else seek(point(e))
  }
  const step = frames <= 420 ? 1 : frames <= 1200 ? 2 : frames <= 1920 ? 4 : 10
  return (
    <section className="timeline">
      <div className="timeline-label">
        <h2>
          <AudioLines />
          Beat timeline
        </h2>
        <div className="tempo">
          <Music2 size={14} />
          {project.bpm} BPM <i />
          {beats.length} beats
        </div>
      </div>
      <div
        className="track"
        ref={track}
        tabIndex={0}
        role="slider"
        aria-label="Timeline position"
        aria-valuemin={0}
        aria-valuemax={frames - 1}
        aria-valuenow={frame}
        aria-valuetext={time(frame)}
        onKeyDown={(e) => {
          const action: Record<string, number> = {
            ArrowRight: frame + 1,
            ArrowLeft: frame - 1,
            Home: 0,
            End: frames - 1,
          }
          if (e.key in action) {
            e.preventDefault()
            seek(action[e.key])
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          jump(e)
        }}
        onPointerMove={(e) => {
          setHover(point(e))
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(point(e))
        }}
        onPointerLeave={() => setHover(undefined)}
      >
        <div className="ruler">
          {Array.from({ length: Math.floor(frames / 60 / step) + 1 }, (_, n) => {
            const pos = ((n * step * 60) / frames) * 100
            return (
              <span
                key={n}
                style={{
                  left: pos + '%',
                  transform: 'translateX(' + (n === 0 ? 0 : pos > 96 ? -100 : -50) + '%)',
                }}
              >
                {pad(n * step)}s
              </span>
            )
          })}
        </div>
        <div className="lane">
          {beats.map((at, i) => (
            <div
              key={at}
              style={{ left: (100 * at) / frames + '%' }}
              className={'grid-beat ' + (i % 4 ? '' : 'major')}
            />
          ))}
          <Wave wave={project.wave} progress={progress} />
          <div className="markers">
            {beats.map((at, i) => (
              <button
                key={at}
                data-beat={at}
                className={i === current ? 'now' : i < current ? 'done' : ''}
                style={{ left: (100 * at) / frames + '%', width: 'min(19px,' + 95 / beats.length + '%)' }}
                onClick={(e) => {
                  if (e.detail === 0) seek(at)
                }}
                title={'Beat ' + (i + 1) + ' · ' + time(at)}
                aria-label={'Beat ' + (i + 1)}
              >
                <i />
              </button>
            ))}
          </div>
        </div>
        {hover !== undefined && (
          <span
            className="hover-label"
            style={{ left: 'clamp(36px,' + (hover / frames) * 100 + '%,100% - 36px)' }}
          >
            {time(hover)}
          </span>
        )}
        <div className="playhead" style={{ left: progress + '%' }} />
      </div>
    </section>
  )
}

export function SpringGraph({ b, frame }: { b: Blueprint; frame: number }) {
  const beat = beatAt(b.beats, frame)
  const elapsed = frame - b.beats[beat]
  const { snap, tightness } = b
  const toY = (f: number) => 89 - response(f, { snap, tightness }) * 58
  const path = useMemo(
    () =>
      Array.from(
        { length: 181 },
        (_, i) => (i === 0 ? 'M' : 'L') + (8 + (244 * i) / 180).toFixed(1) + ' ' + toY(i / 3).toFixed(2),
      ).join(' '),
    [snap, tightness],
  )
  return (
    <div className="spring">
      <div>
        <Activity size={15} />
        Spring response <span>Beat {String(beat + 1).padStart(2, '0')}</span>
      </div>
      <svg
        viewBox="0 0 260 98"
        width="100%"
        role="img"
        aria-label="Spring curve at current beat"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
            <stop stopColor="var(--accent)" stopOpacity=".19" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity=".008" />
          </linearGradient>
        </defs>
        <path stroke="#404146" strokeWidth=".8" strokeDasharray="4 4" d="M0 31H260" />
        <path d={path + ' V98H8Z'} fill="url(#fill)" />
        <path
          d={path}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.1"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={8 + 244 * Math.min(1, elapsed / 60)}
          cy={toY(elapsed)}
          r="4.3"
          fill="var(--accent)"
          stroke="#242724"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  )
}
