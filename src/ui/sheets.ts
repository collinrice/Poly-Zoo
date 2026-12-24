/** Panels that slide up from the bottom. */
import { BAL } from '../data/balance.ts'
import { BIOMES } from '../data/biomes.ts'
import { GAME_NAME } from '../config.ts'
import { RESEARCH, RESEARCH_BY_ID, type ArmId, type ResearchNode } from '../data/research.ts'
import { SECRET_HINTS, SPECIES, SPECIES_BY_ID } from '../data/species.ts'
import { cap, esc, type Game, type SheetId } from '../game.ts'
import { thumb } from '../render/thumbs.ts'
import { profile, zooStars, zooTotal } from '../save/store.ts'
import { available, canResearch, crowdPoints, sendPrice, starTargets } from '../sim/reduce.ts'
import type { Zoo } from '../sim/types.ts'
import { price } from './dock.ts'
import { icon, needIcon, stars } from './icons.ts'

export const ui = { node: 'keepers', albumPick: '', confirm: '', message: '', titleBack: false }

const head = (title: string, close = true) => `<header><h2>${title}</h2>${close ? `<button class="x" data-act="close" aria-label="Close">${icon('close')}</button>` : ''}</header>`

/* ---------- research ---------- */
const ANGLE = { care: -90, family: 150, crowd: 30 }
/** Distance from the hub: first upgrades, then their three choices, then the finale. */
const REACH = [56, 110, 161]
function research(g: Game): string {
  const z = g.z, cx = 180, cy = 150, h = 332
  const ring = (n: ResearchNode): number => (n.from ? ring(RESEARCH_BY_ID[n.from]) + 1 : 0)
  const spot = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] }
  const at = (n: ResearchNode) => spot(ANGLE[n.arm] + n.side * (ring(n) > 1 ? 53 : 40), REACH[ring(n)])
  const rings = REACH.map((r) => `<circle cx="${cx}" cy="${cy}" r="${r}" class="ring"/>`).join('')
  const lines = RESEARCH.map((n) => { const [a, b] = n.from ? at(RESEARCH_BY_ID[n.from]) : [cx, cy], [c, d] = at(n), s = canResearch(z, n.id); return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${n.arm} ${s === 'owned' ? 'own' : s}"/>` }).join('')
  const nodes = RESEARCH.map((n) => {
    const [x, y] = at(n), s = canResearch(z, n.id)
    return `<button class="node ${n.arm} ${s} ${ui.node === n.id ? 'on' : ''}" style="left:${(x / 360) * 100}%;top:${(y / h) * 100}%" data-act="node:${n.id}" aria-label="${n.name}">${icon(n.icon)}${s === 'owned' ? `<i>${icon('check')}</i>` : s === 'ready' ? `<u class="${n.cost > z.coins ? '' : 'can'}">${n.cost}</u>` : ''}</button>`
  }).join('')
  const n = RESEARCH_BY_ID[ui.node], s = canResearch(z, n.id)
  const label = (arm: ArmId, deg: number, r: number) => { const [x, y] = spot(deg, r); return `<span class="arm ${arm}" style="left:${(x / 360) * 100}%;top:${(y / h) * 100}%">${cap(arm)}</span>` }
  return `${head('Research')}<div class="tree" style="aspect-ratio:360/${h}"><svg viewBox="0 0 360 ${h}">${rings}${lines}</svg>
    <span class="hub" style="left:50%;top:${(cy / h) * 100}%">${icon('paw')}</span>${nodes}
    ${label('care', -111, 152)}${label('family', 130, 152)}${label('crowd', 12, 152)}</div>
    <div class="info ${n.arm}"><div><b>${n.name}</b><p>${n.text}</p>${s === 'locked' ? `<p class="after">${icon('lock')}Opens after ${RESEARCH_BY_ID[n.from!].name}</p>` : ''}</div>
    ${s === 'owned' ? `<span class="own">${icon('check')}Yours</span>` : `<button class="buy ${s === 'locked' || n.cost > z.coins ? 'off' : ''}" data-act="research:${n.id}">${price(n.cost, z)}</button>`}</div>`
}

/* ---------- the day in one card ---------- */
function day(g: Game): string {
  const r = g.report
  if (!r) return ''
  const tile = (art: string, n: string, name: string, small: string, tone = '') => `<div>${art}<b>${n}</b><span>${name}</span><small class="${tone}">${small}</small></div>`
  const trend = r.extra ? `${r.extra} by luck` : r.more === null ? 'your first!' : r.more > 0 ? `${r.more} more` : r.more < 0 ? `${-r.more} fewer` : 'same as before'
  const pips = r.sandbox ? '' : `<div class="pips" role="img" aria-label="Day ${r.day} of ${BAL.daysPerSeason}">${Array.from({ length: BAL.daysPerSeason }, (_, i) => `<i class="${i + 1 < r.day ? 'past' : i + 1 === r.day ? 'now' : ''}"></i>`).join('')}</div>`
  return `<div class="ribbon">${icon('sun')}Day ${r.day} done</div>${pips}
    <div class="tiles">${tile(`<img src="${thumb('guests')}" alt="">`, String(r.guests), r.guests === 1 ? 'guest' : 'guests', trend, r.extra ? 'up' : r.more ? (r.more > 0 ? 'up' : 'down') : '')}
      ${tile(icon('coin'), `+${r.coins}`, 'coins', `${r.purse} in all`)}
      ${r.sandbox ? '' : tile(icon('star'), `+${r.points}`, r.points === 1 ? 'point' : 'points', r.toStar ? `${r.toStar} to next star` : 'every star!')}</div>
    <div class="stories">${r.stories.map((s) => `<div class="${s.tone}">${s.species ? `<img src="${thumb(s.species)}" alt="">` : icon(s.icon!)}<p><b>${esc(s.title)}</b><small>${esc(s.text)}</small></p></div>`).join('')}</div>
    <button class="big go full" data-act="close">${icon('sun')}<span>${r.day === BAL.daysPerSeason - 1 && !r.sandbox ? 'Start the final day' : `Start day ${r.day + 1}`}</span></button>`
}

/* ---------- album ---------- */
function album(g: Game): string {
  const groups = [...Object.values(BIOMES).map((b) => ({ id: b.id as string, name: b.name })), { id: 'secret', name: 'Secret' }]
  const has = (id: string) => profile.album.includes(id)
  const p = SPECIES_BY_ID[ui.albumPick]
  const card = p ? `<div class="info album-info"><img src="${thumb(p.id)}" class="${has(p.id) ? '' : 'shade'}" alt=""><div><b>${has(p.id) ? p.name : p.biome === 'secret' ? '???' : p.name}</b>
      <p>${has(p.id) ? p.fact : p.biome === 'secret' ? SECRET_HINTS[p.id] : available(g.z, p) ? 'Ready to welcome to your zoo.' : `Lives in the ${BIOMES[p.biome as 'home'].name}.`}</p>
      ${p.biome !== 'secret' || has(p.id) ? `<span class="wants">${Object.entries(p.needs).map(([t, n]) => `<i>${needIcon(Number(t))}${n}</i>`).join('')}<i>${icon('paw')}${p.herd}</i><i>${icon('space')}${p.space} each</i></span>` : ''}</div></div>` : `<div class="info"><p>Tap an animal to learn about it.</p></div>`
  return `${head(`Album <small>${profile.album.length}/${SPECIES.length}</small>`)}<div class="scroll album">${groups.map((b) => `<section><h3>${b.name}</h3><div>${SPECIES.filter((s) => s.biome === b.id).map((s) => `<button class="cell ${ui.albumPick === s.id ? 'on' : ''}" data-act="albumPick:${s.id}" aria-label="${has(s.id) ? s.name : 'Undiscovered'}"><img src="${thumb(s.id)}" class="${has(s.id) ? '' : 'shade'}" alt=""></button>`).join('')}</div></section>`).join('')}</div>${card}`
}

/* ---------- family ---------- */
function family(g: Game): string {
  const e = g.z.exhibits.find((x) => x.id === g.ex)
  if (!e?.species) return head('Family')
  const s = SPECIES_BY_ID[e.species], pay = sendPrice(s.id), i = g.d.byId[e.id]
  const next = i.canBreed ? (e.nest > 1 ? 'A baby could come any day now' : 'Settling in. Babies come after a few days') : i.full ? 'Full house. More room brings more babies' : i.face === 'green' ? 'Two adults are needed for babies' : 'Finish their home to welcome babies'
  return `${head(`${s.name} family`)}<div class="nest">${icon('baby')}<p>${next}</p></div><div class="scroll list">${e.animals.map((a) => `<div class="who"><img src="${thumb(s.id)}" class="${a.baby ? 'small' : ''}" alt="">
    <label><input value="${esc(a.name)}" maxlength="14" data-name="${a.id}" aria-label="Name" autocomplete="off" autocapitalize="words" enterkeyhint="done">${icon('pencil')}</label>
    ${a.baby ? `<span class="tag">${icon('heart')}${a.baby}d</span>` : ''}<button class="send" data-act="send:${a.id}" aria-label="Send ${esc(a.name)} to a partner zoo">${icon('send')}<span class="price">+${pay}${icon('coin')}</span></button></div>`).join('')}</div><p class="note">The truck takes an animal to a partner zoo.</p>`
}

/* ---------- season end ---------- */
const bars = (score: Zoo['score']) => {
  const rows = [['care', 'faceGreen', 'Care', score.care], ['family', 'heart', 'Family', score.family], ['crowd', 'guest', 'Crowd', crowdPoints(score)]] as const
  const max = Math.max(1, ...rows.map((r) => r[3]))
  return `<div class="bars">${rows.map(([c, ic, name, n], i) => `<div>${icon(ic)}<span>${name}</span><div class="bar"><i class="${c}" style="width:${(n / max) * 100}%;animation-delay:${0.15 + i * 0.25}s"></i></div><b>${n}</b></div>`).join('')}</div>`
}
function season(g: Game): string {
  const r = g.z.results[g.z.results.length - 1], t = starTargets(r.season), more = t.find((x) => x > r.total), best = profile.bestSeason[r.season - 1]
  const finale = g.z.phase === 'finale'
  return `<div class="ribbon">Season ${r.season}</div>${stars(r.stars, 'huge')}<div class="score">${r.total}${g.lastBest ? '<em>New best!</em>' : ''}</div>${bars(r.score)}
    <p class="note">${more ? `${more - r.total} more for the next star` : 'Every star earned!'}${best && !g.lastBest && best.total > r.total ? ` · Best ${best.total}` : ''}</p>
    <button class="big go full" data-act="${finale ? 'sheet:finale' : 'sheet:plot'}">${icon(finale ? 'trophy' : 'gate')}<span>${finale ? 'Grand finale' : 'Choose new land'}</span></button>`
}
function plot(g: Game): string {
  return `${head('Choose your new land', false)}<div class="offers">${g.z.offer.map((id) => { const b = BIOMES[id as 'home']; return `<button class="offer b-${id}" data-act="plot:${id}"><b>${b.name}</b><small>${b.blurb}</small><div>${SPECIES.filter((s) => s.biome === id).map((s) => `<img src="${thumb(s.id)}" alt="${s.name}">`).join('')}</div><p>${SPECIES.filter((s) => s.biome === id).map((s) => s.name).join(', ')}</p></button>` }).join('')}</div><p class="note">Prices rise as your zoo grows. So do the crowds.</p>`
}
function finale(g: Game): string {
  const z = g.z, st = zooStars(z), avg = Math.round(st / BAL.seasons), kinds = [...new Set(z.exhibits.filter((e) => e.animals.length).map((e) => e.species!))]
  const animals = z.exhibits.reduce((n, e) => n + e.animals.length, 0)
  const title = st >= 27 ? 'A world-famous zoo' : st >= 21 ? 'A beloved zoo' : st >= 14 ? 'A charming zoo' : 'A little zoo with heart'
  return `<div class="ribbon">Grand finale</div><h2 class="fin">${esc(z.name)}</h2><p class="note big">${title}</p>${stars(avg, 'huge')}
    <div class="parade"><div>${[...kinds, ...kinds].map((k, i) => `<img src="${thumb(k)}" style="animation-delay:${-i * 0.13}s" alt="">`).join('')}</div></div>
    <div class="facts"><span><b>${zooTotal(z)}</b>points</span><span><b>${st}/30</b>stars</span><span><b>${kinds.length}</b>species</span><span><b>${animals}</b>animals</span></div>
    <div class="row two"><button class="big plain" data-act="sheet:zoos">${icon('plus')}<span>New zoo</span></button><button class="big go" data-act="finish">${icon('paw')}<span>Keep playing</span></button></div>`
}

/* ---------- records, zoos, settings ---------- */
function records(): string {
  const b = profile.bestZoo
  return `${head('Records')}<div class="scroll"><div class="bestzoo">${icon('trophy')}${b ? `<div><b>${esc(b.zoo)}</b><small>${b.total} points · ${b.stars}/30 stars</small></div>` : '<p>Finish a six-season zoo to set a record.</p>'}</div>
    <div class="recs">${profile.bestSeason.map((r, i) => `<div><span>Season ${i + 1}</span>${r ? `${stars(r.stars)}<b>${r.total}</b>` : '<small>Not played yet</small>'}</div>`).join('')}</div></div>`
}
function zoos(_: Game): string {
  return `${head('Your zoos', !ui.titleBack)}<div class="slots">${profile.zoos.map((z, i) => z ? `<div class="slot ${i === profile.active ? 'on' : ''}"><button data-act="load:${i}"><b>${esc(z.name)}</b><small>${z.phase === 'sandbox' ? 'Free play' : `Season ${z.season}, day ${z.day}`} · ${z.exhibits.reduce((n, e) => n + e.animals.length, 0)} animals</small></button>
      <button class="mini" data-act="wipe:${i}" aria-label="Delete zoo">${icon('trash')}</button></div>` : `<button class="slot empty" data-act="new:${i}">${icon('plus')}<b>New zoo</b></button>`).join('')}</div>
    ${ui.confirm.startsWith('wipe') ? confirm(`Delete ${esc(profile.zoos[Number(ui.confirm.slice(5))]?.name ?? '')} for good?`, 'Delete') : ''}`
}
const confirm = (q: string, yes: string) => `<div class="confirm"><p>${q}</p><div class="row two"><button class="big plain" data-act="no"><span>Keep it</span></button><button class="big danger" data-act="yes"><span>${yes}</span></button></div></div>`
function settings(g: Game): string {
  return `${head('Settings')}<label class="zooname"><small>Zoo name</small><span><input value="${esc(g.z.name)}" maxlength="24" data-zoo autocomplete="off" autocapitalize="words" enterkeyhint="done">${icon('pencil')}</span></label>
    <div class="menu"><button data-act="sheet:zoos">${icon('gate')}<span>Your zoos</span></button><button data-act="sheet:records">${icon('trophy')}<span>Records</span></button>
    <button data-act="backup">${icon('share')}<span>Save a backup</span></button><button data-act="restore">${icon('undo')}<span>Load a backup</span></button><button data-act="replayGuide">${icon('hand')}<span>Guide a new zoo</span></button>
    ${isInstalled() ? '' : `<button data-act="sheet:install">${icon('addHome')}<span>Add to Home Screen</span></button>`}</div>
    <h3>How it works</h3><ul class="help">
      <li>${icon('newFence')}Build an exhibit, pick a herd, then paint what it needs.</li><li>${icon('faceGreen')}A finished home draws twice the guests, and brings babies.</li>
      <li>${icon('guest')}The number on each tag is its guests a day. More animals draw more.</li><li>${icon('path')}Every path tile beside a fence lets more guests in.</li><li>${icon('fence')}Edit fence moves a home, or draws it into any shape.</li>
      <li>${icon('zoomIn')}Pinch to zoom, or tap Closer and See all.</li></ul>${ui.message ? `<p class="note">${ui.message}</p>` : ''}
    ${ui.confirm === 'restore' ? confirm('Replace all zoos and records with this backup?', 'Replace') : ''}`
}

/* ---------- first launch ---------- */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
function title(): string {
  return `<div class="logo"><span>${GAME_NAME}</span></div><div class="friends">${['flamingo', 'zebra', 'dolphin', 'otter'].map((s, i) => `<img src="${thumb(s)}" style="animation-delay:${i * 0.12}s" alt="">`).join('')}</div>
    <p class="note big">Build happy homes. Meet the babies. Open the gates.</p><button class="big go full" data-act="begin">${icon('gate')}<span>Start your zoo</span></button>`
}
function install(): string {
  return `${head('Put it on your Home Screen')}<p class="note big">Do this before you start. The installed game keeps its own save, plays full screen and works offline.</p>
    ${isIOS() ? `<ol class="steps"><li><b>1</b><span>Tap ${icon('share')} <em>Share</em> in Safari</span></li><li><b>2</b><span>Choose ${icon('addHome')} <em>Add to Home Screen</em></span></li><li><b>3</b><span>Open ${GAME_NAME} from your Home Screen</span></li></ol>` : `<ol class="steps"><li><b>1</b><span>Open your browser menu</span></li><li><b>2</b><span>Choose <em>Install</em> or <em>Add to Home Screen</em></span></li></ol>`}
    <button class="big plain full" data-act="skipInstall"><span>Play in the browser</span></button>`
}

const SHEETS: Record<SheetId, (g: Game) => string> = { research, day, album, family, season, plot, finale, settings, title, install, zoos, records: () => records() }
export const FIXED: SheetId[] = ['season', 'plot', 'finale', 'title']
export const sheet = (g: Game) => (g.sheet ? SHEETS[g.sheet](g) : '')
