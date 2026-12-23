/** Plays the first days by touch alone, then runs the season to its end and into season 2. */
import { check, phone } from './lib.mjs'
const t = await phone(process.argv[2], process.argv[3] ?? 'iphone')
const { p, act } = t
await t.begin()
// A fixed seed keeps the run repeatable.
const seedZoo = JSON.parse(process.env.ZOO_START)
await t.open(seedZoo)

await act('mode:fence'); await t.still()
const spot = await p.evaluate(() => game.suggestion())
await t.stroke([...spot].sort((a, b) => Math.floor(a / 32) - Math.floor(b / 32) || (Math.floor(a / 32) % 2 ? b - a : a - b)))
check((await p.evaluate(() => game.outline.size)) === 6, 'a slide outlines six tiles')
await act('confirmFence'); await t.still()
check((await t.z()).exhibits.length === 1, 'the exhibit is fenced')
await act('adopt:zebra'); await act('adopt:zebra')
check((await t.z()).exhibits[0].animals.length === 2, 'two zebras moved in')

const inside = (await t.z()).exhibits[0].tiles, ground = (await t.z()).ground
for (const [terrain, want] of [[0, 3], [4, 1]]) {
  const have = inside.filter((i) => ground[i] === terrain).length
  if (have < want) { await act(`paint:${terrain}`); await t.stroke(inside.filter((i) => ![0, 4].includes(ground[i]) || (terrain === 4 && ground[i] === 0)).slice(0, want - have)); await act(`paint:${terrain}`) }
}
check((await p.evaluate(() => game.d.list[0].face)) === 'green', 'painting turns the face green')

const before = await t.z()
await act('demolish'); check((await t.z()).exhibits.length === 0, 'an exhibit can be removed')
await act('undo'); check(JSON.stringify(await t.z()) === JSON.stringify(before), 'undo restores it exactly')

await act('mode:path'); await t.still()
const lane = await p.evaluate(() => { const at = (x, y) => y * 32 + x, out = []; for (let y = 20; y > 17; y--) { const i = at(27, y); if (game.z.owner[i] || game.z.over[i]) break; out.push(i) } return out })
if (lane.length) { await t.stroke(lane); check((await p.evaluate((l) => l.every((i) => game.z.over[i] === 1 && game.d.linked.has(i)), lane)), 'a slide lays a linked path') }
await act('mode:erase'); if (lane.length) { await t.stroke([lane.at(-1)]); check((await t.z()).over[lane.at(-1)] === 0, 'erasing clears a path tile') }
await act('cancel')

// Pinch, one-thumb zoom and pan.
const zoom = () => p.evaluate(() => game.stage.zoom)
await act('zoom'); await t.still()
let z0 = await zoom()
await t.touch('touchStart', [150, 300], [240, 300]); for (let i = 1; i < 8; i++) await t.touch('touchMove', [150 - i * 9, 300], [240 + i * 9, 300]); await t.touch('touchEnd')
check((await zoom()) > z0 * 1.3, 'pinching zooms in'); z0 = await zoom()
await t.touch('touchStart', [30, 150]); await t.touch('touchEnd'); await t.touch('touchStart', [32, 152]); for (let i = 1; i < 9; i++) await t.touch('touchMove', [32, 152 - i * 7]); await t.touch('touchEnd')
check((await zoom()) < z0 * 0.8, 'double-tap and slide zooms with one thumb')
const x0 = await p.evaluate(() => game.stage.x); await t.drag([[200, 300], [180, 290], [150, 270], [120, 250]])
check(Math.abs((await p.evaluate(() => game.stage.x)) - x0) > 0.3, 'dragging pans')

for (let day = 1; day <= 15; day++) { await act('open'); await t.wait(60); await act('open'); await p.waitForFunction(() => !game.running) }
const end = await t.z()
check(end.phase === 'seasonEnd' && end.results.length === 1, 'the season ends after day 15')
check(end.exhibits[0].animals.length > 2, 'a baby was born')
await t.wait(500); await t.shot(`season-${process.argv[3] ?? 'iphone'}`)
await act('sheet:plot'); await t.wait(350); await act(`plot:${end.offer[0]}`); await t.still()
check((await t.z()).season === 2 && (await t.z()).plots.length === 2, 'new land opens season 2')
await act('sheet:research'); await t.wait(350)
check((await p.evaluate(() => game.sheet)) === 'research', 'a tap opens a panel and it stays open')
 await act('node:nursery'); await act('research:nursery')
check((await t.z()).research.includes('nursery') || (await t.z()).coins < 15, 'research can be bought')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
