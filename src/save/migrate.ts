/** Brings zoos from older saves up to date. */
import { BAL } from '../data/balance.ts'
import { BIOMES } from '../data/biomes.ts'
import { RESEARCH, RESEARCH_BY_ID } from '../data/research.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { traitFor } from '../data/traits.ts'
import { linkedPaths } from '../sim/derive.ts'
import { CELLS, GATES, GW, N4, PLOT, at, slotTiles } from '../sim/grid.ts'
import { isOpen, laneFor, paintSpots } from '../sim/plan.ts'
import type { Terrain, Zoo } from '../sim/types.ts'

type OldZoo = Omit<Zoo, 'v'> & { v: number }
const V = 4 as const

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
    const linked = linkedPaths(z)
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

export const migrate = (z: OldZoo): Zoo => (z.v === V ? (z as Zoo) : meetEveryone(z.v === 1 ? widen(clearBuildings(z)) : z.v === 2 ? clearBuildings(z) : z))
