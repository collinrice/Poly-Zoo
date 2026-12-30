/** The film of a day: the gate, the walk with one family, the home they visit, and the whole zoo in the evening. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', zoo = (n) => { const z = JSON.parse(readFileSync(`${SHOTS}zoos/${n}.json`)); z.morning = z.today = null; return z }
let t = await phone(process.argv[2], size), { p, act } = t
const ready = async (z, quiet = 0) => { await t.open(z); await p.evaluate((q) => { game.sheet = null; game.occasion = q ? Object.getPrototypeOf(game).occasion : () => null; game.quiet = q; render() }, quiet); await t.still() }
const done = () => p.waitForFunction(() => game.sheet === 'day' && !game.running, null, { timeout: 25000 })
const view = () => p.evaluate(() => { const s = game.stage; return { x: s.x, z: s.z, zoom: s.zoom } })
await t.begin(); await p.evaluate(() => { game.guide.finish(); profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape'] })

// Coarse pictures without shadows, so that a busy computer keeps up with the clock. The camera moves the same.
const rough = (on) => p.evaluate((o) => { const s = game.stage; s.renderer.shadowMap.enabled = !o; s.scene.traverse((m) => { if (m.material) m.material.needsUpdate = true }); s.resize(); if (o) { s.renderer.setPixelRatio(0.25); s.renderer.setSize(s.w, s.h, false) } }, on)
await rough(true)
for (const name of ['s1d9', 's6d9']) {
  await ready(zoo(name)); const wide = await view()
  // Written down on every frame, so that nothing slips past between two looks.
  await p.evaluate(() => { window.film = []; const f = game.stage.moved; game.stage.moved = () => { f(); const s = game.stage, l = game.life.lead(0); if (!game.running) { if (film.length) game.stage.moved = f; return } const on = l && s.screen(l.x, 0, l.z); film.push({ scene: game.film?.scene, zoom: s.zoom, doors: game.board.ajar, seen: !on || (on[0] > 0 && on[0] < s.w && on[1] > s.top && on[1] < s.h - s.bottom), x: s.x, z: s.z, at: performance.now(), tags: document.body.classList.contains('film') }) } })
  await act('open'); await done(); const f = await p.evaluate(() => film), of = (s) => f.filter((k) => k.scene === s), end = (s) => of(s).at(-1)
  check(['gate', 'walk', 'home', 'zoo'].every((s) => of(s).length) && f.every((k, i) => !i || ['gate', 'walk', 'home', 'zoo'].indexOf(k.scene ?? 'zoo') >= ['gate', 'walk', 'home', 'zoo'].indexOf(f[i - 1].scene ?? 'zoo')), `${name}: gate, walk, home and zoo, in that order (${['gate', 'walk', 'home', 'zoo'].map((s) => of(s).length)} frames)`)
  check(Math.max(...of('gate').map((k) => k.zoom)) > 55 && Math.max(...of('gate').map((k) => k.doors)) > 0.5, 'the doors swing open close up')
  check([...of('walk'), ...of('home')].every((k) => k.seen && k.zoom > 28 && k.tags), 'the family stays in view and close all the way, without tags in front')
  check(end('home').zoom > wide.zoom * 1.4 && end('zoo').zoom < end('home').zoom && !end('zoo').tags, 'and in the evening the view opens up again')
  const long = (f.at(-1).at - f[0].at) / 1000; check(long < 14, `the day takes ${long.toFixed(1)} seconds`); await t.morning(); await t.still()
  const back = await view(); check(Math.abs(back.zoom - wide.zoom) < 1.5, 'the next morning shows the whole zoo')
}
await rough(false)
// Something to photograph is right there where the family went.
await ready(zoo('s3d9'), 9); await act('open'); await p.waitForFunction(() => { if (game.shot?.step !== 'ready') return false; game.hold(); return true }, null, { timeout: 20000 }); await t.wait(400)
check(await p.evaluate(() => { const [x, y] = game.over.cameraPoint(), s = game.stage; return game.shot.m.id === 'lights' || (game.filmed === game.shot.m.ex && x > 30 && x < s.w - 30 && y > s.top && y < s.h - s.bottom) }), 'a photo comes up where the camera already is'); await t.shot(`${size}-gates-photo`)
await p.evaluate(() => game.resume()); await act('photo'); await p.waitForFunction(() => game.sheet === 'photo', null, { timeout: 9000 }); await t.wait(200); await act('close'); await t.wait(500)
check(await p.evaluate(() => !!game.film?.playing || !game.running), 'after the picture the film goes on'); await done(); await t.morning()
// Skip, and taking the camera.
await ready(zoo('s3d9')); const wide = await view(); await act('open'); await p.waitForFunction(() => game.stage.zoom > 45); await act('open'); await done(); await t.wait(600); check(Math.abs((await view()).zoom - wide.zoom) < 1.5 && !(await p.evaluate(() => document.body.classList.contains('film'))), 'Skip goes straight to the evening and the whole zoo'); await t.morning()
await ready(zoo('s3d9')); await act('open'); await p.waitForFunction(() => game.stage.zoom > 45); await t.drag([[200, 250], [180, 270], [150, 300], [120, 330]]); await t.wait(700); const mine = await view(); await t.wait(500); const still = await view()
check(await p.evaluate(() => game.running && !game.film?.playing) && Math.abs(mine.x - still.x) < 0.2 && Math.abs(mine.zoom - still.zoom) < 0.2, 'a drag takes the camera, and it stays there'); await done()
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`); await t.browser.close()
// With Reduce Motion, nothing flies about.
t = await phone(process.argv[2], size, { reducedMotion: 'reduce' }); ({ p, act } = t); await t.begin(); await p.evaluate(() => game.guide.finish()); await ready(zoo('s3d9')); const calm = await view()
await act('open'); await t.wait(500); check(Math.abs((await view()).zoom - calm.zoom) < 3 && !(await p.evaluate(() => game.film)), 'with Reduce Motion the view stays put'); await done(); await t.browser.close()
