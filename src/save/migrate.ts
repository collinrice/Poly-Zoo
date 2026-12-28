/** Brings zoos from older saves up to date. */
import { BAL } from '../data/balance.ts'
import { BIOMES } from '../data/biomes.ts'
import { RESEARCH, RESEARCH_BY_ID } from '../data/research.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { traitFor } from '../data/traits.ts'
import { linkedPaths, needsOf, spread, tilesFor } from '../sim/derive.ts'
import { CELLS, GW, N4, PLOT, SLOTS, at, connected, slotTiles } from '../sim/grid.ts'
import { isOpen, laneFor, mainPart, paintSpots, wayTo } from '../sim/plan.ts'
import type { Exhibit, Terrain, Zoo } from '../sim/types.ts'

type OldZoo = Omit<Zoo, 'v'> & { v: number }
const V = 5 as const
/** Until version 5, every plot had a gate on an outside edge. */
const GATES = SLOTS.map(([px, py], i) => (i === 2 || i === 4 ? at(px * PLOT + PLOT - 1, py * PLOT + 5) : at(px * PLOT + 4, py * PLOT + PLOT - 1)))

/** Version 1 had 8 x 8 plots on a 32 x 24 grid. Each one lands in the middle of a 10 x 10 plot. */
function widen(old: OldZoo): Zoo {
  const W = 32, H = 24, P = 8
  const move = (t: number) => { const x = t % W, y = Math.floor(t / W); return at(Math.floor(x / P) * PLOT + 1 + (x % P), Math.floor(y / P) * PLOT + 1 + (y % P)) }
  const z: Zoo = { ...structuredClone(old), v: V, ground: Array(CELLS).fill(-1), over: Array(CELLS).fill(0), owner: Array(CELLS).fill(0) }
  z.plots.forEach((b, slot) => { for (const t of slotTiles(slot)) z.ground[t] = BIOMES[b as 'home'].base; z.over[GATES[slot]] = 1 })
  for (let t = 0; t < W * H; t++) if (old.ground[t] >= 0) { const n = move(t); z.ground[n] = old.ground[t]; z.over[n] = old.over[t]; z.owner[n] = old.owner[t] }
  for (const e of z.exhibits) e.tiles = e.tiles.map(move)
  const join = (t: number, e: Zoo['exhibits'][number]) => { z.owner[t] = e.id; e.tiles.push(t) }
  // Paths and exhibits that crossed from one plot to the next stay in one piece.
  for (let t = 0; t < W * H; t++) for (const [next, step, edge] of [[t + 1, 1, (t % W) % P === P - 1 && t % W < W - 1], [t + W, GW, Math.floor(t / W) % P === P - 1 && t + W < W * H]] as const) {
    if (!edge || old.ground[t] < 0 || old.ground[next] < 0) continue
    const a = move(t) + step, b = a + step
    if (old.over[t] === 1 && old.over[next] === 1) for (const n of [a, b]) z.over[n] = 1
    const e = old.owner[t] && old.owner[t] === old.owner[next] ? z.exhibits.find((x) => x.id === old.owner[t]) : null
    if (e) for (const n of [a, b]) { z.ground[n] = old.ground[t]; join(n, e) }
  }
  // An exhibit that was watched from the next plot over gets a path of its own.
  for (const e of z.exhibits) {
    const linked = spread(z, GATES.slice(0, z.plots.length))
    if (e.species && !e.tiles.some((t) => N4[t].some((n) => linked.has(n)))) for (const t of laneFor(z, linked, e.tiles, 2) ?? []) z.over[t] = 1
  }
  // Animals now like more room, so exhibits grow into open land beside them where they can.
  for (const e of z.exhibits) {
    const s = e.species ? SPECIES_BY_ID[e.species] : null
    const want = Math.min(BAL.maxFence, Math.max(BAL.minFence, s ? e.animals.length * s.space : 0))
    while (e.tiles.length < want) {
      const mine = new Set(e.tiles)
      const free = [...new Set(e.tiles.flatMap((t) => N4[t]))].filter((t) => isOpen(z, t))
      if (!free.length) break
      const snug = (t: number) => N4[t].filter((n) => mine.has(n)).length
      join(free.reduce((a, b) => (snug(b) > snug(a) ? b : a)), e)
    }
    if (s) for (const k of Object.keys(s.needs)) for (const t of paintSpots(z, e, Number(k) as Terrain)) z.ground[t] = Number(k)
  }
  return z
}

/** Version 2 had buildings, and other upgrades in the same three arms. */
const NOW: Record<string, string> = {
  garden: 'keepers', greenthumb: 'handy', cozy: 'cozy', blooms: 'feeding', star: 'famous',
  nursery: 'nests', gifts: 'gifts', partners: 'little', twins: 'twins', proud: 'fever',
  snack: 'snacks', wide: 'wide', souvenirs: 'toys', treats: 'friends', gate: 'bus',
}
function clearBuildings(old: OldZoo): Zoo {
  const z: Zoo = { ...structuredClone(old), v: V }, own = new Set(old.research.map((id) => NOW[id]))
  // An upgrade is never left hanging: whatever leads up to it comes free.
  for (const id of [...own]) for (let n = RESEARCH_BY_ID[id].from; n; n = RESEARCH_BY_ID[n].from) own.add(n)
  z.research = RESEARCH.map((n) => n.id).filter((id) => own.has(id))
  // Buildings are paid back in full, and their tiles are open land again.
  z.over = z.over.map((o) => { if (o < 2) return o; z.coins += 12; return 0 })
  return z
}

/** Up to version 3, animals had names but no traits, and mornings had no cards. */
function meetEveryone(old: OldZoo): Zoo {
  const z: Zoo = { ...structuredClone(old), v: V, morning: null, today: null, rainbow: 0, quiet: BAL.cardChance.length, dealt: [] }
  for (const e of z.exhibits) e.animals.forEach((a, i) => { a.trait = traitFor(z.seed, a.id, e.animals.slice(0, i).map((x) => x.trait)) })
  return z
}

/** Up to version 4, every plot had a gate. Now all paths lead to one, so each part of the zoo is joined up with a free road. */
function oneGate(old: OldZoo): Zoo {
  const z: Zoo = { ...structuredClone(old), v: V }
  const needs = (e: Exhibit) => (e.species ? needsOf(z, e, e.species) : [])
  // An exhibit in the way gives up a few tiles. It grows into open land beside it and is painted again, so nobody there goes without.
  // If it stands right across the only way through, it may keep just its bigger half and need some paint afterwards.
  const without = (e: Exhibit, lost: Set<number>, half = false): { tiles: number[]; paint: [number, Terrain][]; snug: boolean } | null => {
    const rest = e.tiles.filter((t) => !lost.has(t)), tiles = half ? mainPart(rest) : rest, ground = [...z.ground], fine = needs(e).filter((n) => n.ok).map((n) => n.kind)
    while (tiles.length < e.tiles.length) {
      const free = [...new Set(tiles.flatMap((t) => N4[t]))].filter((t) => isOpen(z, t) && !lost.has(t) && !tiles.includes(t))
      if (!free.length) break
      tiles.push(free[0])
    }
    const next = { ...e, tiles }, trial = { ...z, ground }, paint: [number, Terrain][] = []
    if (tiles.length < BAL.minFence || !connected(tiles)) return null
    for (const k of fine) for (const t of paintSpots(trial, next, k)) { ground[t] = k; paint.push([t, k]) }
    if (!half && e.species && needsOf(trial, next, e.species).some((n) => !n.ok && fine.includes(n.kind))) return null
    return { tiles, paint, snug: tiles.length < Math.min(tilesFor(z, e), e.tiles.length) }
  }
  for (const gate of GATES.slice(1, z.plots.length)) {
    if (z.over[gate] !== 1) continue
    const part = spread(z, [gate])
    for (const half of [false, true]) {
      const stuck = new Set<number>(), price = new Map<number, number>()
      const through = (t: number) => {
        const e = z.exhibits.find((x) => x.id === z.owner[t])!
        if (!price.has(t)) { const w = without(e, new Set([t]), half); price.set(t, w ? (w.snug ? 7 : 3) : Infinity) }
        return stuck.has(e.id) ? Infinity : price.get(t)!
      }
      while (!linkedPaths(z).has(gate)) {
        const linked = linkedPaths(z), way = wayTo(z, linked, (t) => part.has(t)) ?? wayTo(z, linked, (t) => part.has(t), { through })
        if (!way) break
        const lost = new Set(way), taken = new Set(way), no: number[] = []
        const cut = z.exhibits.filter((e) => e.tiles.some((t) => lost.has(t))).map((e) => { const now = without(e, taken, half); if (now) now.tiles.forEach((t) => taken.add(t)); else no.push(e.id); return { e, now } })
        if (no.length) { no.forEach((id) => stuck.add(id)); continue }
        for (const t of way) { z.owner[t] = 0; z.over[t] = 1 }
        for (const { e } of cut) for (const t of e.tiles) z.owner[t] = 0
        for (const { e, now } of cut) { e.tiles = now!.tiles; for (const t of e.tiles) z.owner[t] = e.id; for (const [t, k] of now!.paint) z.ground[t] = k }
      }
    }
  }
  // Paths that only led to an old gate are taken up.
  for (const gate of GATES.slice(1, z.plots.length)) for (let t = gate; t >= 0;) {
    const next = N4[t].filter((n) => z.over[n] === 1)
    if (next.length > 1 || !linkedPaths(z).has(t) || N4[t].some((n) => z.owner[n])) break
    z.over[t] = 0; t = next[0] ?? -1
  }
  return z
}

export const migrate = (z: OldZoo): Zoo => (z.v === V ? (z as Zoo) : oneGate(z.v === 4 ? z : meetEveryone(z.v === 1 ? widen(clearBuildings(z)) : z.v === 2 ? clearBuildings(z) : z)))
