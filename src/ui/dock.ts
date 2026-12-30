/** Top bar and bottom dock. Everything here is drawn from the game state. */
import { BAL } from '../data/balance.ts'
import { HABITATS, WORK } from '../data/habitats.ts'
import { BIOMES } from '../data/biomes.ts'
import { POSTER_BY_ID } from '../data/posters.ts'
import { friendsOf } from '../data/friends.ts'
import { SPECIES, SPECIES_BY_ID } from '../data/species.ts'
import { WISHES } from '../data/wishes.ts'
import { cap, esc, type Game } from '../game.ts'
import { available, bondGain, canResearch, crowdPoints, fenceCost, lanternCost, lanternGuests, priceOf, researchCost, researchOpen, starTargets, totalScore } from '../sim/reduce.ts'
import { everyone, familiesOf, hasNest, hasRoom, knows, maxFence, mover, needsOf, nextFit, plazasWanted, sharedSpace, sleeps, tilesFor, type FamilyInfo, type Need } from '../sim/derive.ts'
import { SIZES, boxOf, nextPaint } from '../sim/plan.ts'
import { advise, folk } from './advice.ts'
import { gainChip } from './explain.ts'
import { RESEARCH } from '../data/research.ts'
import { TERRAINS, TERRAIN_NAMES, type Exhibit, type Terrain } from '../sim/types.ts'
import { thumb } from '../render/thumbs.ts'
import { faceIcon, icon } from './icons.ts'
import { rewardText } from './sheets.ts'

export const price = (n: number, z: { coins: number }) => `<span class="price ${n > z.coins ? 'short' : ''}">${n}${icon('coin')}</span>`

export function hud(g: Game): string {
  const z = g.z, s = z.score, total = totalScore(s), crowd = crowdPoints(s)
  const t = starTargets(z.season), max = Math.max(t[4] * 1.04, total), got = t.filter((x) => total >= x).length
  const pct = (n: number) => ((n / max) * 100).toFixed(2)
  const sandbox = z.phase === 'sandbox', next = t.find((x) => x > total)
  return `<div class="hud-row">
    <button class="stat coins" data-act="sheet:guests">${icon('coin')}<span><b>${g.shownCoins}</b><small>+${g.d.guests} a day</small></span></button>
    <button class="stat visitors" data-act="sheet:guests">${icon('guest')}<span><b>${g.d.guests}</b><small>${g.d.guests === 1 ? 'guest' : 'guests'} a day</small></span></button>
    <button class="stat day" data-act="sheet:${sandbox ? 'guests' : 'stars'}">${icon('sun')}<span><b>Day ${g.running ? g.report!.day : z.day}</b><small>${sandbox ? 'free play' : `of ${BAL.daysPerSeason}`}</small></span></button>
    <button class="cog" data-act="sheet:settings" aria-label="Settings">${icon('cog')}</button>
  </div>
  ${sandbox ? '' : `<button class="meter" data-act="sheet:stars" aria-label="Season ${z.season}: ${total} points, ${got} stars">
    <span class="season">${z.poster ? icon(POSTER_BY_ID[z.poster].icon) : ''}Season ${z.season}</span>
    <div class="track"><i class="care" style="width:${pct(s.care)}%"></i><i class="family" style="width:${pct(s.family)}%"></i><i class="crowd" style="width:${pct(crowd)}%"></i>
    ${t.map((x, i) => `<em class="${total >= x ? 'on' : ''}" style="left:${pct(x)}%">${icon(total >= x ? 'star' : 'starOff', i < got ? 'lit' : '')}</em>`).join('')}</div>
    <span class="next">${next ? `<b>${next - total}</b> to ${icon('star')}` : `<b>All 5</b>${icon('star')}`}</span>
  </button>`}<div class="tonight">${z.today ? `<span class="today ${z.today.reward}">${rewardText(z.today, true).map((t, i) => (i ? t : icon(t))).join('')}</span>` : ''}${z.lanterns ? `<span class="today">${icon('lantern')}+${lanternGuests(g.d.guests)} guests tonight</span>` : ''}</div>`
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

/** Laying ground anywhere in the zoo: what it turns into, and who is after it. */
function landscape(g: Game, t: Terrain): string {
  const h = HABITATS[t], known = knows(g.z, t), fans = SPECIES.filter((s) => available(g.z, s) && s.needs[t]).sort((a, b) => Number(b.loves.includes(t)) - Number(a.loves.includes(t)))
  return `<div class="ctx tip">${icon(`t${t}`)}<p>Slide to ${WORK[t]}<small>Anywhere in your zoo</small></p><span class="price">${BAL.tileCost}${icon('coin')} each</span></div>
  <div class="row"><div class="grows"><p>${icon(`h${t}`)}<span><b>${h.name}</b><small>${known ? h.how : 'Learn it in Research'}</small></span></p>${fans.length ? `<p class="fans"><small>Good for</small><span>${fans.slice(0, 5).map((s) => `<img src="${thumb(s.id)}" alt="${s.name}">`).join('')}${fans.length > 5 ? `<b>+${fans.length - 5}</b>` : ''}</span></p>` : ''}</div></div>`
}
/** A need for the special form of some ground, once that is learned. */
const grown = (n: Need) => n.loved && n.known
/** How far along a need is: done, a count, or a favorite that waits for Research. */
const tally = (n: Need) => (n.loved && !n.known && n.basic ? `<em class="wish">${icon(`h${n.kind}`)}${icon('lock')}</em>` : n.ok ? `<em class="ok">${icon('check')}</em>` : `<em class="miss">${n.have}/${n.want}</em>`)
/** The drawer on the right edge. Its handle shows what is in hand. */
export function side(g: Game): { html: string; show: boolean } {
  const show = !g.running && !g.sheet && g.mode !== 'fence' && !g.inviting && (g.z.phase === 'build' || g.z.phase === 'sandbox') && g.guide.allows('land')
  const e = g.mode === 'exhibit' ? g.z.exhibits.find((x) => x.id === g.ex) : undefined, i = e?.species ? g.d.byId[e.id] : undefined, next = e && i ? nextPaint(g.z, e)?.paint : undefined
  const pick = (t: Terrain) => { const n = i?.needs.find((x) => x.kind === t), up = n && grown(n); return `<button class="lay ${g.paint === t ? 'on' : ''} ${t === next && g.paint !== t ? 'hint' : ''}" data-act="paint:${t}">${icon(up ? `h${t}` : `t${t}`)}<span>${up ? HABITATS[t].name : TERRAIN_NAMES[t]}</span>${n ? tally(n) : ''}</button>` }
  return { show, html: `<button class="tab ${g.paint === null ? '' : 'held'} ${next !== undefined && g.paint === null && !g.land ? 'hint' : ''}" data-act="land" aria-expanded="${g.land}">${icon(g.paint === null ? 'shovel' : `t${g.paint}`)}<span>${g.paint === null ? 'Landscape' : TERRAIN_NAMES[g.paint]}</span></button><div class="lands">${TERRAINS.map(pick).join('')}</div>` }
}

function idle(g: Game): string {
  if (g.paint !== null) return landscape(g, g.paint)
  const z = g.z, may = g.guide
  const canBuy = researchOpen(z) && RESEARCH.some((n) => canResearch(z, n.id) === 'ready' && researchCost(z, n.id) <= z.coins)
  return `${wishRow(g)}<div class="row tools">
    ${tool('mode:fence', 'newFence', 'New exhibit', { wide: true })}
    ${may.allows('path') ? tool('mode:path', 'path', 'Path') : ''}
    ${researchOpen(z) && may.allows('research') ? tool('sheet:research', 'research', 'Research', { badge: canBuy ? '!' : '' }) : ''}
    ${may.allows('album') ? tool('sheet:album', 'album', 'Album') : ''}
  </div>`
}

/** Names the animals that a number of tiles has room for. */
function fitsText(g: Game, tiles: number): string {
  const list = SPECIES.filter((s) => available(g.z, s) && s.herd * s.space <= tiles).sort((a, b) => b.space * b.herd - a.space * a.herd)
  if (!list.length) return 'Too small for a family yet'
  return `Room for ${list.slice(0, 3).map((s) => s.plural).join(', ')}${list.length > 3 ? ` +${list.length - 3}` : ''}`
}
const PENS = { move: 'Move', draw: 'Draw', trim: 'Trim' } as const
const more = (n: number, what: string) => `Add <b>${n} ${n === 1 ? 'tile' : 'tiles'}</b> for ${what}`
function fence(g: Game): string {
  const family = g.leaving
  const tiles = [...g.outline], n = tiles.length, e = g.reshaping ? g.z.exhibits.find((x) => x.id === g.ex) : null, i = e && g.d.byId[e.id]
  const problem = g.fenceTrouble()
  const s = e?.species ? SPECIES_BY_ID[e.species] : null
  // What fits now, and how much more it takes to fit one more.
  let fits: string, next = ''
  if (e && s) {
    const now = { ...e, tiles }, kinds = familiesOf(e).map((f) => `${sleeps(now, f.species)} ${SPECIES_BY_ID[f.species].plural}`), up = nextFit(now)!
    fits = `${kinds.length > 1 ? 'Fits' : 'Room for'} ${kinds.join(', ')}`
    next = n + up.more > maxFence(g.z) ? 'As big as a home can get' : more(up.more, `another ${SPECIES_BY_ID[up.species].name.toLowerCase()}`)
  } else if (family) { fits = `A new home for ${esc(family.name)}`; next = `Room for ${Math.floor(n / family.space)}. ${more(n < family.space * 2 ? family.space * 2 - n : family.space - (n % family.space), n < family.space * 2 ? 'a pair' : 'another')}` }
  else {
    fits = fitsText(g, n)
    const up = SPECIES.filter((k) => available(g.z, k) && k.herd * k.space > n).sort((a, b) => a.herd * a.space - b.herd * b.space)[0]
    if (up) next = more(up.herd * up.space - n, up.plural)
  }
  const b = boxOf(tiles), pens = (['move', 'draw', 'trim'] as const).map((p) => tool(`pen:${p}`, p, PENS[p], { on: g.pen === p })).join('')
  return `<div class="ctx tip fit"><span class="area ${problem ? 'bad' : ''}"><b>${n}</b><small>${n === 1 ? 'tile' : 'tiles'}</small></span><p class="${problem ? 'bad' : ''}">${problem ?? fits}<small>${problem ? fits : next}</small></p>${s && i ? `<span class="visit">${icon('guest')}<b>${i.guests}</b><small>a day</small></span>` : ''}</div>
  <div class="row pens">${pens}${e ? tool('demolish', 'trash', 'Remove') : ''}</div>
  ${e ? '' : `<div class="row sizes">${SIZES.map((z) => `<button class="size ${b.x1 - b.x0 + 1 === z.w && b.y1 - b.y0 + 1 === z.h && n === z.w * z.h ? 'on' : ''}" data-act="size:${z.id}"><i class="pen" style="--w:${z.w};--h:${z.h}"></i><span>${z.name}</span></button>`).join('')}</div>`}`
}

function path(g: Game): string {
  const erase = g.mode === 'erase', lane = erase ? 0 : g.lane().length, stuck = erase ? null : g.stuck()
  if (stuck) return `<div class="ctx tip">${icon('noPath')}<p>${stuck.who} in the way<small>Move that fence to make room for a path</small></p><button class="mini" data-act="help:${stuck.ex}">${icon('fence')}<span>Go</span></button></div>
  <div class="row tools">${tool('mode:path', 'path', 'Path', { on: true })}${tool('mode:erase', 'erase', 'Erase')}</div>`
  const plaza = !erase && g.square, d = g.d, knows = (id: string) => g.z.research.includes(id)
  const [text, small] = erase ? ['Slide over paths to clear them', 'Clearing is free'] : plaza ? [lane ? 'Slide over the glowing square' : 'No room for a plaza by your paths', `Snacks for ${BAL.plaza.serves} guests a day`]
    : [lane ? 'Slide along the glowing tiles' : 'Slide to lay a path', knows('lookout') ? `A tile by a fence fits ${BAL.fits.path}, the end ${BAL.fits.lookout}` : `${BAL.fits.path} guests fit on each tile by a fence`]
  const cost = lanternCost(d.guests)
  return `<div class="ctx tip">${icon(erase ? 'erase' : plaza ? 'plaza' : 'path')}<p>${text}<small>${small}</small></p>${erase ? '' : `<span class="price">${BAL.tileCost}${icon('coin')} each</span>`}</div>
  <div class="row tools">${tool('mode:path', 'path', 'Path', { on: !erase && !plaza })}${tool('mode:erase', 'erase', 'Erase', { on: erase })}${knows('plaza') ? tool('plaza', 'plaza', 'Plaza', { on: plaza, badge: d.plazas.length < plazasWanted(d.guests) ? `${d.plazas.length}/${plazasWanted(d.guests)}` : '' }) : ''}
    ${knows('lanterns') ? `<button class="tool lamp ${g.z.lanterns ? 'on' : ''} ${g.z.lanterns || !d.guests ? 'done' : cost > g.z.coins ? 'off' : !lane && g.z.coins >= cost * 2.5 ? 'hint' : ''}" data-act="lanterns">${icon('lantern')}<span>${g.z.lanterns ? 'Tonight!' : 'Lanterns'}</span>${g.z.lanterns || !d.guests ? '' : price(cost, g.z)}</button>` : ''}</div>`
}

interface Card { act: string; id: string; gold?: boolean; name: string; small: string; mark?: string; wants: string; foot: string; dim?: boolean; cls?: string }
const card = (c: Card) => `<button class="card ${c.cls ?? ''} ${c.dim ? 'dim' : ''}" data-act="${c.act}"><img src="${thumb(c.id, c.gold)}" alt=""><b>${c.name}<small>${c.small}</small></b>${c.mark ? `<em class="new">${c.mark}</em>` : ''}
  <span class="wants">${c.wants}</span><span class="foot">${c.foot}</span></button>`
/** Kids who move out come first, since they cost nothing. Those who find no room here wait at the end. */
const around = (kids: Card[], list: string[]) => [...kids.filter((c) => !c.dim).map(card), ...list, ...kids.filter((c) => c.dim).map(card)].join('')
/** Ground and space that a home needs before it suits everyone in it. */
const wants = (g: Game, e: Exhibit, tiles: number, ...ids: string[]) => `${needsOf(g.z, e, ...ids).map((n) => `<i class="${n.ok ? 'ok' : ''}">${icon(n.loved ? `h${n.kind}` : `t${n.kind}`)}${n.want}</i>`).join('')}<i class="${tiles <= e.tiles.length ? 'ok' : 'miss'}">${icon('space')}${tiles}</i>`
const draws = (n: number) => `<span class="draw">${icon('guest')}+${n}</span>`
const star = (g: Game, id: string) => (g.z.seen.includes(id) || g.z.phase === 'sandbox' ? '' : `+${BAL.score.species}${icon('star')}`)
/** Kids who are ready for a home of their own, from homes that are full. */
const leavers = (g: Game, into: (species: string) => boolean) => (g.z.research.includes('move') ? g.z.exhibits.flatMap((x) => { const m = x.id !== g.ex && mover(x, true); return m && into(m.family.species) ? [{ from: x.id, a: m.who, s: SPECIES_BY_ID[m.family.species] }] : [] }).slice(0, 4) : [])

/** Who should live in an empty home? */
function choose(g: Game, e: Exhibit): string {
  const z = g.z, list = SPECIES.filter((s) => available(z, s))
  const fits = (s: (typeof SPECIES)[0]) => s.herd * s.space <= e.tiles.length
  // Newest arrivals first, then whatever fits this exhibit.
  list.sort((a, b) => Number(fits(b)) - Number(fits(a)) || Number(z.seen.includes(a.id)) - Number(z.seen.includes(b.id)) || a.cost - b.cost)
  // The coach's pick leads, so its card is always in view.
  const pick = g.guide.cue()?.tap?.match(/adopt:(\w+)/)?.[1]
  if (pick) list.sort((a, b) => Number(b.id === pick) - Number(a.id === pick))
  return `<div class="ctx tip">${icon('paw')}<p>Who should live here?<small>${list.some(fits) ? `${e.tiles.length} tiles of space` : `${e.tiles.length} tiles is too small. Tap Edit`}</small></p>
    <button class="mini" data-act="reshape">${icon('reshape')}<span>Edit</span></button></div>
  <div class="row cards">${around(leavers(g, () => true).map(({ from, a, s }) => ({ act: `moveIn:${from}`, id: s.id, gold: a.golden, name: esc(a.name), small: '+ partner', mark: icon('send'), wants: wants(g, e, 2 * s.space, s.id), foot: `<b>Free</b>${draws(s.draw + s.extra)}`, dim: 2 * s.space > e.tiles.length, cls: 'mover' })), list.map((s) =>
    card({ act: `adopt:${s.id}`, id: s.id, name: s.name, small: `herd of ${s.herd}`, mark: star(g, s.id), wants: wants(g, e, s.herd * s.space, s.id), foot: `${price(priceOf(z, s.id, e.id) * s.herd, z)}${draws(s.draw + (s.herd - 1) * s.extra)}`, dim: !fits(s) })))}</div>`
}
/** Who should join a happy family? */
function invite(g: Game, e: Exhibit): string {
  const z = g.z, host = e.species!, pals = friendsOf(host).map((id) => SPECIES_BY_ID[id]), room = (id: string) => sharedSpace(host, id) <= e.tiles.length
  const here = (s: (typeof SPECIES)[0]) => available(z, s), rank = (s: (typeof SPECIES)[0]) => (here(s) ? (room(s.id) ? 0 : 1) : 2)
  // Secret friends stay a secret until they turn up.
  const list = pals.filter((s) => here(s) || s.biome !== 'secret').sort((a, b) => rank(a) - rank(b) || bondGain(b.id) - bondGain(a.id)), fit = list.some((s) => rank(s) < 2)
  return `<div class="ctx tip">${icon('friends')}<p>Friends for the ${SPECIES_BY_ID[host].plural}<small>${fit ? 'They share the ground and the space' : 'Their friends live in other lands'}</small></p>
    <button class="mini" data-act="reshape">${icon('reshape')}<span>Edit</span></button></div>
  <div class="row cards">${around(leavers(g, (id) => friendsOf(host).includes(id)).map(({ from, a, s }) => ({ act: `moveIn:${from}`, id: s.id, gold: a.golden, name: esc(a.name), small: '+ partner', mark: icon('send'), wants: wants(g, e, sharedSpace(host, s.id), host, s.id), foot: `<b>Free</b>${draws(bondGain(s.id, 2))}`, dim: !room(s.id), cls: 'mover' })), list.map((s) =>
    card({ act: `adopt:${s.id}`, id: s.id, name: s.name, small: here(s) ? `herd of ${s.herd}` : 'far away', mark: here(s) ? star(g, s.id) : icon('lock'), wants: here(s) ? wants(g, e, sharedSpace(host, s.id), host, s.id) : '', foot: here(s) ? `${price(priceOf(z, s.id, e.id) * s.herd, z)}${draws(bondGain(s.id))}` : `<small>${BIOMES[s.biome as 'home'].name}</small>`, dim: !here(s) || !room(s.id), cls: here(s) ? '' : 'away' })))}</div>`
}

function exhibit(g: Game): string {
  const z = g.z, e = z.exhibits.find((x) => x.id === g.ex), i = g.d.byId[g.ex]
  if (!e || !i) return idle(g)
  if (!e.species) return choose(g, e)
  if (g.inviting && !e.friend) return invite(g, e)
  const a = advise(e, i, z), families = familiesOf(e), nameOf = cap(folk(e, ' & '))
  // Friends who already share a home, or could, need two places in the row, so each gets a small button.
  const canInvite = z.research.includes('share') && !e.friend && friendsOf(e.species).length > 0, small = canInvite || !!e.friend
  // One kid moves out at a time.
  const leaver = z.research.includes('move') ? mover(e, true) : undefined
  const slot = (f: (typeof families)[0], info: FamilyInfo) => {
    const s = SPECIES_BY_ID[f.species], cost = priceOf(z, s.id, e.id), kid = leaver?.family.species === f.species ? leaver : undefined
    // One more animal only draws more guests if there is path left for them to stand on.
    const one = Math.ceil((info.best + s.extra) * BAL.crowd[info.face as 'green']) - info.draw, more = Math.min(i.draw + one, i.room) - i.guests
    if (hasRoom(e, f)) {
      const worth = more > 0 ? `+${more} ${more === 1 ? 'guest' : 'guests'}` : !i.spots ? 'no path yet' : i.draw + one > i.guests ? 'path is full' : info.face === 'red' ? 'not happy yet' : 'no more guests'
      return small ? `<button class="act add" data-act="adopt:${s.id}" aria-label="Add one: ${s.name}"><img src="${thumb(s.id)}" alt=""><span>Add one</span>${price(cost, z)}</button>`
        : `<button class="act wide" data-act="adopt:${s.id}"><img src="${thumb(s.id)}" alt=""><span>Add one<small>${worth}</small></span>${price(cost, z)}</button>`
    }
    if (kid) return small ? `<button class="act add" data-act="moveOut"><img src="${thumb(s.id, kid.who.golden)}" alt=""><span>Move out</span>${icon('send', 'corner')}</button>`
      : `<button class="act wide" data-act="moveOut"><img src="${thumb(s.id, kid.who.golden)}" alt=""><span>${esc(kid.who.name)}<small>can move out</small></span>${icon('go')}</button>`
    const short = tilesFor(f, 1) - e.tiles.length
    return small ? `<button class="act add full" data-act="reshape"><img src="${thumb(s.id)}" alt=""><span>Full</span></button>`
      : `<button class="act wide full" data-act="reshape"><img src="${thumb(s.id)}" alt=""><span>No room<small>needs ${short} more ${short === 1 ? 'tile' : 'tiles'}</small></span></button>`
  }
  const count = (have: number, want: number, ok = have >= want) => `<em class="${ok ? 'ok' : 'miss'}">${ok ? icon('check') : `${have}/${want}`}</em>`
  const on = g.paint === null ? undefined : i.needs.find((n) => n.kind === g.paint)
  const doing = g.paint === null || g.paint === a.paint ? a.text : on?.loved && on.known && !on.ok ? HABITATS[on.kind].how : `Slide over tiles to ${WORK[g.paint]}`
  const title = `<b class="${nameOf.length > 18 ? 'long' : ''}">${nameOf}</b>`
  // A favorite that is still to be learned leads to Research.
  const says = a.learn && g.paint === null && g.guide.allows('research') ? `<button class="says" data-act="learn:${a.learn}">${title}<small>${a.text}${icon('go')}</small></button>` : `<p>${title}<small>${doing}</small></p>`
  // The first invitation is pointed out. After that, it is up to the player.
  const first = a.fix === 'friends' && !z.exhibits.some((x) => x.friend)
  return `<button class="needs" data-act="land" aria-label="What they need"><span>${i.needs.map((n) => `<i class="${n.ok ? 'ok' : 'miss'}">${icon(grown(n) ? `h${n.kind}` : `t${n.kind}`)}${tally(n)}</i>`).join('')}</span></button><div class="ctx who">${faceIcon(i.face)}${says}<button class="visit draws ${i.guests < i.best ? 'less' : ''}" data-act="sheet:why" aria-label="Why ${i.guests} guests?">${icon('guest')}<b>${i.guests}</b><small>${i.guests < i.best ? `could be ${i.best}` : 'guests a day'}</small>${icon('info', 'why')}</button></div>
  <div class="row acts">${families.map((f, k) => slot(f, i.families[k])).join('')}${canInvite ? `<button class="act ${first ? 'hint' : i.face === 'green' ? '' : 'off'}" data-act="invite">${icon('friends')}<span>Friends</span>${a.fix === 'friends' ? '<em class="plain">+</em>' : ''}</button>` : ''}
    <button class="act ${a.fix === 'toy' && !z.exhibits.some((x) => x.toy) ? 'hint' : ''}" data-act="sheet:family">${icon(hasNest(z, e.id) ? 'nest' : 'heart')}<span>Family</span><em class="plain">${everyone(e).length}</em></button>
    <button class="act ${a.fix === 'room' ? 'hint' : ''}" data-act="reshape">${icon('fence')}<span>${small ? 'Fence' : 'Edit fence'}</span><em class="plain" aria-label="${e.tiles.length} tiles">${e.tiles.length}</em></button>
    <button class="act ${a.fix === 'path' ? 'hint' : ''}" data-act="watch">${icon('path')}<span>Path</span>${i.draw ? count(i.spots, i.spotsWanted) : ''}</button></div>`
}

/** The big button on the right always finishes what you are doing. */
function finish(g: Game): string {
  if (g.running) return `<button class="open ${g.shot && g.shot.step !== 'ready' ? 'off' : ''}" data-act="open">${icon('skip')}<span>Skip</span></button>`
  if (g.mode === 'idle' && g.paint === null) {
    const last = g.z.phase === 'build' && g.z.day === BAL.daysPerSeason
    return `<button class="open ${g.guide.allows('open') ? '' : 'off'}" data-act="open">${icon('gate')}<span>${last ? 'Final day' : 'Open gates'}</span></button>`
  }
  if (g.mode !== 'fence') return `<button class="open done" data-act="cancel">${icon(g.inviting ? 'back' : 'check')}<span>${g.inviting ? 'Not now' : 'Done'}</span></button>`
  const ex = g.reshaping ? g.ex : null, bad = g.fenceTrouble()
  const cost = fenceCost(g.z, g.outline.size, ex)
  return `<button class="open ${bad || cost > g.z.coins ? 'off' : ''}" data-act="confirmFence">${icon('check')}<span>${g.reshaping ? 'Save' : 'Build it'}</span>${cost ? price(cost, g.z) : ''}</button>`
}
/** While the gates are open: the sun crosses the sky and the day's numbers count up. */
function today(g: Game): string {
  const t = g.tally, tile = (art: string, n: string, name: string) => `<div>${art}<p><b>${n}</b>${name}</p></div>`
  return `<div class="ctx sky" style="--day:${t.length}ms;--gone:${Math.round(performance.now() - t.start)}ms"><p>Day ${g.report!.day}</p><span><i>${icon('sun')}</i></span><p>${g.evening ? 'Good night!' : 'Open'}</p></div>
  <div class="row counts">${tile(`<img src="${thumb('guests')}" alt="">`, String(t.guests), t.guests === 1 ? 'guest' : 'guests')}${tile(icon('coin'), `+${t.coins}`, 'coins')}</div>`
}
export function dock(g: Game): string {
  const body = g.running ? today(g) : g.mode === 'fence' ? fence(g) : g.mode === 'path' || g.mode === 'erase' ? path(g) : g.mode === 'exhibit' ? exhibit(g) : idle(g)
  return `<div class="body">${body}</div>
  <div class="main ${g.running ? 'busy' : ''}">
    ${g.running && g.shot ? `<button class="snap ${g.shot.step}" data-act="photo">${icon('camera')}<span>${g.shot.step === 'ready' ? 'Photo!' : 'Smile!'}</span></button>` : `${g.mode === 'fence' ? `<button class="round" data-act="cancel">${icon('close')}<span>Cancel</span></button>` : `<button class="round ${g.history.length ? '' : 'off'}" data-act="undo">${icon('undo')}<span>Undo</span></button>`}
    <button class="round" data-act="zoom">${icon(g.zoomedIn ? 'zoomOut' : 'zoomIn')}<span>${g.zoomedIn ? 'See all' : 'Closer'}</span></button>`}
    ${finish(g)}
  </div>`
}

/** The coach's speech card, or a note about animals that need help. */
export function coach(g: Game): string {
  const c = g.guide.cue()
  if (c) return `<div class="say">${`<img src="${thumb('penguin')}" alt="">`}<p>${esc(c.text)}</p>${c.next ? `<button class="next" data-act="coach">${c.next}</button>` : ''}${g.guide.on ? `<button class="quit" data-act="quitGuide" aria-label="Skip the guide">${icon('close')}</button>` : ''}</div>`
  if (g.running || g.sheet || g.mode !== 'idle' || g.paint !== null || g.guide.on || g.z.phase === 'finale') return ''
  const todo = g.attention()
  if (!todo.length) {
    const land = g.cutOff(), z = g.z, { guests, plazas } = g.d, note = (act: string, ic: string, text: string, gain = '') => `<button class="alert" data-act="${act}">${icon(ic)}<span>${text}</span>${gain}${icon('go')}</button>`
    if (land) return note('road', 'noPath', `No path leads into the ${land}`)
    if (z.research.includes('plaza') && plazas.length < plazasWanted(guests) && guests >= 8 && g.squareSpot().length) return note('plaza', 'plaza', plazas.length ? 'The snack line is long. Add a plaza' : 'Hungry guests would love a plaza')
    // Lanterns come up once they no longer compete with building.
    if (z.research.includes('lanterns') && !z.lanterns && guests && z.coins >= lanternCost(guests) * 2.5) return note('mode:path', 'lantern', 'A fine night for lanterns', gainChip(lanternGuests(guests)))
    return ''
  }
  const e = g.z.exhibits.find((x) => x.id === todo[0])!, i = g.d.byId[todo[0]], a = advise(e, i, g.z)
  return `<button class="alert" data-act="help:${todo[0]}">${i.face === 'green' ? icon('noPath') : faceIcon(i.face)}<span>${e.species ? cap(folk(e)) : 'An exhibit'} ${a.short}</span>${gainChip(a.gain)}${icon('go')}</button>`
}
