/** Suggestions: where a new exhibit fits, which tiles to paint, and where a path should go. */
import { fits, isSpecial, kindsOf, linkedPaths, needsOf, plazasOf, spread, suits, type Need } from './derive.ts'
import { GATE, GW, N4, PLOT, SLOTS, at, inGrid, slotTiles, xOf, yOf } from './grid.ts'
import { BAL } from '../data/balance.ts'
import type { Exhibit, Terrain, Zoo } from './types.ts'

export const rect = (x: number, y: number, w: number, h: number): number[] => {
  const out: number[] = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inGrid(x + i, y + j)) out.push(at(x + i, y + j))
  return out
}
/** Whose needs count in a home. */
const wants = (e: Exhibit) => (e.animals.length ? kindsOf(e) : [e.species!])
export const isOpen = (z: Zoo, t: number) => z.ground[t] >= 0 && !z.over[t] && !z.owner[t]

interface WayRules { shut?: (t: number) => boolean; extra?: (t: number) => number; through?: (t: number) => number }
/**
 * The way from paths that are there to the nearest tile that `goal` accepts, laying as few new tiles as possible.
 * Paths already on the ground are walked for free. Returns every tile of the way, or null if fences block it.
 * `extra` adds a cost for ending on a tile, and `through` a cost for crossing a fenced one.
 */
export function wayTo(z: Zoo, from: Iterable<number>, goal: (t: number) => boolean, { shut = () => false, extra = () => 0, through = () => Infinity }: WayRules = {}): number[] | null {
  const cost = new Map<number, number>(), back = new Map<number, number>(), queue: number[][] = [[...from]]
  for (const t of queue[0]) cost.set(t, 0)
  let best = -1, least = Infinity
  for (let c = 0; c < queue.length && c < least; c++) for (let i = 0; i < (queue[c]?.length ?? 0); i++) {
    const t = queue[c][i]
    if (cost.get(t)! < c) continue
    if (goal(t) && c + extra(t) < least) { least = c + extra(t); best = t }
    for (const n of N4[t]) {
      if (z.ground[n] < 0 || shut(n)) continue
      const step = c + (z.over[n] === 1 ? 0 : z.owner[n] ? through(n) : 1)
      if (step >= (cost.get(n) ?? Infinity)) continue
      cost.set(n, step); back.set(n, t); (queue[step] ??= []).push(n)
    }
  }
  if (best < 0) return null
  const way = [best]
  while (back.has(way[0])) way.unshift(back.get(way[0])!)
  return way
}

/**
 * Tiles of a road into a plot: from the zoo's paths across the border, as near its middle as it can, and three tiles in.
 * If fences block the way, only the part inside the plot is returned.
 */
export function roadInto(z: Zoo, slot: number): number[] {
  const [px, py] = SLOTS[slot], [qx, qy] = SLOTS[slot - 1], dx = px - qx, dy = py - qy, step = dx + dy * GW
  const mine = (t: number) => Math.floor(xOf(t) / PLOT) === px && Math.floor(yOf(t) / PLOT) === py
  const off = (t: number) => Math.abs((dx ? yOf(t) - py * PLOT : xOf(t) - px * PLOT) - PLOT / 2 + 0.4)
  const way = wayTo(z, linkedPaths(z), (t) => mine(t + step) && !mine(t), { shut: mine, extra: (t) => off(t) * 0.7 })
  const edge = way ? way[way.length - 1] : dx ? at(qx * PLOT + (dx < 0 ? 0 : PLOT - 1), qy * PLOT + PLOT / 2) : at(qx * PLOT + PLOT / 2, qy * PLOT + (dy < 0 ? 0 : PLOT - 1))
  return [...(way ?? []).filter((t) => z.over[t] !== 1), edge + step, edge + 2 * step, edge + 3 * step]
}

/** What a path may do about fences: go around them, or once tunnels are known, also run through at a price. */
export const crossing = (z: Zoo, own?: Set<number>) => (z.research.includes('tunnel') ? (t: number) => (own?.has(t) ? 1 : 4) : undefined)
/**
 * Tells where new path would cover ground that a favorite inside some home depends on, such as the only water beside its reeds.
 * Two tiles that do no harm alone can still break up a forest together, so tiles that are planned already count as laid.
 */
function spoiler(z: Zoo) {
  const known = new Map<number, boolean>(), land = { ground: z.ground, over: [...z.over], owner: z.owner }
  const harms = (t: number) => {
    if (z.owner[t] || land.over[t]) return false
    const near = [...new Set(N4[t].flatMap((n) => [n, ...N4[n]]))].filter((n) => n !== t && z.owner[n] && isSpecial(z, n))
    land.over[t] = 1
    const bad = near.some((n) => !suits(land, n, z.ground[n] as Terrain))
    land.over[t] = 0
    return bad
  }
  return {
    /** Whether one more tile does harm. */
    bad: (t: number) => { let b = known.get(t); if (b === undefined) known.set(t, (b = harms(t))); return b },
    /** The first of these tiles that does harm once the ones before it are laid. */
    snag: (tiles: number[]) => {
      const laid: number[] = [], t = tiles.find((t) => { if (harms(t)) return true; if (!land.over[t]) { land.over[t] = 1; laid.push(t) } return false })
      for (const l of laid) land.over[l] = 0
      return t
    },
    lay: (tiles: number[]) => { for (const t of tiles) land.over[t] ||= 1; known.clear() },
  }
}
/**
 * Path tiles to lay so that `guests` fit beside a home, as few as it can find. Null if the home cannot be reached.
 * Once lookouts and tunnels are known, they are used wherever they save path.
 */
export function laneFor(z: Zoo, linked: Set<number>, tiles: number[], guests: number): number[] | null {
  const pen = new Set(tiles), tunnel = z.research.includes('tunnel'), spoils = spoiler(z), avoid = new Set<number>()
  const edge = new Set(tiles.flatMap((t) => N4[t]).filter((t) => !pen.has(t))), spot = (t: number) => edge.has(t) || pen.has(t)
  const out: number[] = [], land = { ...z, over: [...z.over], owner: [...z.owner] }
  for (const t of pen) land.owner[t] ||= -1
  let have = linked, seats = [...linked].filter(spot)
  const room = () => seats.reduce((n, t) => n + fits(land, t), 0)
  // Path that runs on past a lookout can seat fewer people than before, so the best plan so far is remembered.
  let most = room(), good = 0
  for (let guard = 0; guard < 14 && room() < guests; guard++) {
    // A big crowd is worth a tunnel. A few more people fit along the fence.
    const inside = tunnel && guests - room() > BAL.fits.path * 2, goal = (t: number) => (inside ? pen.has(t) : edge.has(t)) && !have.has(t) && t !== GATE
    const next = [...new Set(seats.flatMap((t) => N4[t]))].filter((t) => goal(t) && z.ground[t] >= 0 && (inside || !z.owner[t]) && !spoils.bad(t))
    let way: number[] | null = null
    if (next.length) {
      // One more tile will do: the one that makes the most room, and then the one deepest inside.
      const worth = (t: number) => { const was = land.over[t]; land.over[t] = 1; seats.push(t); const n = room(); seats.pop(); land.over[t] = was; return n + (inside ? N4[t].filter((n) => pen.has(n)).length * 0.1 : 0) }
      way = [next.reduce((a, b) => (worth(b) > worth(a) ? b : a))]
    } else {
      const shut = (t: number) => !inside && pen.has(t), through = crossing(z, pen)
      // A way that does harm as a whole is looked for again without the tile that did it.
      for (let again = 0; again < 12; again++) {
        way = wayTo(land, have, goal, { shut: (t) => shut(t) || avoid.has(t) || spoils.bad(t), through })
        const snag = way ? spoils.snag(way) : undefined
        if (snag === undefined) break
        avoid.add(snag); way = null
      }
      // Being seen at all matters more than keeping every favorite.
      if (!way && !seats.length) way = wayTo(land, have, goal, { shut, through })
    }
    if (!way) break
    const fresh = way.filter((t) => land.over[t] !== 1 && !have.has(t))
    out.push(...fresh)
    for (const t of fresh) land.over[t] = 1
    spoils.lay(fresh)
    // Old paths that the new ones touch join in for free.
    have = spread(land, [...have, ...way]); seats = [...have].filter(spot)
    if (room() > most) { most = room(); good = out.length }
  }
  return most ? out.slice(0, good) : null
}

/** Where a plaza takes the fewest new tiles: open land that makes a square with the path. Empty if there is none. */
export function plazaSpot(z: Zoo, linked: Set<number>): number[] {
  const used = new Set(plazasOf(z, linked).flatMap((t) => [t, t + 1, t + GW, t + GW + 1]))
  const spoils = spoiler(z)
  let best: number[] = [], least = Infinity
  for (const p of linked) for (const c of [p, p - 1, p - GW, p - GW - 1]) {
    const four = [c, c + 1, c + GW, c + GW + 1]
    if (c % GW > GW - 2 || !four.every((t) => z.ground[t] >= 0 && !z.owner[t] && !used.has(t))) continue
    const fresh = four.filter((t) => !z.over[t])
    if (spoils.snag(fresh) !== undefined) continue
    // Meadow is easier to give up than water and trees, and a path that ends keeps its lookout.
    const cost = fresh.length + fresh.filter((t) => z.ground[t] > 2).length * 0.2 + four.filter((t) => linked.has(t) && fits(z, t) > BAL.fits.path).length * 0.5
    if (fresh.length && cost < least) { least = cost; best = fresh }
  }
  return best
}

/**
 * Tiles worth painting so an exhibit gets what it is missing of one paint. They never use up ground that something else needs.
 * Favorites go where their special form will grow, even before it is learned, so nothing has to be painted over later.
 */
export function paintSpots(z: Zoo, e: Exhibit, paint: Terrain): number[] {
  if (!e.species) return []
  const needs = needsOf(z, e, ...wants(e)), need = needs.find((n) => n.kind === paint)
  if (!need) return []
  const land = { ground: [...z.ground], over: z.over, owner: z.owner }, inside = new Set(e.tiles), out: number[] = []
  const special = (n: Need) => n.loved && n.known, dry = (t: number) => !z.over[t] || !!z.owner[t]
  const count = (n: Need) => e.tiles.filter((t) => land.ground[t] === n.kind && (!special(n) || suits(land, t, n.kind))).length
  const softs = needs.filter((n) => n.loved && n.kind < 3), soft = softs.length > 0, isSoft = (t: number) => softs.some((n) => n.kind === land.ground[t]), shore = (t: number) => N4[t].some((n) => land.ground[n] === 3 && dry(n))
  /** Tiles that nothing else needs. Those of a paint nobody asked for go first. */
  const spare = () => {
    const extra = new Map(needs.map((n) => [n.kind, e.tiles.filter((t) => land.ground[t] === n.kind).length - n.want]))
    const good = new Map(needs.filter(special).map((n) => [n.kind, count(n) - n.want]))
    return e.tiles.filter((t) => {
      const g = land.ground[t] as Terrain
      if (g === paint) return false
      if (!extra.has(g)) return true
      if (extra.get(g)! <= 0) return false
      // Water that is the only shore for a neighbor stays, and so do trees and rocks that hold up a group, unless there is plenty.
      if (g === 3 && soft && N4[t].some((n) => inside.has(n) && isSoft(n) && !N4[n].some((m) => m !== t && land.ground[m] === 3 && dry(m)))) return false
      return !good.has(g) || !suits(land, t, g) || good.get(g)! > (g < 3 ? 0 : 2)
    })
  }
  const same = (t: number) => N4[t].filter((n) => land.ground[n] === paint && dry(n)).length
  // Ground nobody asked for goes first, water last. Otherwise the back looks best.
  const plain = (t: number) => (land.ground[t] === 3 ? -0.9 : needs.some((n) => n.kind === land.ground[t]) ? -0.4 : 0) - (xOf(t) + yOf(t)) * 0.01
  const put = (t: number) => { land.ground[t] = paint; out.push(t) }
  const best = (list: number[], score: (t: number) => number) => list.reduce((a, b) => (score(b) > score(a) ? b : a))
  // Shore that a tile of water would open up for reeds, a beach or ice.
  const opens = (t: number, free: Set<number>) => N4[t].filter((n) => inside.has(n) && (free.has(n) || isSoft(n)) && !shore(n)).length
  while (count(need) < need.want && out.length < e.tiles.length) {
    const free = spare(), open = new Set(free)
    if (!free.length) break
    if (paint < 3) {
      const good = need.loved ? free.filter(shore) : free
      if (special(need) && !good.length) break
      put(best(good.length ? good : free, (t) => (need.loved || !soft ? 0 : -Number(shore(t))) + same(t) * 0.1 + plain(t)))
    } else {
      const had = count(need)
      put(best(free, (t) => {
        const was = land.ground[t], look = plain(t)
        land.ground[t] = paint
        const more = count(need) - had
        land.ground[t] = was
        // Together with others, and with room to go on.
        const near = need.loved || paint === 3 ? same(t) * 2 + N4[t].filter((n) => open.has(n)).length * 0.2 : 0
        return more * 10 + near + (soft ? (paint === 3 ? opens(t, open) * 1.5 : -Number(shore(t))) : 0) + look
      }))
    }
  }
  // Reeds, a beach or ice with no shore left to grow on: one more tile of water helps.
  if (paint === 3 && !out.length && softs.some((n) => special(n) && !n.ok)) {
    const free = spare(), open = new Set(free)
    if (!free.some(shore) && !e.tiles.some((t) => open.has(t) && shore(t)) && free.length) out.push(best(free, (t) => opens(t, open) + same(t) * 0.3 + plain(t)))
  }
  return out
}
/** In a tight home, a tree or a rock may stand alone where something else belongs. Then two tiles trade places, and this is the first half of it. */
function trade(z: Zoo, e: Exhibit, needs: Need[]): { paint: Terrain; tiles: number[] } | null {
  const score = (ground: number[]) => needs.reduce((n, k) => n + Math.min(k.want, e.tiles.filter((t) => ground[t] === k.kind && (!k.loved || !k.known || suits({ ...z, ground }, t, k.kind))).length), 0)
  let most = score(z.ground), found: { paint: Terrain; tiles: number[] } | null = null
  for (const n of needs) if (n.loved && n.known && !n.ok) for (const t of e.tiles) {
    const was = z.ground[t] as Terrain
    if (was === n.kind) continue
    const ground = [...z.ground]
    ground[t] = n.kind
    // What was covered goes wherever the next suggestion would put it.
    for (const u of paintSpots({ ...z, ground }, e, was)) ground[u] = was
    const s = score(ground)
    if (s > most) { most = s; found = { paint: n.kind, tiles: [t] } }
  }
  return found
}
/** The next paint that would help an exhibit, and where to put it. Null if paint cannot do more right now. */
export function nextPaint(z: Zoo, e: Exhibit): { paint: Terrain; tiles: number[] } | null {
  if (!e.species) return null
  const needs = needsOf(z, e, ...wants(e)), rank = (n: Need) => (n.kind === 3 ? 0 : n.loved ? 1 : 2)
  for (const n of [...needs].sort((a, b) => Number(a.basic) - Number(b.basic) || rank(a) - rank(b))) {
    const tiles = paintSpots(z, e, n.kind)
    if (tiles.length) return { paint: n.kind, tiles }
  }
  return trade(z, e, needs)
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
        const lane = laneFor(z, linked, tiles, 4)
        if (!lane || lane.length < 1) continue
        s = (kind === 'lagoon' && (n(3) < 2 || n(0) < 2) ? -20 : 0) - Math.abs(lane.length - 3) * 2 - (kind === 'meadow' ? n(1) + n(5) : Math.abs(n(3) - 4)) - away * 0.05
      } else if (tiles.some((i) => N4[i].some((k) => linked.has(k)))) s += 1.2
      if (s > score) { score = s; best = tiles }
    }
  })
  return best
}

export const SIZES = [
  { id: 'small', name: 'Small', w: 3, h: 4 },
  { id: 'medium', name: 'Medium', w: 4, h: 5 },
  { id: 'large', name: 'Large', w: 5, h: 5 },
  { id: 'huge', name: 'Huge', w: 6, h: 6 },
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
export const shift = (tiles: number[], dx: number, dy: number): number[] => tiles.map((t) => t + dx + dy * GW)
/** The biggest connected part of an outline. */
export const mainPart = (tiles: number[]): number[] => biggestGroup(tiles)
