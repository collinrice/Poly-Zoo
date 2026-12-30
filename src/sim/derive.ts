import { BAL } from '../data/balance.ts'
import { friendsOf } from '../data/friends.ts'
import { HABITATS } from '../data/habitats.ts'
import { POSTER_BY_ID } from '../data/posters.ts'
import { TOY_BY_ID } from '../data/toys.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { GATE, GW, N4, slotAt } from './grid.ts'
import type { Animal, Exhibit, Family, Terrain, Zoo } from './types.ts'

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
export interface FamilyInfo {
  species: string
  face: Face
  adults: number
  babies: number
  best: number
  draw: number
  canBreed: boolean
  full: boolean
  /** Whether they are a great herd, and points toward Care they earn each day. */
  great: boolean
  points: number
}
export interface ExhibitInfo {
  id: number
  /** The home is as happy as whoever is less happy in it. */
  face: Face
  needs: Need[]
  /** One entry for each kind that lives here. The numbers below count them together. */
  families: FamilyInfo[]
  /** Extra guests who come to see friends together, once both are happy. */
  bond: number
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
  /** Points toward Care that the home earns each day: its happy families, and its toy. */
  points: number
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

type Lived = Family & { species: string }
/** Everyone who lives in a home: nobody, one kind, or two that are friends. */
export const familiesOf = (e: Exhibit): Lived[] => [e, e.friend].filter((f): f is Lived => !!f?.species && f.animals.length > 0)
export const kindsOf = (e: Exhibit) => familiesOf(e).map((f) => f.species)
export const everyone = (e: Exhibit): Animal[] => (e.friend ? [...e.animals, ...e.friend.animals] : e.animals)
/** Tiles a family takes up right now. Friends share the space, so it never adds up. */
export const tilesFor = (f: Family, more = 0) => (f.species ? (f.animals.length + more) * SPECIES_BY_ID[f.species].space : 0)
export const hasRoom = (e: Exhibit, f: Family = e) => tilesFor(f, 1) <= e.tiles.length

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
/** Grown-ups of a kind that a home has room for. Babies need no room of their own. */
export const sleeps = (e: Exhibit, species = e.species) => (species ? Math.floor(e.tiles.length / SPECIES_BY_ID[species].space) : 0)
/** How many more tiles let one more animal in than a home of this size holds, and which kind that is. */
export function nextFit(e: Exhibit): { species: string; more: number } | undefined {
  return familiesOf(e).map((f) => ({ species: f.species, more: (sleeps(e, f.species) + 1) * SPECIES_BY_ID[f.species].space - e.tiles.length })).sort((a, b) => a.more - b.more)[0]
}
/** The youngest grown-up who was born here and could start a home of their own, from a family that is out of room if there is one. A pair always stays behind. */
export function mover(e: Exhibit, onlyFull = false): { who: Animal; family: Lived } | undefined {
  const ready = familiesOf(e).flatMap((family) => {
    const grown = family.animals.filter((a) => !a.baby), who = grown.length < 3 ? undefined : grown.findLast((a) => a.born)
    return who ? [{ who, family, full: grown.length > sleeps(e, family.species) }] : []
  })
  return ready.find((r) => r.full) ?? (onlyFull ? undefined : ready[0])
}
/** Tiles a home needs so that both kinds of friends can live there and it can always be painted to suit them: a little elbow room on top of what they stand on. */
export const sharedSpace = (a: string, b: string) => {
  const s = SPECIES_BY_ID[a], t = SPECIES_BY_ID[b], ground = ([0, 1, 2, 3, 4, 5] as Terrain[]).reduce<number>((n, k) => n + Math.max(s.needs[k] ?? 0, t.needs[k] ?? 0), 0)
  return Math.max(s.herd * s.space, t.herd * t.space, ground + BAL.elbow)
}
/** Whether a kind of animal could move in with whoever lives here, once the home is happy and big enough. */
export const welcomes = (e: Exhibit, species: string) => !!e.species && e.animals.length > 0 && !e.friend && friendsOf(e.species).includes(species)
/** Whether you have learned the special form of a paint. */
export const knows = (z: Pick<Zoo, 'research'>, paint: number) => z.research.includes(HABITATS[paint].id)
/** Whether a tile has turned into its special form. It does so anywhere in the zoo, inside a fence or out. */
export const isSpecial = (z: Zoo, t: number) => bare(z, t) >= 0 && knows(z, z.ground[t]) && suits(z, t, z.ground[t] as Terrain)

/** Ground that everyone who lives here wants, and how much is there. Friends use the same ground, so the bigger wish counts for both. */
export function needsOf(z: Zoo, e: Exhibit, ...species: string[]): Need[] {
  const all = species.map((id) => SPECIES_BY_ID[id])
  return [...new Set(all.flatMap((s) => Object.keys(s.needs)))].sort().map((key): Need => {
    const kind = Number(key) as Terrain, want = Math.max(...all.map((s) => s.needs[kind] ?? 0)), tiles = e.tiles.filter((t) => z.ground[t] === kind)
    const loved = all.some((s) => s.loves.includes(kind)), known = knows(z, kind), basic = tiles.length >= want
    const have = loved && known ? tiles.filter((t) => suits(z, t, kind)).length : tiles.length
    return { kind, want, have, basic, loved, known, ok: have >= want && (known || !loved) }
  })
}

const faceOf = (needs: Need[]): Face => (!needs.every((n) => n.basic) ? 'red' : needs.every((n) => n.ok) ? 'green' : 'yellow')
/** Tiles a home can have. */
export const maxFence = (z: Pick<Zoo, 'research'>) => (z.research.includes('great') ? BAL.greatFence : BAL.maxFence)
/** Grown-ups it takes to make a great herd: as many as the biggest home has room for. */
export const greatSize = (species: string) => Math.floor(BAL.greatFence / SPECIES_BY_ID[species].space)
const isGreat = (z: Zoo, f: Lived) => z.research.includes('great') && f.animals.filter((a) => !a.baby).length >= greatSize(f.species)
/** Whether this season's poster doubles what a family earns by being happy. */
export function starred(z: Zoo, species: string, shared: boolean): boolean {
  const p = z.poster ? POSTER_BY_ID[z.poster] : null
  return !!p && (p.paint !== undefined ? !!SPECIES_BY_ID[species].needs[p.paint] : p.id === 'friends' && shared)
}
/** Points toward Care for the toy of a happy home. */
export const toyPoints = (z: Zoo, e: Exhibit) => (e.toy ? TOY_BY_ID[e.toy].points * (z.poster === 'play' ? 2 : 1) : 0)
/** Guests a family would draw if it were thriving. */
const drawOf = (f: Family) => { const s = SPECIES_BY_ID[f.species!]; return s.draw + (f.animals.length - 1) * s.extra + f.animals.filter((a) => a.golden).length * BAL.goldenDraw }
/** Each family is as happy as its own needs make it, so friends who move in never cost anyone a guest. */
function familyInfo(z: Zoo, e: Exhibit, f: Lived): FamilyInfo {
  const babies = f.animals.filter((a) => a.baby).length, adults = f.animals.length - babies, face = faceOf(needsOf(z, e, f.species)), great = isGreat(z, f), best = drawOf(f) + (great ? BAL.great : 0)
  // Each pair looks after one baby at a time, or two with a nest.
  const family = face === 'green' && adults >= 2, room = adults <= sleeps(e, f.species)
  return { species: f.species, face, adults, babies, best, draw: Math.ceil(best * BAL.crowd[face as 'green']), canBreed: family && room && babies < Math.floor(adults / 2) * (hasNest(z, e.id) ? 2 : 1), full: family && !room, great, points: face === 'green' ? BAL.score.care * (starred(z, f.species, !!e.friend) ? 2 : 1) : 0 }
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
    const info: ExhibitInfo = { id: e.id, face: 'none', needs: [], families: [], bond: 0, adults: 0, babies: 0, best: 0, draw: 0, spots: spotTiles.length, spotTiles, spotsWanted: 0, room: spotTiles.reduce((n, t) => n + fits(z, t), 0), guests: 0, canBreed: false, full: false, points: 0 }
    if (!e.species || !e.animals.length) return info
    info.families = familiesOf(e).map((f) => familyInfo(z, e, f))
    const all = info.families, sum = (k: 'adults' | 'babies' | 'best' | 'draw' | 'points') => all.reduce((n, f) => n + f[k], 0)
    info.needs = all.length > 1 ? needsOf(z, e, ...all.map((f) => f.species)) : needsOf(z, e, e.species)
    info.face = faceOf(info.needs)
    if (all.length > 1) info.bond = BAL.bond
    info.points = sum('points') + (info.face === 'green' ? toyPoints(z, e) : 0)
    info.adults = sum('adults'); info.babies = sum('babies')
    info.best = sum('best') + info.bond
    info.draw = sum('draw') + (info.face === 'green' ? info.bond : 0)
    info.spotsWanted = info.spots + Math.max(0, Math.ceil((info.best - info.room) / BAL.fits.path))
    info.guests = Math.min(info.draw, info.room)
    info.canBreed = all.some((f) => f.canBreed); info.full = all.some((f) => f.full)
    return info
  })
  return { linked, list, byId: Object.fromEntries(list.map((i) => [i.id, i])), guests: list.reduce((n, i) => n + i.guests, 0), plazas: z.research.includes('plaza') ? plazasOf(z, linked) : [] }
}
