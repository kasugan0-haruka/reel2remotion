import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { zipSync, strToU8 } from 'fflate'
import pkg from '../package.json'
import { templates } from '../src/checkout'
import { bundle, compile } from '../src/compiler'
import { demos } from '../src/projects'
import { unzipSync } from 'fflate'

const dir = '.work/pack'
mkdirSync(dir + '/src', { recursive: true })
mkdirSync(dir + '/public', { recursive: true })
mkdirSync('product', { recursive: true })
const read = async (name: string) => readFileSync('public/' + name)
const base = unzipSync(await bundle(demos[0], compile(demos[0], readFileSync('src/Reel.tsx', 'utf8')), read))
const manifest = JSON.parse(new TextDecoder().decode(base['package.json']))
manifest.name = 'reel2remotion-pro'
manifest.dependencies['@fontsource-variable/jetbrains-mono'] =
  pkg.dependencies['@fontsource-variable/jetbrains-mono']
manifest.scripts = {
  start: 'remotion studio src/Collection.tsx',
  typecheck: 'tsc --noEmit',
  ...Object.fromEntries(
    templates.map(([name]) => [
      'render:' + name,
      'remotion render src/Collection.tsx ' + name + ' out/' + name + '.mp4',
    ]),
  ),
}
const files: Record<string, Uint8Array> = {
  'package.json': strToU8(JSON.stringify(manifest, null, 2)),
  'tsconfig.json': base['tsconfig.json'],
  'remotion.config.ts': base['remotion.config.ts'],
  'src/Collection.tsx': readFileSync('pro/Collection.tsx'),
  'README.md': strToU8(`# Reel2Remotion · Pro Launch Pack

Six editable launch compositions. All include a soundtrack, 1920 × 1080 at 60 fps.
Install Node 22.12+ and run \`npm install\` then \`npm start\`. Select a composition in Remotion Studio.
Edit the copy object at the top of src/Collection.tsx. Replace example claims, numbers and images
before publishing. Keep lines short and check the preview at each beat.

${templates.map(([name, desc, time]) => '- ' + name + ' · ' + desc + ' · ' + time + ' · \`npm run render:' + name + '\`').join('\n')}

Renders are written to out/. No key or AI service is required.
Check Remotion's license at https://www.remotion.dev/license and the terms of your purchase.
`),
}
for (const p of demos)
  for (const name of [p.media.art, p.media.audio]) files['public/' + name] = await read(name)
for (const [name, bytes] of Object.entries(files)) writeFileSync(dir + '/' + name, bytes)
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '-p', dir], {
  stdio: 'inherit',
})
writeFileSync('product/Reel2Remotion-Pro.zip', zipSync(files, { level: 0 }))
console.log('Pro archive built with ' + templates.length + ' templates')
