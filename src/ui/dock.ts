/** Top bar and bottom dock. Everything here is drawn from the game state. */
import { BAL } from '../data/balance.ts'
import { SPECIES, SPECIES_BY_ID } from '../data/species.ts'
import { WISHES } from '../data/wishes.ts'
import { cap, esc, type Game } from '../game.ts'
import { available, buildingUnlocked, canResearch, crowdPoints, fenceProblem, priceOf, researchOpen, starTargets, totalScore } from '../sim/reduce.ts'
import { needsOf, spaceDiscount } from '../sim/derive.ts'
import { SIZES, boxOf, roomFor } from '../sim/plan.ts'
import { advise } from './advice.ts'
import { RESEARCH } from '../data/research.ts'
import { TERRAINS, TERRAIN_NAMES, type BuildingKind } from '../sim/types.ts'
import { thumb } from '../render/thumbs.ts'
import { faceIcon, icon, needIcon } from './icons.ts'

export const price = (n: number, z: { coins: number }) => `<span class="price ${n > z.coins ? 'short' : ''}">${n}${icon('coin')}</span>`

export function hud(g: Game): string {
  const z = g.z, s = z.score, total = totalScore(s), crowd = crowdPoints(s)
  const t = starTargets(z.season), max = Math.max(t[4] * 1.04, total), got = t.filter((x) => total >= x).length
  const pct = (n: number) => ((n / max) * 100).toFixed(2)
  const sandbox = z.phase === 'sandbox'
  return `<div class="hud-row">
    <span class="stat coins">${icon('coin')}<span><b>${g.shownCoins}</b><small>+${g.d.income} a day</small></span></span>
    <span class="stat visitors">${icon('guest')}<span><b>${g.d.guests}</b><small>${g.d.guests === 1 ? 'guest' : 'guests'} a day</small></span></span>
    <span class="stat day">${icon('sun')}<span><b>Day ${z.day}</b><small>${sandbox ? 'free play' : `of ${BAL.daysPerSeason}`}</small></span></span>
    <button class="cog" data-act="sheet:settings" aria-label="Settings">${icon('cog')}</button>
  </div>
  ${sandbox ? '' : `<div class="meter" role="img" aria-label="Season ${z.season} score ${total}, ${got} stars">
    <span class="season">S${z.season}</span>
    <div class="track"><i class="care" style="width:${pct(s.care)}%"></i><i class="family" style="width:${pct(s.family)}%"></i><i class="crowd" style="width:${pct(crowd)}%"></i>
    ${t.map((x, i) => `<em class="${total >= x ? 'on' : ''}" style="left:${pct(x)}%">${icon(total >= x ? 'star' : 'starOff', i < got ? 'lit' : '')}</em>`).join('')}</div>
    <b class="total">${total}</b>
  </div>`}`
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
  const built = (['garden', 'nursery', 'snack'] as const).some((k) => buildingUnlocked(z, k))
  const canBuy = researchOpen(z) && RESEARCH.some((n) => canResearch(z, n.id) === 'ready' && n.cost <= z.coins)
  return `${wishRow(g)}<div class="row tools">
    ${tool('mode:fence', 'newFence', 'New exhibit', { wide: true })}
    ${may.allows('path') ? tool('mode:path', 'path', 'Path') : ''}
    ${built && may.allows('build') ? tool('mode:build', 'build', 'Build') : ''}
    ${researchOpen(z) && may.allows('research') ? tool('sheet:research', 'research', 'Research', { badge: canBuy ? '!' : '' }) : ''}
    ${may.allows('album') ? tool('sheet:album', 'album', 'Album') : ''}
  </div>`
}

/** Names the animals that a number of tiles has room for. */
function fitsText(g: Game, tiles: number): string {
  const list = SPECIES.filter((s) => available(g.z, s) && s.herd * s.space - spaceDiscount(g.z) <= tiles).sort((a, b) => b.space * b.herd - a.space * a.herd)
  if (!list.length) return 'Too small for a family yet'
  return `Room for ${list.slice(0, 3).map((s) => s.plural).join(', ')}${list.length > 3 ? ` +${list.length - 3}` : ''}`
}
function fence(g: Game): string {
  const tiles = [...g.outline], n = tiles.length, e = g.reshaping ? g.z.exhibits.find((x) => x.id === g.ex) : null
  const problem = fenceProblem(g.z, tiles, e ? g.ex : null)
  const s = e?.species ? SPECIES_BY_ID[e.species] : null
  const room = s ? `Room for ${roomFor(n, s.space, spaceDiscount(g.z))} ${s.plural}, you have ${e!.animals.length}` : fitsText(g, n)
  const b = boxOf(tiles)
  return `<div class="ctx tip">${icon(e ? 'reshape' : 'newFence')}<p class="${problem ? 'bad' : ''}">${problem ?? (e ? 'Pull the gold grip, or tap tiles' : 'Drag to move, pull the gold grip')}<small>${room}</small></p><span class="chip ${problem ? 'miss' : 'ok'}">${icon('space')}<b>${n}</b></span></div>
  <div class="row sizes">${e ? `${tool('nudge:bigger', 'bigger', 'Bigger')}${tool('nudge:smaller', 'smaller', 'Smaller')}${tool('demolish', 'trash', 'Remove')}` : SIZES.map((z) => `<button class="tool ${b.x1 - b.x0 + 1 === z.w && b.y1 - b.y0 + 1 === z.h && n === z.w * z.h ? 'on' : ''}" data-act="size:${z.id}"><i class="pen" style="--w:${z.w};--h:${z.h}"></i><span>${z.name}</span><small>${z.w * z.h} tiles</small></button>`).join('')}</div>`
}

function path(g: Game): string {
  const erase = g.mode === 'erase', lane = erase ? 0 : g.lane().length
  return `<div class="ctx tip">${icon(erase ? 'erase' : 'path')}<p>${erase ? 'Slide over paths or buildings to clear them' : lane ? 'Slide along the glowing tiles' : 'Slide to lay a path'}<small>${erase ? 'Buildings give back half their price' : 'Guests watch from tiles beside a fence'}</small></p>${erase ? '' : `<span class="price">1${icon('coin')} each</span>`}</div>
  <div class="row tools">${tool('mode:path', 'path', 'Path', { on: !erase })}${tool('mode:erase', 'erase', 'Erase', { on: erase })}</div>`
}

const buildTip = (g: Game, k: BuildingKind) => (k === 'garden' && g.z.research.includes('blooms') ? BUILD_TIPS[k][1].replace('4', '8') : BUILD_TIPS[k][1])
const BUILD_TIPS: Record<BuildingKind, [string, string]> = { garden: ['Garden', 'Exhibits around it draw 4 more guests'], nursery: ['Nursery', 'Babies arrive a day sooner around it'], snack: ['Snack stand', 'Earns coins for each visited exhibit around it'] }
function build(g: Game): string {
  const kinds = (['garden', 'nursery', 'snack'] as const).filter((k) => buildingUnlocked(g.z, k))
  if (!kinds.includes(g.kind)) g.kind = kinds[0]
  return `<div class="ctx tip">${icon(g.kind)}<p>Tap a glowing tile<small>${buildTip(g, g.kind)}</small></p></div>
  <div class="row tools">${kinds.map((k) => `<button class="tool ${k === g.kind ? 'on' : ''}" data-act="kind:${k}"><img src="${thumb(k)}" alt=""><span>${BUILD_TIPS[k][0]}</span>${price(BAL.buildingCost[k], g.z)}</button>`).join('')}</div>`
}

function exhibit(g: Game): string {
  const z = g.z, e = z.exhibits.find((x) => x.id === g.ex), i = g.d.byId[g.ex]
  if (!e || !i) return idle(g)
  if (!e.species) {
    const list = SPECIES.filter((s) => available(z, s))
    const fits = (s: (typeof SPECIES)[0]) => s.herd * s.space - spaceDiscount(z) <= e.tiles.length
    // Newest arrivals first, then whatever fits this exhibit.
    list.sort((a, b) => Number(fits(b)) - Number(fits(a)) || Number(z.seen.includes(a.id)) - Number(z.seen.includes(b.id)) || a.cost - b.cost)
    // The coach's pick leads, so its card is always in view.
    const pick = g.guide.cue()?.tap?.match(/adopt:(\w+)/)?.[1]
    if (pick) list.sort((a, b) => Number(b.id === pick) - Number(a.id === pick))
    return `<div class="ctx tip">${icon('paw')}<p>Who should live here?<small>${e.tiles.length} tiles of space</small></p>
      <button class="mini" data-act="reshape">${icon('reshape')}<span>Resize</span></button></div>
    <div class="row cards">${list.map((s) => {
      const needs = needsOf(z, { ...e, animals: Array(s.herd).fill({ id: 0, name: '', baby: 0 }) }, s.id, i.buildings.includes('garden'))
      return `<button class="card ${fits(s) ? '' : 'dim'}" data-act="adopt:${s.id}"><img src="${thumb(s.id)}" alt=""><b>${s.name}<small>herd of ${s.herd}</small></b>
      <span class="wants">${needs.filter((n) => n.kind !== 'herd').map((n) => `<i class="${n.ok ? 'ok' : ''}">${needIcon(n.kind)}${n.want}</i>`).join('')}</span>
      <span class="foot">${price(priceOf(z, s.id) * s.herd, z)}<span class="draw">${icon('guest')}+${s.draw + (s.herd - 1) * s.extra}</span></span></button>`
    }).join('')}</div>`
  }
  const s = SPECIES_BY_ID[e.species], cost = priceOf(z, s.id), a = advise(e, i)
  const room = (e.animals.length + 1) * s.space - spaceDiscount(z) <= e.tiles.length
  const need = (t: number) => i.needs.find((n) => n.kind === t), space = i.needs.find((n) => n.kind === 'space')!
  const count = (have: number, want: number, ok = have >= want) => `<em class="${ok ? 'ok' : 'miss'}">${ok ? icon('check') : `${have}/${want}`}</em>`
  const doing = g.paint !== null ? `Slide over tiles to ${['paint grass', 'paint sand', 'paint snow', 'paint water', 'plant trees', 'place rocks'][g.paint]}` : a.text
  return `<div class="ctx who">${faceIcon(i.face)}<p><b>${cap(s.plural)}</b><small>${doing}</small></p><span class="visit">${icon('guest')}<b>${i.guests}</b><small>a day</small></span></div>
  <div class="row paints">${TERRAINS.map((t) => { const n = need(t); return `<button class="paint ${g.paint === t ? 'on' : ''} ${n && !n.ok && g.paint !== t ? 'hint' : ''}" data-act="paint:${t}">${needIcon(t)}<span>${TERRAIN_NAMES[t]}</span>${n ? count(n.have, n.want) : ''}</button>` }).join('')}</div>
  <div class="row acts"><button class="act wide ${a.fix === 'add' ? 'hint' : ''} ${room ? '' : 'off'}" data-act="adopt:${s.id}"><img src="${thumb(s.id)}" alt=""><span>${room ? 'Add one' : 'No room'}</span>${room ? price(cost, z) : ''}</button>
    <button class="act" data-act="sheet:family">${icon('heart')}<span>Family</span><em class="plain">${e.animals.length}</em></button>
    <button class="act ${a.fix === 'resize' ? 'hint' : ''}" data-act="reshape">${icon('reshape')}<span>Resize</span>${space.ok ? '' : count(space.have, space.want)}</button>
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
  const cost = [...g.outline].filter((t) => ex === null || g.z.owner[t] !== ex).length * BAL.tileCost
  return `<button class="open ${bad || cost > g.z.coins ? 'off' : ''}" data-act="confirmFence">${icon('check')}<span>${g.reshaping ? 'Save' : 'Build it'}</span>${cost ? price(cost, g.z) : ''}</button>`
}
export function dock(g: Game): string {
  const body = g.mode === 'fence' ? fence(g) : g.mode === 'path' || g.mode === 'erase' ? path(g) : g.mode === 'build' ? build(g) : g.mode === 'exhibit' ? exhibit(g) : idle(g)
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
