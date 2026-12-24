import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SPECIES_BY_ID } from '../src/data/species.ts'
import { compute, derive, needsOf } from '../src/sim/derive.ts'
import { CELLS, GATES, GW, N4, connected } from '../src/sim/grid.ts'
import { boxOf, findSite, grow, shrink, isOpen, laneFor, paintSpots, rect, shift, stretch } from '../src/sim/plan.ts'
import { fenceProblem, newZoo, reduce } from '../src/sim/reduce.ts'
import { migrate } from '../src/save/migrate.ts'
import type { Action, Terrain, Zoo } from '../src/sim/types.ts'

const run = (z: Zoo, ...as: Action[]) => as.reduce((s, a) => { const r = reduce(s, a); if (!r.ok) throw new Error(`${a.type}: ${r.why}`); return r.state }, z)

describe('suggested sites', () => {
  // The guide leans on these, so they must exist in every possible first zoo.
  it('finds both teaching spots, their paint and their path, in every home plot', () => {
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
        for (const n of needsOf(z, z.exhibits.at(-1)!, species, false)) if (!n.ok) z = run(z, { type: 'paint', tiles: paintSpots(z, z.exhibits.at(-1)!, n.kind as Terrain), terrain: n.kind as Terrain })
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

describe('bigger and smaller', () => {
  it('grows toward the open side and stops when boxed in', () => {
    const z = newZoo(5), a = rect(32, 22, 3, 3)
    z.over.fill(0)
    expect(grow(z, a, 0, 25)).toHaveLength(12)
    for (const t of rect(35, 21, 1, 5)) z.over[t] = 1
    expect(boxOf(grow(z, a, 0, 25)!).x0).toBe(31)
    for (const t of rect(31, 21, 4, 5)) if (!a.includes(t)) z.over[t] = 1
    expect(grow(z, a, 0, 25)).toBeNull()
    expect(grow(newZoo(5), a, 0, 11)).toBeNull()
    expect(shrink(a, 6)).toHaveLength(6)
    expect(shrink(rect(32, 22, 2, 3), 6)).toBeNull()
  })
})

describe('zoos saved by the first version', () => {
  const old = JSON.parse(readFileSync(new URL('./fixtures/v1-zoos.json', import.meta.url), 'utf8')) as (Omit<Zoo, 'v'> & { v: number })[]
  it('open with every animal, path and coin in place', () => {
    for (const o of old) {
      const before = JSON.stringify(o), z = migrate(o), d = compute(z)
      expect(JSON.stringify(o)).toBe(before)
      expect(z.v).toBe(2)
      expect(z.ground).toHaveLength(CELLS)
      expect([z.coins, z.season, z.day, z.name, z.research]).toEqual([o.coins, o.season, o.day, o.name, o.research])
      expect(z.exhibits.map((e) => e.animals)).toEqual(o.exhibits.map((e) => e.animals))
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
      expect(d.list.filter((i) => i.face === 'red')).toHaveLength(0)
      expect(d.list.filter((i) => i.face === 'green').length / d.list.length).toBeGreaterThan(0.5)
      expect(migrate(z)).toBe(z)
    }
  })
  it('can be played on', () => {
    for (const o of old) { const z = migrate(o); expect(run(z, { type: 'openGates' }).day).toBe(o.day + 1); expect(z.ground.some((_, t) => isOpen(z, t) && N4[t].length === 4 && t % GW > 0)).toBe(true) }
  })
})
