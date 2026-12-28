import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RESEARCH } from '../src/data/research.ts'
import { SPECIES_BY_ID } from '../src/data/species.ts'
import { compute, derive, needsOf } from '../src/sim/derive.ts'
import { CELLS, GATES, GW, N4, connected } from '../src/sim/grid.ts'
import { boxOf, findSite, isOpen, laneFor, mainPart, paintSpots, rect, shift, stretch } from '../src/sim/plan.ts'
import { fenceProblem, newZoo, reduce } from '../src/sim/reduce.ts'
import { migrate } from '../src/save/migrate.ts'
import { TRAIT_IDS } from '../src/data/traits.ts'
import type { Action, Terrain, Zoo } from '../src/sim/types.ts'

const run = (z: Zoo, ...as: Action[]) => as.reduce((s, a) => { const r = reduce(s, a); if (!r.ok) throw new Error(`${a.type}: ${r.why}`); return r.state }, z)

describe('suggested sites', () => {
  // The guide leans on these, so they must exist in every possible first zoo.
  it('finds both teaching spots, their paint and their path, in every home plot', { timeout: 30_000 }, () => {
    for (let s = 0; s < 150; s++) {
      let z = newZoo(s * 7919 + 3)
      for (const [kind, w, h, species] of [['meadow', 3, 3, 'zebra'], ['lagoon', 3, 3, 'flamingo']] as const) {
        const tiles = findSite(z, w, h, [35, 25], kind)
        expect(tiles.length, `${kind} seed ${s}`).toBe(9)
        expect(fenceProblem(z, tiles, null)).toBeNull()
        z = run({ ...z, coins: 500 }, { type: 'fence', ex: null, tiles })
        const id = z.exhibits.at(-1)!.id
        for (let i = 0; i < SPECIES_BY_ID[species].herd; i++) z = run(z, { type: 'adopt', ex: id, species })
        if (kind === 'meadow') expect(derive(z).byId[id].face, `the first exhibit teaches painting, seed ${s}`).toBe('yellow')
        for (const n of needsOf(z, z.exhibits.at(-1)!, species)) if (!n.ok) z = run(z, { type: 'paint', tiles: paintSpots(z, z.exhibits.at(-1)!, n.kind), terrain: n.kind })
        expect(derive(z).byId[id].face, `${kind} seed ${s}`).toBe('green')
        const lane = laneFor(z, derive(z).linked, tiles, 2)!
        expect(lane.length, `${kind} lane seed ${s}`).toBeGreaterThan(0)
        z = run(z, { type: 'path', tiles: lane })
        expect(derive(z).byId[id].spots).toBeGreaterThanOrEqual(2)
      }
    }
  })
  it('grows one connected pool for dolphins', () => {
    for (let s = 0; s < 60; s++) {
      let z = { ...newZoo(s * 31), coins: 900 }
      const tiles = findSite(z, 4, 4, [35, 25])
      if (!tiles.length) continue
      z = run(z, { type: 'fence', ex: null, tiles })
      const id = z.exhibits[0].id
      z = run(z, { type: 'adopt', ex: id, species: 'dolphin' }, { type: 'adopt', ex: id, species: 'dolphin' })
      for (const t of [3, 5] as Terrain[]) { const p = paintSpots(z, z.exhibits[0], t); if (p.length) z = run(z, { type: 'paint', tiles: p, terrain: t }) }
      expect(derive(z).byId[id].face, `seed ${s}`).toBe('green')
    }
  })
})

describe('outlines', () => {
  it('moves, stretches and keeps cut-outs', () => {
    const a = rect(32, 22, 3, 3)
    expect(boxOf(shift(a, 2, 1))).toEqual({ x0: 34, y0: 23, x1: 36, y1: 25 })
    expect(stretch(a, 35, 23)).toHaveLength(8)
    expect(stretch(a, 0, 0)).toHaveLength(4)
    const notch = a.filter((t) => t !== a[0])
    expect(stretch(notch, 35, 24)).toHaveLength(11)
  })
})

describe('cutting an outline', () => {
  it('keeps the bigger part', () => {
    const a = rect(32, 22, 5, 2)
    expect(mainPart(a.filter((t) => t % GW !== 33))).toEqual(expect.arrayContaining(rect(34, 22, 3, 2)))
    expect(mainPart(a.filter((t) => t % GW !== 33))).toHaveLength(6)
    expect(mainPart(a)).toHaveLength(10)
  })
})

describe('zoos saved by the first version', () => {
  const old = JSON.parse(readFileSync(new URL('./fixtures/v1-zoos.json', import.meta.url), 'utf8')) as (Omit<Zoo, 'v'> & { v: number })[]
  it('open with every animal, path and coin in place', () => {
    for (const o of old) {
      const before = JSON.stringify(o), z = migrate(o), d = compute(z)
      expect(JSON.stringify(o)).toBe(before)
      expect(z.v).toBe(4)
      expect(z.ground).toHaveLength(CELLS)
      expect([z.coins, z.season, z.day, z.name]).toEqual([o.coins + 12 * o.over.filter((x) => x > 1).length, o.season, o.day, o.name])
      expect(z.research.length).toBeGreaterThanOrEqual(o.research.length)
      expect(plain(z).map((e) => e.animals)).toEqual(o.exhibits.map((e) => e.animals))
      for (const e of z.exhibits) {
        expect(connected(e.tiles)).toBe(true)
        expect(new Set(e.tiles).size).toBe(e.tiles.length)
        for (const t of e.tiles) { expect(z.owner[t]).toBe(e.id); expect(z.over[t]).toBe(0) }
      }
      expect(z.owner.filter(Boolean).length).toBe(z.exhibits.reduce((n, e) => n + e.tiles.length, 0))
      for (const g of GATES.slice(0, z.plots.length)) expect(z.over[g]).toBe(1)
      // Visitors can still reach nearly everything, and nobody is left miserable.
      const seen = d.list.filter((i) => i.spots > 0).length
      expect(seen).toBeGreaterThanOrEqual(d.list.length - 1)
      expect(d.list.filter((i) => i.face === 'green').length / d.list.length).toBeGreaterThan(0.5)
      expect(migrate(z)).toBe(z)
    }
  })
  it('can be played on', () => {
    for (const o of old) { const z = migrate(o); expect(run(z, { type: 'openGates' }).day).toBe(o.day + 1); expect(z.ground.some((_, t) => isOpen(z, t) && N4[t].length === 4 && t % GW > 0)).toBe(true) }
  })
})

/** Exhibits as they were before animals had traits. */
const plain = (z: Zoo) => z.exhibits.map((e) => ({ ...e, animals: e.animals.map(({ id, name, baby }) => ({ id, name, baby })) }))
describe('zoos saved before traits', () => {
  it('keep everything, and everyone in them gets a personality', () => {
    for (const o of JSON.parse(readFileSync(new URL('./fixtures/v3-zoos.json', import.meta.url), 'utf8')) as (Omit<Zoo, 'v'> & { v: number })[]) {
      const before = JSON.stringify(o), z = migrate(o), { exhibits, v, morning, today, rainbow, quiet, dealt, ...rest } = z, { exhibits: was, v: old, ...same } = o
      expect(JSON.stringify(o)).toBe(before); expect(old).toBe(3)
      expect(rest).toEqual(same); expect(plain(z)).toEqual(was)
      expect([v, morning, today, rainbow, dealt]).toEqual([4, null, null, 0, []]); expect(quiet).toBeGreaterThan(0)
      for (const e of exhibits) { const t = e.animals.map((a) => a.trait); expect(t.every((x) => TRAIT_IDS.includes(x))).toBe(true); expect(new Set(t).size).toBe(Math.min(TRAIT_IDS.length, t.length)) }
      expect(migrate(z)).toBe(z); expect(JSON.stringify(migrate(o))).toBe(JSON.stringify(z))
      run(z, { type: 'openGates' })
    }
  })
})

describe('zoos saved with buildings', () => {
  const old = JSON.parse(readFileSync(new URL('./fixtures/v2-zoos.json', import.meta.url), 'utf8')) as (Omit<Zoo, 'v'> & { v: number })[]
  it('keep every home, animal, path and upgrade, and are paid back for buildings', () => {
    for (const o of old) {
      const before = JSON.stringify(o), z = migrate(o), d = compute(z), built = o.over.filter((x) => x > 1).length
      expect(JSON.stringify(o)).toBe(before)
      expect(built).toBeGreaterThan(0)
      expect([z.v, z.coins, plain(z), z.ground, z.owner]).toEqual([4, o.coins + built * 12, o.exhibits, o.ground, o.owner])
      expect(z.over).toEqual(o.over.map((x) => (x === 1 ? 1 : 0)))
      expect(z.research.length).toBeGreaterThanOrEqual(o.research.length)
      for (const r of RESEARCH.filter((x) => z.research.includes(x.id))) expect(!r.from || z.research.includes(r.from), r.id).toBe(true)
      expect(d.list.filter((i) => i.face === 'green').length / d.list.length).toBeGreaterThan(0.9)
      expect(migrate(z)).toBe(z)
      run(z, { type: 'openGates' })
    }
  })
  it('never leave an upgrade hanging, whatever was bought', () => {
    for (const chain of [['garden', 'greenthumb', 'cozy', 'star'], ['garden', 'blooms'], ['nursery', 'partners', 'twins', 'proud'], ['snack', 'wide', 'treats', 'gate']]) for (let n = 1; n <= chain.length; n++) {
      const z = migrate({ ...old[0], research: chain.slice(0, n) })
      expect(z.research.length).toBeGreaterThanOrEqual(n)
      for (const r of RESEARCH.filter((x) => z.research.includes(x.id))) expect(!r.from || z.research.includes(r.from), r.id).toBe(true)
    }
  })
})
