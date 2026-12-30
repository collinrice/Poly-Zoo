/** Decides which regular could come today. They only bring a story, so like photos they are not part of the rules. */
import { BAL } from '../data/balance.ts'
import { REGULARS, type RegularId } from '../data/regulars.ts'
import { familiesOf, type Derived } from './derive.ts'
import type { Zoo } from './types.ts'

/** Visits so far, kept beside the album and shared by all zoos. */
export type Visits = Partial<Record<RegularId, number>>
/** `past` is how often they have been here before, and `baby` a little one they get to see. */
export interface Visit { id: RegularId; ex: number; past: number; baby?: string }

/** A steady number from 0 to 1. */
function roll(seed: number, n: number): number {
  let h = Math.imul(seed ^ Math.imul(n + 1, 0x9e3779b1), 0x85ebca6b)
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
/**
 * Regulars come where a family of their favorite animal is happy and has guests. Someone new comes as soon as there is a chance,
 * the others take turns, on one of every two days. It depends only on the zoo and the day.
 */
export function regularOf(z: Zoo, d: Derived, visits: Visits): Visit | null {
  const day = (z.season - 1) * BAL.daysPerSeason + z.day
  // The last day of a season ends with its stars instead of a report.
  if (day < 2 || (z.phase === 'build' && z.day >= BAL.daysPerSeason)) return null
  const homes = (species: string) => z.exhibits.filter((e) => d.byId[e.id]?.guests && d.byId[e.id].families.some((f) => f.species === species && f.face === 'green'))
  const open = REGULARS.filter((r) => homes(r.species).length), fresh = open.filter((r) => !visits[r.id]), turn = day >> 1
  if (!open.length || (!fresh.length && day % 2 !== Math.floor(roll(z.seed, turn) * 2))) return null
  const who = fresh[0] ?? open[turn % open.length]
  // Whoever has a baby to show goes first. One that is about to grow up is too big by the evening.
  const all = homes(who.species), little = (e: (typeof all)[0]) => familiesOf(e).find((f) => f.species === who.species)!.animals.findLast((a) => a.baby > 1)
  const ex = all.find(little) ?? all[Math.floor(roll(z.seed, day + 1e4) * all.length)], baby = little(ex)?.name
  return { id: who.id, ex: ex.id, past: visits[who.id] ?? 0, ...(baby && { baby }) }
}
