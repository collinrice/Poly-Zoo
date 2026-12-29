/** A plain planner that plays like a sensible person: build a rectangle, link a path, fill it. */
import { BAL } from '../src/data/balance.ts'
import { GROUP } from '../src/data/invites.ts'
import { RESEARCH, type ArmId } from '../src/data/research.ts'
import { SPECIES, SPECIES_BY_ID, type Species } from '../src/data/species.ts'
import { HABITATS, HABITAT_BY_ID } from '../src/data/habitats.ts'
import { POSTER_BY_ID } from '../src/data/posters.ts'
import { TOYS, TOY_BY_ID } from '../src/data/toys.ts'
import { compute, familiesOf, greatSize, hasRoom, kindsOf, knows, mover, plazasWanted, sharedSpace, sleeps } from '../src/sim/derive.ts'
import { CELLS, GW, N4, PLOT, SLOTS, slotTiles, xOf, yOf } from '../src/sim/grid.ts'
import { laneFor, nextPaint, plazaSpot, wayTo } from '../src/sim/plan.ts'
import { friendsOf } from '../src/data/friends.ts'
import { applyTo, available, bondGain, canResearch, faraway, lanternCost, newZoo, priceOf, researchCost, researchOpen, sendPrice, toyCost } from '../src/sim/reduce.ts'
import type { Zoo } from '../src/sim/types.ts'

export interface Style {
  name: string
  care: number
  family: number
  crowd: number
  /** Arms in buying order, or [] to skip research. */
  arms: ArmId[]
  /** Share of days on which the player does something useful. */
  focus: number
  /** Picks at random from this many decent ideas instead of the best one. */
  sloppy: number
}
export const STYLES: Style[] = [
  { name: 'casual', care: 1, family: 1, crowd: 1, arms: ['habitat', 'paths', 'family'], focus: 0.35, sloppy: 14 },
  { name: 'balanced', care: 1, family: 1, crowd: 1, arms: ['habitat', 'paths', 'family'], focus: 1, sloppy: 1 },
  { name: 'care', care: 2, family: 0.8, crowd: 0.8, arms: ['habitat', 'family', 'paths'], focus: 1, sloppy: 1 },
  { name: 'family', care: 0.8, family: 2, crowd: 0.8, arms: ['family', 'habitat', 'paths'], focus: 1, sloppy: 1 },
  { name: 'crowd', care: 0.8, family: 0.7, crowd: 2, arms: ['paths', 'habitat', 'family'], focus: 1, sloppy: 1 },
  { name: 'noresearch', care: 1, family: 1, crowd: 1, arms: [], focus: 1, sloppy: 1 },
]

const homesOf = (z: Zoo, id: string) => z.exhibits.filter((e) => kindsOf(e).includes(id)).length
interface Plan { tiles: number[]; path: number[]; paints: number; sp: Species; cost: number; value: number }

const SHAPES: [number, number][] = [[4, 3], [3, 4], [6, 2], [2, 6], [5, 3], [3, 5], [4, 4], [6, 3], [3, 6], [5, 4], [4, 5], [6, 4], [4, 6], [5, 5], [6, 5], [5, 6], [6, 6]]

/** About how many tiles a home would need painted. Favorites take a little more, to put them together. */
const paintsFor = (z: Zoo, tiles: number[], sp: Species) => Object.entries(sp.needs).reduce((n, [t, want]) => n + Math.max(0, want! - tiles.filter((c) => z.ground[c] === Number(t)).length), sp.loves.length)
/** Paints whatever glows until the home has all it can have. Someone careless leaves the last bit out. */
function fixUp(z: Zoo, ex: number, act: (a: Parameters<typeof applyTo>[1]) => void, strokes = 9) {
  const e = z.exhibits.find((x) => x.id === ex)!
  for (let p = nextPaint(z, e); p && strokes > 0 && z.coins; p = nextPaint(z, e), strokes--) act({ type: 'paint', tiles: p.tiles.slice(0, z.coins), terrain: p.paint })
}

/** Land kept free for a main road through each plot to the next one, as anyone would after the first time. */
const roads = new WeakMap<Zoo, { set: Set<number>; plots: number }>()
function mainRoad(z: Zoo): Set<number> {
  let r = roads.get(z)
  if (!r) roads.set(z, (r = { set: new Set(), plots: 0 }))
  if (r.plots === z.plots.length || !SLOTS[z.plots.length]) return r.set
  r.plots = z.plots.length
  const [px, py] = SLOTS[r.plots - 1], [nx, ny] = SLOTS[r.plots], inside = (t: number) => Math.floor(xOf(t) / PLOT) === px && Math.floor(yOf(t) / PLOT) === py
  const edge = (t: number) => inside(t) && (nx < px ? xOf(t) === px * PLOT && Math.abs(yOf(t) - py * PLOT - PLOT / 2 + 0.5) < 1 : yOf(t) === ny * PLOT + PLOT && Math.abs(xOf(t) - px * PLOT - PLOT / 2 + 0.5) < 1)
  for (const t of wayTo(z, compute(z).linked, edge) ?? []) r.set.add(t)
  return r.set
}

function plans(z: Zoo, st: Style, budget: number, only?: string, avoid?: Set<number>): Plan[] {
  const d = compute(z)
  const out: Plan[] = []
  const owned = new Set(z.exhibits.flatMap(kindsOf))
  const cells = z.plots.flatMap((_, i) => slotTiles(i))
  const cheapest = Math.min(...SPECIES.filter((s) => available(z, s) && (!only || s.id === only)).map((s) => priceOf(z, s.id, null) * s.herd))
  if (cheapest > budget) return []
  const road = mainRoad(z), free = (t: number) => z.ground[t] >= 0 && !z.owner[t] && !z.over[t] && !avoid?.has(t) && !road.has(t)
  const rects = SHAPES.map(([w, h]) => {
    const found: number[][] = []
    for (const c of cells) {
      const x = xOf(c), y = yOf(c)
      if ((x + y) % 3 || x + w > GW || c + (h - 1) * GW >= CELLS) continue
      const tiles: number[] = []
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (free(c + j * GW + i)) tiles.push(c + j * GW + i)
      if (tiles.length === w * h) found.push(tiles)
    }
    return found
  })
  for (const sp of SPECIES) {
    if (!available(z, sp) || (only && sp.id !== only)) continue
    const animals = priceOf(z, sp.id, null) * sp.herd
    if (animals > budget) continue
    const needN = Object.values(sp.needs).reduce((a, b) => a + b!, 0)
    const spare = st.family > 1 ? 2 : 1
    const least = Math.max(BAL.minFence, needN, sp.herd * sp.space)
    const roomy = Math.min(BAL.maxFence, Math.max(least, (sp.herd + spare) * sp.space))
    for (const [k, [w, h]] of SHAPES.entries()) {
      if (w * h < least || w * h > roomy + 4) continue
      for (const tiles of rects[k]) {
        const paints = paintsFor(z, tiles, sp)
        const rough = animals + tiles.length + paints
        if (rough > budget) continue
        const base = (sp.draw + (sp.herd - 1) * sp.extra) * (sp.loves.every((k) => knows(z, k)) ? 1 : 0.6)
        const value = base * (0.5 + st.crowd * 0.5) + st.care * 2 + st.family * (owned.has(sp.id) ? 1 : 3) + (w * h >= roomy ? st.family * 2 : 0)
        out.push({ tiles, path: [], paints, sp, cost: rough, value: value - tiles.length * 0.25 - paints * 0.3 })
      }
    }
  }
  // The richer the player, the more land matters and the less price does.
  const rank = (p: Plan) => p.value / (p.cost + 12 + (p.tiles.length + p.path.length) * (only ? 0 : budget / 12))
  out.sort((a, b) => rank(b) - rank(a) || b.value - a.value)
  const good: Plan[] = []
  for (const p of out.slice(0, 40)) {
    const base = p.sp.draw + (p.sp.herd - 1) * p.sp.extra
    const path = laneFor(z, d.linked, p.tiles, base)
    if (!path || p.cost + path.length > budget || path.some((t) => avoid?.has(t))) continue
    good.push({ ...p, path, cost: p.cost + path.length, value: p.value - path.length * 0.5 })
  }
  return good.sort((a, b) => rank(b) - rank(a))
}

export interface Log { stars: number[]; totals: number[]; share: [number, number, number][]; dolphin: number; researchDone: number; treeSeason: number; guests: number[]; coins: number[]; species: number; seed: number; actions: number[]; /** Great herds, toys and shared homes in the end. */ herds: number; toys: number; shared: number }

export function play(seed: number, st: Style, watch?: (z: Zoo) => void): Log {
  const z = newZoo(seed)
  const log: Log = { stars: [], totals: [], share: [], dolphin: 99, researchDone: 0, treeSeason: 99, guests: [], coins: [], species: 0, seed, actions: [], herds: 0, toys: 0, shared: 0 }
  let r = seed * 7 + 13
  const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  let acts = 0
  const act = (a: Parameters<typeof applyTo>[1]) => { applyTo(z, a); acts++ }

  while (z.phase !== 'finale') {
    watch?.(z)
    if (z.phase === 'seasonEnd') {
      const res = z.results[z.results.length - 1]
      const crowd = Math.floor(res.score.crowd / BAL.score.guestsPerPoint)
      log.stars.push(res.stars); log.totals.push(res.total)
      log.share.push([res.score.care / res.total, res.score.family / res.total, crowd / res.total])
      log.guests.push(z.lastGuests); log.coins.push(z.coins); log.actions.push(acts); acts = 0
      act({ type: 'choosePlot', biome: z.offer[rnd() < 0.5 ? 0 : 1] })
      act({ type: 'poster', pick: st.sloppy > 1 ? (rnd() < 0.5 ? 0 : 1) : worth(z, st, 0) >= worth(z, st, 1) ? 0 : 1 })
      continue
    }
    if (rnd() < st.focus) turn(z, st, act, rnd)
    if (log.dolphin === 99 && z.exhibits.some((e) => familiesOf(e).some((f) => f.species === 'dolphin' && f.animals.length >= 2))) log.dolphin = (z.season - 1) * 15 + z.day
    act({ type: 'openGates' })
    const cards = z.morning?.map((c) => GROUP[c.reward])
    if (cards) { const want = Math.max(cards.indexOf('family') >= 0 ? st.family : 0, cards.indexOf('crowd') >= 0 ? st.crowd : 0) > 1 ? (st.family > 1 ? 'family' : 'crowd') : '', i = cards.indexOf(want as never); act({ type: 'choose', card: (i < 0 ? Math.floor(rnd() * 2) : i) as 0 | 1 }) }
    if (log.treeSeason === 99 && z.research.length === RESEARCH.length) log.treeSeason = z.season
  }
  watch?.(z)
  const res = z.results[z.results.length - 1]
  const crowd = Math.floor(res.score.crowd / BAL.score.guestsPerPoint)
  log.stars.push(res.stars); log.totals.push(res.total)
  log.share.push([res.score.care / res.total, res.score.family / res.total, crowd / res.total])
  log.guests.push(z.lastGuests); log.coins.push(z.coins); log.actions.push(acts)
  log.researchDone = z.research.length
  log.species = z.seen.length
  log.herds = compute(z).list.reduce((n, i) => n + i.families.filter((f) => f.great).length, 0)
  log.toys = z.exhibits.filter((e) => e.toy).length; log.shared = z.exhibits.filter((e) => e.friend).length
  return log
}

/** Roughly how many points a poster would add each day, as the zoo stands. */
function worth(z: Zoo, st: Style, k: 0 | 1): number {
  const p = POSTER_BY_ID[z.posters![k]], happy = compute(z).list.filter((i) => i.face === 'green')
  if (p.paint !== undefined) return happy.flatMap((i) => i.families).filter((f) => SPECIES_BY_ID[f.species].needs[p.paint!]).length
  if (p.id === 'friends') return happy.filter((i) => i.families.length > 1).length * 2
  if (p.id === 'play') return z.exhibits.reduce((n, e) => n + (e.toy ? TOY_BY_ID[e.toy].points : 0), 0)
  return p.id === 'baby' ? happy.length * 0.6 * st.family : (z.lastGuests / BAL.score.guestsPerPoint) * 0.7 * st.crowd
}
/** A home with as much open land around it as it takes for a great herd, or null if there is too little. */
function widen(z: Zoo, tiles: number[], size: number): number[] | null {
  const road = mainRoad(z), set = new Set(tiles), cx = tiles.reduce((n, t) => n + xOf(t), 0) / tiles.length, cy = tiles.reduce((n, t) => n + yOf(t), 0) / tiles.length
  while (set.size < size) {
    const edge = [...new Set([...set].flatMap((t) => N4[t]))].filter((t) => !set.has(t) && z.ground[t] >= 0 && !z.owner[t] && !z.over[t] && !road.has(t))
    if (!edge.length) return null
    set.add(edge.reduce((a, b) => (Math.hypot(xOf(a) - cx, yOf(a) - cy) <= Math.hypot(xOf(b) - cx, yOf(b) - cy) ? a : b)))
  }
  return [...set]
}

function turn(z: Zoo, st: Style, act: (a: Parameters<typeof applyTo>[1]) => void, rnd: () => number) {
  let d = compute(z)
  // Kids from a full home get one of their own, if there is land for it and they are not too common a sight.
  if (z.research.includes('move') && st.sloppy === 1) for (const e of [...z.exhibits]) {
    const kid = mover(e, true), sp = kid ? SPECIES_BY_ID[kid.family.species] : null
    if (!sp || homesOf(z, sp.id) > 2) continue
    const p = plans(z, st, z.coins + 1e5, sp.id)[0], cost = p ? p.cost - priceOf(z, sp.id, null) * sp.herd : 0
    if (!p || cost > z.coins || p.tiles.length < 2 * sp.space) continue
    act({ type: 'fence', ex: null, tiles: p.tiles })
    const to = z.exhibits[z.exhibits.length - 1].id
    if (p.path.length) act({ type: 'path', tiles: p.path })
    act({ type: 'move', ex: e.id, to })
    fixUp(z, to, act)
    d = compute(z)
  }
  // Someone goes on a journey each day, in the hope of a letter.
  if (z.research.includes('pals') && !z.mailed && faraway(z).length) {
    const e = z.exhibits.find((x) => mover(x, true))
    if (e) act({ type: 'send', ex: e.id, animal: mover(e, true)!.who.id })
  }
  d = compute(z)
  // Move grown animals on when an exhibit is full, so babies keep coming.
  if (st.family >= 1) for (const e of z.exhibits) for (const [k, f] of familiesOf(e).entries()) {
    const i = d.byId[e.id].families[k], sp = SPECIES_BY_ID[f.species]
    if (i.full && i.adults > sp.herd && !i.great && sendPrice(sp.id) > 0) act({ type: 'send', ex: e.id, animal: f.animals.find((x) => !x.baby)!.id })
  }
  d = compute(z)
  // Upgrades, once they cost about two days of income.
  if (st.arms.length && researchOpen(z) && (z.seen.includes('dolphin') || z.season > 1)) {
    // A habitat is worth learning once someone here loves it.
    const wanted = new Set(z.exhibits.flatMap((e) => kindsOf(e).flatMap((k) => SPECIES_BY_ID[k].loves)).map((k) => HABITATS[k].id as string))
    const open = RESEARCH.filter((n) => canResearch(z, n.id) === 'ready' && (!(n.id in HABITAT_BY_ID) || n.id === 'reeds' || wanted.has(n.id) || z.coins > d.guests * 6))
    const dear = (n: (typeof open)[0]) => researchCost(z, n.id) * (1 + st.arms.indexOf(n.arm) * 0.7) * (wanted.has(n.id) ? 0.5 : 1)
    open.sort((a, b) => dear(a) - dear(b))
    const n = open[0]
    const cost = n ? researchCost(z, n.id) : 0
    if (n && z.coins >= cost && cost <= Math.max(16, d.guests * 1.5)) act({ type: 'research', id: n.id })
  }
  // Homes that could be happier now, with a habitat learned since.
  for (const e of z.exhibits) if (e.species && d.byId[e.id].face !== 'green' && rnd() < (st.sloppy > 1 ? 0.5 : 1)) fixUp(z, e.id, act)
  d = compute(z)
  // A plaza for every crowd that can keep one busy.
  if (z.research.includes('plaza') && d.plazas.length < Math.min(plazasWanted(d.guests), st.sloppy > 1 ? 2 : 9)) { const tiles = plazaSpot(z, d.linked); if (tiles.length && tiles.length <= z.coins) act({ type: 'path', tiles }) }
  // Follow the dolphin wish: two starter exhibits, then save up.
  const wantsPool = !z.seen.includes('dolphin')
  const saving = wantsPool && z.exhibits.length >= 2
  const pool = wantsPool ? plans(z, st, 999, 'dolphin').sort((a, b) => a.cost - b.cost)[0] : undefined
  const avoid = new Set(pool ? [...pool.tiles, ...pool.path] : [])
  for (let guard = 0; guard < 3; guard++) {
    const goal = pool && !z.seen.includes('dolphin')
    if (goal && z.exhibits.length >= 2 && pool.cost > z.coins) break
    const p = goal && pool.cost <= z.coins ? pool : plans(z, st, z.coins, undefined, goal ? avoid : undefined).slice(0, st.sloppy).at(Math.floor(rnd() * 0.999 * st.sloppy) % 99) ?? plans(z, st, z.coins, undefined, goal ? avoid : undefined)[0]
    if (!p) break
    act({ type: 'fence', ex: null, tiles: p.tiles })
    const ex = z.exhibits[z.exhibits.length - 1].id
    if (p.path.length) act({ type: 'path', tiles: p.path })
    for (let i = 0; i < p.sp.herd; i++) act({ type: 'adopt', ex, species: p.sp.id })
    fixUp(z, ex, act, st.sloppy > 1 && rnd() < 0.35 ? 1 : 9)
  }
  // Friends move in where they are worth the most for their price, once the home has a path for them.
  if (z.research.includes('share') && !saving) for (let guard = 0; guard < 2; guard++) {
    d = compute(z)
    const offers = z.exhibits.filter((e) => e.species && !e.friend && d.byId[e.id].face === 'green').flatMap((e) => friendsOf(e.species!).filter((id) => available(z, SPECIES_BY_ID[id]) && SPECIES_BY_ID[id].loves.every((k) => knows(z, k)) && e.tiles.length >= sharedSpace(e.species!, id)).map((id) => {
      const s = SPECIES_BY_ID[id], cost = priceOf(z, id, e.id) * s.herd, gain = bondGain(id)
      return { e, id, s, cost, rank: (gain * (0.5 + st.crowd * 0.5) + st.family * 3 + st.care * 2) / (cost + 12) }
    })).filter((o) => o.cost * 1.15 + 6 < z.coins).sort((a, b) => b.rank - a.rank)
    const o = offers[Math.floor(rnd() * 0.999 * Math.min(offers.length, st.sloppy))]
    if (!o) break
    for (let i = 0; i < o.s.herd; i++) act({ type: 'adopt', ex: o.e.id, species: o.id })
    fixUp(z, o.e.id, act, st.sloppy > 1 && rnd() < 0.35 ? 1 : 9)
  }
  // A family that is close to a great herd gets the land and the company to become one.
  if (z.research.includes('great') && !saving) {
    d = compute(z)
    const near = z.exhibits.flatMap((e) => familiesOf(e).map((f, k) => {
      const i = d.byId[e.id].families[k], s = SPECIES_BY_ID[f.species], size = greatSize(f.species), more = size - i.adults, tiles = i.great || i.face !== 'green' ? null : widen(z, e.tiles, Math.max(e.tiles.length, size * s.space))
      return tiles && { e, s, more, tiles, cost: tiles.length - e.tiles.length + Math.max(0, size - f.animals.length) * priceOf(z, s.id, e.id) }
    })).filter((o) => !!o).filter((o) => o.cost * 1.2 + 10 < z.coins).sort((a, b) => a.cost - b.cost)
    const o = near[Math.floor(rnd() * 0.999 * Math.min(near.length, st.sloppy))]
    if (o && (st.sloppy === 1 || rnd() < 0.3)) {
      if (o.tiles.length > o.e.tiles.length) act({ type: 'fence', ex: o.e.id, tiles: o.tiles })
      while (familiesOf(o.e).find((f) => f.species === o.s.id)!.animals.length < greatSize(o.s.id) && sleeps(o.e, o.s.id) >= greatSize(o.s.id)) act({ type: 'adopt', ex: o.e.id, species: o.s.id })
      fixUp(z, o.e.id, act)
    }
  }
  // Something to play with, once it costs about a day of income or there is plenty to spare.
  if (z.research.includes('toys') && !saving) for (let guard = 0; guard < 3; guard++) {
    d = compute(z)
    const offers = z.exhibits.filter((e) => d.byId[e.id].face === 'green').flatMap((e) => TOYS.map((t) => ({ e, t, cost: toyCost(z, e, t.id), more: t.points - (e.toy ? TOY_BY_ID[e.toy].points : 0) }))).filter((o) => o.more > 0 && o.cost * (st.care > 1 ? 1.3 : 2) < z.coins).sort((a, b) => b.more / b.cost - a.more / a.cost)
    if (!offers.length || (st.sloppy > 1 && rnd() < 0.6)) break
    act({ type: 'toy', ex: offers[0].e.id, toy: offers[0].t.id })
  }
  // Rich and out of land: replace the weakest exhibit once in a while.
  if (st.sloppy === 1 && z.exhibits.length > 5 && z.day % 3 === 0 && z.day < 13) {
    d = compute(z)
    const weak = [...d.list].sort((a, b) => a.guests - b.guests)[0]
    if (z.coins > 8 * d.guests && !weak.families.some((f) => f.great)) act({ type: 'demolish', ex: weak.id })
  }
  // Spare money goes on bigger herds where a viewing spot is waiting.
  d = compute(z)
  if (!saving && st.sloppy === 1) for (const e of z.exhibits) {
    const i = d.byId[e.id]
    for (const f of familiesOf(e)) if (z.coins > priceOf(z, f.species, e.id) * 2.5 && hasRoom(e, f) && i.room > i.draw) act({ type: 'adopt', ex: e.id, species: f.species })
  }
  // More path where people are turned away.
  d = compute(z)
  if (!saving && st.sloppy === 1) for (const e of z.exhibits) {
    const i = d.byId[e.id], tiles = i.draw > i.room ? laneFor(z, d.linked, e.tiles, i.draw) : null
    if (tiles?.length && tiles.length <= z.coins / 4) { act({ type: 'path', tiles }); d = compute(z) }
  }
  // What is left over buys a big evening.
  d = compute(z)
  if (z.research.includes('lanterns') && d.guests && !saving && lanternCost(d.guests) < z.coins * (st.sloppy > 1 ? 0.3 : 0.5)) act({ type: 'lanterns' })
}
