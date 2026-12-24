/**
 * Imitates an installed iPhone app on iOS 26: once as first shipped (see-through status bar, page 62pt too short) and
 * once as installed now (page starts below the status bar). Chromium cannot show the iOS blur itself, only our side of it.
 */
import { check, phone } from './lib.mjs'
const W = 402, H = 874, BAR = 62, HOME = 34
for (const [name, height, top] of [['old install', H - BAR, BAR], ['new install', H - BAR, 0]]) {
  const t = await phone(process.argv[2], 'iphone', { viewport: { width: W, height }, screen: { width: W, height: H } }), { p } = t
  const cdp = await t.ctx.newCDPSession(p)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom: HOME } })
  await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await p.reload(); await p.waitForFunction('window.game'); await p.evaluate(() => document.querySelector('[data-act=begin]').click()); await t.still()
  await p.evaluate(() => scrollTo(0, 60)); await t.wait(100); check(await p.evaluate(() => scrollY) === 0, `${name}: a stray scroll is undone`)
  const end = top ? H : H - BAR
  const m = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { screen: screen.height, dock: r('#dock').bottom, board: r('#board').bottom, open: r('.open').bottom, coins: r('.stat').top, w: r('#board').width, meta: !!document.querySelector('[name*=status-bar]'), edge: getComputedStyle(document.querySelector('#edge')).position, scroll: scrollY } })
  check(m.screen === H, `${name}: the imitation has the right screen`)
  check(m.dock === end && m.board === end, `${name}: dock and board reach the bottom (${m.dock}, ${m.board} of ${end})`)
  check(m.open < end - HOME + 14 && m.coins >= top, `${name}: buttons clear the home bar and coins clear the status bar`)
  check(!m.meta && m.edge === 'fixed', `${name}: nothing asks iOS for the blur`)
  // The real phone shows the whole page, so make the window that tall to look at it and touch it
  await p.setViewportSize({ width: W, height: end }); await t.still()
  await t.shot(`notch-${top ? 'old' : 'new'}`)
  await p.evaluate(() => { game.guide.finish(); render() }); await t.act('mode:fence'); check(await p.evaluate(() => game.mode === 'fence'), `${name}: buttons still answer`)
  await p.evaluate(() => { game.setMode('idle'); game.sheet = 'album'; render() }); await t.wait(500)
  check(await p.evaluate(() => document.querySelector('#sheet').getBoundingClientRect().bottom) === end, `${name}: panels reach the bottom`)
  await t.shot(`notch-${top ? 'old' : 'new'}-panel`)
  check(!t.errors.length, `${name}: no console errors ${t.errors.join('; ')}`)
  await t.browser.close()
}
