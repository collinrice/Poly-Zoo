/** Says in plain words how an exhibit is doing, what would help most and what that is worth. */
import { SPECIES_BY_ID } from '../data/species.ts'
import { linkedPaths, perSpot, type ExhibitInfo } from '../sim/derive.ts'
import { N4 } from '../sim/grid.ts'
import { wayTo } from '../sim/plan.ts'
import { TERRAIN_NAMES, type Exhibit, type Zoo } from '../sim/types.ts'

export interface Advice {
  text: string; short: string
  fix: 'pick' | 'paint' | 'room' | 'path' | 'block' | ''
  /** Guests a day that following it would add. */
  gain: number
  /** Exhibit whose fence is in the way. */
  block?: number
}

/** The exhibit whose fence keeps a path from getting anywhere near `goal`, or 0 if the way is open. */
export function blocker(z: Zoo, goal: (t: number) => boolean, own = 0): number {
  const linked = linkedPaths(z), shut = (t: number) => z.owner[t] === own && own > 0
  if (wayTo(z, linked, goal, { shut })) return 0
  const way = wayTo(z, linked, goal, { shut, through: () => 5 })
  return way ? z.owner[way.find((t) => z.owner[t])!] : 0
}
const beside = (z: Zoo, e: Exhibit) => { const edge = new Set(e.tiles.flatMap((t) => N4[t]).filter((t) => z.owner[t] !== e.id)); return (t: number) => edge.has(t) }

export function advise(e: Exhibit, i: ExhibitInfo, z: Zoo): Advice {
  if (!e.species) return { text: 'Choose who lives here', short: 'needs animals', fix: 'pick', gain: 0 }
  const land = i.needs.find((n) => !n.ok)
  if (land) {
    const k = land.want - land.have, name = TERRAIN_NAMES[land.kind], many = k > 1 && (name === 'tree' || name === 'rock') ? `${name}s` : name
    return { text: `Paint ${k} more ${many}${SPECIES_BY_ID[e.species].pool && land.kind === 3 ? ' in one pool' : ''}`, short: `need ${many === 'tree' || many === 'rock' ? `a ${many}` : `more ${many}`}`, fix: 'paint', gain: Math.min(i.best, i.spots * perSpot(z)) - i.guests }
  }
  if (!i.spots) {
    const block = blocker(z, beside(z, e), e.id), by = z.exhibits.find((x) => x.id === block)
    if (block) return { text: `${by?.species ? `The ${SPECIES_BY_ID[by.species].plural} are` : 'An empty exhibit is'} in the way of a path`, short: 'are fenced in', fix: 'block', gain: i.draw, block }
    const old = e.tiles.some((t) => N4[t].some((n) => z.over[n] === 1))
    return { text: old ? 'Their path does not reach the gate' : 'Happy, but no path leads here', short: old ? 'are cut off from the gate' : 'need a path', fix: 'path', gain: i.draw }
  }
  if (i.guests < i.draw) return { text: `More path lets ${i.draw - i.guests} more guests in`, short: 'need more path', fix: 'path', gain: i.draw - i.guests }
  if (i.full) return { text: 'Happy! More room brings babies', short: 'are full', fix: 'room', gain: 0 }
  if (i.canBreed) return { text: e.nest > 1 ? 'Happy! A baby could come any day' : 'Happy, and settling in', short: 'are happy', fix: '', gain: 0 }
  return { text: 'Happy, with a great view', short: 'are happy', fix: '', gain: 0 }
}
