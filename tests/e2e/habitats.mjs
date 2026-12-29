/** Learning a habitat: a yellow home asks for it, one tap leads to Research, and the whole zoo changes at once. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const t = await phone(process.argv[2], process.argv[3] ?? 'iphone'), { p, act } = t, zoo = JSON.parse(readFileSync(`${SHOTS}zoos/s2d9.json`))
zoo.morning = null; zoo.coins = 700; zoo.research = zoo.research.filter((r) => !['reeds', 'beach', 'ice', 'deep', 'forest', 'den'].includes(r))
await t.begin(); await p.evaluate(() => { profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great'] }); await t.open(zoo)
const faces = () => p.evaluate(() => Object.fromEntries(game.d.list.map((i) => [i.id, i.face])))
const plain = await faces()
check(!Object.values(plain).includes('red') && Object.values(plain).includes('yellow'), `without habitats these homes are comfy at best: ${Object.values(plain).join(' ')}`)
await t.shot('habitats-0-before')
// The dolphins would love deep water, which grows out of reeds.
const id = await p.evaluate(() => game.z.exhibits.find((e) => e.species === 'dolphin').id)
await p.evaluate((i) => game.select(i), id); await t.still()
check(await p.locator('#dock .paint em.wish').count() === 1 && /would love deep water/.test(await p.locator('#dock .says').textContent()), 'an open home shows what it would love'); await t.shot('habitats-1-wish')
await p.locator('#dock .says').tap(); await t.wait(500)
check(await p.evaluate(() => game.sheet === 'research' && ui.node === 'deep'), 'and one tap leads to that habitat in Research'); await t.shot('habitats-2-locked')
for (const h of ['reeds', 'deep']) { await act(`node:${h}`); await t.wait(500); await act(`research:${h}`); await t.wait(500) }
check(await p.locator('.treebar .open').textContent() === 'See it grow', 'after learning, the button leads back to the zoo'); await t.shot('habitats-3-learned')
await p.locator('.treebar .open').tap(); for (const ms of [500, 500, 500]) { await t.wait(ms); await t.shot(`habitats-4-bloom-${ms * 0 + (await p.evaluate(() => game.board.blooms.size))}`) }
await p.waitForFunction(() => !game.board.blooms.size && document.querySelector('#toast, .toast')?.textContent.includes('happy now'), null, { timeout: 8000 }); await t.shot('habitats-5-after')
const bloomed = await faces(), better = Object.keys(plain).filter((k) => plain[k] === 'yellow' && bloomed[k] === 'green')
check(better.length > 1 && Object.keys(plain).every((k) => plain[k] !== 'green' || bloomed[k] === 'green'), `${better.length} homes turned green at once`)
check(await p.evaluate(() => !game.sheet && game.mode === 'idle'), 'with the whole zoo in view')
// From now on the paint button carries the habitat, and the light leads to the right spots.
await p.evaluate((i) => { const e = game.z.exhibits.find((x) => x.id === i); game.select(i); game.act({ type: 'paint', tiles: e.tiles, terrain: 0 }) }, id); await t.still()
check((await p.evaluate((i) => game.d.byId[i].face, id)) === 'red', 'without water, dolphins miss something'); await t.shot('habitats-6-red')
check(/deep/i.test(await p.locator('#dock [data-act="paint:3"]').textContent()), 'the water button now says Deep')
for (let n = 0; n < 5 && await p.locator('#dock .paint.hint').count(); n++) {
  await p.locator('#dock .paint.hint').tap(); if (!n) await t.shot('habitats-7-glow')
  await t.stroke(await p.evaluate(() => game.wanted(game.paint))); await t.wait(80); if (await p.evaluate(() => game.paint !== null)) await act(`paint:${await p.evaluate(() => game.paint)}`)
}
check((await p.evaluate((i) => game.d.byId[i].face, id)) === 'green', 'following the light makes them happy again'); await t.wait(500); await t.shot('habitats-8-happy')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
