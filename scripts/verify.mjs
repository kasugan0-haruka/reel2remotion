import { visit } from './browser.mjs'
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { strFromU8, unzipSync } from 'fflate'
import assert from 'node:assert/strict'
import { resolve, dirname } from 'node:path'
import { build } from 'vite'

const checkout = 'https://www.creem.io/payment/test-reel-bundle'
const dir = '.work/checkout-test'
const dest = process.env.NEXT_PUBLIC_CREEM_CHECKOUT_URL
process.env.NEXT_PUBLIC_CREEM_CHECKOUT_URL = checkout
await build({ build: { outDir: dir }, logLevel: 'error' })
if (dest === undefined) delete process.env.NEXT_PUBLIC_CREEM_CHECKOUT_URL
else process.env.NEXT_PUBLIC_CREEM_CHECKOUT_URL = dest
const js = readdirSync(dir + '/assets').find((name) => name.endsWith('.js'))
assert.ok(readFileSync(dir + '/assets/' + js, 'utf8').includes(checkout))
const results = { checked: [], playback: {}, errors: [] }
const check = (message) => {
  results.checked.push(message)
  console.log('✓', message)
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

await visit(async ({ page, origin, shot, readyMs, errors }) => {
  results.readyMs = readyMs
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const shown = async (text) => page.getByText(text, { exact: true }).first().waitFor()
  const artwork = page.locator('.player [data-artwork]')
  const track = page.getByRole('slider', { name: 'Timeline position' })
  const slider = (name) => page.getByRole('slider', { name, exact: true })
  const headline = page.getByLabel('Headline', { exact: true })
  const field = page.getByLabel('Subheadline', { exact: true })
  const frame = async () => Number(await artwork.getAttribute('data-frame'))
  const shotAndCheck = async (name) => {
    await sleep(240)
    const layout = await page.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect()
      const overlaps = (a, b) => a.right > b.left + 1
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        width: Math.abs(rect('.player').width - rect('.player [data-artwork]').width),
        header: overlaps(rect('.brand'), rect('.head-buttons')),
        transport:
          overlaps(rect('.clock'), rect('.playback')) || overlaps(rect('.playback'), rect('.utilities')),
        timeline: overlaps(rect('.timeline h2'), rect('.tempo')),
      }
    })
    await shot(name)
    assert.ok(
      !layout.overflow && layout.width < 3 && !layout.header && !layout.transport && !layout.timeline,
      name + JSON.stringify(layout),
    )
  }
  const saveZip = async (name) => {
    const save = page.waitForEvent('download')
    await click('Export ZIP')
    const download = await save
    assert.equal(download.suggestedFilename(), 'Reel2Remotion-' + name + '.zip')
    const path = 'verification/downloads/' + name + '.zip'
    await download.saveAs(path)
    return unzipSync(readFileSync(path))
  }
  await shotAndCheck('studio')
  assert.ok(readyMs < 3000)
  assert.equal(await page.locator('.demo').count(), 3)
  check('Keyless first paint and all three posters')
  for (const [i, id] of ['forma', 'rush', 'sol'].entries()) {
    await page.locator('.demo').nth(i).click()
    await page.mouse.move(2, 2)
    await page.waitForSelector('.player [data-artwork=' + id + ']')
    if (i) await shotAndCheck(i === 1 ? 'rush' : 'solstice')
    await click('Play')
    await button('Pause').waitFor()
    await page.waitForFunction(() => Number(document.querySelector('.player [data-frame]').dataset.frame) > 5)
    const rate = await page.evaluate(async () => {
      const node = document.querySelector('.player [data-frame]')
      const start = performance.now(),
        first = Number(node.dataset.frame)
      let count = 0,
        last = first
      while (performance.now() - start < 1300) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const frame = Number(node.dataset.frame)
        if (frame !== last) count++
        last = frame
      }
      const elapsed = (performance.now() - start) / 1000
      return {
        framesPerSecond: (last - first) / elapsed,
        distinctPerSecond: count / elapsed,
        audio: [...document.querySelectorAll('audio')].some(
          (a) => a.currentTime > 0 && !a.paused && !a.muted,
        ),
      }
    })
    await click('Pause')
    console.log(id, rate)
    results.playback[id] = rate
    assert.ok(rate.framesPerSecond > 53 && rate.framesPerSecond < 66 && rate.audio)
    await click('Beat 4')
    const n = await frame()
    assert.ok(n > 60 && n < 120, id + ' ' + n)
    await click('Previous beat')
    assert.ok((await frame()) < n)
    await click('Next beat')
    assert.equal(await frame(), n)
    await shown('Beat 04')
    await click('Mute')
    await click('Unmute')
    await click('Loop')
    assert.equal(await button('Loop').getAttribute('aria-pressed'), 'false')
    await click('Loop')
    check(id + ' playback, audio, mute, loop, skip, spring and beat markers')
  }
  await page.locator('.demo').first().click()
  const bounds = await track.boundingBox()
  await page.mouse.move(bounds.x + 40, bounds.y + 49)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * 0.36, bounds.y + 49, { steps: 10 })
  await page.mouse.up()
  await page.mouse.move(1, 1)
  await sleep(120)
  assert.ok(Math.abs((await frame()) - 345) < 4)
  await shot('timeline')
  await track.press('Home')
  assert.equal(await frame(), 0)
  await track.press('ArrowRight')
  console.log('arrow right frame', await frame())
  assert.equal(await frame(), 1)
  await track.press('Home')
  if (await button('Fullscreen').count()) {
    await click('Fullscreen')
    await click('Exit fullscreen')
    await button('Fullscreen').waitFor()
  }
  check('Timeline drag, keyboard scrub and fullscreen')
  await headline.fill('Helio')
  await field.fill('Clarity in every frame.')
  assert.match(await artwork.innerText(), /Helio/)
  const originalCurve = await page.locator('.spring svg[role=img] path').last().getAttribute('d')
  await click('Ocean')
  await click('Sunburst')
  await slider('Beat tightness').press('Home')
  await slider('Kinetic snap').press('End')
  assert.notEqual(await page.locator('.spring svg[role=img] path').last().getAttribute('d'), originalCurve)
  assert.ok((await artwork.innerHTML()).includes('hue-rotate'))
  await page.getByLabel('Logo file').setInputFiles('verification/launch-icon.png')
  await artwork.locator('img[src^="data:image/png"]').waitFor()
  await shot('edited')
  await click('Code')
  const code = page.locator('code')
  await headline.fill('Helio Studio')
  assert.match(await code.textContent(), /Helio Studio/)
  assert.match(await artwork.textContent(), /Helio Studio/)
  await click('Copy code')
  await shown('Copied')
  const copy = await page.evaluate(() => navigator.clipboard.readText())
  await shot('source')
  const zip = await saveZip('forma')
  const src = strFromU8(zip['src/Launch.tsx'])
  assert.equal(copy.replace(/\r\n/g, '\n'), src.replace(/\r\n/g, '\n'))
  for (const match of [
    'Helio Studio',
    'Clarity in every frame.',
    '"snap": 100',
    '"tightness": 0',
    '"palette": "Ocean"',
    'brand-',
  ])
    assert.ok(src.includes(match), match)
  assert.ok(Object.keys(zip).some((f) => /^public\/brand-.*png$/.test(f)))
  assert.equal(zip['public/soundtrack.wav'].length, readFileSync('public/forma.wav').length)
  check('Live copy, palette, uploaded logo, springs, clipboard and real ZIP parity')
  await click('Preview')
  await click('Reset edits')
  assert.equal(await headline.inputValue(), 'Forma')
  await click('Pro Launch Pack')
  assert.equal(await page.locator('.manifest>div').count(), 6)
  if (!dest) assert.equal(await page.locator('dialog a').count(), 0)
  await shot('pro-pack')
  await page.keyboard.press('Escape')
  check('Reset and Pro preview')
  const token = 'test-only-' + crypto.randomUUID()
  await click('API key')
  await page.getByLabel('OpenAI API key').fill(token)
  await click('Show key')
  await click('Hide key')
  await click('Save for this tab')
  await shown('Key in memory')
  await click('Import video')
  await page.locator('summary').click()
  assert.equal(await page.getByLabel('Model', { exact: true }).inputValue(), 'gpt-6.3-astra')
  await shot('import')
  await click('Generate reel')
  await page.getByRole('alert').waitFor()
  await page.getByLabel('Responses endpoint').fill('https://provider.invalid/v1/responses')
  await click('Generate reel')
  assert.match(await page.getByRole('alert').innerText(), /trust/)
  await page.getByLabel('Responses endpoint').fill('https://api.openai.com/v1/responses')
  const ffmpeg = resolve(
    'node_modules/@remotion/compositor-' +
      (process.platform === 'win32'
        ? 'win32-x64-msvc'
        : process.platform + '-' + process.arch + (process.platform === 'linux' ? '-gnu' : '')) +
      '/ffmpeg' +
      (process.platform === 'win32' ? '.exe' : ''),
  )
  assert.ok(existsSync(ffmpeg), ffmpeg)
  execFileSync(ffmpeg, [
    '-v',
    'error',
    '-y',
    '-loop',
    '1',
    '-framerate',
    '12',
    '-i',
    'verification/studio.png',
    '-i',
    'public/forma.wav',
    '-t',
    '5',
    '-vf',
    'scale=640:400',
    '-c:v',
    'libvpx-vp9',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'libopus',
    '-threads',
    '4',
    '.work/reference.webm',
  ])
  await page.getByLabel('Reference video').setInputFiles('.work/reference.webm')
  let payload,
    attempts = 0,
    authorized = false
  await page.route('https://api.openai.com/v1/responses', async (route) => {
    const req = route.request()
    authorized = req.headers().authorization === 'Bearer ' + token
    payload = req.postDataJSON()
    if (++attempts === 1) {
      return route.fulfill({
        json: { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } },
      })
    }
    await route.fulfill({
      json: {
        status: 'completed',
        output: [
          {
            type: 'message',
            content: [
              {
                type: 'output_text',
                text: JSON.stringify({
                  style: 'forma',
                  palette: 'Ocean',
                  mark: 'bloom',
                  headline: 'Test Studio',
                  tagline: 'Frame by frame',
                  snap: 68,
                  tightness: 85,
                  scenes: [
                    { beat: 0, line: '', move: 'lift', still: -1 },
                    { beat: 3, line: 'In sync', move: 'slide', still: 1 },
                    { beat: 7, line: '', move: 'turn', still: -1 },
                  ],
                }),
              },
            ],
          },
        ],
      },
    })
  })
  await click('Generate reel')
  await shown('Incomplete response. max_output_tokens')
  await click('Generate reel')
  await page.waitForFunction(
    () => document.querySelectorAll('.demo').length === 4 || document.querySelector('[role=alert]'),
  )
  if (await page.locator('[role=alert]').count())
    throw new Error(await page.locator('[role=alert]').innerText())
  assert.ok(
    authorized && payload.model === 'gpt-6.3-astra' && payload.store === false && payload.text.format.strict,
  )
  const [instructions, ...stills] = payload.input[0].content
  const timing = JSON.parse(instructions.text.split('60 fps: ')[1])
  console.log('Reference audio analysis', timing.bpm, timing.beats.length, timing.onsets.length)
  assert.ok(stills.length >= 4 && stills.every((s) => s.image_url.startsWith('data:image/jpeg;base64,')))
  assert.ok(timing.onsets.length >= 3)
  await click('Beat 6')
  await artwork.locator('img[src^="data:image/jpeg"]').waitFor()
  await shot('generated-test')
  const generated = await saveZip('generated')
  assert.ok(generated['public/frame-1.jpg'].length > 2000)
  assert.ok(generated['public/soundtrack.wav'].some((v, i) => v !== 0 && i > 100))
  assert.ok(!strFromU8(generated['src/Launch.tsx']).includes(token))
  assert.ok(!(await page.evaluate((t) => JSON.stringify([localStorage, sessionStorage]).includes(t), token)))
  await click('API key')
  await click('Clear key')
  check(
    'Real WebM decode, onsets, storyboard, mock Responses transport, generated stills/audio ZIP and key lifecycle',
  )
  await page.reload()
  await page.locator('.player [data-artwork]').waitFor()
  for (const [width, height, name] of [
    [1280, 720, 'small'],
    [820, 1000, 'tablet'],
    [390, 844, 'mobile'],
    [320, 700, 'compact'],
  ]) {
    await page.setViewportSize({ width, height })
    await shotAndCheck(name)
  }
  check('Desktop, tablet, mobile and narrow-screen layout checks')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.route(origin + 'checkout-test/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice('/checkout-test/'.length)
    const file = path || 'index.html'
    return route.fulfill({ path: resolve(dir, file) })
  })
  await page.goto(origin + 'checkout-test/')
  await click('Pro Launch Pack')
  const link = page.locator('dialog a')
  assert.equal(await link.getAttribute('href'), checkout)
  assert.equal(await link.getAttribute('target'), '_blank')
  assert.equal(await page.locator('a[href="#"]').count(), 0)
  await shot('configured-checkout')
  check('Build-time Creem link and new-tab target, without making a purchase')
  for (const [kind, files] of [
    ['edited', zip],
    ['imported', generated],
  ]) {
    const out = resolve('.work', 'downloads', kind)
    for (const [name, bytes] of Object.entries(files)) {
      assert.ok(!name.includes('..') && !name.startsWith('/'))
      const path = resolve(out, name)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, bytes)
    }
    execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '-p', out], {
      stdio: 'inherit',
    })
  }
  check('Model error feedback, retry and TypeScript checks for both downloaded ZIPs')
  results.errors = errors
})
results.previewStopped = true
writeFileSync('verification/report.json', JSON.stringify(results, null, 2) + '\n')
