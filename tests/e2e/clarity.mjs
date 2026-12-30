/** The panels that explain stars and guests: every number adds up, and every tip does what it says. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const t = await phone(process.argv[2]), { p, act } = t, zoo = JSON.parse(readFileSync(`${SHOTS}zoos/s3d9.json`)), nums = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((b) => Number(b.textContent.replace('−', '-').replace(/[^\d.-]/g, ''))), sel)
zoo.morning = null; zoo.coins = 900
await t.begin(); await p.evaluate(() => { profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape'] }); await t.open(zoo)
// Stars, from the bar on top.
await p.locator('#hud .meter').tap(); await t.wait(400)
const parts = await nums('.ways > div > span b'), total = await p.evaluate(() => { const s = game.z.score; return Math.floor(s.crowd / 12) + s.care + s.family })
check(parts.length === 3 && parts.reduce((a, b) => a + b, 0) === total, `care, family and crowd add up to ${total} points`)
check((await p.locator('#sheet .lead').textContent()).startsWith(`${total} points`), 'and the panel says so')
await act('close'); await t.wait(400)
// Guests, from the number on top.
await p.locator('#hud .visitors').tap(); await t.wait(400)
const each = await nums('.rows > button > b'), all = await p.evaluate(() => game.d.guests)
check(each.reduce((a, b) => a + b, 0) === all, `${each.length} exhibits add up to ${all} guests`)
await act('close'); await t.wait(400)
// Take away what one exhibit needs, then follow the tips until it is happy again.
const id = await p.evaluate(() => { const i = game.d.list.filter((x) => x.guests === x.best && x.best > 10)[0]; game.select(i.id); const e = game.z.exhibits.find((x) => x.id === i.id); game.act({ type: 'paint', tiles: e.tiles, terrain: 2 }); return i.id }); await t.still()
const adds = async () => {
  await act('sheet:why'); await t.wait(450)
  const [best, ...rest] = await nums('.sum > div > b'), sum = rest.pop()
  check(best + rest.reduce((a, b) => a + (b || 0), 0) === sum && sum === await p.evaluate((i) => game.d.byId[i].guests, id), `why ${sum} guests: ${[best, ...rest].join(' ')}`)
}
await adds()
const before = await p.evaluate((i) => game.d.byId[i].guests, id), said = await nums('#sheet .big .gain'); await p.locator('#sheet .big').tap(); await t.wait(400)
check(await p.evaluate(() => !game.sheet && game.paint !== null), 'the button hands over the right paint')
await p.evaluate(() => { for (let n = 0; n < 12; n++) { if (game.paint === null) { const b = document.querySelector('#dock .paint.hint'); if (!b) return; game.setPaint(Number(b.dataset.act.split(':')[1])) } const k = game.paint; game.act({ type: 'paint', tiles: game.wanted(k), terrain: k }); game.paint = null; render() } })
const after = await p.evaluate((i) => game.d.byId[i].guests, id)
check(after - before === said[0], `it promised +${said[0]} guests, and ${after - before} more came`)
check(await p.locator('.pop.guests').count() > 0, 'which floats up over the exhibit')
await t.still(); await adds(); await act('close'); await t.wait(350)
// Cut the road: the game says who lost their visitors and leads there.
await p.evaluate(() => { game.setMode('idle'); const z = structuredClone(game.z); for (let i = 0; i < z.over.length; i++) if (z.over[i] && i !== 41 + 35 * 48 && i !== 41 + 34 * 48) if (Math.floor(i / 48) === 33) z.over[i] = 0; game.open(z, 0) }); await t.still()
const alert = await p.locator('.alert').first().textContent(); check(/cut off from the gate/.test(alert), `the alert reads "${alert.trim()}"`)
await p.locator('.alert').first().tap(); await t.still(); check(await p.evaluate(() => game.ex > 0 || game.mode === 'path'), 'and leads to it')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
