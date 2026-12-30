/** Toys, great herds and season posters, by thumb. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
import { greatSize } from '../../src/sim/derive.ts'
const size = process.argv[3] ?? 'iphone', t = await phone(process.argv[2], size), { p, act } = t, zoo = JSON.parse(readFileSync(`${SHOTS}zoos/s3d9.json`))
const learn = async (id, then) => {
  await p.evaluate(() => { game.setMode('idle'); render() }); await act('sheet:research'); await t.wait(350)
  await p.evaluate((i) => { ui.node = i; render() }, id); await t.wait(350); await act(`research:${id}`); await t.wait(150)
  check((await t.z()).research.includes(id) && await p.locator('.treebar .open').textContent() === then, `after ${id}, one button says "${then}"`)
  await p.locator('.treebar .open').tap(); await t.wait(500)
}
const report = () => p.waitForFunction(() => game.sheet === 'day' && !game.running, null, { timeout: 20000 })
/** Opens the gates and skips to the report. */
const night = async () => { const was = (await t.z()).score; await act('open'); await t.wait(60); await act('open'); await report(); const now = (await t.z()).score; return { care: now.care - was.care, family: now.family - was.family } }
zoo.morning = zoo.today = null; zoo.wish = null; zoo.coins = 9000; zoo.lanterns = false; zoo.poster = null; zoo.day = 4; zoo.research = ['reeds', 'deep', 'forest', 'den', 'beach', 'ice', 'nest', 'twins', 'share', 'move']
for (const e of zoo.exhibits) { delete e.toy; for (const a of [...e.animals, ...(e.friend?.animals ?? [])]) a.baby = 0 }
await t.begin(); await p.evaluate(() => { profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape'] }); await t.open(zoo)

/* toys */
await learn('toys', 'Pick a toy')
check(await p.evaluate(() => game.sheet === 'toys' && game.d.byId[game.ex].face === 'green') && await p.locator('.toy').count() === 3, 'which offers three toys to a happy home'); await t.shot(`${size}-toys`)
const ex = await p.evaluate(() => game.ex), before = await t.z(), points = await p.evaluate(() => game.d.byId[game.ex].points), price = Number(await p.locator('[data-act="toy:ball"] .price').textContent())
await act('toy:ball'); await t.wait(300); let z = await t.z()
check(z.exhibits.find((e) => e.id === ex).toy === 'ball' && z.coins === before.coins - price && await p.evaluate(() => game.d.byId[game.ex].points) === points + 1, `a ball costs the ${price} coins on its card and earns one more point a day`)
await p.waitForFunction(() => game.life.ballMesh.count === 1 && game.life.ballMesh.visible); check(true, 'and lands in the home')
await p.waitForFunction(() => { const b = [...game.life.balls.values()][0]; window.at ??= [b.x, b.z]; return Math.hypot(b.x - at[0], b.z - at[1]) > 0.5 }, null, { timeout: 25000 }); check(await p.evaluate(() => { const b = [...game.life.balls.values()][0]; return game.z.owner[Math.floor(b.z) * 48 + Math.floor(b.x)] === game.ex }), 'the animals kick it about inside their fence')
await act('sheet:family'); await t.wait(400); check(/They have a ball/.test(await p.locator('#sheet').innerText()), 'their panel says so'); await act('sheet:toys'); await t.wait(350)
const swap = Number(await p.locator('[data-act="toy:falls"] .price').textContent()); check(await p.locator('.toy.own').count() === 1 && swap > 0, 'a better one can replace it'); await act('toy:falls'); await t.wait(300); z = await t.z()
check(z.coins === before.coins - price - swap && await p.evaluate(() => game.d.byId[game.ex].points) === points + 3 && await p.evaluate(() => game.life.ballMesh.count === 0), 'and the old one is traded in'); await t.still(); await t.wait(700); await t.shot(`${size}-toys-falls`)
await act('undo'); await act('undo'); check(!(await t.z()).exhibits.find((e) => e.id === ex).toy && (await t.z()).coins === before.coins, 'undo takes both back'); await p.evaluate((id) => game.select(id), ex); await t.still(); await act('sheet:family'); await t.wait(300); await act('sheet:toys'); await t.wait(300); await act('toy:slide'); await t.wait(200)
const daily = await p.evaluate(() => game.d.list.reduce((n, i) => n + i.points, 0)); await act('cancel'); const earned = await night(); check(earned.care === daily, `the day adds the ${daily} Care points that were promised`); await t.morning()

/* great herds */
await learn('great', 'See how'); await t.shot(`${size}-great-how`); await p.evaluate(() => { game.sheet = null; game.setMode('idle'); render() })
// A big home where the last one grows up tonight.
const all = greatSize('zebra'), gang = await p.evaluate((size) => {
  const z = structuredClone(game.z), box = (x0, y0, w, h) => Array.from({ length: w * h }, (_, i) => (y0 + Math.floor(i / w)) * 48 + x0 + (i % w)), e = z.exhibits.find((x) => !x.friend && x.animals.length)
  let pen = null; for (let y = 0; y < 42 && !pen; y++) for (let x = 0; x < 42 && !pen; x++) { const b = box(x, y, 8, 6), rim = [...box(x, y + 6, 8, 1)]; if ([...b, ...rim].every((q) => z.ground[q] >= 0)) pen = [b, rim] }
  z.exhibits = z.exhibits.filter((x) => x === e || !x.tiles.some((q) => pen.flat().includes(q))); z.owner = z.owner.map((o) => (o !== e.id && z.exhibits.some((x) => x.id === o) ? o : 0))
  for (const q of pen[0]) { z.owner[q] = e.id; z.over[q] = 0; z.ground[q] = 0 } for (const q of pen[0].slice(9, 12)) z.ground[q] = 4; for (const q of pen[1]) { z.over[q] = 1 }
  e.tiles = pen[0]; e.species = 'zebra'; delete e.toy; const one = e.animals[0], kin = (n, baby) => Array.from({ length: n }, () => ({ ...one, id: z.nextId++, baby, name: 'Ziggy' }))
  e.animals = [...kin(size - 1, 0), ...kin(1, 1)]; game.z = z; game.refresh(); game.select(e.id); return e.id
}, all); await t.still()
await act('sheet:family'); await t.wait(400); check(new RegExp(`Great herd: ${all - 1} of ${all}`).test(await p.locator('#sheet').innerText()), 'the panel counts up to a great herd'); await t.shot(`${size}-great-soon`); await act('close'); await act('cancel')
const faces = await p.evaluate((id) => [game.d.byId[id].face, game.d.byId[id].draw], gang); await act('open'); await p.waitForFunction(() => game.life.props.get === undefined || [...game.life.props.values()].some((x) => x.statues.length), null, { timeout: 15000 }); await t.wait(900); await t.shot(`${size}-great-now`); await report()
check(/great herd/i.test(await p.locator('#sheet').innerText()), 'the evening a herd is complete, the report says so'); await t.shot(`${size}-great-report`); await t.morning(); await t.still()
check(await p.evaluate(([id, was]) => { const i = game.d.byId[id]; return i.families[0].great && (was[0] !== 'green' || i.draw >= was[1] + 20) }, [gang, faces]) && await p.locator('.badge .proud').count() >= 1, 'it has a statue, a mark on its tag and 20 more guests')
await p.evaluate((id) => game.select(id), gang); await t.still(); await t.wait(300); await t.shot(`${size}-great-home`); await act('cancel')

/* posters */
await t.open(JSON.parse(readFileSync(`${SHOTS}zoos/end3.json`))); await t.wait(400); await act('sheet:plot'); await t.wait(400); await act(`plot:${(await t.z()).offer[0]}`)
// All in one go, because a tap only counts as hasty in the first 450 ms.
const dealt = await p.evaluate(() => { const b = document.querySelectorAll('.posters button'), ok = game.sheet === 'poster' && !document.querySelector('#sheet .x') && b.length === 2; b[0]?.click(); return { ok, poster: game.z.poster } })
check(dealt.ok, 'new land comes with two posters'); check(!dealt.poster, 'a hasty tap does not choose one')
await p.touchscreen.tap(200, 60); await p.keyboard.press('Escape'); await t.wait(120); check(await p.evaluate(() => game.sheet === 'poster'), 'it cannot be brushed aside')
await p.evaluate(() => saved()); await p.reload(); await p.waitForFunction('window.game'); await t.wait(900); check(await p.evaluate(() => game.sheet === 'poster' && [...document.querySelectorAll('.posters img')].every((i) => i.complete && i.naturalWidth > 300)), 'and waits through a reload'); await t.shot(`${size}-poster-choose`)
const pick = (await t.z()).posters[1]; await act('poster:1'); await t.still(); check((await t.z()).poster === pick && !(await t.z()).posters, 'one tap hangs it up'); await t.wait(1500); await t.shot(`${size}-poster-up`)
await act('sheet:stars'); await t.wait(400); check(/double points/.test(await p.locator('#sheet').innerText()) && await p.locator('#sheet .theme img').count() === 1, 'the star sheet shows what counts double'); await act('close')
// Twice the points for what the poster shows, on the same zoo.
const plain = await p.evaluate(() => { const z = structuredClone(game.z); z.poster = null; z.morning = z.today = null; game.z = z; game.refresh(); return game.d.list.reduce((n, i) => n + i.points, 0) }); const wet = await p.evaluate(() => { game.z = { ...game.z, poster: 'water' }; game.refresh(); return game.d.list.reduce((n, i) => n + i.points, 0) })
check(wet > plain, `Year of the Water turns ${plain} points a day into ${wet}`); const last = await night(); check(last.care === wet, 'and the day pays them')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
