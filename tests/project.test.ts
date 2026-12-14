import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { strFromU8, unzipSync } from 'fflate'
import { demos } from '../src/projects'
import { compile, bundle } from '../src/compiler'
import { analyze, encodeWav } from '../src/analysis'
import { parsePlan, checkEndpoint, openAI } from '../src/generate'
import { checkoutURL } from '../src/checkout'

const engine = readFileSync('src/Reel.tsx', 'utf8')
const read = async (name: string) => readFileSync(join('public', name))

for (const p of demos)
  test(p.name + ' compiles to a complete, type-safe Remotion ZIP', async () => {
    const code = compile(p, engine)
    assert.ok(code.includes(engine.trim()))
    const zip = await bundle(p, code, read)
    const files = unzipSync(zip)
    for (const path of [
      'package.json',
      'tsconfig.json',
      'remotion.config.ts',
      'src/index.ts',
      'src/Root.tsx',
      'src/Launch.tsx',
      'public/soundtrack.wav',
      'public/' + p.media.art,
      'README.md',
    ]) {
      assert.ok(files[path]?.length > 30, path)
    }
    assert.equal(strFromU8(files['src/Launch.tsx']), code)
    assert.ok(strFromU8(files['src/Root.tsx']).includes('durationInFrames={blueprint.frames}'))
    const pkg = JSON.parse(strFromU8(files['package.json']))
    assert.equal(pkg.dependencies['@remotion/cli'], pkg.dependencies.remotion)
    const wav = Buffer.from(files['public/soundtrack.wav'])
    assert.equal(wav.subarray(0, 4).toString(), 'RIFF')
    assert.ok(Math.abs(((wav.length - 44) / wav.readUInt32LE(28)) * 60 - p.blueprint.frames) < 1)
    assert.ok(p.wave.some((v) => v > 40))
    assert.equal(p.blueprint.beats[0], 0)
    assert.ok(
      p.blueprint.beats.every(
        (v, i, a) => Number.isInteger(v) && v < p.blueprint.frames && (!i || a[i - 1] < v),
      ),
    )
    const dir = join('.work', 'standalone', p.id)
    for (const [name, bytes] of Object.entries(files)) {
      assert.ok(!name.includes('..') && !name.startsWith('/'))
      const path = join(dir, name)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, bytes)
    }
    execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', dir, '--noEmit'], {
      stdio: 'inherit',
    })
  })

test('copy, logo and numeric edits survive without emitting executable input or blob URLs', async () => {
  const attack = '"</script>\n` ${alert(1)}'
  const edited = {
    ...demos[0],
    blueprint: { ...demos[0].blueprint, headline: attack, snap: 12, mark: 'custom' as const },
    media: { ...demos[0].media, logo: 'data:image/png;base64,ABCD', stills: ['blob:test'] },
  }
  const code = compile(edited, engine)
  assert.ok(code.includes(JSON.stringify(attack)) && code.includes('"snap": 12'))
  assert.doesNotMatch(code, /data:image|blob:test|Authorization:/)
  const files = unzipSync(
    await bundle(edited, code, async (name) => (name.includes(':') ? new Uint8Array([1, 2, 3]) : read(name))),
  )
  const logo = Object.keys(files).find((name) => name.startsWith('public/brand-'))!
  assert.ok(logo && code.includes(logo.split('/')[1]))
  assert.equal(files['public/frame-0.jpg'].length, 3)
  await assert.rejects(
    bundle(edited, code, async () => new Uint8Array(0)),
    /Missing/,
  )
})

test('detects 120 BPM pulses and distinguishes silent input', async () => {
  const samples = new Float32Array(32000 * 4)
  const silent = analyze(samples, 32000, 240)
  assert.equal(silent.reliable, false)
  assert.deepEqual(silent.onsets, [])
  for (let i = 0; i < samples.length; i += 16000) samples.fill(0.8, i, i + 400)
  const analysis = analyze(samples, 32000, 240)
  assert.equal(analysis.reliable, true)
  assert.deepEqual(analysis.beats, [0, 30, 60, 90, 120, 150, 180, 210])
  assert.equal(analysis.bpm, 120)
  const file = Buffer.from(await encodeWav(samples, 32000).arrayBuffer())
  assert.equal(file.readUInt32LE(40), samples.length * 2)
})

test('rejects malformed or untrusted model output, validates beat and screenshot indices', () => {
  const b = demos[0].blueprint
  const parse = (v: unknown) => parsePlan(v, b.frames, b.beats, 2)
  const ok = parse({ ...b, scenes: b.scenes.map((s) => ({ ...s, still: 1 })) })
  assert.equal(ok.scenes[1].still, 1)
  assert.equal(ok.scenes[0].still, undefined)
  for (const bad of [
    null,
    {},
    { ...b, style: 'constructor' },
    { ...b, snap: -20 },
    { ...b, scenes: [{ beat: 100, move: 'zoom' }] },
  ]) {
    assert.throws(() => parse(bad))
  }
  assert.equal(checkEndpoint(openAI).host, 'api.openai.com')
  for (const url of ['file:///key', 'http://example.org', 'https://example.org/?key=value'])
    assert.throws(() => checkEndpoint(url))
})

test('checkout requires a configured HTTPS Creem destination', () => {
  for (const url of [
    '',
    '#',
    'http://creem.io/test',
    'https://creem.io.example.org/checkout',
    'javascript:void(0)',
  ])
    assert.equal(checkoutURL(url), null)
  const url = 'https://www.creem.io/payment/pro-bundle'
  assert.equal(checkoutURL(url), url)
})
