import { strToU8, zipSync } from 'fflate'
import pkg from '../package.json'
import type { Project } from './projects'
import { artFiles } from './projects'

function logoFile(project: Project) {
  const { logo } = project.media
  if (!logo || project.blueprint.mark !== 'custom') return undefined
  let hash = 5381
  for (let i = 0; i < logo.length; i++) hash = (Math.imul(hash, 33) ^ logo.charCodeAt(i)) >>> 0
  return 'brand-' + hash.toString(16) + '.png'
}

// Both Studio and the ZIP execute Reel.tsx. Only the asset resolver changes.
// JSON literals keep user copy inert, including quotes, backticks and JSX.
export function compile(project: Project, engine: string) {
  const logo = logoFile(project)
  const files = [
    // A versioned media URL also avoids empty responses from WAV caches on loopback.
    '  audio: staticFile("soundtrack.wav") + "?v=1",',
    '  art: staticFile("' + artFiles[project.blueprint.style] + '"),',
    logo && '  logo: staticFile("' + logo + '"),',
    project.media.stills?.length &&
      '  stills: [' +
        project.media.stills.map((_, i) => 'staticFile("frame-' + i + '.jpg")').join(', ') +
        '],',
  ]
    .filter(Boolean)
    .join('\n')
  const blueprint = JSON.stringify(project.blueprint, null, 2).replace(
    /"beats": \[[\d,\s]+\]/,
    '"beats": ' + JSON.stringify(project.blueprint.beats),
  )
  return `import { staticFile } from 'remotion'

// Edit these values in Remotion Studio.
export const blueprint: Blueprint = ${blueprint}

const assets: Media = {
${files}
}

export function Launch() {
  return <Reel blueprint={blueprint} media={assets} />
}

${engine.trim()}
`
}

const root = `import '@fontsource-variable/geist'
import { Composition } from 'remotion'
import { Launch, blueprint, FPS } from './Launch'

export const Root = () => (
  <Composition
    id="Launch"
    component={Launch}
    durationInFrames={blueprint.frames}
    fps={FPS}
    width={1920}
    height={1080}
  />
)
`

export async function bundle(
  project: Project,
  source: string,
  read = async (url: string) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Could not package an asset (HTTP ' + response.status + ').')
    return new Uint8Array(await response.arrayBuffer())
  },
) {
  const { dependencies: deps, devDependencies: dev } = pkg
  const manifest = {
    name: 'reel2remotion-launch',
    version: '1.0.0',
    private: true,
    scripts: {
      start: 'remotion studio src/index.ts',
      render: 'remotion render src/index.ts Launch out/launch.mp4',
      typecheck: 'tsc --noEmit',
    },
    dependencies: {
      react: deps.react,
      'react-dom': deps['react-dom'],
      remotion: deps.remotion,
      '@remotion/cli': dev['@remotion/cli'],
      '@fontsource-variable/geist': deps['@fontsource-variable/geist'],
    },
    devDependencies: {
      typescript: dev.typescript,
      '@types/react': dev['@types/react'],
      '@types/react-dom': dev['@types/react-dom'],
    },
  }
  const tsconfig = {
    compilerOptions: {
      target: 'ES2022',
      lib: ['DOM', 'ES2023'],
      module: 'ESNext',
      moduleResolution: 'Bundler',
      jsx: 'react-jsx',
      strict: true,
      noEmit: true,
      skipLibCheck: true,
    },
    include: ['src', 'remotion.config.ts'],
  }
  const files: Record<string, Uint8Array> = {
    'package.json': strToU8(JSON.stringify(manifest, null, 2)),
    'tsconfig.json': strToU8(JSON.stringify(tsconfig, null, 2)),
    'remotion.config.ts': strToU8(
      "import { Config } from '@remotion/cli/config'\nConfig.setVideoImageFormat('jpeg')\n",
    ),
    'src/index.ts': strToU8(
      "import { registerRoot } from 'remotion'\nimport { Root } from './Root'\nregisterRoot(Root)\n",
    ),
    'src/Root.tsx': strToU8(root),
    'src/Launch.tsx': strToU8(source),
    'README.md': strToU8(`# Launch · Reel2Remotion

Standalone Remotion project at 1920 × 1080, 60 fps. Use Node 22.12+ and npm.

1. Run \`npm install\` in this folder.
2. Run \`npm run typecheck\`, then \`npm start\` to open Remotion Studio.
3. Edit the blueprint at the top of src/Launch.tsx. Beat positions are frame numbers.
   Scene beat indices start at zero. Replace assets in public/ as needed.
4. Run \`npm run render\` to write out/launch.mp4 locally. The first render may download
   a compatible browser. No AI account or key is needed.

Check media rights and the Remotion license (https://www.remotion.dev/license) before distribution.
`),
  }
  const logo = logoFile(project)
  const assets: Record<string, string> = {
    'soundtrack.wav': project.media.audio,
    [artFiles[project.blueprint.style]]: project.media.art,
  }
  if (logo && project.media.logo) assets[logo] = project.media.logo
  project.media.stills?.forEach((url, i) => {
    assets['frame-' + i + '.jpg'] = url
  })
  await Promise.all(
    Object.entries(assets).map(async ([name, url]) => {
      const bytes = await read(url)
      if (!bytes.length) throw new Error('Missing ' + name)
      files['public/' + name] = bytes
    }),
  )
  return zipSync(files, { level: 0 })
}
