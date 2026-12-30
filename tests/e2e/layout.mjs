/** Checks reach, target sizes and fit for every dock state and panel on one phone size. */
import { readFileSync } from 'node:fs'
import { SHOTS, check, phone } from './lib.mjs'
const size = process.argv[3] ?? 'iphone', t = await phone(process.argv[2], size), { p } = t
const zoo = (n) => JSON.parse(readFileSync(`${SHOTS}zoos/${n}.json`))
await t.begin(); await t.open(zoo('s3d9'))
const measure = () => p.evaluate(() => {
  const out = { small: [], high: [], wide: [], clipped: [], tall: [] }, root = game.sheet === 'research' ? '.treebar' : game.sheet ? '#sheet' : '#dock'
  for (const b of document.querySelectorAll(`${root} button, ${root} input, #coach button`)) {
    const r = b.getBoundingClientRect(), id = b.dataset.act ?? 'input'
    if (!r.width || r.right < 0 || r.left > innerWidth) continue
    if (r.width < 43.5 || r.height < 43.5) out.small.push(`${id} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`)
    if (!game.sheet && !b.closest('#coach') && r.top < innerHeight * 0.64) out.high.push(`${id} at ${(r.top / innerHeight).toFixed(2)}`)
  }
  for (const e of document.querySelectorAll(`${root} p, ${root} b, ${root} h2, ${root} .price, #dock .tool > span, #dock .act > span`)) if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.clipped.push(e.textContent.slice(0, 30))
  // The top bar stays on one line and inside the screen.
  for (const e of document.querySelectorAll('#hud .stat, #hud .cog')) { const r = e.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth + 5 || e.scrollWidth > e.clientWidth + 1) out.wide.push(e.className) }
  for (const e of document.querySelectorAll('#hud .stat b')) if (e.getBoundingClientRect().height > 24) out.clipped.push(`top bar ${e.textContent}`)
  const s = document.querySelector(root).getBoundingClientRect(); if (s.top < 0 || s.left < 0 || s.right > innerWidth + 1 || document.querySelector(root).scrollWidth > innerWidth + 1) out.wide.push(root)
  // The dock stays slim: one row of tools, or two while choosing animals or drawing a new fence. What a home needs never slides under the drawer.
  if (!game.sheet) { const h = document.querySelector('#dock').getBoundingClientRect().height, most = document.querySelector('#dock .cards, #dock .sizes') ? 240 : 200; if (h > most) out.tall.push(`dock ${h.toFixed(0)}`) }
  const n = document.querySelector('.needs')?.getBoundingClientRect(), d = document.querySelector('#side .tab')?.getBoundingClientRect(); if (n && d?.width && n.right > d.left && n.top < d.bottom && n.bottom > d.top) out.wide.push('needs under the drawer')
  return out
})
const audit = async (name) => { const m = await measure(), bad = Object.entries(m).filter(([, v]) => v.length); check(!bad.length, `${size} ${name} ${bad.map(([k, v]) => `${k}: ${[...new Set(v)].join(', ')}`).join(' | ')}`) }
const enter = async (name, f) => { await p.evaluate(f); await t.still(); await t.wait(380); await audit(name); await t.shot(`${size}-${name}`) }
await enter('idle', () => {})
await enter('exhibit', () => game.select(game.z.exhibits.find((e) => e.species === 'dolphin').id))
await enter('fence', () => game.setMode('fence'))
await enter('edit', () => { game.select(game.z.exhibits[0].id); game.reshape() })
await enter('trim', () => game.setPen('trim'))
// Every tag shows the same number the rules count, at any zoom.
await p.evaluate(() => { game.setMode('idle'); game.viewAll(1) }); await t.still()
check(await p.evaluate(() => { const n = [...document.querySelectorAll('.badge b')].map((b) => +b.textContent); return n.length === game.d.list.length && n.reduce((a, b) => a + b, 0) === game.d.guests && [...document.querySelectorAll('.badge b')].every((b) => b.getBoundingClientRect().height > 11) }), `${size} every exhibit shows its guests from far away`)
await t.shot(`${size}-far`)
const apart = () => p.evaluate(() => { const r = [...document.querySelectorAll('.badge')].map((b) => b.getBoundingClientRect()); let n = 0; r.forEach((a, i) => r.slice(0, i).forEach((b) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6) n++ })); return [n, r.length] })
await enter('help', () => { game.select(0); const z = structuredClone(game.z); z.exhibits[1].species = null; z.exhibits[1].animals = []; game.z = z; game.refresh(); profile().tips = ['trait', 'baby', 'land', 'full', 'again', 'shape', 'share', 'friends', 'poster', 'toys', 'great', 'landscape']; render() })
await enter('tip', () => { profile().tips = []; render() })
await enter('path', () => game.setMode('path'))
const learned = () => { game.setMode('idle'); game.z = { ...game.z, coins: 2000, research: ['reeds', 'forest', 'deep', 'den', 'beach', 'ice', 'nest', 'share', 'pals', 'move', 'twins', 'plaza', 'lookout', 'lanterns', 'boardwalk', 'tunnel'] }; game.refresh() }
const crowd = () => { const z = structuredClone(game.z), e = z.exhibits.find((x) => x.animals.filter((a) => !a.baby).length > 2) ?? z.exhibits[0]; while (e.animals.length < 4) e.animals.push({ ...e.animals[0], id: z.nextId++, name: 'Christopher' }); for (const a of e.animals) { a.baby = 0; a.born = true; a.name = 'Christopher' } e.tiles = e.tiles.filter((t, i) => i < 9 || !(z.owner[t] = 0)); game.z = z; game.refresh(); return e.id }
await enter('path-learned', `(${learned})(); game.setMode('path')`)
await enter('plaza', () => game.makePlaza())
await enter('lanterns', () => { game.lanterns(); game.setMode('path') })
await enter('moving-out', `game.setMode('idle'); game.select((${crowd})())`)
await enter('family-learned', () => { game.sheet = 'family'; render() })
await enter('new-home', () => { game.sheet = null; render(); game.moveOut() })
await enter('letter', () => { game.setMode('idle'); game.mail = { type: 'letter', from: 'Christopher', kind: 'zebra', species: 'snowleopard' }; game.sheet = 'letter'; render() }); await p.evaluate(() => { game.sheet = null; render() })
await enter('species-kids', `game.setMode('idle'); { const z = structuredClone(game.z), id = (${crowd})(), e = game.z.exhibits.find((x) => x.id !== id); e.species = null; e.animals = []; game.refresh(); game.select(e.id) }`)
await enter('species', () => { game.setMode('idle'); const e = game.z.exhibits[0]; const z = structuredClone(game.z); const x = z.exhibits[0]; x.species = null; x.animals = []; game.z = z; game.select(e.id) })
for (const s of ['research', 'album', 'settings', 'zoos', 'records', 'stars', 'guests', 'help']) await enter(s, `game.sheet='${s}';render()`)
await p.evaluate(() => { game.sheet = null; render() })
await enter('why', () => { game.select(game.z.exhibits.find((e) => e.species === 'dolphin').id); game.sheet = 'why'; render() })
await p.evaluate(() => { game.sheet = null; render() })
await enter('family', () => { game.select(game.z.exhibits.find((e) => e.animals.length > 3).id); game.sheet = 'family'; render() })
// The longest pair of names shares a home, and is not happy yet.
await p.evaluate(() => { game.sheet = null; const z = structuredClone(game.z), e = z.exhibits.find((x) => x.tiles.length > 17), kin = (n) => Array.from({ length: n }, () => ({ id: z.nextId++, name: 'Christopher', baby: 0, trait: 'cuddler' })); z.research = ['reeds', 'forest', 'nest', 'share', 'move']; z.coins = 9999; z.plots[1] = 'bamboo'; e.species = 'redpanda'; e.animals = kin(3); delete e.friend; game.z = z; game.refresh(); game.select(window.den = e.id); game.inviting = true; render() })
await enter('invite', () => {})
// The guest count in the top bar takes half a second to settle.
await p.evaluate(() => { const z = structuredClone(game.z), e = z.exhibits.find((x) => x.id === den); e.friend = { species: 'snowleopard', animals: e.animals.slice(0, 2).map((a) => ({ ...a, id: z.nextId++ })), nest: 0 }; game.z = z; game.inviting = false; game.refresh() }); await t.wait(700)
await enter('shared', () => {})
await enter('shared-why', () => { game.sheet = 'why'; render() })
await enter('shared-family', () => { game.sheet = 'family'; render() })
await enter('shared-guests', () => { game.sheet = 'guests'; render() })
await enter('shared-fence', () => { game.sheet = null; render(); game.reshape() })
await enter('shared-album', () => { game.setMode('idle'); profile().album = ['zebra', 'capybara', 'tiger', 'hippo', 'flamingo']; ui.albumPick = 'capybara'; game.sheet = 'album'; render() })
// Toys for the longest pair of names, a full page of photos, one of them large, and the longest poster.
await enter('toys', () => { game.z = { ...game.z, research: [...game.z.research, 'toys', 'great', 'pals'], coins: 300 }; game.refresh(); game.select(den); game.sheet = 'toys'; render() })
await enter('family-extras', () => { game.sheet = 'family'; render() })
await enter('photos', () => { game.setMode('idle'); const c = document.createElement('canvas'); c.width = c.height = 60; const x = c.getContext('2d'); x.fillStyle = '#4a9'; x.fillRect(0, 0, 60, 60); const url = c.toDataURL('image/jpeg'); setPhotos(['baby', 'nap', 'nap', 'hug', 'hello', 'lights'].map((id, i) => ({ id, url, who: 'Christopher', species: 'snowleopard', zoo: 'Oak Hollow', season: 3, day: i + 9 }))); ui.albumTab = 'photos'; game.sheet = 'album'; render() })
await enter('regulars', () => { profile().regulars = { finch: 1, wren: 128, marlow: 12 }; ui.albumTab = 'regulars'; render() })
await enter('regulars-all', () => { profile().regulars = { finch: 1, wren: 2, marlow: 3, bell: 4, basil: 5, frost: 6, juniper: 7, hobbs: 8, dot: 128 }; render() })
await enter('photo', () => { game.picture = photos().at(-1); game.sheet = 'photo'; render() })
await t.open(zoo('end3')); await enter('season', () => {}); await enter('plot', () => { game.sheet = 'plot'; render() })
await enter('poster', () => { const z = structuredClone(game.z); z.phase = 'build'; z.season = 4; z.posters = ['rock', 'friends']; game.open(z, 0) })
await t.open(zoo('finale')); await enter('finale', () => { game.sheet = 'finale'; render() })
await enter('full', () => { game.finish(); game.z = { ...game.z, quiet: 0 }; game.refresh() })
// The report's button waits where Open gates was, so the thumb never moves.
const gate = await p.locator('#dock .open').boundingBox(); await t.act('open'); await p.waitForFunction(() => game.sheet === 'day'); await t.wait(500)
await audit('report in free play'); await t.shot(`${size}-report-free`); const next = await p.locator('#sheet .big.go').boundingBox(), y = gate.y + gate.height / 2
check(y > next.y && y < next.y + next.height, 'the next day starts under the same thumb'); await t.morning(); await t.still()
await t.open(zoo('s6d9')); await enter('late season', () => {}); { const [n, all] = await apart(); check(!n, `none of ${all} tags cover each other in a full zoo (${n})`) } await t.act('open'); await p.waitForFunction(() => game.sheet === 'day'); await t.wait(500); await audit('report'); await t.shot(`${size}-report`)
await t.morning(); await t.wait(350); await enter('researching', () => { game.z = { ...game.z, research: ['reeds', 'forest', 'plaza', 'nest'], coins: 100 }; ui.node = 'golden'; game.sheet = 'research'; render() })
// The longest cards, reopened alone and under a full report.
const long = () => { const z = structuredClone(game.z), e = z.exhibits[0], c = (id, reward, n) => ({ id, reward, n, ex: e.id, species: 'snowleopard', names: ['Christopher', 'Alexandria'], trait: 'shy' }); z.morning = [c('nest', 'baby', 0), c('snore', 'guests', 250)]; return z }
await enter('cards', `game.open((${long})(), 0)`)
await p.evaluate(`game.sheet = null; game.z = { ...(${long})(), morning: null }; game.refresh(); game.openGates(); game.skipDay()`); await p.waitForFunction(() => !game.running)
await enter('report with cards', `game.z = (${long})(); game.sheet = 'day'; render()`)
await t.act('pick:1'); await enter('today', () => {})
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()
