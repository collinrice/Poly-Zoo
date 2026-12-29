import { BAL } from '../data/balance.ts'
import { HABITATS } from '../data/habitats.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { GATE, GW, N4, slotAt } from './grid.ts'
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
  /** Connected path tiles beside the exhibit or in a tunnel through it, and how many a thriving family would fill. A path laid once is enough for good. */
  spots: number
  spotTiles: number[]
  spotsWanted: number
  /** Guests who fit on those tiles. */
  room: number
  /** Guests who come each day. */
  guests: number
  canBreed: boolean
  /** Happy, but with more grown-ups than the home has room for, so no more babies come. */
  full: boolean
}
export interface Derived {
  linked: Set<number>
  list: ExhibitInfo[]
  byId: Record<number, ExhibitInfo>
  guests: number
  /** The back corner of each plaza, once they are learned. */
  plazas: number[]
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

/** Tiles a family takes up right now. */
export const tilesFor = (_: Zoo, e: Exhibit, more = 0) => (e.species ? (e.animals.length + more) * SPECIES_BY_ID[e.species].space : 0)
export const hasRoom = (z: Zoo, e: Exhibit) => tilesFor(z, e, 1) <= e.tiles.length

type Land = Pick<Zoo, 'ground' | 'over' | 'owner'>
/** What a tile is painted with, or -1 if a path covers it. A glass tunnel through a home hides nothing. */
const bare = (z: Land, t: number) => (z.over[t] && !z.owner[t] ? -1 : z.ground[t])
/** Whether a tile is a good spot for the special form of a paint: soft ground beside water, or a tree, rock or water that is one of three or more together. */
export function suits(z: Land, t: number, paint: Terrain): boolean {
  if (paint < 3) return N4[t].some((n) => bare(z, n) === 3)
  const same = N4[t].filter((n) => bare(z, n) === paint)
  return same.length > 1 || (same.length === 1 && N4[same[0]].some((n) => n !== t && bare(z, n) === paint))
}
/** What a tile of path has turned into. Like paint, it depends only on where the path lies. */
export type Way = keyof typeof BAL.fits
export function wayOf(z: Land & Pick<Zoo, 'research'>, t: number): Way {
  if (z.owner[t]) return 'tunnel'
  if (z.research.includes('lookout') && t !== GATE && N4[t].filter((n) => z.over[n]).length === 1 && N4[t].some((n) => z.owner[n])) return 'lookout'
  return z.ground[t] === 3 && z.research.includes('boardwalk') ? 'boardwalk' : 'path'
}
/** Guests who fit on a tile of path beside a fence. */
export const fits = (z: Land & Pick<Zoo, 'research'>, t: number) => BAL.fits[wayOf(z, t)]
/** Squares of four path tiles, none of them shared. Each is named by its back corner. */
export function plazasOf(z: Zoo, linked: Set<number>): number[] {
  const taken = new Set<number>(), out: number[] = []
  for (const t of [...linked].sort((a, b) => a - b)) {
    const four = [t, t + 1, t + GW, t + GW + 1]
    if (t % GW < GW - 1 && four.every((n) => linked.has(n) && !taken.has(n) && !z.owner[n] && slotAt(n) >= 0)) { four.forEach((n) => taken.add(n)); out.push(t) }
  }
  return out
}
/** How many plazas a crowd can keep busy. */
export const plazasWanted = (guests: number) => Math.max(1, Math.ceil(guests / BAL.plaza.serves))
/** The land that most of a home lies on. */
export function landOf(e: Exhibit): number {
  const n = new Map<number, number>()
  for (const t of e.tiles) n.set(slotAt(t), (n.get(slotAt(t)) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0
}
export const hasNest = (z: Zoo, id: number) => z.nests.includes(id)
/** The youngest grown-up who was born here and could start a home of their own. A pair always stays behind. */
export function mover(e: Exhibit): Exhibit['animals'][0] | undefined {
  const grown = e.animals.filter((a) => !a.baby)
  return grown.length < 3 ? undefined : grown.findLast((a) => a.born)
}
/** Grown-ups a home has room for. Babies need no room of their own. */
export const sleeps = (e: Exhibit) => (e.species ? Math.floor(e.tiles.length / SPECIES_BY_ID[e.species].space) : 0)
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
  const linked = linkedPaths(z)
  const list: ExhibitInfo[] = z.exhibits.map((e) => {
    const spotTiles = [...new Set(e.tiles.flatMap((t) => [t, ...N4[t]]).filter((n) => linked.has(n)))]
    const babies = e.animals.filter((a) => a.baby).length, adults = e.animals.length - babies
    const info: ExhibitInfo = { id: e.id, face: 'none', needs: [], adults, babies, best: 0, draw: 0, spots: spotTiles.length, spotTiles, spotsWanted: 0, room: spotTiles.reduce((n, t) => n + fits(z, t), 0), guests: 0, canBreed: false, full: false }
    if (!e.species || !e.animals.length) return info
    const sp = SPECIES_BY_ID[e.species]
    info.needs = needsOf(z, e, e.species)
    info.face = !info.needs.every((n) => n.basic) ? 'red' : info.needs.every((n) => n.ok) ? 'green' : 'yellow'
    info.best = sp.draw + (e.animals.length - 1) * sp.extra + e.animals.filter((a) => a.golden).length * BAL.goldenDraw
    info.draw = Math.ceil(info.best * BAL.crowd[info.face as 'green'])
    info.spotsWanted = info.spots + Math.max(0, Math.ceil((info.best - info.room) / BAL.fits.path))
    info.guests = Math.min(info.draw, info.room)
    // Each pair looks after one baby at a time, or two with a nest.
    const family = info.face === 'green' && adults >= 2, room = adults <= sleeps(e)
    info.canBreed = family && room && babies < Math.floor(adults / 2) * (hasNest(z, e.id) ? 2 : 1)
    info.full = family && !room
    return info
  })
  return { linked, list, byId: Object.fromEntries(list.map((i) => [i.id, i])), guests: list.reduce((n, i) => n + i.guests, 0), plazas: z.research.includes('plaza') ? plazasOf(z, linked) : [] }
}
