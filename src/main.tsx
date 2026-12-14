import { createRoot } from 'react-dom/client'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Player, Thumbnail, type PlayerRef } from '@remotion/player'
import {
  ArrowUpRight,
  Check,
  CodeXml,
  Download,
  Gem,
  KeyRound,
  Layers3,
  LoaderCircle,
  Maximize,
  Minimize,
  MonitorPlay,
  Pause,
  Play,
  Repeat2,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/geist'
import { Artwork, beatAt, Reel, type Blueprint } from './Reel'
import engine from './Reel.tsx?raw'
import { bundle, compile } from './compiler'
import { demos, type Project } from './projects'
import { ImportPanel, Pack } from './Dialogs'
import { defaults } from './generate'
import { Source } from './Source'
import { Timeline, time } from './Timeline'
import { Inspector } from './Inspector'
import './style.css'

const dimensions = { compositionWidth: 1920, compositionHeight: 1080, fps: 60 }
const Gallery = memo(function Gallery({
  selected,
  projects,
  choose,
  pack,
}: {
  selected: string
  projects: Project[]
  choose: (p: Project) => void
  pack: () => void
}) {
  return (
    <aside className="rail gallery">
      <div className="rail-title">
        <h2>
          <Layers3 />
          Showcases
        </h2>
      </div>
      <nav aria-label="Showcases">
        {projects.map((p) => (
          <button key={p.id} className="demo" aria-pressed={selected === p.id} onClick={() => choose(p)}>
            <div className="poster">
              <Thumbnail
                {...dimensions}
                component={Artwork}
                frameToDisplay={0}
                durationInFrames={p.blueprint.frames}
                inputProps={{ b: p.blueprint, media: p.media, frame: 0 }}
                style={{ width: '100%', height: '100%' }}
              />
              <span className="length">{time(p.blueprint.frames).slice(0, 5)}</span>
              {selected === p.id && (
                <div className="selected">
                  <Check size={13} strokeWidth={3} />
                </div>
              )}
            </div>
            <div className="demo-name">
              <strong>{p.name}</strong>
              <span>{p.bpm} BPM</span>
            </div>
          </button>
        ))}
      </nav>
      <button className="pack" type="button" onClick={pack}>
        <Gem aria-hidden="true" />
        <span>Pro Launch Pack · $29</span>
        <ArrowUpRight aria-hidden="true" />
      </button>
    </aside>
  )
})

const Viewport = memo(function Viewport({
  project,
  player,
  loop,
  muted,
  initialFrame,
}: {
  project: Project
  player: React.RefObject<PlayerRef | null>
  loop: boolean
  muted: boolean
  initialFrame: number
}) {
  return (
    <Player
      {...dimensions}
      ref={player}
      component={Reel}
      inputProps={{ blueprint: project.blueprint, media: project.media }}
      durationInFrames={project.blueprint.frames}
      style={{ width: '100%', height: '100%' }}
      loop={loop}
      initiallyMuted={muted}
      initialFrame={initialFrame}
      clickToPlay
      doubleClickToFullscreen={false}
      spaceKeyToPlayOrPause={false}
      errorFallback={({ error }) => <div role="alert">{error.message}</div>}
    />
  )
})

function App() {
  const [originals, setOriginals] = useState(demos)
  const [edits, setEdits] = useState<Record<string, Project>>({})
  const [id, setId] = useState(demos[0].id)
  const base = originals.find((p) => p.id === id)!
  const project = edits[id] ?? base
  const [settings, setSettings] = useState(defaults)
  const [panel, setPanel] = useState<'import' | 'api' | 'pack' | null>(null)
  const [code, setCode] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(true)
  const [muted, setMuted] = useState(false)
  const [frame, setFrame] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [warning, setWarning] = useState('')
  const [full, setFull] = useState(false)
  const player = useRef<PlayerRef>(null)
  const region = useRef<HTMLDivElement>(null)
  const { frames, beats } = project.blueprint
  const source = useMemo(() => compile(project, engine), [project])

  useEffect(() => {
    const p = player.current!
    const play = () => setPlaying(true)
    const pause = () => setPlaying(false)
    const tick = ({ detail }: { detail: { frame: number } }) => setFrame(detail.frame)
    const changed = () => setFull(document.fullscreenElement === region.current)
    const volume = () => setMuted(p.isMuted())
    const keys = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLButtonElement ||
        code
      )
        return
      if (e.code === 'Space') {
        e.preventDefault()
        p.toggle()
      }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault()
        p.seekTo(Math.max(0, Math.min(frames - 1, p.getCurrentFrame() + (e.code === 'ArrowRight' ? 1 : -1))))
      }
    }
    p.addEventListener('frameupdate', tick)
    p.addEventListener('seeked', tick)
    p.addEventListener('play', play)
    p.addEventListener('pause', pause)
    p.addEventListener('mutechange', volume)
    document.addEventListener('fullscreenchange', changed)
    window.addEventListener('keydown', keys)
    return () => {
      p.removeEventListener('frameupdate', tick)
      p.removeEventListener('seeked', tick)
      p.removeEventListener('play', play)
      p.removeEventListener('pause', pause)
      p.removeEventListener('mutechange', volume)
      document.removeEventListener('fullscreenchange', changed)
      window.removeEventListener('keydown', keys)
    }
  }, [base, code, frames])

  const choose = useCallback(
    (p: Project) => {
      player.current?.pause()
      if (p.id === id) player.current?.seekTo(0)
      setFrame(0)
      setPlaying(false)
      setCode(false)
      setId(p.id)
      setWarning('')
    },
    [id],
  )
  const pack = useCallback(() => {
    player.current?.pause()
    setPanel('pack')
  }, [])
  const modal = (type: typeof panel) => {
    player.current?.pause()
    setPanel(type)
  }
  const update = (patch: Partial<Blueprint>, logo?: string) =>
    setEdits((all) => {
      const current = all[id] ?? base
      return {
        ...all,
        [id]: {
          ...current,
          blueprint: { ...current.blueprint, ...patch },
          media: logo ? { ...current.media, logo } : current.media,
        },
      }
    })
  const seek = (f: number) => player.current?.seekTo(Math.max(0, Math.min(frames - 1, f)))
  const imported = (p: Project) => {
    const old = originals.find((it) => it.id === 'generated')
    if (old) URL.revokeObjectURL(old.media.audio)
    choose(p)
    setPanel(null)
    setEdits({ ...edits, generated: p })
    setOriginals([p, ...demos])
  }
  const save = async () => {
    setExporting(true)
    setWarning('')
    try {
      const zip = await bundle(project, source)
      const url = URL.createObjectURL(new Blob([new Uint8Array(zip)], { type: 'application/zip' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'Reel2Remotion-' + project.id + '.zip'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (e) {
      setWarning(e instanceof Error ? e.message : 'Could not create ZIP. Retry export.')
    } finally {
      setExporting(false)
    }
  }
  const fullscreen = async () => {
    try {
      if (full) await document.exitFullscreen()
      else await region.current!.requestFullscreen()
    } catch {
      setWarning('Fullscreen is unavailable in this browser window.')
    }
  }

  return (
    <>
      <header>
        <div className="brand">
          <svg viewBox="0 0 32 22" fill="currentColor" width={35}>
            <path d="M0 22 10 0h7L7 22zm10 0L20 0h7L17 22zm10 0 6.6-14.6L32 22z" />
          </svg>
          Reel2Remotion
        </div>
        <div className="head-buttons">
          <button className="plain" title="API settings" aria-label="API key" onClick={() => modal('api')}>
            <KeyRound />
            <span>{settings.key ? 'Key in memory' : 'API key'}</span>
            {settings.key && <b />}
          </button>
          <i />
          <button className="secondary" aria-label="Import video" onClick={() => modal('import')}>
            <Upload />
            <span>Import video</span>
          </button>
          <button className="primary" aria-label="Export ZIP" disabled={exporting} onClick={save}>
            {exporting ? <LoaderCircle className="spin" /> : <Download />}
            <span>Export ZIP</span>
          </button>
        </div>
      </header>
      <main>
        <Gallery selected={id} projects={originals} choose={choose} pack={pack} />
        <article>
          <div className="desk">
            <div className="workspace-tools">
              <div className="tabs">
                <button aria-pressed={!code} onClick={() => setCode(false)}>
                  <MonitorPlay />
                  Preview
                </button>
                <button
                  aria-pressed={code}
                  onClick={() => {
                    player.current?.pause()
                    setCode(true)
                  }}
                >
                  <CodeXml />
                  Code
                </button>
              </div>
              <div className="spec">
                1920 × 1080 <i /> 60 FPS
              </div>
            </div>
            {project.note && <div className="notice">{project.note}</div>}
            {warning && <p role="alert">{warning}</p>}
            <div className={'monitor' + (code ? ' showing-code' : '')} ref={region}>
              <div className="screen">
                <div className="player">
                  <Viewport
                    key={base.media.audio}
                    project={project}
                    player={player}
                    loop={loop}
                    muted={muted}
                    initialFrame={0}
                  />
                </div>
                {code && <Source code={source} />}
              </div>
              <div className="transport">
                <div className="clock">
                  <span>{time(frame)}</span>
                  <i>/</i>
                  {time(frames)}
                </div>
                <div className="playback">
                  <button
                    className="icon"
                    aria-label="Previous beat"
                    title="Previous beat"
                    onClick={() => seek(beats[Math.max(0, beatAt(beats, frame - 1))])}
                  >
                    <SkipBack fill="currentColor" />
                  </button>
                  <button
                    className="play"
                    aria-label={playing ? 'Pause' : 'Play'}
                    title={playing ? 'Pause' : 'Play'}
                    onClick={(e) => player.current?.toggle(e)}
                  >
                    {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                  </button>
                  <button
                    className="icon"
                    aria-label="Next beat"
                    title="Next beat"
                    onClick={() => seek(beats[beatAt(beats, frame) + 1] ?? 0)}
                  >
                    <SkipForward fill="currentColor" />
                  </button>
                </div>
                <div className="utilities">
                  <button
                    className="icon"
                    aria-pressed={loop}
                    title="Loop"
                    aria-label="Loop"
                    onClick={() => setLoop(!loop)}
                  >
                    <Repeat2 />
                  </button>
                  <button
                    className="icon"
                    title={muted ? 'Unmute' : 'Mute'}
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    onClick={() => (muted ? player.current?.unmute() : player.current?.mute())}
                  >
                    {muted ? <VolumeX /> : <Volume2 />}
                  </button>
                  {document.fullscreenEnabled && (
                    <button
                      className="icon"
                      aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
                      title="Fullscreen"
                      onClick={fullscreen}
                    >
                      {full ? <Minimize /> : <Maximize />}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <Timeline project={project} frame={frame} seek={seek} />
          </div>
        </article>
        <Inspector
          key={id}
          project={project}
          update={update}
          reset={() => setEdits({ ...edits, [id]: base })}
          frame={frame}
        />
      </main>
      <footer className="site-footer">
        <span>© 2026 Kasugano Studio · Free browser studio &amp; optional $29 Pro template pack</span>
        <nav aria-label="Legal and support">
          <a href="/privacy.html">Privacy Policy</a>
          <a href="/terms.html">Terms of Service</a>
          <a href="mailto:apocalypse.rem.sora@gmail.com">apocalypse.rem.sora@gmail.com</a>
        </nav>
      </footer>
      {panel === 'pack' && <Pack close={() => setPanel(null)} />}
      {(panel === 'api' || panel === 'import') && (
        <ImportPanel
          settings={settings}
          setSettings={setSettings}
          apiOnly={panel === 'api'}
          close={() => setPanel(null)}
          imported={imported}
        />
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
