import { describe, expect, it } from 'vitest'
import { CHOICE_BIOMES } from '../src/data/biomes.ts'
import { PAIRS } from '../src/data/friends.ts'
import { HABITATS } from '../src/data/habitats.ts'
import { RESEARCH } from '../src/data/research.ts'
import { SPECIES, SPECIES_BY_ID } from '../src/data/species.ts'
import { derive, kindsOf, needsOf, sharedSpace, spread } from '../src/sim/derive.ts'
import { GATE, GW, N4, connected, slotTiles } from '../src/sim/grid.ts'
import { boxOf, findSite, laneFor, mainPart, nextPaint, plazaSpot, rect, shift, stretch, wayTo } from '../src/sim/plan.ts'
import { fenceProblem, newZoo, reduce } from '../src/sim/reduce.ts'
import { BAL } from '../src/data/balance.ts'
import { advise, blocker } from '../src/ui/advice.ts'
import { STYLES, play } from '../scripts/bot.ts'
import type { Action, Exhibit, Terrain, Zoo } from '../src/sim/types.ts'

const run = (z: Zoo, ...as: Action[]) => as.reduce((s, a) => { const r = reduce(s, a); if (!r.ok) throw new Error(`${a.type}: ${r.why}`); return r.state }, z)

/** Paints whatever glows until nothing does, as a player would. */
const glow = (z: Zoo, id: number): Zoo => {
  for (let i = 0; i < 12; i++) { const p = nextPaint(z, z.exhibits.find((e) => e.id === id)!); if (!p) break; z = run(z, { type: 'paint', tiles: p.tiles, terrain: p.paint }) }
  return z
}

describe('suggested sites', () => {
  // The guide leans on these, so they must exist in every possible first zoo.
  it('finds both teaching spots, their paint and their path, in every home plot', { timeout: 30_000 }, () => {
    for (let s = 0; s < 150; s++) {
      let z = newZoo(s * 7919 + 3)
      for (const [kind, w, h, species] of [['meadow', 3, 4, 'zebra'], ['lagoon', 3, 4, 'flamingo']] as const) {
        const tiles = findSite(z, w, h, [42, 31], kind)
        expect(tiles.length, `${kind} seed ${s}`).toBe(12)
        expect(fenceProblem(z, tiles, null)).toBeNull()
        z = run({ ...z, coins: 500 }, { type: 'fence', ex: null, tiles })
        const id = z.exhibits.at(-1)!.id
        for (let i = 0; i < SPECIES_BY_ID[species].herd; i++) z = run(z, { type: 'adopt', ex: id, species })
        if (kind === 'meadow') expect(derive(z).byId[id].face, `the first exhibit teaches painting, seed ${s}`).toBe('red')
        z = glow(z, id)
        expect(derive(z).byId[id].face, `${kind} seed ${s}`).toBe(kind === 'meadow' ? 'green' : 'yellow')
        // Once reeds are learned, the glow leads flamingos to green too.
        expect(derive(glow({ ...z, research: ['reeds'] }, id)).byId[id].face, `${kind} seed ${s}`).toBe('green')
        const lane = laneFor(z, derive(z).linked, tiles, 6)!
        expect(lane.length, `${kind} lane seed ${s}`).toBeGreaterThan(0)
        z = run(z, { type: 'path', tiles: lane })
        expect(derive(z).byId[id].spots).toBeGreaterThanOrEqual(2)
      }
    }
  })
  it('finds room for dolphins, the first big goal', () => {
    for (let s = 0; s < 60; s++) {
      let z: Zoo = { ...newZoo(s * 31), coins: 900, research: ['reeds', 'deep'] }
      const tiles = findSite(z, 4, 5, [42, 31])
      expect(tiles.length, `seed ${s}`).toBe(20)
      z = run(z, { type: 'fence', ex: null, tiles })
      const id = z.exhibits[0].id
      z = glow(run(z, { type: 'adopt', ex: id, species: 'dolphin' }, { type: 'adopt', ex: id, species: 'dolphin' }), id)
      expect(derive(z).byId[id].face, `seed ${s}`).toBe('green')
    }
  })
})

describe('the glow', () => {
  let seed = 11
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  const worlds = Array.from({ length: 6 }, (_, k) => {
    let z = newZoo(k * 991 + 3)
    for (let i = 0; i < 5; i++) { const biome = CHOICE_BIOMES[(k + i) % 6]; z = run({ ...z, phase: 'seasonEnd', offer: [biome] }, { type: 'choosePlot', biome }) }
    const land = z.ground.flatMap((g, t) => (g >= 0 && !z.over[t] ? [t] : []))
    return { z, land }
  })
  /** An odd, connected shape on real land. */
  const shape = ({ z, land }: (typeof worlds)[number], n: number): number[] => {
    for (;;) {
      const all = new Set([land[Math.floor(rnd() * land.length)]])
      for (let i = 0; i < 400 && all.size < n; i++) {
        const list = [...all], more = N4[list[Math.floor(rnd() * list.length)]].filter((t) => z.ground[t] >= 0 && !z.over[t] && !all.has(t)), snug = more.filter((t) => N4[t].filter((x) => all.has(x)).length > 1), from = snug.length && rnd() < 0.8 ? snug : more
        if (from.length) all.add(from[Math.floor(rnd() * from.length)])
      }
      if (all.size === n) return [...all]
    }
  }
  const known = HABITATS.map((h) => h.id as string)
  // The promise behind the whole design: nobody ever has to solve a puzzle. Any shape of any home can be finished by following the light.
  it.each(SPECIES.map((s) => [s.id, s] as const))('always ends with a happy %s, whatever the shape', { timeout: 30_000 }, (_, s) => {
    for (let k = 0; k < 60; k++) {
      const w = worlds[k % worlds.length], tiles = shape(w, s.herd * s.space), e = { id: 999, species: s.id, tiles, animals: [], nest: 0, greenDays: 0 } as unknown as Exhibit
      for (const research of [[], known]) {
        const z: Zoo = { ...w.z, research, ground: [...w.z.ground] }
        let strokes = 0
        for (let p = nextPaint(z, e); p; p = nextPaint(z, e)) { for (const t of p.tiles) { expect(tiles).toContain(t); z.ground[t] = p.paint }; if (++strokes > 12) break }
        expect(strokes, 'strokes').toBeLessThanOrEqual(12)
        const needs = needsOf(z, e, s.id)
        expect(needs.every((n) => (research.length ? n.ok : n.basic)), `${s.id} ${k} ${JSON.stringify(needs)}`).toBe(true)
      }
    }
  })
  it.each(PAIRS)('always ends well for %s and %s in one home', { timeout: 30_000 }, (a, b) => {
    for (let k = 0; k < 40; k++) {
      const w = worlds[k % worlds.length], tiles = shape(w, sharedSpace(a, b)), one = (id: number) => [{ id, name: '', baby: 0, trait: 'shy' as const }]
      const e: Exhibit = { id: 999, species: a, tiles, animals: one(1), nest: 0, greenDays: 0 }, z: Zoo = { ...w.z, research: known, ground: [...w.z.ground] }
      // The first family settles in, and then its friends arrive.
      for (const friend of [undefined, { species: b, animals: one(2), nest: 0 }]) {
        e.friend = friend; let strokes = 0
        for (let p = nextPaint(z, e); p; p = nextPaint(z, e)) { for (const t of p.tiles) { expect(tiles).toContain(t); z.ground[t] = p.paint }; if (++strokes > 12) break }
        expect(strokes, 'strokes').toBeLessThanOrEqual(12); expect(needsOf(z, e, ...kindsOf(e)).every((n) => n.ok), `${k} ${JSON.stringify(needsOf(z, e, ...kindsOf(e)))}`).toBe(true)
      }
    }
  })
})

describe('outlines', () => {
  it('moves, stretches and keeps cut-outs', () => {
    const a = rect(38, 26, 3, 3)
    expect(boxOf(shift(a, 2, 1))).toEqual({ x0: 40, y0: 27, x1: 42, y1: 29 })
    expect(stretch(a, 41, 27)).toHaveLength(8)
    expect(stretch(a, 0, 0)).toHaveLength(4)
    const notch = a.filter((t) => t !== a[0])
    expect(stretch(notch, 41, 28)).toHaveLength(11)
  })
})

describe('cutting an outline', () => {
  it('keeps the bigger part', () => {
    const a = rect(38, 26, 5, 2)
    expect(mainPart(a.filter((t) => t % GW !== 39))).toEqual(expect.arrayContaining(rect(40, 26, 3, 2)))
    expect(mainPart(a.filter((t) => t % GW !== 39))).toHaveLength(6)
    expect(mainPart(a)).toHaveLength(10)
  })
})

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
    for (const tiles of [rect(36, 30, 4, 3), rect(40, 30, 4, 3), rect(44, 30, 4, 3), rect(40, 25, 3, 3)]) z = run(z, { type: 'fence', ex: null, tiles })
    const shut = z.exhibits[3], edge = (t: number) => N4[t].some((n) => z.owner[n] === shut.id)
    const by = blocker(z, edge, shut.id)
    expect(z.exhibits.slice(0, 3).map((e) => e.id)).toContain(by)
    const freed = run(z, { type: 'demolish', ex: by })
    expect(blocker(freed, edge, shut.id)).toBe(0)
  })
})

describe('advice', () => {
  // Whole zoos as the bots left them, at the end of each season.
  const zoos: Zoo[] = []
  for (const [seed, style] of [[1037, STYLES[1]], [77, STYLES[0]]] as const) play(seed, style, (z) => { if (z.day === BAL.daysPerSeason && z.phase === 'build') zoos.push({ ...structuredClone(z), coins: 9999 }) })
  it('about paint and habitats brings just what it says, one step after another', { timeout: 30_000 }, () => {
    const tried = { paint: 0, learn: 0 }
    for (const full of zoos) for (const e of full.exhibits) {
      if (!e.species) continue
      // Take away everything they need, and forget the habitats every other time. Then do as told until they are happy.
      const wrong = ([2, 1, 0, 5] as Terrain[]).find((k) => kindsOf(e).every((s) => !SPECIES_BY_ID[s].needs[k]))!
      let z: Zoo = { ...run(full, { type: 'paint', tiles: e.tiles, terrain: wrong }), research: full.research.filter((r) => e.id % 2 || !HABITATS.some((h) => h.id === r)) }
      const me = () => derive(z).byId[e.id], home = () => z.exhibits.find((x) => x.id === e.id)!
      for (let i = 0; i < 16 && me().face !== 'green'; i++) {
        const now = me(), a = advise(home(), now, z)
        if (a.fix === 'learn') { z = { ...z, research: [...z.research, a.learn!] }; if (me().face === 'green') { expect(me().guests - now.guests, `${e.species} learn`).toBe(a.gain); tried.learn++ } continue }
        expect(a.fix, `${e.species} ${JSON.stringify(now.needs)}`).toBe('paint')
        const later = now.needs.some((n) => n.loved && !n.known)
        for (let p = nextPaint(z, home()); p; p = nextPaint(z, home())) z = run(z, { type: 'paint', tiles: p.tiles, terrain: p.paint })
        expect(me().face, `${e.species}`).toBe(later ? 'yellow' : 'green')
        expect(me().guests - now.guests, `${e.species} paint`).toBe(a.gain); tried.paint++
      }
      expect(me().face, `${e.species} ${JSON.stringify(me().needs)}`).toBe('green')
    }
    expect(tried.paint).toBeGreaterThan(40); expect(tried.learn).toBeGreaterThan(10)
  })
  it('also covers homes that friends share', () => {
    expect(zoos.flatMap((z) => z.exhibits).filter((e) => e.friend).length).toBeGreaterThan(5)
  })
  it('about paths brings at least one guest, and never more than it says', { timeout: 30_000 }, () => {
    let tried = 0
    for (const full of zoos) for (const e of full.exhibits) {
      const spots = derive(full).byId[e.id].spotTiles
      let z: Zoo = full
      // Take up all but one of the tiles they can be seen from.
      for (const t of spots.slice(1)) { const r = reduce(z, { type: 'erase', tiles: [t] }); if (r.ok) z = r.state }
      const i = derive(z).byId[e.id], a = advise(e, i, z)
      if (a.fix !== 'path' && a.fix !== 'block') continue
      const lane = a.fix === 'path' ? laneFor(z, derive(z).linked, e.tiles, i.best) : null
      expect(a.gain).toBe(i.draw - i.guests)
      if (!lane?.length) continue
      const then = derive(run(z, { type: 'path', tiles: lane })), more = then.byId[e.id].guests - i.guests
      // A way there never costs a happy home its favorite, unless it is the only way to be seen at all.
      if (i.spots) for (const o of z.exhibits) if (derive(z).byId[o.id].face === 'green') expect(then.byId[o.id].face, `${o.species} beside the way to ${e.species}`).toBe('green')
      expect(more).toBeGreaterThan(0); expect(more).toBeLessThanOrEqual(a.gain); tried++
    }
    expect(tried).toBeGreaterThan(15)
  })
})

describe('what research says', () => {
  const text = (id: string) => RESEARCH.find((r) => r.id === id)!.text, about = (n: number) => Math.floor(1 / n + 1e-9)
  it('matches the odds and the numbers in the rules', () => {
    const { fits } = BAL
    for (const w of ['boardwalk', 'lookout'] as const) { expect(text(w)).toContain(`fits ${fits[w]} guests`); expect(text(w)).toContain(`not ${fits.path}`) }
    expect(text('tunnel')).toContain(`fits ${fits.tunnel} guests`)
    expect(text('twins')).toContain(`1 time in ${about(BAL.twins)}`)
    expect(text('golden')).toContain(`1 in ${about(BAL.goldenNest)}`); expect(text('golden')).toContain(`${BAL.goldenDraw} more guests`)
    expect(BAL.lantern.extra, 'half as many again').toBe(0.5)
    const mean = (c: number[]) => { let left = 1, days = 0; c.forEach((p, i) => { days += left * p * (i + 1); left *= 1 - p }); return days }
    expect(mean(BAL.babyChance) / mean(BAL.nestChance), 'about twice as fast').toBeGreaterThan(1.8)
    // One letter in about five, counting how the odds rise while nobody writes.
    expect(1 / mean(BAL.letter)).toBeGreaterThan(0.17); expect(1 / mean(BAL.letter)).toBeLessThan(0.25)
  })
  it('plans plazas on open land beside the path, with as few new tiles as it can', () => {
    for (let s = 0; s < 40; s++) {
      const z = { ...newZoo(s * 7919), coins: 500, research: ['plaza'] }, spot = plazaSpot(z, derive(z).linked)
      expect(spot.length, `seed ${s}`).toBe(2)
      const made = run(z, { type: 'path', tiles: spot }); expect(derive(made).plazas).toHaveLength(1)
      const more = plazaSpot(made, derive(made).linked); expect(derive(run(made, { type: 'path', tiles: more })).plazas.length).toBeGreaterThan(1)
    }
  })
})
