/** A brand-new player who only ever does what the coach's hand shows. The walkthrough must never leave them stuck. */
import { check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', first = Number(process.argv[4] ?? 11), pics = process.argv[5] === 'shots', t = await phone(process.argv[2], size), { p } = t
const cue = () => p.evaluate(() => { const c = game.guide.cue(); return c && { ...c, step: game.guide.step, sheet: game.sheet } })
for (const seed of [first]) {
  await p.evaluate((s) => { const r = Math.random; Math.random = () => s / 2 ** 31; profile().guideDone = false; game.start(0); Math.random = r }, seed)
  await t.still()
  let last = '', same = 0, n = 0, far = -1
  for (; await p.evaluate(() => game.guide.on); n++) {
    await p.waitForFunction(() => !game.running); await t.still(); await t.wait(320)
    if (await p.evaluate(() => !!game.sheet)) { const on = await p.evaluate(() => game.sheet); if (on === 'day') await t.morning(); else if (on === 'research' && !(await t.z()).research.length) { if (pics) await t.shot(`guide-${size}-learn`); await t.act('research:reeds'); await t.wait(300); await t.act('close') } else await t.act('close'); await t.wait(350); continue }
    const c = await cue()
    if (!c) break
    // The same hint again is fine as long as the outline gets somewhere.
    const key = JSON.stringify({ ...c, outline: await p.evaluate(() => [...game.outline].join()) })
    same = key === last ? same + 1 : 0; last = key
    if (same > 3 || n > 90) throw new Error(`stuck at step ${c.step}: ${key}`)
    if (pics && c.step !== far) { far = c.step; await t.shot(`guide-${size}-${String(far).padStart(2, '0')}`) }
    // The way out of the guide stays clear of the drawer's handle.
    if (await p.evaluate(() => { const q = document.querySelector('.say .quit')?.getBoundingClientRect(), h = document.querySelector('#side.show .tab')?.getBoundingClientRect(); return q && h && q.left < h.right && h.left < q.right && q.top < h.bottom && h.top < q.bottom })) throw new Error(`step ${c.step}: the handle covers the way out`)
    if (c.next) { await t.act('coach'); continue }
    if (c.tap) {
      // The hand must point at a button that is on screen and big enough.
      const top = c.tap.startsWith('#'), spot = p.locator(top ? c.tap : `#dock ${c.tap}`), box = await spot.boundingBox(), v = p.viewportSize()
      if (!box || box.x < 0 || box.x + box.width > v.width + 1 || box.height < (top ? 30 : 43.5)) throw new Error(`step ${c.step} points at a hidden button: ${key}`)
      await spot.tap(); continue
    }
    if (c.drag) {
      const [g, z] = await p.evaluate(() => [game.over.gripPoint(), game.stage.zoom])
      const pull = [0, 1, 2, 3, 4, 5].map((i) => [0, (i / 5) * z * 1.0]), from = c.drag === 'stretch' ? g : [g[0], g[1] - 14 - z * 1.4]
      const slide = c.drag === 'stretch' ? pull : pull.map(([, d]) => [-d * 0.8, -d * 0.5])
      await t.drag(slide.map(([x, y]) => [from[0] + x, from[1] + y])); continue
    }
    if (!c.tiles?.length) throw new Error(`step ${c.step} lights up nothing: ${key}`)
    if (c.tiles.length > 1) await t.stroke(c.tiles); else { const [x, y] = await t.tile(c.tiles[0]); await t.touch('touchStart', [x, y]); await t.touch('touchEnd') }
  }
  const z = await t.z(), d = await p.evaluate(() => game.d.list.map((i) => [i.face, i.spots]))
  check(z.exhibits.length === 2 && d.every(([f, s]) => f === 'green' && s >= 2), `seed ${seed}: following the hand makes two happy, visible exhibits (${n} moves, day ${z.day}, ${z.coins} coins)`)
  check(await p.evaluate(() => profile().guideDone && !game.guide.on), `seed ${seed}: the guide finishes`)
}
// Removing the first exhibit mid-way must not strand anyone.
await p.evaluate(() => { profile().guideDone = false; game.start(0) }); await t.still()
await t.act('coach'); await p.evaluate(() => { game.startFence(); game.confirmFence() }); await t.still()
// Built at the smallest size, it is too small for zebras, and the guide says how to fix that.
check((await cue()).tap === '[data-act="reshape"]', 'a home that is too small leads to Edit'); await t.act('reshape'); await t.still(); check((await cue()).drag === 'stretch', 'and to the grip'); await t.act('demolish'); await t.still()
check((await cue()).tap === '[data-act="mode:fence"]', 'removing the exhibit brings the guide back to New exhibit')
await t.act('quitGuide'); check(!(await p.evaluate(() => game.guide.on)), 'the guide can be skipped')
check(await p.locator('#dock [data-act="mode:path"]').count() === 1 && await p.locator('#dock .open:not(.off)').count() === 1, 'and every tool is there at once')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
