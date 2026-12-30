/** Family and Paths: every upgrade leads straight to using it, and does what it says. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', t = await phone(process.argv[2], size), { p, act } = t, zoo = JSON.parse(readFileSync(`${SHOTS}zoos/s2d9.json`))
const learn = async (id, then) => {
  if (await p.evaluate(() => game.sheet !== 'research')) { await p.evaluate(() => { game.setMode('idle'); render() }); await act('sheet:research'); await t.wait(350) }
  await p.evaluate((i) => { ui.node = i; render() }, id); await t.wait(350); await act(`research:${id}`); await t.wait(150)
  check((await t.z()).research.includes(id) && await p.locator('.treebar .open').textContent() === then, `after ${id}, one button says "${then}"`)
  await p.locator('.treebar .open').tap(); await t.wait(450)
}
const says = (text) => p.waitForFunction((x) => document.querySelector('#toast').classList.contains('show') && document.querySelector('#toast').textContent.includes(x), text, { timeout: 6000 })
const count = (kind) => p.evaluate((k) => game.board.pools[k].n, kind)
zoo.morning = zoo.today = null; zoo.wish = null; zoo.coins = 5000; zoo.research = ['reeds', 'deep', 'forest', 'den', 'beach', 'ice']; zoo.nests = []; zoo.lanterns = false
// One path tile is over water, so boardwalks have somewhere to grow.
await t.begin(); await p.evaluate(() => { profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape'] })
zoo.exhibits = zoo.exhibits.slice(0, 5); zoo.owner = zoo.owner.map((o) => (zoo.exhibits.some((e) => e.id === o) ? o : 0)); await t.open(zoo)
const wet = await p.evaluate(() => [...game.d.linked].find((x) => x % 48 < 47 && game.z.over[x] && !(x === 1721))); await p.evaluate((x) => { const z = structuredClone(game.z); z.ground[x] = 3; game.z = z; game.refresh() }, wet)

/* paths */
await learn('plaza', 'Make one')
check(await p.evaluate(() => game.mode === 'path' && game.square && game.lane().length > 0), 'plazas open the path tool with a square glowing'); await t.still(); await t.shot(`${size}-branch-plaza`)
const before = await p.evaluate(() => game.d.plazas.length); await t.stroke(await p.evaluate(() => game.lane())); await says('A new plaza'); await t.wait(600)
check(await p.evaluate(() => game.d.plazas.length) > before && await count('plaza') > before, 'sliding over it makes a plaza'); await t.shot(`${size}-branch-plaza-made`)
await learn('lookout', 'See them'); await learn('boardwalk', 'See them'); await p.waitForFunction(() => !game.board.blooms.size)
check(await count('rail') > 0, 'a path over water became a boardwalk')
await learn('tunnel', 'Try it'); await says('right through a home'); await t.still()
const dig = await p.evaluate(() => { const e = [...game.z.exhibits].filter((x) => x.animals.length).sort((a, b) => b.tiles.length - a.tiles.length)[0], rows = new Map(); for (const x of e.tiles) rows.set(Math.floor(x / 48), [...(rows.get(Math.floor(x / 48)) ?? []), x]); const row = [...rows.values()].sort((a, b) => b.length - a.length)[0].sort((a, b) => a - b); return { id: e.id, row, room: game.d.byId[e.id].room, face: game.d.byId[e.id].face } })
await t.stroke(dig.row); await t.wait(300)
check(await p.evaluate((d) => d.row.every((x) => game.z.over[x] === 1) && game.d.byId[d.id].face === d.face, dig), 'a path can be drawn right through a home, and nobody minds')
// Join it up to the gate, wherever the nearest path is.
await p.evaluate((d) => { const z = structuredClone(game.z); let at = d.row.at(-1); while (at % 48 < 41) { at++; z.over[at] = 1 } while (Math.floor(at / 48) < 33) { at += 48; z.over[at] = 1 } game.z = z; game.refresh() }, dig)
const wide = await p.evaluate((d) => game.d.byId[d.id].room, dig); check(wide >= dig.room + 12 * dig.row.length - 9 && await count('vault') > 0, `the tunnel fits ${wide} guests, up from ${dig.room}`); await p.evaluate(() => game.look(game.z.exhibits[0].tiles, 50)); await t.still(); await t.shot(`${size}-branch-tunnel`)
await learn('lanterns', 'Hang them')
const [coins, cost, more] = await p.evaluate(() => [game.z.coins, Number(document.querySelector('.lamp .price').textContent), Math.round(game.d.guests * 0.5)]); await act('lanterns'); await t.wait(200)
check(await p.evaluate(() => game.z.lanterns && game.mode === 'idle') && (await t.z()).coins === coins - cost && (await p.locator('.tonight').textContent()).includes(`+${more} guests tonight`), `lanterns go up for ${cost} coins, and the top bar says what they bring`); await t.still(); await t.shot(`${size}-branch-lanterns`)
await act('open'); await p.waitForFunction(() => game.evening && game.board.dusk > 0.35 && game.board.sky.n > 3, null, { timeout: 15000 }); await t.shot(`${size}-branch-evening`); check(await count('post') > 2, 'they are still up in the evening, and some fly')
await p.waitForFunction(() => game.sheet === 'day', null, { timeout: 15000 }); await t.wait(400); check(/lantern/i.test(await p.locator('#sheet').textContent()) && !(await t.z()).lanterns, 'the report tells of the evening, and tomorrow they are down'); await t.shot(`${size}-branch-report`); await t.morning()

/* families */
await learn('nest', 'See the nests'); await says('nest now'); check(await count('nest') > 0, 'happy homes got their nests'); await t.shot(`${size}-branch-nest`)
const [host, guest] = await p.evaluate(() => { const has = game.z.exhibits.filter((e) => game.z.nests.includes(e.id)), other = game.z.exhibits.find((e) => !game.z.nests.includes(e.id) && game.d.byId[e.id].face === 'green'); return [has[0]?.id, other?.id] })
if (guest) { await p.evaluate((i) => game.select(i), guest); await t.wait(150); await act('sheet:family'); await t.wait(400); await act('nest'); await t.wait(300); check(await p.evaluate((i) => game.z.nests.includes(i), guest), 'one tap brings the nest to another home') }
// A home whose youngest grew up and has no room left.
await p.evaluate(() => { const z = structuredClone(game.z), e = z.exhibits.find((x) => x.species === 'zebra') ?? z.exhibits[0]; while (e.animals.length < 9) e.animals.push({ ...e.animals[0], id: z.nextId++, name: `Kid${e.animals.length}` }); e.animals.forEach((a, i) => { a.baby = 0; a.born = i > 1; delete a.golden }); z.exhibits = z.exhibits.filter((x) => x === e || x.id !== z.exhibits.at(-1).id); game.z = z; game.refresh(); game.history = []; window.home = e.id })
await learn('move', 'Try it'); check(await p.evaluate(() => game.ex === home) && /can move out/.test(await p.locator('#dock .acts').textContent()), 'a full home offers to let someone move out'); await t.still(); await t.shot(`${size}-branch-move`)
const [who, was] = await p.evaluate(() => [game.z.exhibits.find((e) => e.id === home).animals.at(-1).name, game.z.exhibits.length]); await act('moveOut'); await t.still(); check((await p.locator('#dock .ctx').textContent()).includes(`A new home for ${who}`), `an outline is ready for ${who}`); await t.shot(`${size}-branch-outline`)
await act('confirmFence'); await t.wait(500); let now = await t.z(); const fresh = now.exhibits.at(-1)
check(now.exhibits.length === was + 1 && fresh.animals.length === 2 && fresh.animals[0].name === who, 'building it brings two animals along'); await t.wait(900); await t.shot(`${size}-branch-moved`)
await p.evaluate(() => game.setMode('idle')); await act('undo'); now = await t.z(); check(now.exhibits.length === was && now.exhibits.find((e) => e.animals.some((a) => a.name === who)), 'one undo takes both back')
// The same card waits in any empty home.
await p.evaluate(() => { const z = structuredClone(game.z), e = z.exhibits.find((x) => x.id !== home); e.species = null; e.animals = []; game.z = z; game.refresh(); game.select(e.id) }); await t.wait(200)
check(/Free/.test(await p.locator('.card.mover').first().textContent()), 'an empty home offers the same, for free'); await t.shot(`${size}-branch-picker`); await act('moveIn:' + await p.evaluate(() => home)); await t.wait(300); check((await t.z()).exhibits.some((e) => e.id !== undefined && e.animals.length === 2 && e.animals[0].name === who), 'and a tap moves them in')
// A letter home.
await p.evaluate(() => { game.z = { ...game.z, research: [...game.z.research, 'share'] }; game.refresh() })
await learn('pals', 'Good to know'); const knew = (await t.z()).pals; const kid = await p.evaluate(() => { const z = { ...structuredClone(game.z), unanswered: 99, mailed: false }; game.z = z; game.refresh(); game.select(home); return z.exhibits.find((e) => e.id === home).animals.findLast((a) => a.born).id })
await act('sheet:family'); await t.wait(400); await t.shot(`${size}-branch-family`); await act(`send:${kid}`); await t.wait(450); const pal = (await t.z()).pals.at(-1); check(pal && !knew.includes(pal) && await p.evaluate((id) => game.sheet === 'letter' && game.mail.species === id, pal), `a letter brings word of an animal from far away: ${pal}`); await t.shot(`${size}-branch-letter`)
await act(`welcome:${pal}`); await t.wait(200); check(await p.evaluate(() => game.mode === 'fence' && game.outline.size > 0 && !game.sheet), 'and one tap starts a home for it')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
