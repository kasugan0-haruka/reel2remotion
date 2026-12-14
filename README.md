# Reel2Remotion

**Turn screen recordings into beat-synced, editable Remotion (React + TypeScript) projects — directly in your browser.**

[**Live Studio → reel2remotion.kasugano-haruka.com**](https://reel2remotion.kasugano-haruka.com)

![Reel2Remotion Studio](docs/studio.png)

Reel2Remotion is a zero-backend browser studio for turning reference video clips into beat-locked [Remotion](https://www.remotion.dev) compositions. Explore three scored showcases (*Forma*, *Rush*, and *Solstice*) with no sign-in or API key, jump across waveform beat diamonds, tweak copy, palette, logo, and spring physics in a live 1080p / 60 fps preview, inspect the generated `.tsx` source, and export a standalone TypeScript project ZIP ready for Remotion Studio.

---

## Highlights

- **Local WebAudio Beat & Onset DSP (`src/analysis.ts`)**: Extracts frame-accurate energy transients, estimates BPM via autocorrelation, snaps a musical beat grid (with visible fallback warnings for silent or weak-pulse clips), and encodes mono WAV locally in the browser.
- **Multimodal Storyboard Planning (`src/generate.ts`)**: Decodes 1.5–60 s reference clips (up to 150 MB) locally, samples 4–12 storyboard JPEG frames (up to 960 px long edge), and pairs visual progressions with numeric onset/beat indices for **GPT-6.3 Astra** (`gpt-6.3-astra`) via the OpenAI [Responses API Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses) (`store: false`).
- **Deterministic React Compiler & ZIP Bundler (`src/Reel.tsx`, `src/compiler.ts`)**: The model never emits brittle freeform JSX—it outputs a strictly validated scene blueprint (`scenes`, layout archetypes, beat cut indices, typography, palette, and spring physics) that renders live at `1920 × 1080 @ 60 fps` and serializes into a self-contained, typechecked TypeScript Remotion project archive (`fflate`).
- **Privacy-First Static Architecture**: No backend database, user accounts, analytics scripts, or server-side key vault. Bring-Your-Own-Key (BYOK) credentials live strictly in volatile tab memory until cleared or reloaded, and full reference videos never leave your machine.
- **Procedural Showcase Media (`scripts/sound.mjs`, `scripts/art.mjs`)**: Deterministically synthesizes original WAV soundtracks, WebP procedural artwork textures, waveform data, and icons from pure Node scripts.

---

## Quick Start

Requires **Node.js 24+** with `npm`.

```bash
npm ci
npm run dev
```

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run typecheck` | Run `tsc --noEmit` across the studio codebase |
| `npm test` | Unpack & typecheck all 3 showcase ZIP exports, test BPM/onset DSP, and validate model & checkout schemas |
| `npm run build` | Typecheck and build the static production bundle into `dist/` |
| `npm run assets` | Deterministically regenerate procedural WAV soundtracks and WebP textures |
| `npm run verify` | Run end-to-end Playwright verification against a local production preview |

---

## Architecture & Data Flow

```text
Reference Clip (MP4 / WebM / MOV, stays local)
  ├── WebAudio DSP (src/analysis.ts) ──► Transients + Autocorrelation BPM + Beat Grid + Mono WAV
  └── Video Sampler (src/generate.ts) ─► 4–12 Storyboard Stills (≤ 960px JPEG)
                                                │
                                                ▼  HTTPS (BYOK in tab memory, store: false)
                                   GPT-6.3 Astra Responses API (Structured Outputs)
                                                │
                                                ▼  Validated Blueprint JSON
                         Live 1920×1080 60fps @remotion/player (src/Reel.tsx)
                                                │
                                                ▼  Inspector Edits + Code View (src/compiler.ts)
                           Standalone TypeScript Remotion Project (.zip)
```

---

## Optional Hosted Checkout Integration

Setting `NEXT_PUBLIC_CREEM_CHECKOUT_URL` at build time to an HTTPS `creem.io` hosted product link enables the optional one-time template pack checkout button (`src/checkout.ts`). Never place secret keys in client-side environment variables; when unset, the studio runs in preview-only mode with all three core showcases and full ZIP source exports completely free.

---

## License

The Reel2Remotion studio source code in this repository is released under the [MIT License](LICENSE).

Exported compositions and the in-browser player use [Remotion](https://www.remotion.dev); review the [Remotion License](https://www.remotion.dev/license) to confirm the terms applicable to your individual or company usage.
