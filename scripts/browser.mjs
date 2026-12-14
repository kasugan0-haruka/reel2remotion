import { existsSync } from 'node:fs'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const work = resolve('.work')
mkdirSync(resolve(work, 'tmp'), { recursive: true })
process.env.TMP = process.env.TEMP = process.env.TMPDIR = resolve(work, 'tmp')
if (existsSync(resolve(work, 'browsers'))) process.env.PLAYWRIGHT_BROWSERS_PATH = resolve(work, 'browsers')
const { chromium } = await import('playwright')

export async function visit(verify, outDir = 'dist') {
  mkdirSync('verification/downloads', { recursive: true })
  const server = await preview({
    configFile: false,
    preview: { port: 0, host: '127.0.0.1', open: false },
    build: { outDir },
  })
  const origin = server.resolvedUrls.local[0]
  let browser
  try {
    console.log('Local production preview', origin)
    browser = await chromium.launch({
      headless: true,
      downloadsPath: resolve('.work/tmp'),
      args: [
        '--disable-background-networking',
        '--disable-component-update',
        '--disable-sync',
        '--no-first-run',
      ],
    })
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    const errors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
      if (['error', 'warning'].includes(msg.type())) console.log(msg.type(), msg.text())
    })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e)
    })
    page.setDefaultTimeout(7000)
    const start = Date.now()
    await page.goto(origin)
    await page.waitForSelector('.player [data-artwork]')
    await page.evaluate(() => document.fonts.ready)
    const readyMs = Date.now() - start
    console.log('Ready in', readyMs, 'ms')
    const shot = async (name) =>
      await page.screenshot({ path: 'verification/' + name + '.png', fullPage: true, animations: 'disabled' })
    await verify({ page, shot, origin, errors, readyMs })
    assert.equal(context.pages().length, 1)
    assert.deepEqual(errors, [])
  } finally {
    try {
      await browser?.close()
    } finally {
      await server.close()
      console.log('Preview stopped')
    }
  }
}
