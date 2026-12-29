/** Plays the first days by touch alone, then runs the season to its end and into season 2. */
import { check, phone } from './lib.mjs'
const t = await phone(process.argv[2], process.argv[3] ?? 'iphone')
const { p, act } = t
await t.begin()
// A fixed seed keeps the run repeatable.
const seedZoo = JSON.parse(process.env.ZOO_START)
await t.open(seedZoo)

await act('mode:fence'); await t.still()
const outline = () => p.evaluate(() => [...game.outline])
const start = await outline(); check(start.length === 12, 'New exhibit offers a ready-made outline')
// Drag it, stretch it, trim it, and pick a size, all with one thumb.
const way = start[0] % 48 >= 39 ? -1 : 1
await t.stroke([start[4], start[4] + way, start[4] + 2 * way]); await t.wait(80)
check((await outline())[0] === start[0] + 2 * way, 'dragging moves the outline')
const grip = await p.evaluate(() => [game.over.gripPoint(), game.stage.zoom]); await t.drag([0, .3, .6, .9, 1.2].map((k) => [grip[0][0], grip[0][1] + k * grip[1]])); await t.wait(80)
check((await outline()).length === 20, 'pulling the grip makes it bigger')
// Any shape: draw tiles on, trim them off, or start over somewhere else.
await act('pen:trim'); const whole = await outline(), sw = Math.max(...whole.map((i) => i % 48)) - Math.min(...whole.map((i) => i % 48)) + 1
await t.stroke(whole.slice(0, sw - 1)); await t.wait(80)
const cut = await outline(); check(cut.length === 20 - sw + 1, 'Trim takes away the tiles under the thumb')
await act('pen:draw'); await t.stroke(whole.slice(0, sw - 1).reverse()); await t.wait(80); check((await outline()).length === 20, 'Draw puts them back')
await act('pen:trim'); const xs = [...new Set(whole.map((i) => i % 48))].sort((a, b) => a - b), col = whole.filter((i) => i % 48 === xs[1]).sort((a, b) => a - b)
await t.stroke(col); await t.wait(80); check((await outline()).length === 20 - 2 * col.length, 'cutting it in two keeps the bigger part')
await act('pen:draw')
const line = await p.evaluate(() => { const top = document.querySelector('#hud').getBoundingClientRect().bottom + 20, low = document.querySelector('#dock').getBoundingClientRect().top - 20, seen = (i) => { const [x, y] = game.stage.screen(i % 48 + .5, 0, Math.floor(i / 48) + .5); return x > 20 && x < innerWidth - 20 && y > top && y < low }, z = game.z, at = (x, y) => y * 48 + x, ok = (i) => z.ground[i] >= 0 && !z.over[i] && !z.owner[i], far = (i) => [...game.outline].every((o) => Math.abs(o % 48 - i % 48) + Math.abs((o / 48 | 0) - (i / 48 | 0)) > 1); for (let y = 24; y < 33; y++) for (let x = 36; x < 46; x++) { const ell = [at(x, y), at(x, y + 1), at(x, y + 2), at(x, y + 3), at(x + 1, y + 3), at(x + 2, y + 3)]; if (ell.every(ok) && ell.every(far) && ell.every(seen)) return ell } })
if (line) { await t.stroke(line); await t.wait(80); check(JSON.stringify((await outline()).sort()) === JSON.stringify([...line].sort()), 'drawing somewhere else makes a brand-new L shape') }
await act('size:small'); await t.still(); check((await outline()).length === 12, 'a size button sets the size')
await act('cancel'); check((await t.z()).exhibits.length === 0 && await p.evaluate(() => game.mode === 'idle'), 'Cancel leaves without building')
await act('mode:fence'); await t.still(); await act('size:medium'); await t.still()
await p.evaluate(() => { const s = game.z, open = (q) => s.ground[q] >= 0 && !s.over[q] && !s.owner[q]; for (let y = 25; y < 31; y++) for (let x = 37; x < 44; x++) { const box = (w, h) => Array.from({ length: w * h }, (_, i) => (y + Math.floor(i / w)) * 48 + x + (i % w)); if (box(4, 4).every(open)) { game.outline = new Set(box(3, 4)); return game.refresh() } } }); await t.still()
await act('confirmFence'); await t.still()
check((await t.z()).exhibits.length === 1, 'the exhibit is built')
await act('adopt:zebra'); await t.wait(60)
check((await t.z()).exhibits[0].animals.length === 2, 'one tap welcomes the whole herd')

// The glowing button, then the glowing tiles, until nothing glows.
for (let n = 0; n < 5 && await p.locator('#dock .paint.hint').count(); n++) {
  await p.locator('#dock .paint.hint').tap(); const lit = await p.evaluate(() => game.wanted(game.paint)); await t.stroke(lit); await t.wait(80)
  if (await p.evaluate(() => game.paint !== null)) await act(`paint:${await p.evaluate(() => game.paint)}`)
}
check((await p.evaluate(() => game.d.list[0].face)) === 'green', 'painting turns the face green')

const before = await t.z()
// Carry the finished home somewhere else. Paint, animals and guests follow the thumb.
await act('reshape'); await t.still()
const homeAt = await outline(), step = await p.evaluate((o) => { const z = game.z, id = z.exhibits[0].id, own = new Set(o); for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [2, 0], [-2, 0], [0, -2]]) if (o.every((i) => { const n = i + dx + dy * 48; return z.ground[n] >= 0 && !z.over[n] && (!z.owner[n] || z.owner[n] === id) })) return [dx, dy] ; return null }, homeAt)
check(!!step, 'there is room to move the home'); const mid = homeAt[4], [ax, ay] = await t.tile(mid), [zx, zy] = await t.tile(mid + step[0] + step[1] * 48)
await t.drag([0, .25, .5, .75, 1].map((k) => [ax + (zx - ax) * k, ay + (zy - ay) * k])); await t.wait(80)
check(await p.evaluate(() => game.board.zoo !== game.z && game.d.list[0].face === 'green'), 'the board shows the move before it is saved')
await act('cancel'); await t.still(); check(JSON.stringify(await t.z()) === JSON.stringify(before) && await p.evaluate(() => game.board.zoo === game.z), 'Cancel puts it back')
await act('reshape'); await t.still(); await t.drag([0, .25, .5, .75, 1].map((k) => [ax + (zx - ax) * k, ay + (zy - ay) * k])); await t.wait(80); await act('confirmFence'); await t.still()
const now = await t.z(); check(now.coins === before.coins && now.exhibits[0].animals.length === 2 && homeAt.every((i) => now.owner[i + step[0] + step[1] * 48] === now.exhibits[0].id && now.ground[i + step[0] + step[1] * 48] === before.ground[i]), 'Save moves the home, its paint and its animals for free')
await act('undo'); check(JSON.stringify(await t.z()) === JSON.stringify(before), 'and one Undo brings it all back'); await t.still()
await p.evaluate(() => game.select(game.z.exhibits[0].id)); await t.still(); await act('reshape'); await t.still()
 await act('demolish'); check((await t.z()).exhibits.length === 0, 'an exhibit can be removed')
await act('undo'); check(JSON.stringify(await t.z()) === JSON.stringify(before), 'undo restores it exactly')
// The way to a second exhibit is always one Done away.
await p.evaluate(() => game.select(game.z.exhibits[0].id)); await t.still(); check(await p.locator('#dock .done').count() === 1, 'an open exhibit offers Done')
await act('cancel'); check(await p.locator('#dock [data-act="mode:fence"]').count() === 1, 'and New exhibit is right there after it')
for (const m of ['path', 'erase', 'fence']) { await p.evaluate((m) => game.setMode(m), m); await t.still(); await act('cancel'); check(await p.locator('#dock [data-act="mode:fence"]').count() === 1, `one tap leads from ${m} back to New exhibit`) }

await act('mode:path'); await t.still()
const lane = await p.evaluate(() => { const at = (x, y) => y * 48 + x, out = []; for (let y = 32; y > 29; y--) { const i = at(41, y); if (game.z.owner[i] || game.z.over[i]) break; out.push(i) } return out })
if (lane.length) { await t.stroke(lane); check((await p.evaluate((l) => l.every((i) => game.z.over[i] === 1 && game.d.linked.has(i)), lane)), 'a slide lays a linked path') }
await act('mode:erase'); if (lane.length) { await t.stroke([lane.at(-1)]); check((await t.z()).over[lane.at(-1)] === 0, 'erasing clears a path tile') }
await act('cancel')

// Pinch, one-thumb zoom and pan.
const zoom = () => p.evaluate(() => game.stage.zoom)
await act('zoom'); await t.still()
let z0 = await zoom()
await t.touch('touchStart', [150, 300], [240, 300]); for (let i = 1; i < 8; i++) await t.touch('touchMove', [150 - i * 9, 300], [240 + i * 9, 300]); await t.touch('touchEnd')
check((await zoom()) > z0 * 1.3, 'pinching zooms in'); z0 = await zoom()
// Tapping bare land offers an exhibit there, and a hasty second tap does not spoil it.
await p.evaluate(() => { game.setMode('idle'); game.viewAll() }); await t.still()
const bare = await p.evaluate(() => { const z = game.z; return z.ground.findIndex((g, i) => g === 0 && !z.over[i] && !z.owner[i] && !z.path?.[i]) }), [bx, by] = await t.tile(bare)
for (let i = 0; i < 2; i++) { await t.touch('touchStart', [bx, by]); await t.touch('touchEnd') } await t.wait(80)
check(await p.evaluate(() => game.mode === 'fence' && game.outline.size >= 12), 'tapping bare land offers a whole exhibit, even with a double tap'); await act('cancel'); await t.still()
await p.evaluate(() => { const b = game.stage.bounds; game.stage.go((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 40, 1) }); await t.still()
const x0 = await p.evaluate(() => game.stage.x); await t.drag([[120, 250], [150, 270], [180, 290], [200, 300]])
check(Math.abs((await p.evaluate(() => game.stage.x)) - x0) > 0.3, 'dragging pans')

for (let day = 1; day <= 15; day++) { await t.day() }
const end = await t.z()
check(end.phase === 'seasonEnd' && end.results.length === 1, 'the season ends after day 15')
check(end.exhibits[0].animals.filter((a) => !a.baby).length <= 3 && end.births > 0, 'a small home raises a baby, then stops when it is full')
await t.wait(500); await t.shot(`season-${process.argv[3] ?? 'iphone'}`)
await act('sheet:plot'); await t.wait(350); await act(`plot:${end.offer[0]}`)
check(await p.evaluate(() => game.sheet === 'poster' && document.querySelectorAll('.posters button').length === 2), 'two posters to choose from'); await t.wait(600); await act('poster:0'); await t.still()
check(await p.evaluate(() => !!game.z.poster && !game.sheet), 'one tap hangs it up')
check((await t.z()).season === 2 && (await t.z()).plots.length === 2, 'new land opens season 2')
await act('sheet:research'); await t.wait(350)
check((await p.evaluate(() => game.sheet)) === 'research', 'a tap opens a panel and it stays open')
// The map opens close enough to read, and moves like the board does.
const seen = () => p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), n = r('[data-act="node:reeds"]'), b = r('[data-act="node:reeds"] .plate b'); return { x: n.x, y: n.y, size: n.width, text: b.height } })
await p.evaluate(() => { game.sheet = null; render(); game.z = { ...game.z, coins: 40 }; game.refresh(); game.sheet = 'research'; render() }); await t.wait(300)
let at = await seen(); check(at.size > 80 && at.text > 18, `upgrades open large (${at.size.toFixed(0)} px circles)`)
const taps = () => p.evaluate(() => ui.node), chosen = await taps(), rich = (await t.z()).coins
await t.drag([[at.x + 40, at.y + 40], [at.x + 60, at.y + 55], [at.x + 85, at.y + 70], [at.x + 100, at.y + 80]]); await t.wait(700)
let to = await seen(); check(to.x > at.x + 25 && to.y > at.y + 15 && await taps() === chosen, 'dragging moves the map without choosing anything')
await t.touch('touchStart', [100, 250], [240, 330]); for (let i = 1; i < 9; i++) await t.touch('touchMove', [100 + i * 6, 250 + i * 3], [240 - i * 6, 330 - i * 3]); await t.touch('touchEnd'); await t.wait(100)
at = await seen(); check(at.size < to.size * 0.75 && await taps() === chosen && (await t.z()).coins === rich, 'pinching zooms out and presses nothing')
await act('treeZoom'); await t.wait(600); if (!(await p.evaluate(() => document.querySelector('.world').classList.contains('far')))) { await act('treeZoom'); await t.wait(600) }
check(await p.evaluate(() => [...document.querySelectorAll('.node')].every((n) => { const r = n.getBoundingClientRect(), b = document.querySelector('.treebar').getBoundingClientRect().top; return r.left > -6 && r.right < innerWidth + 6 && r.top > 40 && r.bottom < b })), 'See all shows the whole tree')
await act('node:nest'); await t.wait(600); at = await seen(); check(at.size > 80, 'a tap from far away flies in close'); await act('research:nest'); await t.wait(100)
// 15 coins spent, and 10 back if this happened to be the visitor's wish.
check((await t.z()).research.includes('nest') && [25, 35].includes((await t.z()).coins) && await p.locator('.treebar .open').textContent() === 'See the nests', 'research can be bought')
await act('close'); await t.wait(300); check(await p.evaluate(() => !game.sheet && !game.stage.covered), 'and Zoo leads back')
// Morning cards: a tap meant for the old button does nothing, reloading keeps them, and one tap plays one.
const deal = () => { const z = structuredClone(game.z), e = z.exhibits[0], c = (id, reward, n) => ({ id, reward, n, ex: e.id, species: e.species, names: [e.animals[0].name, e.animals[1].name] }); z.day = 5; z.today = null; z.morning = [c('cover', 'coins', 30), c('birthday', 'guests', 6)]; game.open(z, 0) }
await p.evaluate(deal); await p.locator('[data-act="pick:1"]').dispatchEvent('click'); check(await p.evaluate(() => !!game.z.morning), 'a hasty tap does not choose a card')
await p.evaluate(() => saved()); await p.reload(); await p.waitForFunction('window.game'); await t.wait(700)
check(await p.evaluate(() => game.sheet === 'day' && document.querySelectorAll('.invite').length === 2), 'cards wait through a reload')
await p.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) }); await p.touchscreen.tap(200, 200); await t.wait(100); check(await p.evaluate(() => game.sheet === 'day'), 'and cannot be brushed aside')
await act('pick:1'); await t.wait(400); check(await p.evaluate(() => !game.sheet && !game.z.morning && game.z.today.n === 6 && document.querySelector('.today').textContent === '+6 guests today'), 'one tap plays a card, and the top bar says so')
const usual = await p.evaluate(() => game.d.guests); await act('open'); await p.waitForFunction(() => game.sheet === 'day'); check(await p.evaluate(() => game.report.guests) === (usual ? usual + 6 : 0) || (await p.evaluate(() => game.report.extra)) >= 6, 'the promised guests come'); await t.morning()
// Tapping an animal in an open home shows its name and trait.
await p.evaluate(() => game.select(game.z.exhibits[0].id)); await t.still(); const who = await p.evaluate(() => { const o = [...game.life.actors.values()].find((x) => x.ex === game.ex); return game.stage.screen(o.x, 0.3, o.z) })
await t.touch('touchStart', who); await t.touch('touchEnd'); await t.wait(120); check(await p.evaluate(() => { const e = game.z.exhibits[0], h = document.querySelector('.pop.hello'); return !!h && e.animals.some((a) => h.textContent.startsWith(a.name)) }), 'tapping an animal says hello')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
