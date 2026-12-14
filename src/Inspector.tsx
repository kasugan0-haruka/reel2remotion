import { useRef, useState, type ChangeEvent } from 'react'
import { RotateCcw, SlidersHorizontal, Upload, Check, Ban } from 'lucide-react'
import { BrandMark, palettes, type Palette, type Mark, type Blueprint } from './Reel'
import { SpringGraph } from './Timeline'
import type { Project } from './projects'

const marks: Record<Mark, string> = {
  fold: 'Layers',
  bolt: 'Speed',
  bloom: 'Sunburst',
  none: 'No logo',
  custom: 'Uploaded logo',
}

async function rasterLogo(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024)
    throw new Error('Choose a PNG, JPG or WebP under 4 MB.')
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const k = Math.min(512 / image.width, 512 / image.height),
    w = k * image.width,
    h = k * image.height
  canvas.getContext('2d')!.drawImage(image, (512 - w) / 2, (512 - h) / 2, w, h)
  image.close()
  return canvas.toDataURL('image/png')
}

export function Inspector({
  project,
  update,
  reset,
  frame,
}: {
  project: Project
  update: (patch: Partial<Blueprint>, logo?: string) => void
  reset: () => void
  frame: number
}) {
  const b = project.blueprint
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (!selected) return
    e.target.value = ''
    try {
      const png = await rasterLogo(selected)
      update({ mark: 'custom' }, png)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load logo.')
    }
  }
  return (
    <aside className="inspector rail">
      <div className="rail-title">
        <h2>
          <SlidersHorizontal />
          Inspector
        </h2>
        <button
          className="icon"
          aria-label="Reset edits"
          title="Reset edits"
          onClick={() => {
            setError('')
            reset()
          }}
        >
          <RotateCcw />
        </button>
      </div>
      <section className="settings">
        <label>
          Headline
          <input maxLength={24} value={b.headline} onChange={(e) => update({ headline: e.target.value })} />
        </label>
        <label>
          Subheadline
          <input maxLength={64} value={b.tagline} onChange={(e) => update({ tagline: e.target.value })} />
        </label>
        <div className="field">
          Brand logo
          <div className="logos">
            {(Object.keys(marks) as Mark[])
              .filter((mark) => mark !== 'custom' || project.media.logo)
              .map((mark) => (
                <button
                  key={mark}
                  aria-pressed={b.mark === mark}
                  aria-label={marks[mark]}
                  title={marks[mark]}
                  onClick={() => update({ mark })}
                >
                  {mark === 'none' ? (
                    <Ban size={17} />
                  ) : mark === 'custom' ? (
                    <img src={project.media.logo} alt="" width={22} />
                  ) : (
                    <BrandMark mark={mark} size={22} />
                  )}
                </button>
              ))}
            <button
              title="Upload logo (PNG, JPEG or WebP)"
              aria-label="Upload logo"
              onClick={() => file.current?.click()}
            >
              <Upload size={16} />
            </button>
            <input
              type="file"
              ref={file}
              aria-label="Logo file"
              hidden
              accept="image/png,image/jpeg,image/webp"
              onChange={upload}
            />
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="field">
          Theme palette
          <div className="colors">
            {(Object.keys(palettes) as Palette[]).map((key) => (
              <button
                key={key}
                title={key}
                aria-label={key}
                aria-pressed={key === b.palette}
                onClick={() => update({ palette: key })}
                style={{
                  background:
                    'linear-gradient(140deg,hsl(' +
                    palettes[key].hue +
                    ' 100% 83%),hsl(' +
                    (palettes[key].hue - 15) +
                    ' 88% 49%))',
                }}
              >
                {key === b.palette && <Check size={16} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="settings motion">
        <h3>Motion</h3>
        {(['tightness', 'snap'] as const).map((key) => (
          <label className="dial" key={key}>
            <span>
              {key === 'tightness' ? 'Beat tightness' : 'Kinetic snap'} <output>{b[key]}%</output>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              aria-label={key === 'tightness' ? 'Beat tightness' : 'Kinetic snap'}
              value={b[key]}
              onChange={(e) => update({ [key]: Number(e.target.value) })}
              style={{
                background:
                  'linear-gradient(to right,var(--accent) ' + b[key] + '%, #3c3d41 ' + b[key] + '%)',
              }}
            />
          </label>
        ))}
        <SpringGraph b={b} frame={frame} />
      </section>
    </aside>
  )
}
