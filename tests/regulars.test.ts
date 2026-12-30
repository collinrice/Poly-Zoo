import { describe, expect, it } from 'vitest'
import { STYLES, play } from '../scripts/bot.ts'
import { NAMES } from '../src/data/names.ts'
import { REGULARS, REGULAR_BY_ID } from '../src/data/regulars.ts'
import { SPECIES_BY_ID } from '../src/data/species.ts'
import { compute, derive } from '../src/sim/derive.ts'
import { yOf } from '../src/sim/grid.ts'
import { reduce } from '../src/sim/reduce.ts'
import { regularOf, type Visits } from '../src/sim/regulars.ts'
import { dayReport } from '../src/ui/report.ts'
import { parseBackup } from '../src/save/store.ts'
import { roomy, zebras } from './helpers.ts'

const met = { finch: 3 } satisfies Visits
/** Plays a zoo and hands over each evening, with visits counted as the game does. */
function evenings(seed: number, style: number, see: (r: ReturnType<typeof dayReport>, quiet: ReturnType<typeof dayReport>, season: number) => void): Visits {
  let visits: Visits = {}
  play(seed, STYLES[style], (z) => {
    if (z.phase !== 'build') return
    const before = structuredClone(z), r = reduce(before, { type: 'openGates' })
    if (!r.ok) throw new Error(r.why)
    const visit = regularOf(before, compute(before), visits), report = dayReport(before, r.state, r.events, visit)
    if (report.regular) visits = { ...visits, [report.regular.id]: report.regular.past + 1 }
    see(report, dayReport(before, r.state, r.events), z.season)
  })
  return visits
}

describe('regulars', () => {
  it('each love another animal that can be had, and are never taken for one', () => {
    expect(new Set(REGULARS.map((r) => r.species)).size).toBe(REGULARS.length)
    for (const r of REGULARS) { expect(SPECIES_BY_ID[r.species]?.biome, r.id).not.toBe('secret'); expect(NAMES).not.toContain(r.name); expect(SPECIES_BY_ID[r.id]).toBeUndefined() }
  })
  it('come only where their favorite animal is happy and can be seen', () => {
    const z = roomy(), ex = z.exhibits[0].id
    expect(regularOf(z, derive(z), {})).toEqual({ id: 'finch', ex, past: 0 })
    const bare = structuredClone(z); for (const t of bare.exhibits[0].tiles) bare.ground[t] = 1
    expect(regularOf(bare, derive(bare), {})).toBeNull()
    // The gate always counts as path, so the home steps back from it.
    const cut = structuredClone(z); cut.over.fill(0); cut.exhibits[0].tiles = cut.exhibits[0].tiles.filter((t) => yOf(t) < 34)
    expect(regularOf(cut, derive(cut), {})).toBeNull()
  })
  it('come on one of every two days once they are known, but never on the first or the last of a season', () => {
    const on = (day: number, season = 1) => { const z = { ...roomy(), day, season }; return !!regularOf(z, derive(z), met) }
    for (let day = 2; day < 14; day += 2) expect(Number(on(day)) + Number(on(day + 1)), `days ${day} and ${day + 1}`).toBe(1)
    const first = { ...zebras(), day: 1 }, last = { ...roomy(), day: 15 }
    expect(regularOf(first, derive(first), {})).toBeNull(); expect(regularOf(last, derive(last), {})).toBeNull()
  })
  it('notice a baby, unless it is about to grow up', () => {
    const z = roomy(), kid = (baby: number) => { const c = structuredClone(z); c.exhibits[0].animals.push({ id: 99, name: 'Miles', baby, trait: 'shy' }); return regularOf(c, derive(c), {}) }
    expect(kid(2)?.baby).toBe('Miles'); expect(kid(1)).not.toHaveProperty('baby')
  })
  it('tell a new story each time', () => {
    const z = roomy(), r = reduce(z, { type: 'openGates' }); if (!r.ok) throw new Error(r.why)
    const story = (past: number, baby?: string) => dayReport(z, r.state, [...r.events.filter((e) => e.type !== 'wish' && e.type !== 'birth')], { id: 'finch', ex: 1, past, ...(baby && { baby }) }).stories.find((s) => s.who)
    expect(story(0)).toMatchObject({ who: 'finch', title: 'Professor Finch loves your zebras', text: 'A new regular, now in your album.' })
    expect(new Set([1, 2, 3].map((n) => story(n)!.text))).toEqual(new Set(REGULAR_BY_ID.finch.lines))
    expect(story(2, 'Miles')!.title).toBe('Professor Finch met little Miles')
  })
  it('never push out other news, and stay away when there is no room for them', () => {
    const everyday = /^Everyone loved|plaza|grown up$|left the nest$/
    for (const [seed, style] of [[1037, 1], [77, 0]] as const) evenings(seed, style, (r, quiet) => {
      const kept = r.stories.map((s) => s.title), shown = quiet.stories.filter((s) => !everyday.test(s.title))
      for (const s of shown) expect(kept).toContain(s.title)
      expect(!!r.regular).toBe(r.stories.some((s) => s.who))
      expect(r.stories.length).toBeLessThanOrEqual(2)
    })
  }, 30_000)
  it('are met early, and most of them in one zoo', () => {
    const early = new Set<string>(), all = evenings(1037, 1, (r, _q, season) => { if (season === 1 && r.regular) early.add(r.regular.id) })
    expect(early.size).toBeGreaterThanOrEqual(2)
    expect(Object.keys(all).length).toBeGreaterThanOrEqual(6)
  }, 30_000)
  it('come back from a backup, but nothing else does', () => {
    const file = (regulars: unknown) => parseBackup(JSON.stringify({ v: 1, active: 0, zoos: [null, null, null], album: [], golden: [], bestSeason: [], regulars }))!.regulars
    expect(file({ finch: 4, dot: 1 })).toEqual({ finch: 4, dot: 1 })
    expect(file({ finch: '<b>', wren: -1, bell: 1.5, someone: 3 })).toEqual({})
    for (const bad of [undefined, null, 7, 'x']) expect(file(bad)).toEqual({})
  })
})
