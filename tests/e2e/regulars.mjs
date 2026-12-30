/** A regular comes for a visit: the film goes along with them, the report tells about it, and the album remembers. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', t = await phone(process.argv[2], size), { p, act } = t, zoo = JSON.parse(readFileSync(`${SHOTS}zoos/s1d9.json`))
zoo.morning = zoo.today = null
const start = async (z, known) => { await t.open(z); await p.evaluate((k) => { game.sheet = null; game.occasion = () => null; profile().regulars = k; render() }, known); await t.still() }
const report = () => p.waitForFunction(() => game.sheet === 'day' && !game.running, null, { timeout: 25000 })
const tag = () => p.evaluate(() => { const e = document.querySelector('.name-tag'); return e.hidden ? '' : e.textContent })
await t.begin(); await p.evaluate(() => { game.guide.finish(); profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape'] })

// The first visit, with a name tag that no number ever covers.
await start(zoo, {}); const purse = zoo.coins
await p.evaluate(() => { window.clash = 0; window.seen = 0; const f = game.stage.moved; game.stage.moved = () => { f(); const e = document.querySelector('.name-tag'); if (e.hidden) return; seen++; if (game.over.pops.length && !e.classList.contains('low')) { const a = e.getBoundingClientRect(); for (const s of document.querySelectorAll('.pop span')) { const b = s.getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 8 && +getComputedStyle(s).opacity > 0.3) clash++ } } } })
await act('open'); await p.waitForFunction(() => !document.querySelector('.name-tag').hidden, null, { timeout: 15000 })
const name = await tag(); check(name === 'Professor Finch', `the camera goes along with ${name}`); await t.wait(400); await t.shot(`${size}-regular-walk`)
await report(); await t.wait(400); const first = await t.z()
check((await p.locator('.stories').innerText()).includes('Professor Finch loves your zebras') && await p.locator('.stories img').evaluateAll((l) => l.every((i) => i.src.startsWith('data:'))), 'the report introduces them, with a portrait'); await t.shot(`${size}-regular-report`)
check(await p.evaluate(() => seen > 5 && !clash), 'no number covers the name on the way'); check(!(await tag()), 'the name tag goes home with them')
check(first.coins - purse === await p.evaluate(() => game.report.coins) && await p.evaluate(() => game.report.guests === game.z.lastGuests), 'they bring a story, and neither extra guests nor coins'); await t.morning()

// The album knows them from now on.
await act('sheet:album'); await t.wait(350); await act('albumTab:regulars'); await t.wait(200)
check(await p.locator('.regulars div:not(.none)').count() === 1 && await p.locator('.regulars .none').count() === 8 && /1 visit/.test(await p.locator('.regulars').innerText()), 'the album has a page with them, and shadows for the other 8'); await t.shot(`${size}-regular-album`); await act('close')

// Skipping the day costs nothing: the visit counts, and nothing is left behind.
await start(zoo, {}); await act('open'); await p.waitForTimeout(60); await act('open'); await report()
check(await p.evaluate(() => profile().regulars.finch === 1) && !(await tag()), 'a skipped day counts as a visit too'); await t.morning()
await p.evaluate(() => saved()); await p.reload(); await p.waitForFunction('window.game'); check(await p.evaluate(() => profile().regulars.finch === 1), 'and it is still there after closing the game')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`); await t.browser.close()
