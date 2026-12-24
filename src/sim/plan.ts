/** Suggestions: where a new exhibit fits, which tiles to paint, and where a path should go. */
import { BAL } from '../data/balance.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { linkedPaths, needsOf } from './derive.ts'
import { GW, N4, PLOT, SLOTS, at, connected, inGrid, slotTiles, xOf, yOf } from './grid.ts'
import type { Exhibit, Terrain, Zoo } from './types.ts'

export const rect = (x: number, y: number, w: number, h: number): number[] => {
  const out: number[] = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inGrid(x + i, y + j)) out.push(at(x + i, y + j))
  return out
}
export const isOpen = (z: Zoo, t: number) => z.ground[t] >= 0 && !z.over[t] && !z.owner[t]

/** Shortest path tiles to lay so that `tiles` gets at least `spots` viewing spots. Null if it cannot be reached. */
export function laneFor(z: Zoo, linked: Set<number>, tiles: number[], spots: number): number[] | null {
  const pen = new Set(tiles)
  const edge = new Set(tiles.flatMap((t) => N4[t]).filter((t) => !pen.has(t)))
  const open = (t: number) => z.ground[t] >= 0 && !z.owner[t] && !pen.has(t) && z.over[t] < 2
  const out: number[] = []
  const have = new Set(linked)
  const count = () => [...edge].filter((t) => have.has(t)).length
  for (let guard = 0; guard < 12 && count() < spots; guard++) {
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
    const leg: number[] = []
    for (let t = hit; !have.has(t);) { if (z.over[t] !== 1) leg.unshift(t); const p = from.get(t)!; have.add(t); t = p }
    out.push(...leg)
  }
  return count() ? out : null
}

/** Best tiles to paint so an exhibit gets the terrain it is missing. */
export function paintSpots(z: Zoo, e: Exhibit, terrain: Terrain, garden = false): number[] {
  if (!e.species) return []
  const sp = SPECIES_BY_ID[e.species]
  const need = needsOf(z, e, sp.id, garden).find((n) => n.kind === terrain)
  if (!need || need.ok) return []
  const have = new Map<number, number>()
  for (const t of e.tiles) have.set(z.ground[t], (have.get(z.ground[t]) ?? 0) + 1)
  // Tiles the animals can spare: terrain nobody asked for first, then any surplus.
  const cost = (t: number) => { const g = z.ground[t] as Terrain, want = sp.needs[g] ?? 0; return !want ? 0 : (have.get(g) ?? 0) > want ? 1 : 9 }
  const out: number[] = [], pool = sp.pool && terrain === 3
  const wet = new Set(pool ? biggestGroup(e.tiles.filter((t) => z.ground[t] === 3)) : [])
  for (let n = need.want - need.have; n > 0; n--) {
    let list = e.tiles.filter((t) => z.ground[t] !== terrain && !out.includes(t))
    if (wet.size) list = list.filter((t) => N4[t].some((x) => wet.has(x)))
    if (!list.length) break
    const touch = (t: number) => (pool ? N4[t].filter((x) => wet.has(x)).length * 0.2 : 0)
    // Trees and rocks look best at the back.
    const best = list.reduce((a, b) => (cost(b) - touch(b) + (xOf(b) + yOf(b)) * 0.001 < cost(a) - touch(a) + (xOf(a) + yOf(a)) * 0.001 ? b : a))
    have.set(z.ground[best], have.get(z.ground[best])! - 1)
    out.push(best)
    if (pool) { wet.add(best); for (const x of biggestJoined(e.tiles, z, wet)) wet.add(x) }
    if (pool && wet.size >= need.want) break
  }
  return out
}
function biggestGroup(tiles: number[]): number[] {
  const left = new Set(tiles)
  let best: number[] = []
  while (left.size) {
    const g = [left.values().next().value as number]
    left.delete(g[0])
    for (let i = 0; i < g.length; i++) for (const n of N4[g[i]]) if (left.delete(n)) g.push(n)
    if (g.length > best.length) best = g
  }
  return best
}
/** Water inside the exhibit that a new pool tile has just joined up with. */
function biggestJoined(tiles: number[], z: Zoo, wet: Set<number>): number[] {
  const left = new Set(tiles.filter((t) => z.ground[t] === 3 && !wet.has(t))), g = [...wet], out: number[] = []
  for (let i = 0; i < g.length; i++) for (const n of N4[g[i]]) if (left.delete(n)) { g.push(n); out.push(n) }
  return out
}

export type SiteKind = 'any' | 'meadow' | 'lagoon'
/**
 * An open rectangle for a new exhibit. 'any' looks near a point, 'meadow' and 'lagoon' pick
 * teaching spots that need only a little painting and a short path. A meadow also has room to grow.
 */
export function findSite(z: Zoo, w: number, h: number, near: [number, number], kind: SiteKind = 'any'): number[] {
  const linked = linkedPaths(z)
  let best: number[] = [], score = -1e9
  const shapes: [number, number][] = w === h ? [[w, h]] : [[w, h], [h, w]]
  z.plots.forEach((_, slot) => {
    const [px, py] = SLOTS[slot]
    for (const t of slotTiles(slot)) for (const [a, b] of shapes) {
      const x = xOf(t), y = yOf(t)
      if (kind !== 'any' && (x + a > px * PLOT + PLOT || y + b > py * PLOT + PLOT)) continue
      const tiles = rect(x, y, a, b)
      if (tiles.length < a * b || !tiles.every((i) => isOpen(z, i))) continue
      const away = Math.hypot(x + a / 2 - near[0], y + b / 2 - near[1])
      const n = (g: number) => tiles.filter((i) => z.ground[i] === g).length
      let s = -away
      if (kind !== 'any') {
        if (kind === 'meadow' && (n(0) < 5 || n(4) || n(3) || !rect(x, y, a + 1, b + 1).every((i) => isOpen(z, i) && z.ground[i] !== 4 && x + a < px * PLOT + PLOT && y + b < py * PLOT + PLOT))) continue
        const lane = laneFor(z, linked, tiles, 2)
        if (!lane || lane.length < 1) continue
        s = (kind === 'lagoon' && (n(3) < 2 || n(0) < 2) ? -20 : 0) - Math.abs(lane.length - 3) * 2 - (kind === 'meadow' ? n(1) + n(5) : Math.abs(n(3) - 4)) - away * 0.05
      } else if (tiles.some((i) => N4[i].some((k) => linked.has(k)))) s += 1.2
      if (s > score) { score = s; best = tiles }
    }
  })
  return best
}

export const SIZES = [
  { id: 'small', name: 'Small', w: 2, h: 3 },
  { id: 'medium', name: 'Medium', w: 3, h: 3 },
  { id: 'large', name: 'Large', w: 4, h: 4 },
  { id: 'huge', name: 'Huge', w: 5, h: 5 },
] as const

export interface Box { x0: number; y0: number; x1: number; y1: number }
export const boxOf = (tiles: Iterable<number>): Box => {
  const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }
  for (const t of tiles) { b.x0 = Math.min(b.x0, xOf(t)); b.x1 = Math.max(b.x1, xOf(t)); b.y0 = Math.min(b.y0, yOf(t)); b.y1 = Math.max(b.y1, yOf(t)) }
  return b
}
/** Moves the front corner of an outline. Cut-outs stay, and new rows are filled in. */
export function stretch(tiles: number[], x1: number, y1: number): number[] {
  const b = boxOf(tiles), had = new Set(tiles)
  x1 = Math.max(b.x0 + 1, x1); y1 = Math.max(b.y0 + 1, y1)
  return rect(b.x0, b.y0, x1 - b.x0 + 1, y1 - b.y0 + 1).filter((t) => had.has(t) || xOf(t) > b.x1 || yOf(t) > b.y1)
}
/** Grows an outline by one row on whichever side is open, front sides first. Null if it is boxed in. */
export function grow(z: Zoo, tiles: number[], ex: number, max: number): number[] | null {
  const b = boxOf(tiles), w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1
  const across = [rect(b.x0, b.y1 + 1, w, 1), rect(b.x0, b.y0 - 1, w, 1)], down = [rect(b.x1 + 1, b.y0, 1, h), rect(b.x0 - 1, b.y0, 1, h)]
  // Lengthen the short side first, so exhibits stay chunky.
  const sides = w > h ? [...across, ...down] : [...down, ...across]
  for (const row of sides) if (row.length && tiles.length + row.length <= max && row.every((t) => isOpen(z, t) || (ex > 0 && z.owner[t] === ex))) return [...tiles, ...row]
  return null
}
/** Takes the front row off the longer side. Null if that would leave too little. */
export function shrink(tiles: number[], min: number): number[] | null {
  const b = boxOf(tiles), wide = b.x1 - b.x0 >= b.y1 - b.y0
  const left = tiles.filter((t) => (wide ? xOf(t) < b.x1 : yOf(t) < b.y1))
  return left.length >= min && connected(left) ? left : null
}
export const shift = (tiles: number[], dx: number, dy: number): number[] => tiles.map((t) => t + dx + dy * GW)
/** How many of a species an exhibit of this size can hold. */
export const roomFor = (tiles: number, space: number, saved = 0) => Math.floor((Math.min(tiles, BAL.maxFence) + saved) / space)
