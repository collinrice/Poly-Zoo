/** Says in plain words how an exhibit is doing, what would help most and what that is worth. */
import { BAL } from '../data/balance.ts'
import { HABITATS } from '../data/habitats.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { familiesOf, greatSize, kindsOf, knows, linkedPaths, mover, sharedSpace, type ExhibitInfo } from '../sim/derive.ts'
import { N4 } from '../sim/grid.ts'
import { nextPaint, wayTo } from '../sim/plan.ts'
import { bondGain, priceOf, suitors, toyCost } from '../sim/reduce.ts'
import { TERRAIN_NAMES, type Exhibit, type Terrain, type Zoo } from '../sim/types.ts'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
export interface Advice {
  text: string; short: string
  fix: 'pick' | 'paint' | 'learn' | 'room' | 'move' | 'path' | 'block' | 'friends' | 'toy' | ''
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
/** Everyone in a home by kind, such as "zebras and giraffes". */
export const folk = (e: Exhibit, and = ' and ') => kindsOf(e).map((id) => SPECIES_BY_ID[id].plural).join(and)
/** The best friends to invite right now: the home has space for them, they would love it here, and you can afford them. */
export function guestFriend(z: Zoo, e: Exhibit): string | undefined {
  if (!z.research.includes('share')) return
  return suitors(z, e).filter((id) => { const s = SPECIES_BY_ID[id]; return s.loves.every((k) => knows(z, k)) && sharedSpace(e.species!, id) <= e.tiles.length && priceOf(z, id, e.id) * s.herd <= z.coins }).sort((a, b) => bondGain(b) - bondGain(a))[0]
}
const beside = (z: Zoo, e: Exhibit) => { const edge = new Set(e.tiles.flatMap((t) => N4[t]).filter((t) => z.owner[t] !== e.id)); return (t: number) => edge.has(t) }

export function advise(e: Exhibit, i: ExhibitInfo, z: Zoo): Advice {
  if (!e.species) return { text: 'Choose who lives here', short: 'needs animals', fix: 'pick', gain: 0 }
  /** Guests once all the ground is painted, with one more habitat learned or without. In a shared home, one kind may be happy before the other. */
  const then = (learned?: Terrain) => {
    const faces = i.families.map((f) => (SPECIES_BY_ID[f.species].loves.every((k) => k === learned || knows(z, k)) ? 'green' : 'yellow') as 'green' | 'yellow')
    return Math.max(0, Math.min(i.room, i.families.reduce((n, f, k) => n + Math.ceil(f.best * BAL.crowd[faces[k]]), faces.includes('yellow') ? 0 : i.bond)) - i.guests)
  }
  const p = nextPaint(z, e), n = p && i.needs.find((x) => x.kind === p.paint)!
  if (p && n) {
    const soft = i.needs.find((x) => x.loved && x.known && !x.ok && x.kind < 3), gain = then()
    // Water that only makes room for reeds, a beach or ice.
    if (n.ok && soft) return { text: `Add water, so ${HABITATS[soft.kind].name.toLowerCase()} can grow`, short: `need water for ${HABITATS[soft.kind].a}`, fix: 'paint', paint: p.paint, gain }
    if (n.loved && n.known) return { text: `${['Paint', 'Paint', 'Paint', 'Paint', 'Plant', 'Put'][n.kind]} ${n.want} ${TERRAIN_NAMES[n.kind]}${n.kind > 3 ? 's' : ''} ${n.kind < 3 ? 'beside water' : 'together'}`, short: `need ${n.have ? HABITATS[n.kind].more : HABITATS[n.kind].a}`, fix: 'paint', paint: p.paint, gain }
    const k = n.want - n.have, name = TERRAIN_NAMES[n.kind], many = k > 1 && n.kind > 3 ? `${name}s` : name
    return { text: `Paint ${k} more ${many}`, short: `need ${k === 1 && n.kind > 3 ? `a ${name}` : `more ${n.kind > 3 ? `${name}s` : name}`}`, fix: 'paint', paint: p.paint, gain }
  }
  const wish = i.needs.find((x) => x.loved && !x.known)
  if (wish) return { text: `They would love ${HABITATS[wish.kind].a}`, short: `would love ${HABITATS[wish.kind].a}`, fix: 'learn', learn: HABITATS[wish.kind].id, gain: then(wish.kind) }
  if (i.face !== 'green') return { text: 'They need a bigger home first', short: 'need a bigger home', fix: 'room', gain: then() }
  if (!i.spots) {
    const block = blocker(z, beside(z, e), e.id), by = z.exhibits.find((x) => x.id === block)
    if (block) return { text: `${by?.species ? `The ${folk(by)} are` : 'An empty exhibit is'} in the way of a path`, short: 'are fenced in', fix: 'block', gain: i.draw, block }
    const old = e.tiles.some((t) => N4[t].some((n) => z.over[n] === 1))
    return { text: old ? 'Their path does not reach the gate' : 'Happy, but no path leads here', short: old ? 'are cut off from the gate' : 'need a path', fix: 'path', gain: i.draw }
  }
  if (i.guests < i.draw) return { text: `More path lets ${i.draw - i.guests} more guests in`, short: 'need more path', fix: 'path', gain: i.draw - i.guests }
  const kid = z.research.includes('move') ? mover(e, true)?.who : undefined, pal = guestFriend(z, e)
  // A big family that has run out of room is on its way to becoming a great herd, so nobody is sent away.
  const big = z.research.includes('great') && e.tiles.length < BAL.greatFence && i.families.some((f) => f.full && !f.great && f.adults * 3 >= greatSize(f.species) * 2)
  if (big) return { text: 'More room makes a great herd', short: 'could become a great herd', fix: 'room', gain: 0 }
  if (kid) return { text: `${kid.name} is ready to move out`, short: 'have a kid moving out', fix: 'move', gain: 0 }
  if (pal) return { text: `Happy! ${cap(SPECIES_BY_ID[pal].plural)} could move in`, short: 'have room for friends', fix: 'friends', gain: 0 }
  if (i.full) return { text: 'Happy! More room brings more babies', short: 'are full', fix: 'room', gain: 0 }
  if (z.research.includes('toys') && !e.toy && z.phase !== 'sandbox' && toyCost(z, e, 'ball') <= z.coins) return { text: 'Happy! They would love a ball', short: 'would love a ball', fix: 'toy', gain: 0 }
  if (i.babies && !i.canBreed) return { text: i.babies > 1 ? 'Happy, with little ones to raise' : 'Happy, with a little one to raise', short: 'are happy', fix: '', gain: 0 }
  if (i.canBreed) return { text: familiesOf(e).some((f) => f.nest > 1) ? 'Happy! A baby may come soon' : 'Happy, and settling in', short: 'are happy', fix: '', gain: 0 }
  return { text: 'Happy, with a great view', short: 'are happy', fix: '', gain: 0 }
}
