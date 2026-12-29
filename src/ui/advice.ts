/** Says in plain words how an exhibit is doing, what would help most and what that is worth. */
import { BAL } from '../data/balance.ts'
import { HABITATS } from '../data/habitats.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { linkedPaths, mover, type ExhibitInfo } from '../sim/derive.ts'
import { N4 } from '../sim/grid.ts'
import { nextPaint, wayTo } from '../sim/plan.ts'
import { TERRAIN_NAMES, type Exhibit, type Terrain, type Zoo } from '../sim/types.ts'

export interface Advice {
  text: string; short: string
  fix: 'pick' | 'paint' | 'learn' | 'room' | 'move' | 'path' | 'block' | ''
  /** Guests a day that following it would add. */
  gain: number
  /** What to paint with, or the habitat to learn. */
  paint?: Terrain
  learn?: string
  /** Exhibit whose fence is in the way. */
  block?: number
}

/** The exhibit whose fence keeps a path from getting anywhere near `goal`, or 0 if the way is open. */
export function blocker(z: Zoo, goal: (t: number) => boolean, own = 0): number {
  // Once paths can run through homes, no fence is in the way.
  if (z.research.includes('tunnel')) return 0
  const linked = linkedPaths(z), shut = (t: number) => z.owner[t] === own && own > 0
  if (wayTo(z, linked, goal, { shut })) return 0
  const way = wayTo(z, linked, goal, { shut, through: () => 5 })
  return way ? z.owner[way.find((t) => z.owner[t])!] : 0
}
const beside = (z: Zoo, e: Exhibit) => { const edge = new Set(e.tiles.flatMap((t) => N4[t]).filter((t) => z.owner[t] !== e.id)); return (t: number) => edge.has(t) }

export function advise(e: Exhibit, i: ExhibitInfo, z: Zoo): Advice {
  if (!e.species) return { text: 'Choose who lives here', short: 'needs animals', fix: 'pick', gain: 0 }
  const reach = Math.min(i.best, i.room), p = nextPaint(z, e), n = p && i.needs.find((x) => x.kind === p.paint)!
  if (p && n) {
    const soft = i.needs.find((x) => x.loved && x.known && !x.ok && x.kind < 3), later = i.needs.some((x) => x.loved && !x.known)
    const gain = Math.min(reach, Math.ceil(i.best * (later ? BAL.crowd.yellow : 1))) - i.guests
    // Water that only makes room for reeds, a beach or ice.
    if (n.ok && soft) return { text: `Add water, so ${HABITATS[soft.kind].name.toLowerCase()} can grow beside it`, short: `need water for ${HABITATS[soft.kind].a}`, fix: 'paint', paint: p.paint, gain }
    if (n.loved && n.known) return { text: `${['Paint', 'Paint', 'Paint', 'Paint', 'Plant', 'Put'][n.kind]} ${n.want} ${TERRAIN_NAMES[n.kind]}${n.kind > 3 ? 's' : ''} ${n.kind < 3 ? 'beside water' : 'together'}`, short: `need ${n.have ? HABITATS[n.kind].more : HABITATS[n.kind].a}`, fix: 'paint', paint: p.paint, gain }
    const k = n.want - n.have, name = TERRAIN_NAMES[n.kind], many = k > 1 && n.kind > 3 ? `${name}s` : name
    return { text: `Paint ${k} more ${many}`, short: `need ${k === 1 && n.kind > 3 ? `a ${name}` : `more ${n.kind > 3 ? `${name}s` : name}`}`, fix: 'paint', paint: p.paint, gain }
  }
  const wish = i.needs.find((x) => x.loved && !x.known)
  if (wish) return { text: `They would love ${HABITATS[wish.kind].a}`, short: `would love ${HABITATS[wish.kind].a}`, fix: 'learn', learn: HABITATS[wish.kind].id, gain: reach - i.guests }
  if (i.face !== 'green') return { text: 'They need a bigger home first', short: 'need a bigger home', fix: 'room', gain: reach - i.guests }
  if (!i.spots) {
    const block = blocker(z, beside(z, e), e.id), by = z.exhibits.find((x) => x.id === block)
    if (block) return { text: `${by?.species ? `The ${SPECIES_BY_ID[by.species].plural} are` : 'An empty exhibit is'} in the way of a path`, short: 'are fenced in', fix: 'block', gain: i.draw, block }
    const old = e.tiles.some((t) => N4[t].some((n) => z.over[n] === 1))
    return { text: old ? 'Their path does not reach the gate' : 'Happy, but no path leads here', short: old ? 'are cut off from the gate' : 'need a path', fix: 'path', gain: i.draw }
  }
  if (i.guests < i.draw) return { text: `More path lets ${i.draw - i.guests} more guests in`, short: 'need more path', fix: 'path', gain: i.draw - i.guests }
  if (i.full) {
    const kid = z.research.includes('move') ? mover(e) : undefined
    return kid ? { text: `${kid.name} is ready to move out`, short: 'have a kid moving out', fix: 'move', gain: 0 } : { text: 'Happy! More room brings more babies', short: 'are full', fix: 'room', gain: 0 }
  }
  if (i.babies && !i.canBreed) return { text: i.babies > 1 ? 'Happy, with little ones to raise' : 'Happy, with a little one to raise', short: 'are happy', fix: '', gain: 0 }
  if (i.canBreed) return { text: e.nest > 1 ? 'Happy! A baby could come any day' : 'Happy, and settling in', short: 'are happy', fix: '', gain: 0 }
  return { text: 'Happy, with a great view', short: 'are happy', fix: '', gain: 0 }
}
