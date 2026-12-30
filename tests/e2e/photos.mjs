/** Photos, by thumb: a moment comes up during the day, one tap takes it, and the album keeps it. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', t = await phone(process.argv[2], size), { p, act } = t, zoo = JSON.parse(readFileSync(`${SHOTS}zoos/s3d9.json`))
zoo.morning = zoo.today = null; zoo.wish = null; zoo.photos = []; zoo.lanterns = false
const start = async (z) => { await t.open(z); await p.evaluate(() => { game.sheet = null; game.quiet = 9; render() }) }
/** Waits for the camera and stops the clock of the day, so that a slow computer has time to look around. */
const moment = () => p.waitForFunction(() => { if (game.shot?.step !== 'ready') return false; game.hold(); return true }, null, { timeout: 15000 })
const goOn = () => p.evaluate(() => game.resume())
const report = () => p.waitForFunction(() => game.sheet === 'day' && !game.running, null, { timeout: 20000 })
/** A tap goes where the camera is right now, and does not wait for it to stop bobbing. */
const tapAt = async (f) => { await goOn(); const [x, y] = await p.evaluate(f); await p.touchscreen.tap(x, y) }
const button = () => { const r = document.querySelector('.snap').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height] }
await t.begin(); await p.evaluate(() => { profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'why', 'love', 'share', 'friends', 'poster', 'toys', 'great', 'landscape']; setPhotos([]) })

// The first one, taken on the board itself.
await start(zoo); const purse = zoo.coins; await act('open'); await moment(); await t.wait(350)
const b = await p.evaluate(button); check(b[1] > (await p.evaluate(() => innerHeight)) * 0.64 && b[2] >= 44 && b[3] >= 44, 'the camera has a button under the thumb')
const clear = await p.evaluate(() => { const a = document.querySelector('#toast').getBoundingClientRect(), c = document.querySelector('.lens span').getBoundingClientRect(); return [Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top)), c.left >= 0 && c.right <= innerWidth] })
check(clear[0] < 60 && clear[1], 'and a bubble over the animal, which the hint does not cover'); await t.shot(`${size}-photo-lens`)
// On a slow computer the picture may be finished before the next look.
await tapAt(() => game.over.cameraPoint()); const step = await p.evaluate(() => `${game.shot?.step} ${game.sheet} ${game.running}`); check(/^(still|card)/.test(step), `one tap on it takes the picture (${step})`)
await act('open').catch(() => {}); check(await p.evaluate(() => game.running && !!game.shot), 'nothing skips the day while someone is posing')
await p.waitForFunction(() => game.sheet === 'photo', null, { timeout: 9000 }); await t.wait(900); await t.shot(`${size}-photo-print`)
const first = await t.z(), paid = await p.evaluate(() => game.photoCoins)
check(first.photos.length === 1 && paid >= 10 && (await p.locator('#sheet').innerText()).includes(String(paid)), `the first of its kind pays ${paid} coins`)
// The picture has plenty in it, and an animal near the middle rather than bare ground.
const look = await p.evaluate(async () => { const im = new Image(); im.src = photos().at(-1).url; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(`${d[i] >> 5}.${d[i + 1] >> 5}.${d[i + 2] >> 5}`); return [im.width, im.height, seen.size, photos().at(-1).url.length] })
check(look[0] === look[1] && look[0] >= 400 && look[2] > 12 && look[3] < 200000, `a square picture, ${look[0]} pixels wide with ${look[2]} colors, ${Math.round(look[3] / 1024)} KB`)
const back = await p.locator('#sheet .big.go').boundingBox(); check(back.y > (await p.evaluate(() => innerHeight)) * 0.64, 'the way back is under the thumb')
await act('close'); await report(); const night = await t.z()
check(night.coins === first.coins && await p.evaluate(() => game.report.coins) >= paid, 'the day goes on where it stopped, and the report counts the money'); check(!(await p.evaluate(() => document.body.classList.contains('framing'))), 'and the frame is gone'); await t.morning()

// It is in the album, and can be shared from there.
await act('sheet:album'); await t.wait(350); await act('albumTab:photos'); await t.wait(200)
check(await p.locator('.photos .print:not(.none)').count() === 1 && await p.locator('.photos .none').count() === 17, 'the album has its picture, and hints for the other 17'); await t.shot(`${size}-photo-album`)
await p.locator('.photos .print:not(.none)').tap(); await t.wait(400); check(await p.locator('[data-act=sharePhoto]').count() === 1 && !(await p.locator('.polaroid.new').count()), 'a tap opens it large'); await t.shot(`${size}-photo-large`)
const file = p.waitForEvent('download', { timeout: 5000 }).catch(() => null); await p.evaluate(() => { navigator.canShare = undefined }); await act('sharePhoto'); check(/\.jpg$/.test((await file)?.suggestedFilename() ?? ''), 'and it can be sent to someone')
await act('close'); await t.wait(200); check(await p.evaluate(() => game.sheet === 'album'), 'closing it leads back to the album'); await act('close')

// The same moment again is another picture, but no more money. Whoever skips it loses nothing.
const again = await t.z(), id = first.photos[0]
await p.evaluate((k) => { const url = photos()[0].url, base = photos()[0], ids = ['baby', 'nap', 'hug', 'flip', 'tumble', 'laps', 'shy', 'hello', 'splash', 'gold', 'pals', 'herd', 'ball', 'slide', 'falls', 'tunnel', 'lights', 'secret']; setPhotos([...ids.flatMap((i) => (i === k ? [1, 2, 3] : [1]).map((day) => ({ ...base, id: i, url, day }))), base]) }, id)
await start({ ...again, morning: null, today: null, photos: ['baby', 'nap', 'hug', 'flip', 'tumble', 'laps', 'shy', 'hello', 'splash', 'gold', 'pals', 'herd', 'ball', 'slide', 'falls', 'tunnel', 'lights', 'secret'] })
await act('open'); await moment(); await tapAt(button); await p.waitForFunction(() => game.sheet === 'photo', null, { timeout: 9000 })
check(await p.evaluate(() => game.photoCoins === 0) && !(await p.locator('#sheet .note.big').count()), 'a moment that was paid for once is only for the album'); await act('close'); await report()
check(await p.evaluate(() => { const n = {}; for (const x of photos()) n[x.id] = (n[x.id] ?? 0) + 1; return Math.max(...Object.values(n)) <= 4 }), 'which keeps the last four of each'); await t.morning()
const count = await p.evaluate(() => photos().length); await p.evaluate(() => { game.sheet = null; game.quiet = 9; render() }); await act('open'); await moment(); await goOn(); await act('open'); await report()
check(await p.evaluate(() => photos().length) === count && await p.evaluate(() => !game.shot && document.querySelector('.lens').hidden), 'skipping it costs nothing, and the camera goes away'); await t.morning()

// A lantern night has its moment after dark.
await p.evaluate(() => setPhotos(photos().filter((x) => x.id !== 'lights'))); const dark = await t.z(); await start({ ...dark, morning: null, today: null, lanterns: true, photos: [], phase: 'build' })
await act('open'); await moment(); check(await p.evaluate(() => game.shot.m.id === 'lights' && game.evening), 'lanterns are photographed in the evening')
await tapAt(button); await p.waitForFunction(() => game.sheet === 'photo', null, { timeout: 9000 }); await t.wait(500); await t.shot(`${size}-photo-lights`); await act('close'); await report(); await t.morning()

// Closing the game loses nothing, and a backup brings the pictures along.
const kept = await p.evaluate(async () => { await saved(); return photos().length }); await p.reload(); await p.waitForFunction('window.game'); await p.waitForFunction((n) => photos().length === n, kept, { timeout: 5000 }); check(true, `all ${kept} pictures are still there after closing the game`)
await p.evaluate(() => { game.sheet = null; render(); game.sheet = 'settings'; render() }); await t.wait(400); const saving = p.waitForEvent('download'); await act('backup'); const path = await (await saving).path()
await p.evaluate(async () => { setPhotos([]); await saved() }); await p.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: readFileSync(path) }); await act('yes'); await t.wait(200)
check(await p.evaluate(() => photos().length) === kept, 'a backup brings them back')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
