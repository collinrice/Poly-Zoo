import { BAL } from '../data/balance.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { GATES, N4, N8, largestGroup } from './grid.ts'
import { CODE_BUILDING, type BuildingKind, type Exhibit, type Terrain, type Zoo } from './types.ts'

export type Face = 'green' | 'yellow' | 'red' | 'none'
export interface Need { kind: Terrain | 'herd' | 'space'; have: number; want: number; ok: boolean }
export interface ExhibitInfo {
  id: number
  face: Face
  needs: Need[]
  adults: number
  babies: number
  /** Connected path tiles beside the exhibit. */
  spots: number
  spotTiles: number[]
  spotsWanted: number
  draw: number
  guests: number
  twin: boolean
  buildings: BuildingKind[]
  canBreed: boolean
  full: boolean
  nestDays: number
}
export interface Derived {
  linked: Set<number>
  list: ExhibitInfo[]
  byId: Record<number, ExhibitInfo>
  snacks: { tile: number; coins: number }[]
  guests: number
  income: number
}

export function linkedPaths(z: Zoo): Set<number> {
  const seen = new Set<number>()
  const stack = GATES.slice(0, z.plots.length)
  for (const g of stack) seen.add(g)
  while (stack.length) {
    for (const n of N4[stack.pop()!]) if (z.over[n] === 1 && !seen.has(n)) { seen.add(n); stack.push(n) }
  }
  return seen
}

export const perSpot = (z: Zoo) => BAL.guestsPerSpot + (z.research.includes('wide') ? 2 : 0)
export const spaceDiscount = (z: Zoo) => (z.research.includes('cozy') ? BAL.cozySpace : 0)

export function needsOf(z: Zoo, e: Exhibit, speciesId: string, garden: boolean): Need[] {
  const sp = SPECIES_BY_ID[speciesId]
  const out: Need[] = []
  let filler = garden ? 2 : 0
  for (const key of Object.keys(sp.needs)) {
    const t = Number(key) as Terrain
    const want = sp.needs[t]!
    const tiles = e.tiles.filter((i) => z.ground[i] === t)
    let have = sp.pool && t === 3 ? largestGroup(tiles) : tiles.length
    if (have < want && filler) { const add = Math.min(filler, want - have); have += add; filler -= add }
    out.push({ kind: t, have, want, ok: have >= want })
  }
  const grown = e.animals.filter((a) => !a.baby).length
  out.push({ kind: 'herd', have: grown, want: sp.herd, ok: grown >= sp.herd })
  const want = Math.max(1, Math.max(e.animals.length, 1) * sp.space - spaceDiscount(z))
  out.push({ kind: 'space', have: e.tiles.length, want, ok: e.tiles.length >= want })
  return out
}

const cache = new WeakMap<Zoo, Derived>()
/** Cached per state object. Use compute() on a state that is still being changed. */
export function derive(z: Zoo): Derived {
  let d = cache.get(z)
  if (!d) cache.set(z, (d = compute(z)))
  return d
}

export function compute(z: Zoo): Derived {
  const linked = linkedPaths(z)
  const has = (id: string) => z.research.includes(id)
  const around = new Map<number, Set<BuildingKind>>()
  const stands: { tile: number; touches: number[] }[] = []
  for (let i = 0; i < z.over.length; i++) {
    const kind = CODE_BUILDING[z.over[i]]
    if (!kind || !N4[i].some((n) => linked.has(n))) continue
    const ids = [...new Set(N8[i].map((n) => z.owner[n]).filter(Boolean))]
    for (const id of ids) { if (!around.has(id)) around.set(id, new Set()); around.get(id)!.add(kind) }
    if (kind === 'snack') stands.push({ tile: i, touches: ids })
  }
  const first = new Set<string>()
  const list: ExhibitInfo[] = z.exhibits.map((e) => {
    const buildings = [...(around.get(e.id) ?? [])]
    const spotSet = new Set<number>()
    for (const t of e.tiles) for (const n of N4[t]) if (linked.has(n)) spotSet.add(n)
    const spotTiles = [...spotSet]
    const babies = e.animals.filter((a) => a.baby).length
    const adults = e.animals.length - babies
    const info: ExhibitInfo = {
      id: e.id, face: 'none', needs: [], adults, babies, spots: spotTiles.length, spotTiles, spotsWanted: 0, draw: 0, guests: 0,
      twin: false, buildings, canBreed: false, full: false, nestDays: BAL.babyDays - (buildings.includes('nursery') ? 1 : 0),
    }
    if (!e.species || !e.animals.length) return info
    const sp = SPECIES_BY_ID[e.species]
    info.needs = needsOf(z, e, e.species, buildings.includes('garden'))
    const met = info.needs.filter((n) => n.ok).length
    info.face = met === info.needs.length ? 'green' : met * 2 >= info.needs.length ? 'yellow' : 'red'
    let draw = sp.draw + Math.max(0, adults - 1) * sp.extra + babies * (has('proud') ? 6 : BAL.babyDraw)
    if (buildings.includes('garden')) draw += has('blooms') ? 8 : 4
    if (has('star') && e.greenDays >= 3) draw += 8
    info.twin = first.has(e.species)
    first.add(e.species)
    if (info.twin) draw = Math.ceil(draw / 2)
    if (info.face === 'yellow') draw = Math.ceil(draw / 2)
    if (info.face === 'red') draw = 0
    info.draw = draw
    info.spotsWanted = Math.ceil(draw / perSpot(z))
    info.guests = Math.min(draw, info.spots * perSpot(z))
    const roomNext = (e.animals.length + 1) * sp.space - spaceDiscount(z) <= e.tiles.length
    info.canBreed = info.face === 'green' && adults >= 2 && roomNext
    info.full = info.face === 'green' && adults >= 2 && !roomNext
    return info
  })
  const byId = Object.fromEntries(list.map((i) => [i.id, i]))
  const each = has('treats') ? 9 : 3
  const snacks = stands.map((s) => ({ tile: s.tile, coins: each * s.touches.filter((id) => byId[id].guests > 0).length }))
  const guests = list.reduce((n, i) => n + i.guests, 0)
  const shown = has('souvenirs') ? new Set(z.exhibits.filter((e) => byId[e.id].guests > 0).map((e) => e.species)).size : 0
  const income = guests + shown * BAL.souvenir + snacks.reduce((n, s) => n + s.coins, 0) + (has('gate') ? Math.floor(guests / 3) : 0)
  return { linked, list, byId, snacks, guests, income }
}
