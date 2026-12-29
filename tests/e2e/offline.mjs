/** Saves survive a reload, and the installed game runs with no network. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const t = await phone(process.argv[2]), { p } = t
await t.begin()
await t.open(JSON.parse(readFileSync(`${SHOTS}zoos/s2d9.json`)))
await t.act('open'); await t.wait(200)
// Close mid-animation: the day must already be saved.
await p.evaluate(() => saved()); let z = await t.z()
await p.evaluate(() => navigator.serviceWorker.ready.then((r) => new Promise((ok) => (r.active.state === 'activated' ? ok() : r.active.addEventListener('statechange', ok)))))
await p.reload(); await p.waitForFunction('window.game')
check(JSON.stringify(await t.z()) === JSON.stringify(z), 'a day in progress survives closing the game')
await t.ctx.setOffline(true)
await p.reload(); await p.waitForFunction('window.game')
check(JSON.stringify(await t.z()) === JSON.stringify(z), 'the game loads offline with the same zoo')
check(await p.evaluate(() => document.fonts.check('700 20px "Fredoka Variable"')), 'its font works offline')
// The report is gone after closing the game, but cards that were dealt still wait.
if (z.morning) { await t.wait(700); await t.morning(); await t.still(); z = await t.z() }
await t.act('open'); await t.morning(); check((await t.z()).day === z.day + 1, 'and plays on')
// Backup round trip, and rejection of a bad file.
const backup = await p.evaluate(() => JSON.stringify(profile()))
await p.evaluate(() => { game.sheet = 'settings'; render() })
await p.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"v":1,"zoos":[{}]}') })
await p.waitForFunction(() => document.querySelector('#sheet').innerText.includes('not a Poly Zoo backup')); check(true, 'a broken backup is refused')
await p.evaluate(() => game.start(0)); await p.evaluate(() => { game.sheet = 'settings'; render() })
await p.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(backup) })
await t.act('yes'); await t.wait(200); check((await t.z()).day === z.day + 1 && (await t.z()).name === z.name, 'a good backup restores the zoo')
await p.evaluate(() => { game.sheet = 'settings'; render() }); await t.wait(350)
await p.locator('[data-zoo]').fill('<b>Our "Zoo"</b>'); await p.locator('[data-zoo]').press('Enter'); await t.wait(100)
check((await t.z()).name === '<b>Our "Zoo"</b>' && !(await p.locator('#sheet .zooname b').count()), 'names are stored as typed and shown safely')
// A zoo from the version before this one comes along, with the new names for its upgrades.
await p.evaluate(async () => { const { nests, pals, unanswered, mailed, lanterns, ...z } = structuredClone(game.z); z.v = 6; z.research = ['reeds', 'snacks', 'nests']; profile().zoos[0] = z; game.guide.finish(); await saved() }); const kept = (await t.z()).name
await p.reload(); await p.waitForFunction('window.game'); await t.wait(500)
check(await p.evaluate((n) => { const z = profile().zoos[0]; return z?.v === 7 && z.name === n && z.research.join() === 'reeds,plaza,nest' }, kept), 'a zoo from the last version opens with the nearest new upgrades')
// A zoo from before habitats cannot be opened. The player is told, and keeps the album and the records.
await p.evaluate(async () => { profile().album = ['zebra', 'dolphin']; profile().bestSeason[0] = { total: 90, stars: 3, zoo: 'Oak Hollow' }; const z = structuredClone(game.z); z.v = 5; profile().zoos[0] = z; profile().zoos[1] = null; game.sheet = 'settings'; game.guide.finish(); await saved() })
await p.reload(); await p.waitForFunction('window.game'); await t.wait(500)
check(/bigger/.test(await p.locator('#sheet').innerText()) && await p.evaluate(() => profile().zoos.every((z) => !z) && profile().album.length === 2 && profile().bestSeason[0].total === 90 && !profile().guideDone), 'an old zoo starts over, the album and records stay'); await t.shot('started-over')
await t.act('begin'); await t.still(); check((await t.z()).v === 7 && await p.evaluate(() => game.guide.on), 'and a fresh zoo opens with the guide')
check(!t.errors.filter((e) => !/ERR_INTERNET|Failed to fetch|net::/.test(e)).length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
