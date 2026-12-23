/** Top bar and bottom dock. Everything here is drawn from the game state. */
import { BAL } from '../data/balance.ts'
import { SPECIES, SPECIES_BY_ID } from '../data/species.ts'
import { WISHES } from '../data/wishes.ts'
import type { Game } from '../game.ts'
import { available, buildingUnlocked, canResearch, crowdPoints, fenceProblem, priceOf, researchOpen, starTargets, totalScore } from '../sim/reduce.ts'
import { needsOf, spaceDiscount, type Need } from '../sim/derive.ts'
import { RESEARCH, RING_COST } from '../data/research.ts'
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
    <span class="stat coins">${icon('coin')}<b>${g.shownCoins}</b></span>
    <span class="stat">${icon('guest')}<b>${g.d.guests}</b><small>+${g.d.income}/day</small></span>
    <span class="stat day">${icon('sun')}<b>${z.day}</b>${sandbox ? '' : `<small>/${BAL.daysPerSeason}</small>`}</span>
    <button class="cog" data-act="sheet:settings" aria-label="Settings">${icon('cog')}</button>
  </div>
  ${sandbox ? '' : `<div class="meter" role="img" aria-label="Season ${z.season} score ${total}, ${got} stars">
    <span class="season">S${z.season}</span>
    <div class="track"><i class="care" style="width:${pct(s.care)}%"></i><i class="family" style="width:${pct(s.family)}%"></i><i class="crowd" style="width:${pct(crowd)}%"></i>
    ${t.map((x, i) => `<em class="${total >= x ? 'on' : ''}" style="left:${pct(x)}%">${icon(total >= x ? 'star' : 'starOff', i < got ? 'lit' : '')}</em>`).join('')}</div>
    <b class="total">${total}</b>
  </div>`}`
}

const needChip = (n: Need) => `<span class="chip ${n.ok ? 'ok' : 'miss'}">${needIcon(n.kind)}<b>${n.have}/${n.want}</b></span>`
const tool = (act: string, ic: string, label: string, o: { hint?: boolean; on?: boolean; badge?: string; off?: boolean } = {}) =>
  `<button class="tool ${o.hint ? 'hint' : ''} ${o.on ? 'on' : ''} ${o.off ? 'off' : ''}" data-act="${act}">${icon(ic)}<span>${label}</span>${o.badge ? `<em>${o.badge}</em>` : ''}</button>`

function wishRow(g: Game): string {
  const w = g.z.wish
  if (!w) return '<div class="ctx"></div>'
  const have = g.wishProgress(), def = WISHES[w.id]
  return `<div class="ctx wish">${icon(def.icon)}<p>${def.text(w.n)}</p>${w.n > 1 ? `<span class="count">${have}/${w.n}</span>` : ''}<span class="price">+${w.reward}${icon('coin')}</span></div>`
}

function idle(g: Game): string {
  const z = g.z, w = z.wish?.id
  const built = (['garden', 'nursery', 'snack'] as const).some((k) => buildingUnlocked(z, k))
  const canBuy = researchOpen(z) && RESEARCH.some((n) => canResearch(z, n.id) === 'ready' && RING_COST[n.ring] <= z.coins)
  return `${wishRow(g)}<div class="row tools">
    ${tool('mode:fence', 'fence', 'Fence', { hint: w === 'fence' })}
    ${tool('mode:path', 'path', 'Path', { hint: w === 'seen' })}
    ${built ? tool('mode:build', 'build', 'Build') : ''}
    ${researchOpen(z) ? tool('sheet:research', 'research', 'Research', { badge: canBuy ? '!' : '' }) : ''}
    ${tool('sheet:album', 'album', 'Album')}
  </div>`
}

function fence(g: Game): string {
  const n = g.outline.size, ex = g.reshaping ? g.ex : null
  const problem = fenceProblem(g.z, [...g.outline], ex)
  const cost = [...g.outline].filter((t) => ex === null || g.z.owner[t] !== ex).length
  const need = g.reshaping ? g.d.byId[g.ex]?.needs.find((x) => x.kind === 'space') : null
  return `<div class="ctx tip">${icon('fence')}<p>${!n ? 'Slide your thumb over open tiles' : problem ?? 'Slide again to add or remove tiles'}</p><span class="chip ${problem ? 'miss' : 'ok'}">${icon('space')}<b>${n}/${need ? `${Math.max(need.want, BAL.minFence)}` : BAL.maxFence}</b></span></div>
  <div class="row two"><button class="big plain" data-act="cancel">${icon('close')}<span>Cancel</span></button>
  <button class="big go ${problem || cost > g.z.coins ? 'off' : ''}" data-act="confirmFence">${icon('check')}<span>${g.reshaping ? 'Reshape' : 'Fence it'}</span>${cost ? price(cost, g.z) : ''}</button></div>`
}

function path(g: Game): string {
  const erase = g.mode === 'erase'
  return `<div class="ctx tip">${icon(erase ? 'erase' : 'path')}<p>${erase ? 'Slide over paths or buildings to clear them' : 'Slide to lay a path. Guests watch from tiles beside an exhibit'}</p>${erase ? '' : '<span class="price">1' + icon('coin') + '</span>'}</div>
  <div class="row tools">${tool('mode:path', 'path', 'Path', { on: !erase })}${tool('mode:erase', 'erase', 'Erase', { on: erase })}<button class="big go" data-act="cancel">${icon('check')}<span>Done</span></button></div>`
}

const BUILD_TIPS: Record<BuildingKind, string> = { garden: 'Exhibits around it draw 4 more guests', nursery: 'Babies arrive a day sooner around it', snack: 'Earns coins for each visited exhibit around it' }
function build(g: Game): string {
  const kinds = (['garden', 'nursery', 'snack'] as const).filter((k) => buildingUnlocked(g.z, k))
  if (!kinds.includes(g.kind)) g.kind = kinds[0]
  return `<div class="ctx tip">${icon(g.kind)}<p>${BUILD_TIPS[g.kind]}. Tap a glowing tile</p></div>
  <div class="row tools">${kinds.map((k) => `<button class="card slim ${k === g.kind ? 'on' : ''}" data-act="kind:${k}"><img src="${thumb(k)}" alt="${k}">${price(BAL.buildingCost[k], g.z)}</button>`).join('')}<button class="big go" data-act="cancel">${icon('check')}<span>Done</span></button></div>`
}

function exhibit(g: Game): string {
  const z = g.z, e = z.exhibits.find((x) => x.id === g.ex), i = g.d.byId[g.ex]
  if (!e || !i) return idle(g)
  if (!e.species) {
    const list = SPECIES.filter((s) => available(z, s))
    const fits = (s: (typeof SPECIES)[0]) => s.herd * s.space - spaceDiscount(z) <= e.tiles.length
    // Newest arrivals first, then whatever fits this exhibit.
    list.sort((a, b) => Number(fits(b)) - Number(fits(a)) || Number(z.seen.includes(a.id)) - Number(z.seen.includes(b.id)) || a.cost - b.cost)
    return `<div class="ctx tip">${icon('paw')}<p>Who should live here?</p><span class="chip">${icon('space')}<b>${e.tiles.length}</b></span>
      <button class="mini" data-act="reshape" aria-label="Reshape">${icon('reshape')}</button><button class="mini" data-act="demolish" aria-label="Remove">${icon('trash')}</button></div>
    <div class="row cards">${list.map((s) => {
      const needs = needsOf(z, { ...e, animals: Array(s.herd).fill({ id: 0, name: '', baby: 0 }) }, s.id, i.buildings.includes('garden'))
      return `<button class="card ${fits(s) ? '' : 'dim'}" data-act="adopt:${s.id}"><img src="${thumb(s.id)}" alt=""><b>${s.name}</b>
      <span class="wants">${needs.filter((n) => n.kind !== 'herd').map((n) => `<i class="${n.ok ? 'ok' : ''}">${needIcon(n.kind)}${n.want}</i>`).join('')}</span>
      <span class="foot">${price(priceOf(z, s.id), z)}<span class="draw">${icon('guest')}${s.draw}</span></span></button>`
    }).join('')}</div>`
  }
  const s = SPECIES_BY_ID[e.species], cost = priceOf(z, s.id)
  const room = (e.animals.length + 1) * s.space - spaceDiscount(z) <= e.tiles.length
  const missing = new Set(i.needs.filter((n) => !n.ok).map((n) => n.kind))
  const seen = `<span class="chip ${i.spots >= i.spotsWanted ? 'ok' : 'miss'}">${icon('eye')}<b>${i.spots}/${i.spotsWanted}</b></span>`
  return `<div class="ctx needs">${faceIcon(i.face)}<div class="chips">${i.needs.map(needChip).join('')}${i.draw ? seen : ''}</div></div>
  <div class="row paints">${TERRAINS.map((t) => `<button class="paint ${g.paint === t ? 'on' : ''} ${missing.has(t) ? 'hint' : ''}" data-act="paint:${t}" aria-label="Paint ${TERRAIN_NAMES[t]}">${needIcon(t)}</button>`).join('')}</div>
  <div class="row acts"><button class="act wide ${missing.has('herd') && room ? 'hint' : ''} ${room ? '' : 'off'}" data-act="adopt:${s.id}"><img src="${thumb(s.id)}" alt="Add ${s.name}">${icon('plus', 'sm')}${price(cost, z)}</button>
    <button class="act" data-act="sheet:family" aria-label="Family">${icon('heart')}<b>${e.animals.length}</b></button>
    <button class="act ${i.full || missing.has('space') ? 'hint' : ''}" data-act="reshape" aria-label="Reshape">${icon('reshape')}</button>
    <button class="act" data-act="demolish" aria-label="Remove">${icon('trash')}</button></div>`
}

export function dock(g: Game): string {
  const body = g.mode === 'fence' ? fence(g) : g.mode === 'path' || g.mode === 'erase' ? path(g) : g.mode === 'build' ? build(g) : g.mode === 'exhibit' ? exhibit(g) : idle(g)
  const todo = g.attention().length, undo = g.history.length > 0 || (g.mode === 'fence' && g.outline.size > 0)
  const last = g.z.phase === 'build' && g.z.day === BAL.daysPerSeason
  return `<div class="body ${g.running ? 'wait' : ''}">${body}</div>
  <div class="main ${g.running ? 'busy' : ''}">
    <button class="round ${undo ? '' : 'off'}" data-act="undo" aria-label="Undo">${icon('undo')}</button>
    <button class="round" data-act="zoom" aria-label="${g.zoomedIn ? 'Whole zoo' : 'Zoom in'}">${icon(g.zoomedIn ? 'zoomOut' : 'zoomIn')}</button>
    <button class="round" data-act="next" aria-label="Next exhibit">${icon('next')}${todo ? `<em>${todo}</em>` : ''}</button>
    <button class="open ${g.z.wish?.id === 'open' ? 'hint' : ''}" data-act="open">${icon(g.running ? 'skip' : 'gate')}<span>${g.running ? 'Skip' : last ? 'Final day' : 'Open gates'}</span></button>
  </div>`
}
