import { BAL } from '../data/balance.ts'
import { SPECIES_BY_ID, type Species } from '../data/species.ts'
import { GATE, N4, largestGroup } from './grid.ts'
import type { Exhibit, Terrain, Zoo } from './types.ts'

/** green: the home is finished. yellow: something is missing. none: nobody lives there yet. */
export type Face = 'green' | 'yellow' | 'none'
export interface Need { kind: Terrain; have: number; want: number; ok: boolean }
/**
 * Three things decide an exhibit's guests, and nothing else does:
 * the animals set how many want to come, an unfinished home halves that, and the path beside it is how many fit.
 */
export interface ExhibitInfo {
  id: number
  face: Face
  needs: Need[]
  adults: number
  babies: number
  /** Guests the animals would draw in a finished home. */
  best: number
  /** Guests who want to come as things are. */
  draw: number
  /** Connected path tiles beside the exhibit, and how many it could fill. */
  spots: number
  spotTiles: number[]
  spotsWanted: number
  /** Guests who come each day. */
  guests: number
  canBreed: boolean
  full: boolean
}
export interface Derived {
  linked: Set<number>
  list: ExhibitInfo[]
  byId: Record<number, ExhibitInfo>
  guests: number
}

/** Every path tile that can be walked to from these. */
export function spread(z: Zoo, from: number[]): Set<number> {
  const seen = new Set(from), stack = [...from]
  while (stack.length) for (const n of N4[stack.pop()!]) if (z.over[n] === 1 && !seen.has(n)) { seen.add(n); stack.push(n) }
  return seen
}
/** Paths that lead to the gate. */
export function linkedPaths(z: Zoo): Set<number> {
  return spread(z, [GATE])
}

export const perSpot = (z: Zoo) => BAL.guestsPerSpot + (z.research.includes('wide') ? 2 : 0)
/** Tiles one animal of a species needs. */
export const spaceOf = (z: Zoo, s: Species) => s.space - (z.research.includes('cozy') ? 1 : 0)
/** Tiles a family takes up right now. */
export const tilesFor = (z: Zoo, e: Exhibit, more = 0) => {
  const grown = z.research.includes('little') ? e.animals.filter((a) => !a.baby).length : e.animals.length
  return e.species ? (grown + more) * spaceOf(z, SPECIES_BY_ID[e.species]) : 0
}
export const hasRoom = (z: Zoo, e: Exhibit) => tilesFor(z, e, 1) <= e.tiles.length

/** Ground a species wants in its home, and how much is there. */
export function needsOf(z: Zoo, e: Exhibit, speciesId: string): Need[] {
  const sp = SPECIES_BY_ID[speciesId]
  return Object.keys(sp.needs).map((key) => {
    const kind = Number(key) as Terrain, want = sp.needs[kind]!, tiles = e.tiles.filter((i) => z.ground[i] === kind)
    const have = sp.pool && kind === 3 ? largestGroup(tiles) : tiles.length
    return { kind, have, want, ok: have >= want }
  })
}

const cache = new WeakMap<Zoo, Derived>()
/** Cached per state object. Use compute() on a state that is still being changed. */
export function derive(z: Zoo): Derived {
  let d = cache.get(z)
  if (!d) cache.set(z, (d = compute(z)))
  return d
}

export function compute(z: Zoo): Derived {
  const linked = linkedPaths(z), per = perSpot(z), fever = z.research.includes('fever') ? BAL.fever : 0
  const list: ExhibitInfo[] = z.exhibits.map((e) => {
    const spotTiles = [...new Set(e.tiles.flatMap((t) => N4[t]).filter((n) => linked.has(n)))]
    const babies = e.animals.filter((a) => a.baby).length, adults = e.animals.length - babies
    const info: ExhibitInfo = { id: e.id, face: 'none', needs: [], adults, babies, best: 0, draw: 0, spots: spotTiles.length, spotTiles, spotsWanted: 0, guests: 0, canBreed: false, full: false }
    if (!e.species || !e.animals.length) return info
    const sp = SPECIES_BY_ID[e.species]
    info.needs = needsOf(z, e, e.species)
    info.face = info.needs.every((n) => n.ok) ? 'green' : 'yellow'
    info.best = sp.draw + (e.animals.length - 1) * sp.extra + babies * fever
    info.draw = info.face === 'green' ? info.best : Math.ceil(info.best / 2)
    info.spotsWanted = Math.ceil(info.draw / per)
    info.guests = Math.min(info.draw, info.spots * per)
    const family = info.face === 'green' && adults >= 2, room = hasRoom(z, e)
    info.canBreed = family && room
    info.full = family && !room
    return info
  })
  return { linked, list, byId: Object.fromEntries(list.map((i) => [i.id, i])), guests: list.reduce((n, i) => n + i.guests, 0) }
}
