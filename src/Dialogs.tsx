import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Eye,
  EyeOff,
  FileVideo,
  KeyRound,
  LoaderCircle,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import { checkEndpoint, defaults, generate, openAI, type Settings } from './generate'
import type { Project } from './projects'
import { checkoutURL, templates } from './checkout'

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current!
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <h1>{title}</h1>
          <button aria-label="Close dialog" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function ImportPanel({
  settings,
  setSettings,
  imported,
  close,
  apiOnly,
}: {
  settings: Settings
  setSettings: (s: Settings) => void
  imported: (p: Project) => void
  close: () => void
  apiOnly: boolean
}) {
  const [draft, setDraft] = useState(settings)
  const [trust, setTrust] = useState(false)
  const [show, setShow] = useState(false)
  const [file, setFile] = useState<File>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  const custom = draft.endpoint.trim() !== openAI
  const run = async () => {
    setError('')
    try {
      checkEndpoint(draft.endpoint)
      if (custom && !trust) throw new Error('Confirm that you trust this endpoint with your key and frames.')
      if (!draft.key.trim() || !draft.model.trim()) throw new Error('Enter your API key and model.')
      if (apiOnly) {
        setSettings(draft)
        close()
        return
      }
      if (!file) throw new Error('Choose a video to generate your reel.')
      const controller = new AbortController()
      abort.current = controller
      const project = await generate(file, draft, setStatus, controller.signal)
      if (controller.signal.aborted) {
        URL.revokeObjectURL(project.media.audio)
        return
      }
      setSettings(draft)
      imported(project)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate. Try another video.')
    } finally {
      setStatus('')
    }
  }
  return (
    <Modal title={apiOnly ? 'API settings' : 'Import video'} close={close}>
      <p>
        {apiOnly
          ? 'Use your own key to generate a reel. It stays in this tab’s memory until you clear it or reload.'
          : 'Turn a recording into an editable, beat-synced composition with your own OpenAI key.'}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run()
        }}
      >
        <fieldset disabled={!!status}>
          {!apiOnly && (
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (!status) setFile(e.dataTransfer.files[0])
              }}
            >
              {file ? <FileVideo /> : <UploadCloud />}
              <strong>{file ? file.name : 'Drop a video or click to browse'}</strong>
              <small>MP4, WebM or MOV · 1.5–60s · up to 150 MB</small>
              <input
                aria-label="Reference video"
                type="file"
                accept="video/*"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
          )}
          <label>
            OpenAI API key
            <div className="secret">
              <input
                type={show ? 'text' : 'password'}
                value={draft.key}
                placeholder="Paste your key"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setDraft({ ...draft, key: e.target.value })}
              />
              <button
                className="icon"
                type="button"
                aria-label={show ? 'Hide key' : 'Show key'}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          <details open={custom || undefined}>
            <summary>
              Model & endpoint <ChevronDown size={15} />
            </summary>
            <label>
              Model
              <input value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} />
            </label>
            <label>
              Responses endpoint
              <input
                type="url"
                value={draft.endpoint}
                onChange={(e) => {
                  setDraft({ ...draft, endpoint: e.target.value })
                  setTrust(false)
                }}
              />
            </label>
            {custom && (
              <label className="trust">
                <input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} />I trust
                this address to receive my key and storyboard.
              </label>
            )}
          </details>
          <div className="privacy">
            <KeyRound size={16} />
            <span>
              Generation sends your key, sampled frames and timing data directly to{' '}
              {custom ? 'the selected endpoint' : 'OpenAI'}. The original video stays local. API usage is
              billed by your provider.
            </span>
          </div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        {status && (
          <div role="status" className="busy">
            <LoaderCircle />
            {status}
          </div>
        )}
        <div className="actions">
          {apiOnly && settings.key && (
            <button
              type="button"
              className="plain"
              onClick={() => {
                setSettings(defaults)
                close()
              }}
            >
              Clear key
            </button>
          )}
          <button className="secondary" type="button" onClick={close}>
            Cancel
          </button>
          <button disabled={!!status} className="primary">
            {apiOnly ? <KeyRound /> : <Sparkles />}
            {apiOnly ? 'Save for this tab' : 'Generate reel'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function Pack({ close }: { close: () => void }) {
  const url = checkoutURL(import.meta.env.NEXT_PUBLIC_CREEM_CHECKOUT_URL)
  return (
    <Modal title="Pro Launch Pack — $29" close={close}>
      <p>Six editable React + TypeScript Remotion templates for product launches. $29 USD one-time ZIP download, no subscription.</p>
      <div className="manifest">
        {templates.map(([name, desc, len]) => (
          <div key={name}>
            <img src={'pro-' + name + '.png'} width="80" height="45" alt="" />
            <div>
              <strong>{name}</strong>
              <small>{desc}</small>
            </div>
            <small>{len}</small>
          </div>
        ))}
      </div>
      {url ? (
        <a className="primary checkout" href={url} target="_blank" rel="noopener noreferrer">
          Buy Pro Launch Pack ($29) on Creem <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      ) : (
        <div className="notice">
          Preview only · Checkout isn’t available yet. All three studio showcases include free source exports.
        </div>
      )}
      <div className="pack-legal">
        <a href="/terms.html">Terms &amp; Refunds</a>
        <span>·</span>
        <a href="/privacy.html">Privacy</a>
        <span>·</span>
        <a href="mailto:apocalypse.rem.sora@gmail.com">apocalypse.rem.sora@gmail.com</a>
      </div>
    </Modal>
  )
}
