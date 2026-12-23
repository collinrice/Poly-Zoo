/** Plays the last week of a full six-plot zoo, through the finale and into free play. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const t = await phone(process.argv[2]), { p, act } = t
await t.begin()
await t.open(JSON.parse(readFileSync(`${SHOTS}zoos/s6d9.json`)))
const cost = await p.evaluate(() => { let n = 0, sum = 0; const s = game.stage, f = s.frame; for (; n < 120; n++) { const a = performance.now(); f(0.016, a); game.over.place(); sum += performance.now() - a } return sum / n })
check(cost < 4, `a full zoo needs ${cost.toFixed(2)} ms of game work per frame, ${await p.evaluate(() => game.stage.renderer.info.render.calls)} draw calls`)
// Three common kinds of color blindness, for review by eye.
const cdp = await t.ctx.newCDPSession(p)
for (const type of ['deuteranopia', 'protanopia', 'achromatopsia']) { await cdp.send('Emulation.setEmulatedVisionDeficiency', { type }); await t.shot(`vision-${type}`) }
await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'none' })
for (let d = 9; d <= 15; d++) { await act('open'); await t.wait(60); await act('open'); await p.waitForFunction(() => !game.running) }
check((await t.z()).phase === 'finale', 'season 6 leads to the finale')
await t.wait(400); await act('sheet:finale'); await t.wait(400); await act('finish'); await t.still()
check((await t.z()).phase === 'sandbox', 'the zoo becomes free play')
await act('open'); await t.wait(60); await act('open'); await p.waitForFunction(() => !game.running)
check((await t.z()).day === 16, 'days keep going')
check(await p.evaluate(() => profile().bestZoo?.total > 0), 'the final zoo is recorded')
await act('sheet:settings'); await t.wait(350); await act('sheet:zoos'); await t.wait(200); await act('new:1'); await t.still()
check((await t.z()).season === 1 && (await p.evaluate(() => profile().zoos.filter(Boolean).length)) === 2, 'a second zoo starts beside the first')
await act('sheet:settings'); await t.wait(350); await act('sheet:zoos'); await t.wait(200); await act('load:0'); await t.still()
check((await t.z()).phase === 'sandbox', 'and the first is still there')
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
