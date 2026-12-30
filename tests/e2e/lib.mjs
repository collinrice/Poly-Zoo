import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
export const SHOTS = new URL('./shots/', import.meta.url).pathname
if (!existsSync(SHOTS)) mkdirSync(SHOTS, { recursive: true })

export const PHONES = { se: [375, 667], iphone: [390, 844], max: [440, 956] }
export async function phone(url, size = 'iphone', extra = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const [width, height] = PHONES[size]
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...extra })
  const p = await ctx.newPage(), errors = []
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(url)
  await p.waitForFunction('window.game')
  const cdp = await ctx.newCDPSession(p)
  const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
  const t = {
    browser, ctx, p, errors, touch, wait: (ms) => p.waitForTimeout(ms),
    async drag(pts) { await touch('touchStart', pts[0]); for (const q of pts.slice(1)) { await touch('touchMove', q); await p.waitForTimeout(12) } await touch('touchEnd') },
    tile: (i) => p.evaluate((i) => game.stage.screen((i % 48) + 0.5, 0, Math.floor(i / 48) + 0.5), i),
    async stroke(tiles) { const pts = []; for (const i of tiles) pts.push(await t.tile(i)); await t.drag(pts) },
    act: (a) => p.locator(`[data-act="${a}"]:visible`).first().tap({ timeout: 5000 }),
    /** Waits for the camera to stop: two equal readings in a row, never one left over from an earlier wait. */
    still: async () => { await p.evaluate(() => { window.__k = '' }); await p.waitForFunction(() => { const s = game.stage, k = [s.x, s.z, s.zoom, s.midY].join(); const same = window.__k === k; window.__k = k; return same && !game.running }, null, { polling: 120 }) },
    /** Opens the drawer and picks the ground that glows. */
    async pickLit() { if (!(await p.evaluate(() => game.land))) await t.act('land'); await p.waitForTimeout(350); await p.locator('#side .lay.hint').tap(); await p.waitForTimeout(350) },
    z: () => p.evaluate(() => structuredClone(game.z)),
    shot: (n) => p.screenshot({ path: `${SHOTS}${n}.png` }),
    async open(zoo) { await p.evaluate((z) => game.open(z, 0), zoo); await t.still() },
    /** Opens the gates, skips ahead and turns the page to the next morning. */
    async day() {
      await t.act('open'); await p.waitForTimeout(60)
      // On a busy computer the day can be over before the tap that skips it gets through. That is fine, as long as it is over.
      await t.act('open').catch(async (e) => { if (await p.evaluate(() => game.running || game.sheet !== 'day')) throw e })
      await t.morning()
    },
    async morning() { await p.waitForFunction(() => !game.running); if (await p.evaluate(() => game.sheet === 'day')) { const cards = await p.evaluate(() => !!game.z.morning); await p.waitForTimeout(cards ? 480 : 60); await t.act(cards ? 'pick:0' : 'close'); await p.waitForFunction(() => !game.sheet) } },
    async begin() { await t.act('begin'); await t.act('skipInstall'); await t.still() },
  }
  return t
}
export function check(ok, what) { if (!ok) throw new Error(`FAILED: ${what}`); console.log(`  ok  ${what}`) }
