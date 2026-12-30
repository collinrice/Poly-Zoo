/** Landscaping from the drawer, anywhere in the zoo, and how big a home is while its fence changes. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', t = await phone(process.argv[2], size), { p, act } = t
const zoo = (n) => { const z = JSON.parse(readFileSync(`${SHOTS}zoos/${n}.json`)); z.morning = z.today = null; return z }
await t.begin(); await p.evaluate(() => { game.guide.finish(); profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape'] })
const load = async (n) => { await t.open(zoo(n)); await p.evaluate(() => { game.sheet = null; render() }); await t.still() }
const box = (q) => p.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } }, q)
const width = await p.evaluate(() => innerWidth), settle = () => t.wait(340)
await load('s1d9')
check(await p.locator('#side .tab').isVisible() && (await box('#side .lands')).x >= width - 1, 'only a handle shows at the side')
await act('land'); await settle(); const out = await box('#side .lands'), top = await box('#hud'), low = await box('#dock')
check(out.r <= width + 1 && out.y > top.b && out.b < low.y && await p.locator('#side .lay').count() === 6, 'it slides out with six kinds of ground, clear of both bars'); await t.shot(`${size}-land-1-drawer`)
const small = await p.evaluate(() => [...document.querySelectorAll('#side button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44 || b.scrollWidth > b.clientWidth }).length); check(!small, 'every button is big enough for a thumb, and its name fits')
await t.touch('touchStart', [60, top.b + 60]); await t.touch('touchEnd'); await settle(); check((await box('#side .lands')).x >= width - 1 && await p.evaluate(() => game.paint === null && game.mode === 'idle'), 'touching the board puts it away')
await act('land'); await settle(); await act('paint:4'); await settle(); await t.still(); check((await box('#side .lands')).x >= width - 1 && /tree/i.test(await p.locator('#side .tab').textContent()), 'picking trees slides it back in, and the handle shows them')
check(await p.evaluate(() => game.stage.zoom >= 40), 'the view is close enough to hit single tiles')
// Bare land outside every fence.
const row = await p.evaluate(() => { const z = game.z, s = game.stage, d = document.querySelector('#side').getBoundingClientRect(), ok = (i) => { if (z.ground[i] !== 0 || z.owner[i] || z.over[i]) return false; const [x, y] = s.screen(i % 48 + .5, 0, Math.floor(i / 48) + .5); return x > 24 && x < s.w - 24 && y > s.top + 24 && y < s.h - s.bottom - 24 && !(x > d.left - 90 && y > d.top - 10) }; const i = z.ground.findIndex((_, i) => ok(i) && ok(i + 1) && ok(i + 48)); return i < 0 ? null : [i, i + 1] })
check(!!row, 'some bare land is in view'); let was = await t.z(); await t.stroke(row); await t.wait(80); let now = await t.z()
check(row.every((i) => now.ground[i] === 4 && !now.owner[i]) && now.coins === was.coins - 2, 'trees go up outside the fences, one coin each'); check(await p.evaluate(() => game.paint === 4), 'and more can follow'); await t.shot(`${size}-land-2-outside`)
// Paths have to be cleared first.
const lane = await p.evaluate(() => { const z = game.z, s = game.stage; return z.over.findIndex((o, i) => { if (o !== 1 || z.owner[i]) return false; const [x, y] = s.screen(i % 48 + .5, 0, Math.floor(i / 48) + .5); return x > 24 && x < s.w - 100 && y > s.top + 24 && y < s.h - s.bottom - 24 }) })
if (lane >= 0) { was = now; await t.stroke([lane]); await t.wait(80); check(JSON.stringify(await t.z()) === JSON.stringify(was) && /path/i.test(await p.locator('#toast').textContent()), 'a path is left alone, and it says why') }
await act('undo'); check(row.every((i) => zoo('s1d9').ground[i] === 0) && (await t.z()).coins === zoo('s1d9').coins, 'one Undo takes the whole stroke back')
await act('cancel'); check(await p.evaluate(() => game.paint === null && game.mode === 'idle'), 'Done puts the shovel away')
// Inside a home, the drawer knows what is missing.
const id = await p.evaluate(() => { const i = game.d.list.find((x) => x.face === 'green'), e = game.z.exhibits.find((x) => x.id === i.id); game.select(i.id); game.act({ type: 'paint', tiles: e.tiles.filter((q) => game.z.ground[q] > 2), terrain: 1 }); return i.id }); await t.still()
await act('land'); await settle(); check(await p.locator('#side .lay.hint em').count() === 1, 'in a home that lacks something, the drawer points at it'); await t.shot(`${size}-land-3-home`)
await p.locator('#side .lay.hint').tap(); await settle(); await t.stroke(await p.evaluate(() => game.wanted(game.paint))); await t.wait(100)
check(await p.evaluate((i) => game.d.byId[i].face !== 'red' && game.mode === 'exhibit' && game.paint === null, id), 'the glowing tiles make them content again')
// How big it is, and how much more it takes. The numbers have to be true.
const says = async () => { const [n, tag, text] = await p.evaluate(() => [document.querySelector('.fit .area b').textContent, document.querySelector('.size-tag b').textContent, document.querySelector('.fit p').textContent]); return { n: +n, tag: +tag, room: +(/(?:for|Fits) (\d+)/.exec(text)?.[1]), more: +(/Add (\d+)/.exec(text)?.[1]), text } }
await act('reshape'); await t.still(); const a = await says()
check(a.n === a.tag && a.n === await p.evaluate(() => game.outline.size), `the size shows below and on the board: ${a.text}`)
await p.evaluate((k) => { const own = game.outline; for (let n = 0; n < k; n++) { for (const q of [...own]) { const x = [q + 1, q - 1, q + 48, q - 48].find((y) => !own.has(y) && game.mayFence(y)); if (x) { own.add(x); break } } } game.refresh() }, a.more - 1); let b = await says()
check(b.n === a.n + a.more - 1 && b.room === a.room && b.more === 1, `one tile short: ${b.text}`)
await p.evaluate(() => { const own = game.outline; for (const q of [...own]) { const x = [q + 1, q - 1, q + 48, q - 48].find((y) => !own.has(y) && game.mayFence(y)); if (x) { own.add(x); break } } game.refresh() }); b = await says(); check(b.room === a.room + 1, `and with it, one more fits: ${b.text}`)
await act('cancel'); await act('cancel'); await act('mode:fence'); await t.still(); const c = await says(); check(c.n === 12 && c.tag === 12 && c.more > 0, `a new fence says so too: ${c.text}`)
// Long lines stay inside their card, also for friends.
await load('s6d9'); for (const e of await p.evaluate(() => game.z.exhibits.map((x) => x.id))) { await p.evaluate((e) => { game.select(e); game.reshape() }, e); const f = await p.evaluate(() => { const c = document.querySelector('.fit'), q = c.querySelector('p').getBoundingClientRect(), r = c.getBoundingClientRect(); return [q.height <= r.height + 1, c.textContent] }); if (!f[0]) check(false, `fits its card: ${f[1]}`); await p.evaluate(() => { game.cancelTool(); game.cancelTool() }) }
check(true, 'every home of a full zoo says it in two lines')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`); await t.browser.close()
