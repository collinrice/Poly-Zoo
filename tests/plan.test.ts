import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RESEARCH } from '../src/data/research.ts'
import { SPECIES_BY_ID } from '../src/data/species.ts'
import { compute, derive, needsOf, spread } from '../src/sim/derive.ts'
import { CELLS, GATE, GW, N4, connected, slotTiles } from '../src/sim/grid.ts'
import { boxOf, findSite, isOpen, laneFor, mainPart, paintSpots, rect, shift, stretch, wayTo } from '../src/sim/plan.ts'
import { fenceProblem, newZoo, reduce } from '../src/sim/reduce.ts'
import { migrate } from '../src/save/migrate.ts'
import { TRAIT_IDS } from '../src/data/traits.ts'
import { BAL } from '../src/data/balance.ts'
import { advise, blocker } from '../src/ui/advice.ts'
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

type Old = Omit<Zoo, 'v'> & { v: number }
const saved = (v: string) => JSON.parse(readFileSync(new URL(`./fixtures/${v}-zoos.json`, import.meta.url), 'utf8')) as Old[]
/** Everything about a zoo but its paths and outlines, which may shift a little to make way for the one gate. */
const kept = (z: Zoo | Old) => ({ ...z, v: 0, ground: 0, owner: 0, over: 0, exhibits: z.exhibits.map((e) => ({ id: e.id, species: e.species, animals: e.animals.map(({ id, name, baby }) => ({ id, name, baby })), size: e.tiles.length })) })
/** Owners, outlines and paths agree with each other, and every exhibit is in one piece. */
const sound = (z: Zoo) => {
  for (const e of z.exhibits) {
    expect(connected(e.tiles)).toBe(true); expect(new Set(e.tiles).size).toBe(e.tiles.length)
    for (const t of e.tiles) { expect(z.owner[t]).toBe(e.id); expect(z.over[t]).toBe(0); expect(z.ground[t]).toBeGreaterThanOrEqual(0) }
  }
  expect(z.owner.filter(Boolean).length).toBe(z.exhibits.reduce((n, e) => n + e.tiles.length, 0))
  expect(z.over[GATE]).toBe(1)
}

describe('one gate', () => {
  const inSlot = (slot: number) => { const own = new Set(slotTiles(slot)); return (t: number) => own.has(t) }
  it('gets a free road to all new land, wherever homes stand', { timeout: 30_000 }, () => {
    for (let s = 0; s < 40; s++) {
      let z: Zoo = { ...newZoo(s * 977 + 5), coins: 9999 }
      for (let slot = 1; slot < 6; slot++) {
        // A few homes, put wherever there is room.
        for (let i = 0; i < 3; i++) { const b = boxOf(slotTiles(slot - 1)), tiles = findSite(z, 3, 3, [b.x0 + ((s * 3 + i * 4) % 9), b.y0 + ((s * 5 + i * 3) % 9)]); if (tiles.length && !fenceProblem(z, tiles, null)) z = run(z, { type: 'fence', ex: null, tiles }) }
        const coins = z.coins, was = z.over, open = !!wayTo(z, derive(z).linked, (t) => N4[t].some((n) => z.ground[n] < 0 && inSlot(slot)(n)))
        const biome = (['savanna', 'arctic', 'bamboo', 'wetlands', 'outback'] as const)[slot - 1]
        z = run({ ...z, phase: 'seasonEnd', offer: [biome] }, { type: 'choosePlot', biome })
        expect(z.coins).toBe(coins); expect(was.every((x, t) => !x || z.over[t] === x)).toBe(true)
        expect(slotTiles(slot).some((t) => z.over[t] === 1), `road in slot ${slot}, seed ${s}`).toBe(true)
        if (open) expect(slotTiles(slot).some((t) => derive(z).linked.has(t)), `joined slot ${slot}, seed ${s}`).toBe(true)
        sound(z)
      }
    }
  })
  it('only lets visitors use paths that lead to it', () => {
    const z = newZoo(4), road = derive(z).linked
    expect(road.has(GATE)).toBe(true); expect([...spread(z, [GATE])].sort()).toEqual([...road].sort())
    const cut = run({ ...z, coins: 500 }, { type: 'erase', tiles: [GATE - GW] })
    expect([...derive(cut).linked]).toEqual([GATE])
  })
  it('names the exhibit that stands in the way', () => {
    // Three homes in a row across the land, with one more shut in behind them.
    let z: Zoo = { ...newZoo(8), coins: 9999 }
    z = { ...z, ground: z.ground.map((g) => (g < 0 ? g : 0)), over: z.over.map((_, t) => (t === GATE || t === GATE - GW ? 1 : 0)) }
    for (const tiles of [rect(30, 25, 3, 2), rect(33, 25, 4, 2), rect(37, 25, 3, 2), rect(34, 21, 3, 2)]) z = run(z, { type: 'fence', ex: null, tiles })
    const shut = z.exhibits[3], edge = (t: number) => N4[t].some((n) => z.owner[n] === shut.id)
    const by = blocker(z, edge, shut.id)
    expect(z.exhibits.slice(0, 3).map((e) => e.id)).toContain(by)
    const freed = run(z, { type: 'demolish', ex: by })
    expect(blocker(freed, edge, shut.id)).toBe(0)
  })
  it('joins zoos that had a gate for every piece of land', () => {
    for (const o of saved('v4')) {
      const before = JSON.stringify(o), z = migrate(o), d = compute(z)
      expect(JSON.stringify(o)).toBe(before); expect(z.v).toBe(5)
      expect(kept(z)).toEqual(kept(o)); sound(z)
      expect(z.exhibits.map((e) => e.animals)).toEqual(o.exhibits.map((e) => e.animals))
      for (let s = 0; s < z.plots.length; s++) expect(slotTiles(s).some((t) => d.linked.has(t)), `land ${s}`).toBe(true)
      expect(d.list.filter((i) => i.spots).length).toBeGreaterThanOrEqual(d.list.length - 1)
      expect(d.list.filter((i) => i.face === 'green').length).toBe(d.list.length)
      expect(migrate(z)).toBe(z); run(z, { type: 'openGates' })
    }
  })
})

describe('advice', () => {
  const zoos = [...saved('v4'), ...saved('v3')].map((o) => ({ ...migrate(o), coins: 9999 }))
  it('about paint brings just what it says', () => {
    let tried = 0
    for (const full of zoos) for (const e of full.exhibits) {
      if (!e.species) continue
      // Take away everything they need, then follow the advice until there is none left.
      const wrong = ([2, 1, 0] as Terrain[]).find((k) => !SPECIES_BY_ID[e.species!].needs[k as 0])!
      let z = run(full, { type: 'paint', tiles: e.tiles, terrain: wrong })
      const me = () => derive(z).byId[e.id], start = me()
      if (start.face === 'green') continue
      const { gain, fix } = advise(z.exhibits.find((x) => x.id === e.id)!, start, z)
      expect(fix).toBe('paint')
      for (let i = 0; i < 6 && me().face !== 'green'; i++) { const need = me().needs.find((n) => !n.ok)!, now = z.exhibits.find((x) => x.id === e.id)!; z = run(z, { type: 'paint', tiles: paintSpots(z, now, need.kind), terrain: need.kind }) }
      if (me().face !== 'green') continue
      expect(me().guests - start.guests, `${e.species}`).toBe(gain); tried++
    }
    expect(tried).toBeGreaterThan(40)
  })
  it('about paths brings at least one guest, and never more than it says', () => {
    let tried = 0
    for (const full of zoos) for (const e of full.exhibits) {
      const spots = derive(full).byId[e.id].spotTiles
      let z: Zoo = full
      // Take up all but one of the tiles they can be seen from.
      for (const t of spots.slice(1)) { const r = reduce(z, { type: 'erase', tiles: [t] }); if (r.ok) z = r.state }
      const i = derive(z).byId[e.id], a = advise(e, i, z)
      if (a.fix !== 'path' && a.fix !== 'block') continue
      const lane = a.fix === 'path' ? laneFor(z, derive(z).linked, e.tiles, i.spotsWanted) : null
      expect(a.gain).toBe(i.draw - i.guests)
      if (!lane?.length) continue
      const more = derive(run(z, { type: 'path', tiles: lane })).byId[e.id].guests - i.guests
      expect(more).toBeGreaterThan(0); expect(more).toBeLessThanOrEqual(a.gain); tried++
    }
    expect(tried).toBeGreaterThan(15)
  })
})

describe('what research says', () => {
  const text = (id: string) => RESEARCH.find((r) => r.id === id)!, about = (n: number) => Math.floor(1 / n + 1e-9)
  it('matches the odds and the numbers in the rules', () => {
    const { luck } = BAL
    expect(text('snacks').text).toContain(`1 in ${about(luck.snack)}`)
    expect(text('toys').text).toContain(`1 in ${about(luck.toy)}`); expect(text('toys').text).toContain(`${luck.toyCoins} coins`)
    expect(text('friends').text).toContain(`1 in ${about(luck.friend)}`)
    expect(text('bus').text).toContain(`1 day in ${about(luck.bus)}`)
    expect(text('feeding').text).toContain(`every ${about(luck.feeding)} days`); expect(text('famous').text).toContain(`every ${about(luck.famous)} days`)
    expect(text('twins').text).toContain(`${BAL.twins * 10} births in 10`)
    expect(text('fever').text).toContain(`${BAL.fever} more guests`)
  })
})

describe('zoos saved by the first version', () => {
  const old = JSON.parse(readFileSync(new URL('./fixtures/v1-zoos.json', import.meta.url), 'utf8')) as (Omit<Zoo, 'v'> & { v: number })[]
  it('open with every animal, path and coin in place', () => {
    for (const o of old) {
      const before = JSON.stringify(o), z = migrate(o), d = compute(z)
      expect(JSON.stringify(o)).toBe(before)
      expect(z.v).toBe(5)
      expect(z.ground).toHaveLength(CELLS)
      expect([z.coins, z.season, z.day, z.name]).toEqual([o.coins + 12 * o.over.filter((x) => x > 1).length, o.season, o.day, o.name])
      expect(z.research.length).toBeGreaterThanOrEqual(o.research.length)
      expect(plain(z).map((e) => e.animals)).toEqual(o.exhibits.map((e) => e.animals))
      sound(z)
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
      const before = JSON.stringify(o), z = migrate(o), { exhibits, v, morning, today, rainbow, quiet, dealt, ...rest } = z
      expect(JSON.stringify(o)).toBe(before); expect(o.v).toBe(3)
      expect(kept({ ...rest, exhibits } as Zoo)).toEqual(kept(o)); sound(z)
      expect([v, morning, today, rainbow, dealt]).toEqual([5, null, null, 0, []]); expect(quiet).toBeGreaterThan(0)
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
      expect([z.v, z.coins, kept(z).exhibits]).toEqual([5, o.coins + built * 12, kept(o).exhibits]); sound(z)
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
