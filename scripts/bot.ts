/** A plain planner that plays like a sensible person: build a rectangle, link a path, fill it. */
import { BAL } from '../src/data/balance.ts'
import { RESEARCH, RING_COST } from '../src/data/research.ts'
import { SPECIES, SPECIES_BY_ID, type Species } from '../src/data/species.ts'
import { compute, spaceDiscount, perSpot } from '../src/sim/derive.ts'
import { CELLS, GW, N4, N8, slotTiles, xOf, yOf } from '../src/sim/grid.ts'
import { applyTo, available, canResearch, newZoo, priceOf, researchOpen, sendPrice } from '../src/sim/reduce.ts'
import type { Terrain, Zoo } from '../src/sim/types.ts'

export interface Style {
  name: string
  care: number
  family: number
  crowd: number
  /** Arms in buying order, or [] to skip research. */
  arms: ('care' | 'family' | 'crowd')[]
  /** Share of days on which the player does something useful. */
  focus: number
  /** Picks at random from this many decent ideas instead of the best one. */
  sloppy: number
}
export const STYLES: Style[] = [
  { name: 'casual', care: 1, family: 1, crowd: 1, arms: ['crowd', 'family', 'care'], focus: 0.35, sloppy: 14 },
  { name: 'balanced', care: 1, family: 1, crowd: 1, arms: ['crowd', 'care', 'family'], focus: 1, sloppy: 1 },
  { name: 'care', care: 2, family: 0.8, crowd: 0.8, arms: ['care', 'crowd', 'family'], focus: 1, sloppy: 1 },
  { name: 'family', care: 0.8, family: 2, crowd: 0.8, arms: ['family', 'crowd', 'care'], focus: 1, sloppy: 1 },
  { name: 'crowd', care: 0.8, family: 0.7, crowd: 2, arms: ['crowd', 'care', 'family'], focus: 1, sloppy: 1 },
  { name: 'noresearch', care: 1, family: 1, crowd: 1, arms: [], focus: 1, sloppy: 1 },
]

interface Plan { tiles: number[]; path: number[]; paints: [number, Terrain][]; sp: Species; cost: number; value: number }

const SHAPES: [number, number][] = [[2, 2], [3, 2], [2, 3], [4, 2], [2, 4], [3, 3], [5, 2], [2, 5], [4, 3], [3, 4], [4, 4]]

function paintsFor(z: Zoo, tiles: number[], sp: Species): [number, Terrain][] | null {
  const left = new Set(tiles)
  const out: [number, Terrain][] = []
  const wants = Object.entries(sp.needs).map(([t, n]) => [Number(t) as Terrain, n!] as const)
  if (wants.reduce((n, w) => n + w[1], 0) > tiles.length) return null
  // Pools first, as a run through the rectangle so they connect.
  wants.sort((a, b) => Number(b[0] === 3) - Number(a[0] === 3))
  const snake = [...tiles].sort((a, b) => yOf(a) - yOf(b) || (yOf(a) % 2 ? xOf(b) - xOf(a) : xOf(a) - xOf(b)))
  for (const [t, n] of wants) {
    let need = n
    if (sp.pool && t === 3) {
      let best = 0, bestHave = -1
      for (let i = 0; i + n <= snake.length; i++) {
        const have = snake.slice(i, i + n).filter((c) => z.ground[c] === 3).length
        if (have > bestHave) { best = i; bestHave = have }
      }
      for (const c of snake.slice(best, best + n)) { left.delete(c); if (z.ground[c] !== 3) out.push([c, 3]) }
      continue
    }
    for (const c of [...left]) if (need && z.ground[c] === t) { left.delete(c); need-- }
    const spare = [...left].filter((c) => !wants.some((w) => w[0] === z.ground[c]))
    for (const c of [...spare, ...left]) if (need && left.has(c)) { left.delete(c); out.push([c, t]); need-- }
    if (need) return null
  }
  return out
}

function pathFor(z: Zoo, linked: Set<number>, tiles: number[], spots: number): number[] | null {
  const rect = new Set(tiles)
  const edge = new Set(tiles.flatMap((t) => N4[t]).filter((t) => !rect.has(t)))
  const open = (t: number) => z.ground[t] >= 0 && !z.owner[t] && !rect.has(t) && z.over[t] < 2
  const out: number[] = []
  const have = new Set(linked)
  const count = () => [...edge].filter((t) => have.has(t)).length
  for (let guard = 0; guard < 8 && count() < spots; guard++) {
    const from = new Map<number, number>()
    let front = [...have], hit = -1
    const seen = new Set(have)
    while (front.length && hit < 0) {
      const next: number[] = []
      for (const t of front) for (const n of N4[t]) {
        if (seen.has(n) || !open(n)) continue
        seen.add(n); from.set(n, t)
        if (edge.has(n)) { hit = n; break }
        next.push(n)
      }
      front = next
    }
    if (hit < 0) break
    for (let t = hit; !have.has(t);) { if (z.over[t] !== 1) out.push(t); const p = from.get(t)!; have.add(t); t = p }
  }
  return count() ? out : null
}

function plans(z: Zoo, st: Style, budget: number, only?: string, avoid?: Set<number>): Plan[] {
  const d = compute(z)
  const out: Plan[] = []
  const owned = new Set(z.exhibits.map((e) => e.species))
  const cells = z.plots.flatMap((_, i) => slotTiles(i))
  const cheapest = Math.min(...SPECIES.filter((s) => available(z, s) && (!only || s.id === only)).map((s) => priceOf(z, s.id) * s.herd))
  if (cheapest > budget) return []
  const free = (t: number) => z.ground[t] >= 0 && !z.owner[t] && !z.over[t] && !avoid?.has(t)
  const rects = SHAPES.map(([w, h]) => {
    const found: number[][] = []
    for (const c of cells) {
      const x = xOf(c), y = yOf(c)
      if ((x + y) % 2 || x + w > GW || c + (h - 1) * GW >= CELLS) continue
      const tiles: number[] = []
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (free(c + j * GW + i)) tiles.push(c + j * GW + i)
      if (tiles.length === w * h) found.push(tiles)
    }
    return found
  })
  for (const sp of SPECIES) {
    if (!available(z, sp) || (only && sp.id !== only)) continue
    const animals = priceOf(z, sp.id) * sp.herd
    if (animals > budget) continue
    const needN = Object.values(sp.needs).reduce((a, b) => a + b!, 0)
    const spare = st.family > 1 ? 2 : 1
    const least = Math.max(4, needN, sp.herd * sp.space - spaceDiscount(z))
    const roomy = Math.min(16, Math.max(least, (sp.herd + spare) * sp.space - spaceDiscount(z)))
    for (const [k, [w, h]] of SHAPES.entries()) {
      if (w * h < least || w * h > roomy + 3) continue
      for (const tiles of rects[k]) {
        const paints = paintsFor(z, tiles, sp)
        if (!paints) continue
        const rough = animals + tiles.length + paints.length
        if (rough > budget) continue
        const base = sp.draw + (sp.herd - 1) * sp.extra
        const draw = owned.has(sp.id) ? base / 2 : base
        const value = draw * (0.5 + st.crowd * 0.5) + st.care * 2 + st.family * (owned.has(sp.id) ? 1 : 3) + (w * h >= roomy ? st.family * 2 : 0)
        out.push({ tiles, path: [], paints, sp, cost: rough, value: value - tiles.length * 0.25 - paints.length * 0.3 })
      }
    }
  }
  // The richer the player, the more land matters and the less price does.
  const rank = (p: Plan) => p.value / (p.cost + 12 + (p.tiles.length + p.path.length) * (only ? 0 : budget / 12))
  out.sort((a, b) => rank(b) - rank(a) || b.value - a.value)
  const good: Plan[] = []
  for (const p of out.slice(0, 40)) {
    const base = p.sp.draw + (p.sp.herd - 1) * p.sp.extra
    const path = pathFor(z, d.linked, p.tiles, Math.ceil(base / perSpot(z)))
    if (!path || p.cost + path.length > budget || path.some((t) => avoid?.has(t))) continue
    good.push({ ...p, path, cost: p.cost + path.length, value: p.value - path.length * 0.5 })
  }
  return good.sort((a, b) => rank(b) - rank(a))
}

export interface Log { stars: number[]; totals: number[]; share: [number, number, number][]; dolphin: number; researchDone: number; treeSeason: number; guests: number[]; coins: number[]; species: number; seed: number; actions: number[] }

export function play(seed: number, st: Style, watch?: (z: Zoo) => void): Log {
  const z = newZoo(seed)
  const log: Log = { stars: [], totals: [], share: [], dolphin: 99, researchDone: 0, treeSeason: 99, guests: [], coins: [], species: 0, seed, actions: [] }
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
      continue
    }
    if (rnd() < st.focus) turn(z, st, act, rnd)
    if (log.dolphin === 99 && z.exhibits.some((e) => e.species === 'dolphin' && e.animals.length >= 2)) log.dolphin = (z.season - 1) * 15 + z.day
    act({ type: 'openGates' })
    if (log.treeSeason === 99 && z.research.length === 12) log.treeSeason = z.season
  }
  watch?.(z)
  const res = z.results[z.results.length - 1]
  const crowd = Math.floor(res.score.crowd / BAL.score.guestsPerPoint)
  log.stars.push(res.stars); log.totals.push(res.total)
  log.share.push([res.score.care / res.total, res.score.family / res.total, crowd / res.total])
  log.guests.push(z.lastGuests); log.coins.push(z.coins); log.actions.push(acts)
  log.researchDone = z.research.length
  log.species = z.seen.length
  return log
}

function turn(z: Zoo, st: Style, act: (a: Parameters<typeof applyTo>[1]) => void, rnd: () => number) {
  let d = compute(z)
  // Move grown animals on when an exhibit is full, so babies keep coming.
  if (st.family >= 1) for (const e of z.exhibits) {
    const i = d.byId[e.id], sp = e.species ? SPECIES_BY_ID[e.species] : null
    if (sp && i.full && i.adults > sp.herd) {
      const a = e.animals.find((x) => !x.baby)!
      if (sendPrice(z, sp.id) > 0) act({ type: 'send', ex: e.id, animal: a.id })
    }
  }
  d = compute(z)
  // Upgrades, once they cost about two days of income.
  if (st.arms.length && researchOpen(z) && (z.seen.includes('dolphin') || z.season > 1)) {
    const open = RESEARCH.filter((n) => canResearch(z, n.id) === 'ready')
    open.sort((a, b) => a.ring - b.ring + (st.arms.indexOf(a.arm) - st.arms.indexOf(b.arm)) * 0.8)
    const n = open[0]
    if (n && z.coins >= RING_COST[n.ring] && RING_COST[n.ring] <= Math.max(16, d.income * 1.3)) act({ type: 'research', id: n.id })
  }
  // Buildings: the open tile beside a path that touches the most exhibits.
  for (const kind of ['garden', 'nursery', 'snack'] as const) {
    if (!z.research.includes(kind) || z.coins < BAL.buildingCost[kind] + 10) continue
    d = compute(z)
    let best = -1, score = 1
    for (let t = 0; t < CELLS; t++) {
      if (z.ground[t] < 0 || z.owner[t] || z.over[t] || !N4[t].some((n) => d.linked.has(n))) continue
      const ids = [...new Set(N8[t].map((n) => z.owner[n]).filter(Boolean))].filter((id) => kind === 'snack' || !d.byId[id].buildings.includes(kind))
      if (ids.length > score) { best = t; score = ids.length }
    }
    if (best >= 0) act({ type: 'build', tile: best, kind })
  }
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
    if (st.sloppy > 1 && rnd() < 0.35) p.paints.pop()
    for (const t of new Set(p.paints.map((x) => x[1]))) act({ type: 'paint', tiles: p.paints.filter((x) => x[1] === t).map((x) => x[0]), terrain: t })
    for (let i = 0; i < p.sp.herd; i++) act({ type: 'adopt', ex, species: p.sp.id })
  }
  // Rich and out of land: replace the weakest exhibit once in a while.
  if (st.sloppy === 1 && z.exhibits.length > 5 && z.day % 3 === 0 && z.day < 13) {
    d = compute(z)
    const weak = [...d.list].sort((a, b) => a.guests - b.guests)[0]
    if (z.coins > 6 * d.income) act({ type: 'demolish', ex: weak.id })
  }
  // Spare money goes on bigger herds where a viewing spot is waiting.
  d = compute(z)
  if (!saving && st.sloppy === 1) for (const e of z.exhibits) {
    if (!e.species) continue
    const sp = SPECIES_BY_ID[e.species], i = d.byId[e.id]
    if (z.coins > priceOf(z, sp.id) * 2.5 && (e.animals.length + 2) * sp.space - spaceDiscount(z) <= e.tiles.length && i.spots * perSpot(z) > i.draw) act({ type: 'adopt', ex: e.id, species: sp.id })
  }
}
