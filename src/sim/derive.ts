import { BAL } from '../data/balance.ts'
import { HABITATS } from '../data/habitats.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { GATE, N4 } from './grid.ts'
import type { Exhibit, Terrain, Zoo } from './types.ts'

/** green: thriving, with everything they need and love. yellow: comfortable, but missing a favorite. red: missing a need. none: nobody lives there yet. */
export type Face = 'green' | 'yellow' | 'red' | 'none'
export interface Need {
  kind: Terrain
  want: number
  /** Tiles that count: of its special form if the animals love it and you have learned it, otherwise of the plain paint. */
  have: number
  ok: boolean
  /** Whether there is enough of the plain paint. */
  basic: boolean
  /** Whether it is a favorite, and whether you have learned it yet. */
  loved: boolean
  known: boolean
}
/**
 * Three things decide an exhibit's guests, and nothing else does:
 * the animals set how many want to come, each better face doubles that, and the path beside it is how many fit.
 */
export interface ExhibitInfo {
  id: number
  face: Face
  needs: Need[]
  adults: number
  babies: number
  /** Guests the animals would draw if they were thriving. */
  best: number
  /** Guests who want to come as things are. */
  draw: number
  /** Connected path tiles beside the exhibit, and how many a thriving family would fill. A path laid once is enough for good. */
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
/** Tiles a family takes up right now. */
export const tilesFor = (z: Zoo, e: Exhibit, more = 0) => {
  const grown = z.research.includes('little') ? e.animals.filter((a) => !a.baby).length : e.animals.length
  return e.species ? (grown + more) * SPECIES_BY_ID[e.species].space : 0
}
export const hasRoom = (z: Zoo, e: Exhibit) => tilesFor(z, e, 1) <= e.tiles.length

type Land = Pick<Zoo, 'ground' | 'over'>
/** What a tile is painted with, or -1 if a path covers it. */
const bare = (z: Land, t: number) => (z.over[t] ? -1 : z.ground[t])
/** Whether a tile is a good spot for the special form of a paint: soft ground beside water, or a tree, rock or water that is one of three or more together. */
export function suits(z: Land, t: number, paint: Terrain): boolean {
  if (paint < 3) return N4[t].some((n) => bare(z, n) === 3)
  const same = N4[t].filter((n) => bare(z, n) === paint)
  return same.length > 1 || (same.length === 1 && N4[same[0]].some((n) => n !== t && bare(z, n) === paint))
}
/** Whether you have learned the special form of a paint. */
export const knows = (z: Pick<Zoo, 'research'>, paint: number) => z.research.includes(HABITATS[paint].id)
/** Whether a tile has turned into its special form. It does so anywhere in the zoo, inside a fence or out. */
export const isSpecial = (z: Zoo, t: number) => bare(z, t) >= 0 && knows(z, z.ground[t]) && suits(z, t, z.ground[t] as Terrain)

/** Ground a species wants in its home, and how much is there. */
export function needsOf(z: Zoo, e: Exhibit, speciesId: string): Need[] {
  const sp = SPECIES_BY_ID[speciesId]
  return Object.keys(sp.needs).map((key) => {
    const kind = Number(key) as Terrain, want = sp.needs[kind]!, tiles = e.tiles.filter((t) => z.ground[t] === kind)
    const loved = sp.loves.includes(kind), known = knows(z, kind), basic = tiles.length >= want
    const have = loved && known ? tiles.filter((t) => suits(z, t, kind)).length : tiles.length
    return { kind, want, have, basic, loved, known, ok: have >= want && (known || !loved) }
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
    info.face = !info.needs.every((n) => n.basic) ? 'red' : info.needs.every((n) => n.ok) ? 'green' : 'yellow'
    info.best = sp.draw + (e.animals.length - 1) * sp.extra + babies * fever
    info.draw = Math.ceil(info.best * BAL.crowd[info.face as 'green'])
    info.spotsWanted = Math.ceil(info.best / per)
    info.guests = Math.min(info.draw, info.spots * per)
    const family = info.face === 'green' && adults >= 2, room = hasRoom(z, e)
    info.canBreed = family && room
    info.full = family && !room
    return info
  })
  return { linked, list, byId: Object.fromEntries(list.map((i) => [i.id, i])), guests: list.reduce((n, i) => n + i.guests, 0) }
}
