import { REGULARS } from '../data/regulars.ts'
import { crowdPoints } from '../sim/reduce.ts'
import type { Visits } from '../sim/regulars.ts'
import type { SeasonResult, Zoo } from '../sim/types.ts'
import { get, put } from './db.ts'

export interface Best { total: number; stars: number; zoo: string }
export interface Profile {
  v: 1
  active: number
  zoos: (Zoo | null)[]
  album: string[]
  /** Species met with a golden coat. */
  golden: string[]
  /** Regulars met, and how often each has come. */
  regulars: Visits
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
const fresh = (): Profile => ({ v: 1, active: 0, zoos: [null, null, null], album: [], golden: [], regulars: {}, bestSeason: Array(6).fill(null), bestZoo: null, installSeen: false, guide: null, guideDone: false, tips: [] })

export let profile: Profile = fresh()
/** True if zoos from before habitats were left behind. The album and the records stay, and the guide shows what is new. */
export let startedOver = false

const isZoo = (z: unknown): z is Zoo => {
  const o = z as Zoo | null
  return !!o && o.v === 7 && Array.isArray(o.ground) && Array.isArray(o.exhibits) && Array.isArray(o.plots) && typeof o.coins === 'number' && typeof o.season === 'number' && typeof o.name === 'string'
}
/** What became of each upgrade from before the Family and Paths branches were about things you do. */
const NOW: Record<string, string> = { nests: 'nest', gifts: 'pals', little: 'move', fever: 'golden', snacks: 'plaza', wide: 'lookout', friends: 'boardwalk', toys: 'boardwalk', bus: 'lanterns' }
/** What zoos from before posters and photos do not have yet. */
const EMPTY: Partial<Zoo> = { poster: null, posters: null, pastPosters: [], photos: [] }
/** Brings a zoo from the version just before this one along. */
function forward(z: unknown): unknown {
  const o = z as (Omit<Zoo, 'v'> & { v: number }) | null
  // New fields go last, so that a zoo that has them already comes back exactly as it was.
  if (o?.v === 7) return { ...o, ...EMPTY, ...o }
  if (o?.v !== 6 || !Array.isArray(o.research)) return z
  return { ...o, ...EMPTY, ...o, v: 7, research: [...new Set(o.research.map((id) => NOW[id] ?? id))], nests: [], pals: [], unanswered: 0, mailed: false, lanterns: false }
}
const left = (p: Profile) => p.zoos.some((z) => z && !isZoo(forward(z)))
/** Only real regulars with a sensible count, since a backup file could hold anything. */
const visitsOf = (v: unknown): Visits => Object.fromEntries(REGULARS.map((r) => [r.id, (v as Visits | null | undefined)?.[r.id]]).filter(([, n]) => Number.isInteger(n) && Number(n) > 0))
/** Reads a saved profile. Zoos of an older kind cannot be opened, so their places are free again. */
function read(p: Profile): Profile {
  return { ...fresh(), ...p, regulars: visitsOf(p.regulars), zoos: p.zoos.map(forward).map((z) => (isZoo(z) ? z : null)), active: [0, 1, 2].includes(p.active) ? p.active : 0, ...(left(p) && { guide: null, guideDone: false, tips: [] }) }
}
export function parseBackup(text: string): Profile | null {
  try {
    const p = JSON.parse(text) as Profile
    if (p?.v !== 1 || !Array.isArray(p.zoos) || p.zoos.length !== SLOT_COUNT || !p.zoos.every((z) => z === null || typeof z === 'object')) return null
    if (!Array.isArray(p.album) || !Array.isArray(p.bestSeason)) return null
    // Pictures travel in the same file but are kept apart: see photos.ts.
    delete (p as { pictures?: unknown }).pictures
    return read(p)
  } catch { return null }
}
export async function load() {
  try {
    const p = await get<Profile>('profile')
    if (p?.v === 1) { startedOver = left(p); profile = read(p) }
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
