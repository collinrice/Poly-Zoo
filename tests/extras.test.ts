import { describe, expect, it } from 'vitest'
import { BAL } from '../src/data/balance.ts'
import { PHOTOS } from '../src/data/photos.ts'
import { POSTERS, POSTER_BY_ID } from '../src/data/posters.ts'
import { SPECIES, SPECIES_BY_ID } from '../src/data/species.ts'
import { TOYS, TOY_BY_ID } from '../src/data/toys.ts'
import { TRAIT_IDS } from '../src/data/traits.ts'
import { compute, derive, everyone, greatSize, maxFence } from '../src/sim/derive.ts'
import { at, slotTiles } from '../src/sim/grid.ts'
import { momentsOf } from '../src/sim/moments.ts'
import { available, babyPoints, demolishRefund, lanternGuests, newZoo, photoPay, reduce, toyCost } from '../src/sim/reduce.ts'
import type { Action, Animal, Event, Zoo } from '../src/sim/types.ts'

function flat(coins = 9999, ...research: string[]): Zoo {
  const z = newZoo(1)
  for (const t of slotTiles(0)) z.ground[t] = 0
  return Object.assign(z, { coins, wish: null, day: 4, research })
}
const step = (z: Zoo, a: Action): [Zoo, Event[]] => { const r = reduce(z, a); if (!r.ok) throw new Error(`${a.type}: ${r.why}`); return [r.state, r.events] }
const run = (z: Zoo, ...as: Action[]) => as.reduce((s, a) => step(s, a)[0], z)
const why = (z: Zoo, a: Action) => { const r = reduce(z, a); return r.ok ? null : r.why }
const rect = (x: number, y: number, w: number, h: number) => Array.from({ length: w * h }, (_, i) => at(x + (i % w), y + Math.floor(i / w)))
/** Beside the starting path. The small one is part of the big one. */
const PEN = rect(42, 30, 3, 6), BIG = rect(42, 28, 6, 8)
function zebras(z: Zoo, n = 2, tiles = PEN): Zoo {
  let s = run(z, { type: 'fence', ex: null, tiles }, { type: 'paint', tiles: [tiles[8]], terrain: 4 })
  for (let i = 0; i < n; i++) s = run(s, { type: 'adopt', ex: s.exhibits[0].id, species: 'zebra' })
  s.wish = null
  return s
}
const info = (z: Zoo) => derive(z).list[0]
const care = (z: Zoo) => { const [n] = step(z, { type: 'openGates' }); return n.score.care - z.score.care }

describe('great herds', () => {
  it('let homes grow bigger', () => {
    expect(BIG).toHaveLength(BAL.greatFence)
    expect(why(flat(), { type: 'fence', ex: null, tiles: BIG })).toMatch(/36/)
    expect(why(flat(9999, 'great'), { type: 'fence', ex: null, tiles: BIG })).toBeNull()
    expect(why(flat(9999, 'great'), { type: 'fence', ex: null, tiles: [...BIG, at(47, 27)] })).toMatch(/48/)
  })
  it('are families of grown-ups that fill the biggest home, and draw more guests', () => {
    const n = greatSize('zebra'), z = zebras(flat(9999, 'great'), n, BIG), one = SPECIES_BY_ID.zebra
    expect(n).toBe(8); expect(info(z)).toMatchObject({ best: one.draw + (n - 1) * one.extra + BAL.great, face: 'green' }); expect(info(z).families[0].great).toBe(true)
    expect(info(zebras(flat(9999, 'great'), n - 1, BIG)).families[0].great).toBe(false)
    const young = structuredClone(z); young.exhibits[0].animals[0].baby = 2; expect(derive(young).list[0].families[0].great).toBe(false)
    expect(derive({ ...z, research: [] }).list[0].best).toBe(info(z).best - BAL.great)
    expect(why(z, { type: 'adopt', ex: 1, species: 'zebra' })).toMatch(/bigger/)
  })
  it('are within reach for every animal, and never without the bigger home', () => {
    for (const s of SPECIES) { expect(greatSize(s.id), s.id).toBeGreaterThan(s.herd); expect(greatSize(s.id) * s.space, s.id).toBeGreaterThan(BAL.maxFence); expect(greatSize(s.id) * s.space, s.id).toBeLessThanOrEqual(maxFence({ research: ['great'] })) }
  })
})

describe('toys', () => {
  it('are learned first, bought for someone, and traded in for a better one', () => {
    const z = zebras(flat(9999, 'toys')), buy = (toy: 'ball' | 'slide' | 'falls'): Action => ({ type: 'toy', ex: 1, toy })
    expect(why(zebras(flat()), buy('ball'))).toMatch(/Toys first/)
    expect(why(run(flat(9999, 'toys'), { type: 'fence', ex: null, tiles: PEN }), buy('ball'))).toMatch(/Nobody/)
    expect(why({ ...z, coins: TOY_BY_ID.ball.cost - 1 }, buy('ball'))).toMatch(/coins/)
    const ball = run(z, buy('ball')); expect(z.coins - ball.coins).toBe(TOY_BY_ID.ball.cost); expect(ball.exhibits[0].toy).toBe('ball')
    expect(why(ball, buy('ball'))).toMatch(/already/)
    const slide = run(ball, buy('slide')); expect(ball.coins - slide.coins).toBe(TOY_BY_ID.slide.cost - TOY_BY_ID.ball.cost / 2)
    expect(toyCost({ ...z, plots: ['home', 'savanna'] }, z.exhibits[0], 'ball')).toBe(TOY_BY_ID.ball.cost * BAL.priceByPlots[1])
  })
  it('add points toward Care each day, but only in a happy home, and never a guest', () => {
    const z = zebras(flat(9999, 'toys')), base = care(z)
    for (const t of TOYS) {
      const s = run(z, { type: 'toy', ex: 1, toy: t.id }); expect(care(s) - base, t.id).toBe(t.points); expect(info(s).guests).toBe(info(z).guests)
      const sad = run(s, { type: 'paint', tiles: [PEN[8]], terrain: 0 }); expect(info(sad).face).toBe('red'); expect(care(sad)).toBe(0)
    }
  })
  it('cannot be swapped back and forth for a profit', () => {
    for (const plots of [1, 6]) {
      let z = zebras(flat(99999, 'toys')); z.plots = Array(plots).fill('home')
      const start = z.coins + demolishRefund(z.exhibits[0])
      for (const toy of ['ball', 'slide', 'ball', 'falls', 'ball'] as const) { const n = run(z, { type: 'toy', ex: 1, toy }); expect(n.coins).toBeLessThanOrEqual(z.coins); z = n; expect(z.coins + demolishRefund(z.exhibits[0])).toBeLessThanOrEqual(start) }
    }
  })
})

/** Ends the season and moves on to the next. */
const onward = (z: Zoo) => { let s = structuredClone(z); s.day = BAL.daysPerSeason; s = run(s, { type: 'openGates' }); return run(s, { type: 'choosePlot', biome: s.offer[0] }) }
describe('season posters', () => {
  it('come in twos from the second season on, one about animals and one about something you do', () => {
    let z = zebras(flat(9999, 'share', 'toys', 'lanterns')); expect([z.poster, z.posters]).toEqual([null, null])
    const hung: string[] = []
    for (let season = 2; season <= BAL.seasons; season++) {
      z = onward(z); const two = z.posters!.map((id) => POSTER_BY_ID[id])
      expect(z.poster).toBeNull(); expect(two[0]).not.toBe(two[1]); expect(two.filter((p) => p.paint === undefined).length).toBeGreaterThanOrEqual(1)
      for (const p of two) { expect(hung, p.id).not.toContain(p.id); if (p.paint !== undefined) expect(SPECIES.filter((s) => available(z, s) && s.needs[p.paint!]).length).toBeGreaterThanOrEqual(3) }
      z = run(z, { type: 'poster', pick: season % 2 as 0 | 1 }); hung.push(z.poster!); expect(z.posters).toBeNull()
      expect(why(z, { type: 'poster', pick: 0 })).toMatch(/Nothing/)
    }
  })
  it('are only about things you have learned', () => {
    for (let i = 0; i < 40; i++) { const z = zebras(flat()); z.rng = i * 991; for (const id of onward(z).posters!) expect(POSTER_BY_ID[id].after, id).toBeUndefined() }
  })
  it('double the points for what they show', () => {
    const z = zebras(flat(9999, 'toys', 'lanterns')), base = care(z)
    expect(base).toBe(1); expect(care({ ...z, poster: 'grass' })).toBe(2); expect(care({ ...z, poster: 'tree' })).toBe(2); expect(care({ ...z, poster: 'water' })).toBe(1); expect(care({ ...z, poster: 'friends' })).toBe(1)
    const toy = run(z, { type: 'toy', ex: 1, toy: 'slide' }); expect(care(toy)).toBe(3); expect(care({ ...toy, poster: 'play' })).toBe(5); expect(care({ ...toy, poster: 'grass' })).toBe(4)
    expect(babyPoints({ poster: 'baby' })).toBe(2 * babyPoints({ poster: null }))
    const lit = run(z, { type: 'lanterns' }), crowd = (s: Zoo) => step(s, { type: 'openGates' })[0].score.crowd - s.score.crowd
    expect(crowd({ ...lit, poster: 'lights' })).toBe(2 * crowd(lit)); expect(crowd({ ...z, poster: 'lights' })).toBe(crowd(z))
    // Friends count twice, each family for itself.
    const both = structuredClone(z); both.exhibits[0].friend = { species: 'emu', nest: 0, animals: both.exhibits[0].animals.map((a) => ({ ...a, id: a.id + 50 })) }
    const f = compute({ ...both, poster: 'friends' }).list[0].families, plain = compute(both).list[0].families
    for (const [k, i] of f.entries()) expect(i.points).toBe(plain[k].points * 2)
  })
  it('never change how many guests or coins come', () => {
    const z = run(zebras(flat(9999, 'toys', 'lanterns')), { type: 'toy', ex: 1, toy: 'ball' }), plain = run(z, { type: 'openGates' })
    for (const p of POSTERS) { const n = run({ ...z, poster: p.id }, { type: 'openGates' }); expect([n.coins, n.lastGuests], p.id).toEqual([plain.coins, plain.lastGuests]) }
    expect(lanternGuests(10)).toBe(5)
  })
})

describe('photos', () => {
  it('pay once for each moment, on any screen, and change nothing else', () => {
    const z = { ...zebras(flat()), lastGuests: 80 }, one = run(z, { type: 'photo', id: 'nap' })
    expect(one).toEqual({ ...z, photos: ['nap'], coins: z.coins + photoPay(80) }); expect(photoPay(80)).toBe(20); expect(photoPay(0)).toBe(BAL.photo.min)
    expect(run(one, { type: 'photo', id: 'nap' })).toEqual(one)
    expect(why({ ...z, phase: 'seasonEnd' }, { type: 'photo', id: 'hug' })).toBeNull()
  })
  const with_ = (z: Zoo, ...some: Partial<Animal>[]) => { const s = structuredClone(z); some.forEach((a, i) => Object.assign(s.exhibits[0].animals[i], a)); return s }
  const kinds = (z: Zoo) => [...new Set(momentsOf(z, compute(z)).map((m) => m.id))].sort()
  it('are of things that are really there, and that a guest could see', () => {
    const z = with_(zebras(flat()), { trait: 'curious' }, { trait: 'curious' })
    expect(kinds(z)).toEqual(['hello']); expect(kinds(zebras(flat(), 2, rect(44, 25, 3, 6)))).toEqual([])
    expect(kinds(with_(z, { trait: 'showoff', golden: true }, { trait: 'cuddler', baby: 2 }))).toEqual(['baby', 'flip', 'gold', 'hug'])
    // An unhappy home has no flips, hugs or tumbles to offer, and no toys in use.
    expect(kinds({ ...z, lanterns: true })).toEqual(['hello', 'lights'])
    expect(kinds(run({ ...z, research: ['toys'] }, { type: 'toy', ex: 1, toy: 'falls' }))).toEqual(['falls', 'hello'])
    expect(kinds(zebrasGreat())).toContain('herd')
  })
  const zebrasGreat = () => zebras(flat(9999, 'great'), 8, BIG)
  it('have a place in the album for every moment, with a star who lives there', () => {
    const ids = PHOTOS.map((p) => p.id); expect(new Set(ids).size).toBe(PHOTOS.length)
    for (const trait of TRAIT_IDS) { const z = with_(zebras(flat()), { trait }, { trait }), m = momentsOf(z, compute(z)); expect(m.length, trait).toBeGreaterThan(0); for (const x of m) { expect(ids).toContain(x.id); expect(everyone(z.exhibits[0]).map((a) => a.id)).toContain(x.animal); if (x.mate) expect(x.mate).not.toBe(x.animal) } }
  })
})
