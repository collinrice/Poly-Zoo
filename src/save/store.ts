import { crowdPoints } from '../sim/reduce.ts'
import type { SeasonResult, Zoo } from '../sim/types.ts'
import { get, put } from './db.ts'
import { migrate } from './migrate.ts'

export interface Best { total: number; stars: number; zoo: string }
export interface Profile {
  v: 1
  active: number
  zoos: (Zoo | null)[]
  album: string[]
  /** Species met with a golden coat. */
  golden: string[]
  bestSeason: (Best | null)[]
  bestZoo: Best | null
  installSeen: boolean
  /** Walkthrough in progress, tied to one zoo. */
  guide: { seed: number; step: number } | null
  guideDone: boolean
  /** One-time tips already shown. */
  tips: string[]
}
export const SLOT_COUNT = 3
const fresh = (): Profile => ({ v: 1, active: 0, zoos: [null, null, null], album: [], golden: [], bestSeason: Array(6).fill(null), bestZoo: null, installSeen: false, guide: null, guideDone: false, tips: [] })

export let profile: Profile = fresh()

const isZoo = (z: unknown): z is Zoo => {
  const o = z as Zoo | null
  return !!o && [1, 2, 3, 4, 5].includes(o.v) && Array.isArray(o.ground) && Array.isArray(o.exhibits) && Array.isArray(o.plots) && typeof o.coins === 'number' && typeof o.season === 'number' && typeof o.name === 'string'
}
export function parseBackup(text: string): Profile | null {
  try {
    const p = JSON.parse(text) as Profile
    if (p?.v !== 1 || !Array.isArray(p.zoos) || p.zoos.length !== SLOT_COUNT || !p.zoos.every((z) => z === null || isZoo(z))) return null
    if (!Array.isArray(p.album) || !Array.isArray(p.bestSeason)) return null
    return { ...fresh(), ...p, zoos: p.zoos.map((z) => z && migrate(z)), active: [0, 1, 2].includes(p.active) ? p.active : 0 }
  } catch { return null }
}
export async function load() {
  try {
    const p = await get<Profile>('profile')
    if (p?.v === 1) profile = { ...fresh(), ...p, zoos: p.zoos.map((z) => z && migrate(z)) }
  } catch { /* Private browsing can block storage. The game still runs. */ }
  void navigator.storage?.persist?.()
}
let queued = false, chain: Promise<unknown> = Promise.resolve()
/** Saves soon, and never writes two copies at once. */
export function save() {
  if (queued) return
  queued = true
  chain = chain.then(() => { queued = false; return put('profile', profile) }).catch(() => {})
}
export const saved = () => chain
export function restore(p: Profile) { profile = p; save() }

/** Updates records. Returns true for a new personal best. */
export function recordSeason(z: Zoo, r: SeasonResult): boolean {
  const old = profile.bestSeason[r.season - 1]
  if (old && old.total >= r.total) return false
  profile.bestSeason[r.season - 1] = { total: r.total, stars: r.stars, zoo: z.name }
  save()
  return !!old
}
export const zooTotal = (z: Zoo) => z.results.reduce((n, r) => n + r.total, 0)
export const zooStars = (z: Zoo) => z.results.reduce((n, r) => n + r.stars, 0)
export function recordZoo(z: Zoo): boolean {
  const total = zooTotal(z)
  if (profile.bestZoo && profile.bestZoo.total >= total) return false
  const had = !!profile.bestZoo
  profile.bestZoo = { total, stars: zooStars(z), zoo: z.name }
  save()
  return had
}
export { crowdPoints }
