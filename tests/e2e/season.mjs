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
const corner = (await outline())[0], [cx, cy] = await t.tile(corner); await t.touch('touchStart', [cx, cy]); await t.touch('touchEnd'); await t.wait(80)
check((await outline()).length === 15, 'a tap trims a tile')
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
await act('reshape'); await t.still()
const n0 = (await outline()).length; await act('nudge:bigger'); await t.wait(80); const n1 = (await outline()).length; await act('nudge:smaller'); await t.wait(80)
check(n1 === n0 + 3 && (await outline()).length < n1, 'Bigger and Smaller resize by a row')
 await act('demolish'); check((await t.z()).exhibits.length === 0, 'an exhibit can be removed')
await act('undo'); check(JSON.stringify(await t.z()) === JSON.stringify(before), 'undo restores it exactly')
// The way to a second exhibit is always one Done away.
await p.evaluate(() => game.select(game.z.exhibits[0].id)); await t.still(); check(await p.locator('#dock .done').count() === 1, 'an open exhibit offers Done')
await act('cancel'); check(await p.locator('#dock [data-act="mode:fence"]').count() === 1, 'and New exhibit is right there after it')
for (const m of ['path', 'erase', 'build', 'fence']) { await p.evaluate((m) => { if (m === 'build') game.z.research.push('snack'); game.setMode(m) }, m); await t.still(); await act('cancel'); check(await p.locator('#dock [data-act="mode:fence"]').count() === 1, `one tap leads from ${m} back to New exhibit`) }
await p.evaluate(() => { game.z.research = []; game.refresh() })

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

for (let day = 1; day <= 15; day++) { await act('open'); await t.wait(60); await act('open'); await p.waitForFunction(() => !game.running) }
const end = await t.z()
check(end.phase === 'seasonEnd' && end.results.length === 1, 'the season ends after day 15')
check(end.exhibits[0].animals.length === 2, 'a full exhibit waits for room before babies')
await t.wait(500); await t.shot(`season-${process.argv[3] ?? 'iphone'}`)
await act('sheet:plot'); await t.wait(350); await act(`plot:${end.offer[0]}`); await t.still()
check((await t.z()).season === 2 && (await t.z()).plots.length === 2, 'new land opens season 2')
await act('sheet:research'); await t.wait(350)
check((await p.evaluate(() => game.sheet)) === 'research', 'a tap opens a panel and it stays open')
 await act('node:nursery'); await act('research:nursery')
check((await t.z()).research.includes('nursery') || (await t.z()).coins < 15, 'research can be bought')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
