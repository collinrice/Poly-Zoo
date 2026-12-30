/** Shared homes, by thumb: learn it, invite friends, paint until both are happy, and take it all back. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', t = await phone(process.argv[2], size), { p, act } = t, zoo = JSON.parse(readFileSync(`${SHOTS}zoos/s2d9.json`))
const text = (sel) => p.locator(sel).first().textContent(), one = () => p.evaluate(() => { const e = game.z.exhibits.find((x) => x.id === home), i = game.d.byId[home]; return { host: e.species, friend: e.friend?.species ?? null, n: [e.animals.length, e.friend?.animals.length ?? 0], face: i.face, guests: i.guests, draw: i.draw, best: i.best, faces: i.families.map((f) => f.face) } })
zoo.morning = zoo.today = null; zoo.wish = null; zoo.coins = 5000; zoo.lanterns = false; zoo.research = ['reeds', 'deep', 'forest', 'den', 'beach', 'ice', 'nest']
for (const e of zoo.exhibits) delete e.friend
await t.begin(); await p.evaluate(() => { profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape'] }); await t.open(zoo)

// Zebras in 18 tiles of their own ground, with a trail along the fence. Giraffes, emus and lions are their friends.
await p.evaluate(() => {
  const z = structuredClone(game.z), pen = []; z.plots[1] = 'savanna'
  for (let t = 0; t < z.ground.length; t++) if (z.owner[t] && z.exhibits.findIndex((e) => e.id === z.owner[t]) > 3) z.owner[t] = 0
  z.exhibits = z.exhibits.slice(0, 4); const e = z.exhibits.find((x) => x.species === 'zebra') ?? z.exhibits[0]; e.species = 'zebra'; e.animals = e.animals.slice(0, 2).map((a) => ({ ...a, baby: 0 })); while (e.animals.length < 2) e.animals.push({ ...e.animals[0], id: z.nextId++, name: 'Ziggy' })
  for (const t of e.tiles) z.owner[t] = 0
  z.exhibits = z.exhibits.filter((x) => x === e || !x.tiles.some((t) => t % 48 > 40 && Math.floor(t / 48) > 26)); for (let t = 0; t < z.owner.length; t++) if (z.owner[t] && !z.exhibits.some((x) => x.id === z.owner[t])) z.owner[t] = 0
  for (let y = 27; y < 33; y++) for (let x = 42; x < 45; x++) pen.push(y * 48 + x)
  for (const t of pen) { z.over[t] = 0; z.owner[t] = e.id; z.ground[t] = 0 } z.ground[pen[4]] = 4
  for (let y = 27; y < 36; y++) z.over[y * 48 + 41] = 1
  e.tiles = pen; window.home = e.id; game.z = z; game.refresh(); game.select(home)
}); await t.still()
const alone = await one(); check(alone.face === 'green' && !(await p.locator('[data-act=invite]').count()), 'before it is learned, nothing about friends is in the way')
await p.evaluate(() => { game.setMode('idle'); render() }); await act('sheet:research'); await t.wait(300); await p.evaluate(() => { ui.node = 'share'; render() }); await act('research:share'); await t.wait(150)
check(await text('.treebar .open') === 'Invite friends', 'after learning it, one button says "Invite friends"'); await p.locator('.treebar .open').tap(); await t.wait(400)
check(await p.evaluate(() => game.inviting && game.d.byId[game.ex].face === 'green'), 'and it opens the guest list of a happy home')
await p.evaluate(() => game.select(home)); await t.still(); await t.wait(250); check(await text('[data-act=invite]') === 'Friends+', 'a happy home has a Friends button'); await t.shot(`${size}-share-home`)
await act('invite'); await t.wait(250); await t.shot(`${size}-share-invite`)
const cards = await p.evaluate(() => [...document.querySelectorAll('.card')].map((c) => [c.querySelector('b').firstChild.textContent, c.classList.contains('away')]))
check(cards.some(([n, away]) => n === 'Giraffe' && !away) && cards.some(([n, away]) => n === 'Emu' && away) && !cards.some(([n]) => /Tricera|Otter/.test(n)), `it lists friends, those from other lands too, and keeps secrets: ${cards.map((c) => c[0]).join(', ')}`)
await act('adopt:emu'); await t.wait(200); check(!(await one()).friend, 'friends from other lands have to wait')
const promised = Number((await text('[data-act="adopt:giraffe"] .draw')).replace('+', '')), cost = Number(await text('[data-act="adopt:giraffe"] .price')), purse = (await t.z()).coins
await act('adopt:giraffe'); await t.wait(400); const both = await one()
check(both.friend === 'giraffe' && both.n[1] === 2 && (await t.z()).coins === purse - cost, `a herd moves in for the ${cost} coins on the card`)
check(both.draw >= alone.draw && both.faces[0] === 'green' && both.face !== 'green', 'the home needs more paint now, but nobody lost a guest')
check(await p.locator('.act.add').count() === 2 && /&/.test(await text('.ctx.who p, .ctx.who .says')), 'both kinds are in the dock'); await t.wait(1300); await t.shot(`${size}-share-moved`)
check(await p.evaluate(() => document.querySelectorAll('.badge.on img').length === 2), 'and on the tag')
for (let k = 0; k < 8 && (await one()).face !== 'green'; k++) { await p.locator('.paint.hint').first().tap(); await t.wait(120); await t.stroke(await p.evaluate(() => game.wanted(game.paint))); await t.wait(250) }
const happy = await one(); check(happy.face === 'green' && happy.draw === happy.best && happy.draw === alone.draw + promised, `following the glow makes both happy, and draws the ${promised} more that were promised`); await t.wait(700); await t.shot(`${size}-share-happy`)
await act('sheet:why'); await t.wait(400)
const rows = await p.evaluate(() => [...document.querySelectorAll('.sum > div > b')].map((b) => (b.textContent === '' ? 0 : Number(b.textContent.replace('−', '-')))))
check(rows.slice(0, -1).reduce((a, b) => a + b, 0) === rows.at(-1) && rows.at(-1) === happy.guests, `the guest panel adds up: ${rows.join(', ')}`); await t.shot(`${size}-share-why`); await act('close'); await t.wait(250)
await act('sheet:family'); await t.wait(400); check(await p.locator('.nest.kin').count() === 2 && await p.locator('#sheet .who').count() === 4, 'the family panel lists both families'); await t.shot(`${size}-share-family`); await act('close'); await t.wait(250)
const care = (await t.z()).score.care, greens = await p.evaluate(() => game.d.list.reduce((n, i) => n + i.families.filter((f) => f.face === 'green').length, 0))
// Animals of both kinds live there, and stay inside.
check(await p.evaluate(() => { const a = [...game.life.actors.values()].filter((o) => o.ex === home); return new Set(a.map((o) => o.species)).size === 2 && a.every((o) => game.z.owner[Math.floor(o.z) * 48 + Math.floor(o.x)] === home) }), 'zebras and giraffes share the ground')
await act('sheet:family'); await t.wait(300); for (const id of await p.evaluate(() => game.z.exhibits.find((e) => e.id === home).animals.map((a) => a.id))) { await act(`send:${id}`); await t.wait(200) }
const left = await one(); check(left.host === 'giraffe' && !left.friend && await p.evaluate(() => game.sheet === 'family'), 'when the zebras leave, the giraffes keep the home'); await act('close'); await t.wait(250)
await act('undo'); await t.wait(120); await act('undo'); await t.wait(200); check((await one()).friend === 'giraffe', 'and undo brings them back')
await act('cancel'); await act('open'); await p.waitForFunction(() => game.sheet === 'day', null, { timeout: 20000 }); check((await t.z()).score.care - care === greens, `each happy family earned its point: ${greens}`)
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
