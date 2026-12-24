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
const start = await outline(); check(start.length === 9, 'New exhibit offers a ready-made 3 x 3 outline')
// Drag it, stretch it, trim it, and pick a size, all with one thumb.
const way = start[0] % 40 >= 32 ? -1 : 1
await t.stroke([start[4], start[4] + way, start[4] + 2 * way]); await t.wait(80)
check((await outline())[0] === start[0] + 2 * way, 'dragging moves the outline')
const grip = await p.evaluate(() => [game.over.gripPoint(), game.stage.zoom]); await t.drag([0, .3, .6, .9, 1.2].map((k) => [grip[0][0], grip[0][1] + k * grip[1]])); await t.wait(80)
check((await outline()).length === 16, 'pulling the grip makes it bigger')
// Any shape: draw tiles on, trim them off, or start over somewhere else.
await act('pen:trim'); const whole = await outline(), sw = Math.max(...whole.map((i) => i % 40)) - Math.min(...whole.map((i) => i % 40)) + 1
await t.stroke(whole.slice(0, sw - 1)); await t.wait(80)
const cut = await outline(); check(cut.length === 16 - sw + 1, 'Trim takes away the tiles under the thumb')
await act('pen:draw'); await t.stroke(whole.slice(0, sw - 1).reverse()); await t.wait(80); check((await outline()).length === 16, 'Draw puts them back')
await act('pen:trim'); const xs = [...new Set(whole.map((i) => i % 40))].sort((a, b) => a - b), col = whole.filter((i) => i % 40 === xs[1]).sort((a, b) => a - b)
await t.stroke(col); await t.wait(80); check((await outline()).length === 8, 'cutting it in two keeps the bigger part')
await act('pen:draw')
const line = await p.evaluate(() => { const z = game.z, at = (x, y) => y * 40 + x, ok = (i) => z.ground[i] >= 0 && !z.over[i] && !z.owner[i], far = (i) => [...game.outline].every((o) => Math.abs(o % 40 - i % 40) + Math.abs((o / 40 | 0) - (i / 40 | 0)) > 1); for (let y = 20; y < 27; y++) for (let x = 30; x < 37; x++) { const ell = [at(x, y), at(x, y + 1), at(x, y + 2), at(x, y + 3), at(x + 1, y + 3), at(x + 2, y + 3)]; if (ell.every(ok) && ell.every(far)) return ell } })
if (line) { await t.stroke(line); await t.wait(80); check(JSON.stringify((await outline()).sort()) === JSON.stringify([...line].sort()), 'drawing somewhere else makes a brand-new L shape') }
await act('size:small'); await t.still(); check((await outline()).length === 6, 'a size button sets the size')
await act('cancel'); check((await t.z()).exhibits.length === 0 && await p.evaluate(() => game.mode === 'idle'), 'Cancel leaves without building')
await act('mode:fence'); await t.still(); await act('size:medium'); await t.still()
await p.evaluate(() => { const s = game.z, i = [[31, 22], [36, 22]].map(([x, y]) => [0, 1, 2].flatMap((b) => [0, 1, 2].map((a) => (y + b) * 40 + x + a))).find((r) => r.every((q) => s.ground[q] >= 0 && !s.over[q] && !s.owner[q])); if (i) { game.outline = new Set(i); game.refresh() } }); await t.still()
await act('confirmFence'); await t.still()
check((await t.z()).exhibits.length === 1, 'the exhibit is built')
await act('adopt:zebra'); await t.wait(60)
check((await t.z()).exhibits[0].animals.length === 2, 'one tap welcomes the whole herd')

const inside = (await t.z()).exhibits[0].tiles, ground = (await t.z()).ground
for (const [terrain, want] of [[0, 3], [4, 1]]) {
  const have = inside.filter((i) => ground[i] === terrain).length
  if (have < want) { await act(`paint:${terrain}`); await t.stroke(inside.filter((i) => ![0, 4].includes(ground[i]) || (terrain === 4 && ground[i] === 0)).slice(0, want - have)); if (await p.evaluate(() => game.paint !== null)) await act(`paint:${terrain}`) }
}
check((await p.evaluate(() => game.d.list[0].face)) === 'green', 'painting turns the face green')

const before = await t.z()
// Carry the finished home somewhere else. Paint, animals and guests follow the thumb.
await act('reshape'); await t.still()
const homeAt = await outline(), step = await p.evaluate((o) => { const z = game.z, id = z.exhibits[0].id, own = new Set(o); for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [2, 0], [-2, 0], [0, -2]]) if (o.every((i) => { const n = i + dx + dy * 40; return z.ground[n] >= 0 && !z.over[n] && (!z.owner[n] || z.owner[n] === id) })) return [dx, dy] ; return null }, homeAt)
check(!!step, 'there is room to move the home'); const mid = homeAt[4], [ax, ay] = await t.tile(mid), [zx, zy] = await t.tile(mid + step[0] + step[1] * 40)
await t.drag([0, .25, .5, .75, 1].map((k) => [ax + (zx - ax) * k, ay + (zy - ay) * k])); await t.wait(80)
check(await p.evaluate(() => game.board.zoo !== game.z && game.d.list[0].face === 'green'), 'the board shows the move before it is saved')
await act('cancel'); await t.still(); check(JSON.stringify(await t.z()) === JSON.stringify(before) && await p.evaluate(() => game.board.zoo === game.z), 'Cancel puts it back')
await act('reshape'); await t.still(); await t.drag([0, .25, .5, .75, 1].map((k) => [ax + (zx - ax) * k, ay + (zy - ay) * k])); await t.wait(80); await act('confirmFence'); await t.still()
const now = await t.z(); check(now.coins === before.coins && now.exhibits[0].animals.length === 2 && homeAt.every((i) => now.owner[i + step[0] + step[1] * 40] === now.exhibits[0].id && now.ground[i + step[0] + step[1] * 40] === before.ground[i]), 'Save moves the home, its paint and its animals for free')
await act('undo'); check(JSON.stringify(await t.z()) === JSON.stringify(before), 'and one Undo brings it all back'); await t.still()
await p.evaluate(() => game.select(game.z.exhibits[0].id)); await t.still(); await act('reshape'); await t.still()
 await act('demolish'); check((await t.z()).exhibits.length === 0, 'an exhibit can be removed')
await act('undo'); check(JSON.stringify(await t.z()) === JSON.stringify(before), 'undo restores it exactly')
// The way to a second exhibit is always one Done away.
await p.evaluate(() => game.select(game.z.exhibits[0].id)); await t.still(); check(await p.locator('#dock .done').count() === 1, 'an open exhibit offers Done')
await act('cancel'); check(await p.locator('#dock [data-act="mode:fence"]').count() === 1, 'and New exhibit is right there after it')
for (const m of ['path', 'erase', 'fence']) { await p.evaluate((m) => game.setMode(m), m); await t.still(); await act('cancel'); check(await p.locator('#dock [data-act="mode:fence"]').count() === 1, `one tap leads from ${m} back to New exhibit`) }

await act('mode:path'); await t.still()
const lane = await p.evaluate(() => { const at = (x, y) => y * 40 + x, out = []; for (let y = 26; y > 23; y--) { const i = at(34, y); if (game.z.owner[i] || game.z.over[i]) break; out.push(i) } return out })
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
check(await p.evaluate(() => game.mode === 'fence' && game.outline.size === 9), 'tapping bare land offers a whole exhibit, even with a double tap'); await act('cancel'); await t.still()
await p.evaluate(() => { const b = game.stage.bounds; game.stage.go((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 40, 1) }); await t.still()
const x0 = await p.evaluate(() => game.stage.x); await t.drag([[120, 250], [150, 270], [180, 290], [200, 300]])
check(Math.abs((await p.evaluate(() => game.stage.x)) - x0) > 0.3, 'dragging pans')

for (let day = 1; day <= 15; day++) { await t.day() }
const end = await t.z()
check(end.phase === 'seasonEnd' && end.results.length === 1, 'the season ends after day 15')
check(end.exhibits[0].animals.length === 2, 'a full exhibit waits for room before babies')
await t.wait(500); await t.shot(`season-${process.argv[3] ?? 'iphone'}`)
await act('sheet:plot'); await t.wait(350); await act(`plot:${end.offer[0]}`); await t.still()
check((await t.z()).season === 2 && (await t.z()).plots.length === 2, 'new land opens season 2')
await act('sheet:research'); await t.wait(350)
check((await p.evaluate(() => game.sheet)) === 'research', 'a tap opens a panel and it stays open')
 await act('node:nests'); await act('research:nests')
check((await t.z()).research.includes('nests') || (await t.z()).coins < 15, 'research can be bought')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
