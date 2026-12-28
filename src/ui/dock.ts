/** Top bar and bottom dock. Everything here is drawn from the game state. */
import { BAL } from '../data/balance.ts'
import { SPECIES, SPECIES_BY_ID } from '../data/species.ts'
import { WISHES } from '../data/wishes.ts'
import { cap, esc, type Game } from '../game.ts'
import { available, canResearch, crowdPoints, fenceCost, fenceProblem, pathCost, priceOf, researchOpen, starTargets, totalScore } from '../sim/reduce.ts'
import { hasRoom, needsOf, spaceOf } from '../sim/derive.ts'
import { SIZES, boxOf } from '../sim/plan.ts'
import { advise } from './advice.ts'
import { RESEARCH } from '../data/research.ts'
import { TERRAINS, TERRAIN_NAMES } from '../sim/types.ts'
import { thumb } from '../render/thumbs.ts'
import { faceIcon, icon, needIcon } from './icons.ts'
import { rewardText } from './sheets.ts'

export const price = (n: number, z: { coins: number }) => `<span class="price ${n > z.coins ? 'short' : ''}">${n}${icon('coin')}</span>`

export function hud(g: Game): string {
  const z = g.z, s = z.score, total = totalScore(s), crowd = crowdPoints(s)
  const t = starTargets(z.season), max = Math.max(t[4] * 1.04, total), got = t.filter((x) => total >= x).length
  const pct = (n: number) => ((n / max) * 100).toFixed(2)
  const sandbox = z.phase === 'sandbox'
  return `<div class="hud-row">
    <span class="stat coins">${icon('coin')}<span><b>${g.shownCoins}</b><small>+${g.d.guests} a day</small></span></span>
    <span class="stat visitors">${icon('guest')}<span><b>${g.d.guests}</b><small>${g.d.guests === 1 ? 'guest' : 'guests'} a day</small></span></span>
    <span class="stat day">${icon('sun')}<span><b>Day ${z.day}</b><small>${sandbox ? 'free play' : `of ${BAL.daysPerSeason}`}</small></span></span>
    <button class="cog" data-act="sheet:settings" aria-label="Settings">${icon('cog')}</button>
  </div>
  ${sandbox ? '' : `<div class="meter" role="img" aria-label="Season ${z.season} score ${total}, ${got} stars">
    <span class="season">S${z.season}</span>
    <div class="track"><i class="care" style="width:${pct(s.care)}%"></i><i class="family" style="width:${pct(s.family)}%"></i><i class="crowd" style="width:${pct(crowd)}%"></i>
    ${t.map((x, i) => `<em class="${total >= x ? 'on' : ''}" style="left:${pct(x)}%">${icon(total >= x ? 'star' : 'starOff', i < got ? 'lit' : '')}</em>`).join('')}</div>
    <b class="total">${total}</b>
  </div>`}${z.today ? `<span class="today ${z.today.reward}">${rewardText(z.today, true).map((t, i) => (i ? t : icon(t))).join('')}</span>` : ''}`
}

const tool = (act: string, ic: string, label: string, o: { hint?: boolean; on?: boolean; badge?: string; wide?: boolean } = {}) =>
  `<button class="tool ${o.hint ? 'hint' : ''} ${o.on ? 'on' : ''} ${o.wide ? 'wide' : ''}" data-act="${act}">${icon(ic)}<span>${label}</span>${o.badge ? `<em>${o.badge}</em>` : ''}</button>`

function wishRow(g: Game): string {
  if (g.guide.on && g.guide.step < 13) return `<div class="ctx begin"><p>Getting started</p><i style="--k:${((g.guide.step / 13) * 100).toFixed(0)}%"></i></div>`
  const w = g.z.wish
  if (!w) return '<div class="ctx"></div>'
  const have = g.wishProgress(), def = WISHES[w.id]
  return `<div class="ctx wish">${icon(def.icon)}<p><small>Visitor wish</small>${def.text(w.n)}</p>${w.n > 1 ? `<span class="count">${have}/${w.n}</span>` : ''}<span class="price">+${w.reward}${icon('coin')}</span></div>`
}

function idle(g: Game): string {
  const z = g.z, may = g.guide
  const canBuy = researchOpen(z) && RESEARCH.some((n) => canResearch(z, n.id) === 'ready' && n.cost <= z.coins)
  return `${wishRow(g)}<div class="row tools">
    ${tool('mode:fence', 'newFence', 'New exhibit', { wide: true })}
    ${may.allows('path') ? tool('mode:path', 'path', 'Path') : ''}
    ${researchOpen(z) && may.allows('research') ? tool('sheet:research', 'research', 'Research', { badge: canBuy ? '!' : '' }) : ''}
    ${may.allows('album') ? tool('sheet:album', 'album', 'Album') : ''}
  </div>`
}

/** Names the animals that a number of tiles has room for. */
function fitsText(g: Game, tiles: number): string {
  const list = SPECIES.filter((s) => available(g.z, s) && s.herd * spaceOf(g.z, s) <= tiles).sort((a, b) => b.space * b.herd - a.space * a.herd)
  if (!list.length) return 'Too small for a family yet'
  return `Room for ${list.slice(0, 3).map((s) => s.plural).join(', ')}${list.length > 3 ? ` +${list.length - 3}` : ''}`
}
const PENS = { move: ['Drag to move it', 'Move'], draw: ['Slide over tiles to add them', 'Draw'], trim: ['Slide over tiles to take them away', 'Trim'] } as const
function fence(g: Game): string {
  const tiles = [...g.outline], n = tiles.length, e = g.reshaping ? g.z.exhibits.find((x) => x.id === g.ex) : null, i = e && g.d.byId[e.id]
  const problem = fenceProblem(g.z, tiles, e ? g.ex : null)
  const s = e?.species ? SPECIES_BY_ID[e.species] : null
  const room = s ? (g.pen === 'move' ? 'Paint and animals come along' : `Room for ${Math.max(e!.animals.length, Math.floor(n / spaceOf(g.z, s)))} ${s.plural}`) : fitsText(g, n)
  const b = boxOf(tiles), pens = (['move', 'draw', 'trim'] as const).map((p) => tool(`pen:${p}`, p, PENS[p][1], { on: g.pen === p })).join('')
  // While a home is being moved, its guests are counted live.
  const chip = s && i ? `<span class="visit">${icon('guest')}<b>${i.guests}</b><small>a day</small></span>` : `<span class="chip ${problem ? 'miss' : 'ok'}">${icon('space')}<b>${n}</b></span>`
  return `<div class="ctx tip">${icon(e ? 'reshape' : 'newFence')}<p class="${problem ? 'bad' : ''}">${problem ?? PENS[g.pen][0]}<small>${room}</small></p>${chip}</div>
  <div class="row pens">${pens}${e ? tool('demolish', 'trash', 'Remove') : ''}</div>
  ${e ? '' : `<div class="row sizes">${SIZES.map((z) => `<button class="size ${b.x1 - b.x0 + 1 === z.w && b.y1 - b.y0 + 1 === z.h && n === z.w * z.h ? 'on' : ''}" data-act="size:${z.id}"><i class="pen" style="--w:${z.w};--h:${z.h}"></i><span>${z.name}</span></button>`).join('')}</div>`}`
}

function path(g: Game): string {
  const erase = g.mode === 'erase', lane = erase ? 0 : g.lane().length
  return `<div class="ctx tip">${icon(erase ? 'erase' : 'path')}<p>${erase ? 'Slide over paths to clear them' : lane ? 'Slide along the glowing tiles' : 'Slide to lay a path'}<small>${erase ? 'Clearing is free' : 'Guests watch from tiles beside a fence'}</small></p>${erase ? '' : `<span class="price">${pathCost(g.z) ? `1${icon('coin')} each` : 'Free'}</span>`}</div>
  <div class="row tools">${tool('mode:path', 'path', 'Path', { on: !erase })}${tool('mode:erase', 'erase', 'Erase', { on: erase })}</div>`
}

function exhibit(g: Game): string {
  const z = g.z, e = z.exhibits.find((x) => x.id === g.ex), i = g.d.byId[g.ex]
  if (!e || !i) return idle(g)
  if (!e.species) {
    const list = SPECIES.filter((s) => available(z, s))
    const fits = (s: (typeof SPECIES)[0]) => s.herd * spaceOf(z, s) <= e.tiles.length
    // Newest arrivals first, then whatever fits this exhibit.
    list.sort((a, b) => Number(fits(b)) - Number(fits(a)) || Number(z.seen.includes(a.id)) - Number(z.seen.includes(b.id)) || a.cost - b.cost)
    // The coach's pick leads, so its card is always in view.
    const pick = g.guide.cue()?.tap?.match(/adopt:(\w+)/)?.[1]
    if (pick) list.sort((a, b) => Number(b.id === pick) - Number(a.id === pick))
    return `<div class="ctx tip">${icon('paw')}<p>Who should live here?<small>${e.tiles.length} tiles of space</small></p>
      <button class="mini" data-act="reshape">${icon('reshape')}<span>Edit</span></button></div>
    <div class="row cards">${list.map((s) => {
      const needs = needsOf(z, e, s.id)
      return `<button class="card ${fits(s) ? '' : 'dim'}" data-act="adopt:${s.id}"><img src="${thumb(s.id)}" alt=""><b>${s.name}<small>herd of ${s.herd}</small></b>
      <span class="wants">${needs.map((n) => `<i class="${n.ok ? 'ok' : ''}">${needIcon(n.kind)}${n.want}</i>`).join('')}<i class="${fits(s) ? 'ok' : ''}">${icon('space')}${s.herd * spaceOf(z, s)}</i></span>
      <span class="foot">${price(priceOf(z, s.id, e.id) * s.herd, z)}<span class="draw">${icon('guest')}+${s.draw + (s.herd - 1) * s.extra}</span></span></button>`
    }).join('')}</div>`
  }
  const s = SPECIES_BY_ID[e.species], cost = priceOf(z, s.id, e.id), a = advise(e, i)
  const room = hasRoom(z, e), more = i.face === 'green' ? s.extra : Math.ceil((i.best + s.extra) / 2) - i.draw
  const need = (t: number) => i.needs.find((n) => n.kind === t)
  const count = (have: number, want: number, ok = have >= want) => `<em class="${ok ? 'ok' : 'miss'}">${ok ? icon('check') : `${have}/${want}`}</em>`
  const doing = g.paint !== null ? `Slide over tiles to ${['paint grass', 'paint sand', 'paint snow', 'paint water', 'plant trees', 'place rocks'][g.paint]}` : a.text
  return `<div class="ctx who">${faceIcon(i.face)}<p><b>${cap(s.plural)}</b><small>${doing}</small></p><span class="visit draws ${i.guests < i.best ? 'less' : ''}">${icon('guest')}<b>${i.guests}</b><small>${i.guests < i.best ? `could be ${i.best}` : 'guests a day'}</small></span></div>
  <div class="row paints">${TERRAINS.map((t) => { const n = need(t); return `<button class="paint ${g.paint === t ? 'on' : ''} ${n && !n.ok && g.paint !== t ? 'hint' : ''}" data-act="paint:${t}">${needIcon(t)}<span>${TERRAIN_NAMES[t]}</span>${n ? count(n.have, n.want) : ''}</button>` }).join('')}</div>
  <div class="row acts"><button class="act wide ${room ? '' : 'off'}" data-act="adopt:${s.id}"><img src="${thumb(s.id)}" alt=""><span>${room ? `Add one<small>+${more} ${more === 1 ? 'guest' : 'guests'}</small>` : 'No room'}</span>${room ? price(cost, z) : ''}</button>
    <button class="act" data-act="sheet:family">${icon('heart')}<span>Family</span><em class="plain">${e.animals.length}</em></button>
    <button class="act ${a.fix === 'room' ? 'hint' : ''}" data-act="reshape">${icon('fence')}<span>Edit fence</span></button>
    <button class="act ${a.fix === 'path' ? 'hint' : ''}" data-act="watch">${icon('path')}<span>Path</span>${i.draw ? count(i.spots, i.spotsWanted) : ''}</button></div>`
}

/** The big button on the right always finishes what you are doing. */
function finish(g: Game): string {
  if (g.running) return `<button class="open" data-act="open">${icon('skip')}<span>Skip</span></button>`
  if (g.mode === 'idle') {
    const last = g.z.phase === 'build' && g.z.day === BAL.daysPerSeason
    return `<button class="open ${g.guide.allows('open') ? '' : 'off'}" data-act="open">${icon('gate')}<span>${last ? 'Final day' : 'Open gates'}</span></button>`
  }
  if (g.mode !== 'fence') return `<button class="open done" data-act="cancel">${icon('check')}<span>Done</span></button>`
  const ex = g.reshaping ? g.ex : null, bad = fenceProblem(g.z, [...g.outline], ex)
  const cost = fenceCost(g.z, g.outline.size, ex)
  return `<button class="open ${bad || cost > g.z.coins ? 'off' : ''}" data-act="confirmFence">${icon('check')}<span>${g.reshaping ? 'Save' : 'Build it'}</span>${cost ? price(cost, g.z) : ''}</button>`
}
export function dock(g: Game): string {
  const body = g.mode === 'fence' ? fence(g) : g.mode === 'path' || g.mode === 'erase' ? path(g) : g.mode === 'exhibit' ? exhibit(g) : idle(g)
  return `<div class="body ${g.running ? 'wait' : ''}">${body}</div>
  <div class="main ${g.running ? 'busy' : ''}">
    ${g.mode === 'fence' ? `<button class="round" data-act="cancel">${icon('close')}<span>Cancel</span></button>` : `<button class="round ${g.history.length ? '' : 'off'}" data-act="undo">${icon('undo')}<span>Undo</span></button>`}
    <button class="round" data-act="zoom">${icon(g.zoomedIn ? 'zoomOut' : 'zoomIn')}<span>${g.zoomedIn ? 'See all' : 'Closer'}</span></button>
    ${finish(g)}
  </div>`
}

/** The coach's speech card, or a note about animals that need help. */
export function coach(g: Game): string {
  const c = g.guide.cue()
  if (c) return `<div class="say">${`<img src="${thumb('penguin')}" alt="">`}<p>${esc(c.text)}</p>${c.next ? `<button class="next" data-act="coach">${c.next}</button>` : ''}${g.guide.on ? `<button class="quit" data-act="quitGuide" aria-label="Skip the guide">${icon('close')}</button>` : ''}</div>`
  if (g.running || g.sheet || g.mode !== 'idle' || g.guide.on || g.z.phase === 'finale') return ''
  const todo = g.attention()
  if (!todo.length) return ''
  const e = g.z.exhibits.find((x) => x.id === todo[0])!, i = g.d.byId[todo[0]]
  return `<button class="alert" data-act="help:${todo[0]}">${faceIcon(i.face)}<span>${e.species ? cap(SPECIES_BY_ID[e.species].plural) : 'An exhibit'} ${advise(e, i).short}</span>${todo.length > 1 ? `<em>+${todo.length - 1}</em>` : ''}${icon('go')}</button>`
}
