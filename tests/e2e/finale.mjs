/** Plays the last week of a full six-plot zoo, through the finale and into free play. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const t = await phone(process.argv[2]), { p, act } = t
await t.begin()
await t.open(JSON.parse(readFileSync(`${SHOTS}zoos/s6d9.json`)))
const cost = await p.evaluate(() => { let n = 0, sum = 0; const s = game.stage, f = s.frame; for (; n < 120; n++) { const a = performance.now(); f(0.016, a); game.over.place(); sum += performance.now() - a } return sum / n })
check(cost < 4, `a full zoo needs ${cost.toFixed(2)} ms of game work per frame, ${await p.evaluate(() => game.stage.renderer.info.render.calls)} draw calls`)
// Everyone walks in, watches, and has gone home again by night.
const crowd = await p.evaluate(() => { game.life.open(game.z, game.d); const s = game.stage; for (let n = 0; n < 60; n++) s.frame(0.05, performance.now()); let sum = 0; for (let n = 0; n < 120; n++) { const a = performance.now(); s.frame(0.016, a); sum += performance.now() - a } s.renderer.render(s.scene, s.camera); return [sum / 120, s.renderer.info.render.calls, game.life.guests.length] })
check(crowd[0] < 5 && crowd[1] < 130 && crowd[2] > 60, `with ${crowd[2]} guests watching: ${crowd[0].toFixed(2)} ms, ${crowd[1]} draw calls`)
const home = await p.evaluate(() => { const secs = game.life.close(); for (let n = 0; n < secs / 0.05 + 6; n++) game.stage.frame(0.05, performance.now()); return [secs, game.life.guests.length] })
check(home[0] < 2.2 && !home[1], `they are all home ${home[0].toFixed(1)} seconds after closing (${home[1]} left)`)
// Three common kinds of color blindness, for review by eye.
const cdp = await t.ctx.newCDPSession(p)
for (const type of ['deuteranopia', 'protanopia', 'achromatopsia']) { await cdp.send('Emulation.setEmulatedVisionDeficiency', { type }); await t.shot(`vision-${type}`) }
await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'none' })
for (let d = 9; d <= 15; d++) { await t.day() }
check((await t.z()).phase === 'finale', 'season 6 leads to the finale')
await t.wait(400); await act('sheet:finale'); await t.wait(400); await act('finish'); await t.still()
check((await t.z()).phase === 'sandbox', 'the zoo becomes free play')
await t.day()
check((await t.z()).day === 16, 'days keep going')
check(await p.evaluate(() => profile().bestZoo?.total > 0), 'the final zoo is recorded')
await act('sheet:settings'); await t.wait(350); await act('sheet:zoos'); await t.wait(200); await act('new:1'); await t.still()
check((await t.z()).season === 1 && (await p.evaluate(() => profile().zoos.filter(Boolean).length)) === 2, 'a second zoo starts beside the first')
await act('sheet:settings'); await t.wait(350); await act('sheet:zoos'); await t.wait(200); await act('load:0'); await t.still()
check((await t.z()).phase === 'sandbox', 'and the first is still there')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
