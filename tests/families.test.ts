import { describe, expect, it } from 'vitest'
import { BAL } from '../src/data/balance.ts'
import { NAMES } from '../src/data/names.ts'
import { GROUP, INVITES } from '../src/data/invites.ts'
import { RESEARCH } from '../src/data/research.ts'
import { SPECIES } from '../src/data/species.ts'
import { TRAIT_IDS, traitFor } from '../src/data/traits.ts'
import { hasNest, mover } from '../src/sim/derive.ts'
import { babyChance, faraway, priceOf } from '../src/sim/reduce.ts'
import type { Action, Invite, Zoo } from '../src/sim/types.ts'
import { flat, run, why, rect, PEN, zebras, info, roomy, step } from './helpers.ts'

describe('babies', () => {
  const until = (z: Zoo, seed: number) => { let s = { ...z, rng: seed }, days = 0; while (!info(s).babies) { s = run({ ...s, phase: 'sandbox' }, { type: 'openGates' }); days++ } return { days, s } }
  it('arrive after a few days, but never on the same schedule', () => {
    const all = Array.from({ length: 200 }, (_, i) => until(zebras(), i * 977).days), mean = all.reduce((a, b) => a + b, 0) / 200
    expect(Math.min(...all)).toBe(2)
    expect(Math.max(...all)).toBeLessThanOrEqual(6)
    expect(mean).toBeGreaterThan(3.4); expect(mean).toBeLessThan(4.4)
    const { s } = until(zebras(), 5)
    expect(NAMES).toContain(s.exhibits[0].animals[2].name)
    expect(info(s)).toMatchObject({ draw: 6, babies: 1 })
    let g = s
    for (let i = 0; i < 3; i++) g = run(g, { type: 'openGates' })
    expect(info(g)).toMatchObject({ babies: 0, adults: 3 })
  })
  it('need no room of their own, and stop once grown-ups fill the home', () => {
    let z = zebras(flat(), 3)
    expect(info(z)).toMatchObject({ full: false, canBreed: true })
    expect(why(z, { type: 'adopt', ex: 1, species: 'zebra' })).toMatch(/bigger/)
    for (let i = 0; i < 12; i++) z = run(z, { type: 'openGates' })
    expect(z.exhibits[0].animals).toHaveLength(4)
    expect(info(z)).toMatchObject({ adults: 4, babies: 0, full: true, canBreed: false })
  })
  it('come one at a time to each pair', () => {
    const z = zebras(), one = structuredClone(z); one.exhibits[0].animals.push({ id: 90, name: 'Pip', baby: 2, trait: 'shy' })
    expect([info(z).canBreed, info(one).canBreed]).toEqual([true, false])
  })
})

describe('nests and grown-up kids', () => {
  const own = (z: Zoo, ...ids: string[]): Zoo => ({ ...structuredClone(z), research: ids })
  const other = rect(38, 30, 3, 6)
  /** Three zebras, the last of them born here. */
  const grown = (...ids: string[]) => { const z = own(zebras(flat(), 3), ...ids); z.exhibits[0].animals[2].born = true; return z }
  it('go to a happy home by themselves, one to each land, and move when asked', () => {
    let z = run({ ...zebras(), day: 3 }, { type: 'research', id: 'nest' })
    expect(z.nests[0]).toBe(1)
    z = run(z, { type: 'fence', ex: null, tiles: other }, { type: 'adopt', ex: z.nextId, species: 'zebra' }); const b = z.exhibits[1].id
    expect(why(z, { type: 'nest', ex: b })).toMatch(/happy/)
    z = run(z, { type: 'paint', tiles: [other[0]], terrain: 4 }, { type: 'nest', ex: b })
    expect([hasNest(z, 1), hasNest(z, b)]).toEqual([false, true])
    // When its home goes, the nest finds another.
    expect(hasNest(run(z, { type: 'demolish', ex: b }, { type: 'openGates' }), 1)).toBe(true)
  })
  it('bring babies sooner, and in pairs with twins', () => {
    expect([1, 2, 3].map((d) => babyChance(true, d) > babyChance(false, d))).toEqual([true, true, true])
    let pairs = 0, gold = 0, kids = 0; const n = 500
    for (let i = 0; i < n; i++) {
      const z = own(zebras(), 'nest', 'twins', 'golden'); z.nests = [1]; z.rng = i * 7919; z.exhibits[0].nest = 9
      const b = step(z, { type: 'openGates' })[1].find((e) => e.type === 'birth')!
      if (b.kids.length === 2) pairs++
      kids += b.kids.length; gold += b.kids.filter((k) => k.golden).length
    }
    expect(pairs / n).toBeGreaterThan(BAL.twins * 0.85); expect(pairs / n).toBeLessThan(BAL.twins * 1.15)
    expect(gold / kids).toBeGreaterThan(BAL.goldenNest * 0.75); expect(gold / kids).toBeLessThan((BAL.goldenNest + BAL.golden) * 1.25)
  })
  it('golden animals draw more guests', () => {
    const z = zebras(), g = structuredClone(z); g.exhibits[0].animals[0].golden = true
    expect(info(g).draw - info(z).draw).toBe(BAL.goldenDraw)
  })
  it('lets someone born here start a home, with a partner who joins for free', () => {
    const plan: Action[] = [{ type: 'fence', ex: null, tiles: other }]
    expect(mover(zebras(flat(), 3).exhibits[0])).toBeUndefined()
    const z = run(grown('move'), ...plan), b = z.exhibits[1].id, kid = z.exhibits[0].animals[2]
    expect(why(run(grown(), ...plan), { type: 'move', ex: 1, to: b })).toMatch(/first/)
    const m = run(z, { type: 'move', ex: 1, to: b })
    expect(m.coins).toBe(z.coins); expect(m.exhibits[0].animals).toHaveLength(2)
    expect(m.exhibits[1]).toMatchObject({ species: 'zebra' }); expect(m.exhibits[1].animals[0]).toEqual(kid); expect(m.exhibits[1].animals).toHaveLength(2)
    expect(why(m, { type: 'move', ex: 1, to: b })).toBeTruthy()
  })
  it('leave a full nest by themselves, all but the golden ones, and never the last pair', () => {
    const tiles = PEN.slice(0, 12)
    const pen = (golden: boolean) => { const z = own(zebras(), 'nest'); z.nests = [1]; z.exhibits[0].tiles = tiles; for (const t of PEN.slice(12)) z.owner[t] = 0; z.exhibits[0].animals.push({ id: 80, name: 'Pip', baby: 1, trait: 'shy', born: true, ...(golden ? { golden } : {}) }); return z }
    const [z, ev] = step(pen(false), { type: 'openGates' })
    expect(ev.find((e) => e.type === 'left')).toMatchObject({ ex: 1, name: 'Pip', species: 'zebra' })
    expect(z.exhibits[0].animals.filter((a) => !a.baby)).toHaveLength(2)
    expect(step(pen(true), { type: 'openGates' })[1].some((e) => e.type === 'left')).toBe(false)
  })
  it('write home at most once a day, and only if they were born here', () => {
    let letters = 0, tries = 0
    for (let i = 0; i < 400; i++) {
      const z = grown('pals'); z.rng = i * 7919
      const far = faraway(z).map((s) => s.id), [a, ev] = step(z, { type: 'send', ex: 1, animal: z.exhibits[0].animals[2].id }), l = ev.find((e) => e.type === 'letter')
      tries++
      if (l) { letters++; expect(far).toContain(l.species); expect(a.pals).toContain(l.species); expect(faraway(a).map((s) => s.id)).not.toContain(l.species) }
      // Someone who was bought never writes.
      expect(step(z, { type: 'send', ex: 1, animal: z.exhibits[0].animals[0].id })[1].some((e) => e.type === 'letter')).toBe(false)
    }
    expect(letters / tries).toBeGreaterThan(BAL.letter[0] * 0.6); expect(letters / tries).toBeLessThan(BAL.letter[0] * 1.5)
    const z = grown('pals'); z.exhibits[0].animals[1].born = true; z.unanswered = BAL.letter.length
    const first = step(z, { type: 'send', ex: 1, animal: z.exhibits[0].animals[2].id }); expect(first[1].some((e) => e.type === 'letter')).toBe(true)
    first[0].unanswered = BAL.letter.length
    expect(step(first[0], { type: 'send', ex: 1, animal: z.exhibits[0].animals[1].id })[1].some((e) => e.type === 'letter')).toBe(false)
  })
})

describe('traits', () => {
  it('are given to vary within a home and never depend on luck', () => {
    const z = zebras(flat(), 3), t = z.exhibits[0].animals.map((a) => a.trait)
    expect(new Set(t).size).toBe(3)
    expect(zebras(flat(), 3).exhibits[0].animals.map((a) => a.trait)).toEqual(t)
    const all = Array.from({ length: 2100 }, (_, i) => traitFor(i * 31, i))
    for (const id of TRAIT_IDS) expect(all.filter((x) => x === id).length, id).toBeGreaterThan(220)
  })
  it('never change how many guests come', () => {
    for (const trait of TRAIT_IDS) { const z = zebras(); for (const a of z.exhibits[0].animals) a.trait = trait; expect(info(z).guests).toBe(info(zebras()).guests) }
  })
  it('often run in the family, and now and then a baby is golden', { timeout: 30_000 }, () => {
    const births = (gold: boolean) => {
      const kids = [], home = roomy()
      for (let i = 0; i < 1600; i++) {
        const z = structuredClone(home); z.rng = i * 7717; z.exhibits[0].nest = 9
        for (const a of z.exhibits[0].animals) { a.trait = 'shy'; if (gold) a.golden = true }
        const b = step(z, { type: 'openGates' })[1].find((e) => e.type === 'birth')!
        kids.push(...b.kids)
        for (const k of b.kids) if (k.after) { expect(k.trait).toBe('shy'); expect(z.exhibits[0].animals.map((a) => a.name)).toContain(k.after) }
      }
      return kids
    }
    const plain = births(false), rate = (n: number, of: number, want: number) => { expect(n / of).toBeGreaterThan(want * 0.6); expect(n / of).toBeLessThan(want * 1.4) }
    rate(plain.filter((k) => k.after).length, plain.length, BAL.takesAfter)
    rate(plain.filter((k) => k.golden).length, plain.length, BAL.golden)
    const gold = births(true); rate(gold.filter((k) => k.golden).length, gold.length, BAL.goldenParent)
  })
})

describe('morning cards', () => {
  it('come every few days from day 4, with two different kinds of reward', () => {
    const gaps: number[] = [], ids = new Set<string>()
    for (let seed = 0; seed < 40; seed++) {
      let z = zebras(); z.rng = seed * 99991
      for (let last = 0; z.phase === 'build';) {
        z = run(z, { type: 'openGates' })
        if (!z.morning || z.phase !== 'build') continue
        expect(z.day).toBeGreaterThanOrEqual(BAL.cardsFromDay)
        if (!last) expect(z.day).toBe(BAL.cardsFromDay); else gaps.push(z.day - last)
        last = z.day
        const [a, b] = z.morning
        expect(GROUP[a.reward]).not.toBe(GROUP[b.reward])
        for (const c of [a, b]) { ids.add(c.id); expect(c.n > 0).toBe(c.reward === 'coins' || c.reward === 'guests'); expect(z.exhibits.some((e) => e.id === c.ex && e.species === c.species)).toBe(true) }
        z = run(z, { type: 'choose', card: (seed % 2) as 0 | 1 })
        expect(z.morning).toBe(null)
      }
    }
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(2); expect(Math.max(...gaps)).toBeLessThanOrEqual(5)
    expect(ids.size).toBeGreaterThan(12)
    expect(why(flat(), { type: 'choose', card: 0 })).toMatch(/Nothing/)
  })
  it('wait for a zoo with happy animals and guests', () => {
    let z = flat(); for (let i = 0; i < 12; i++) z = run(z, { type: 'openGates' })
    expect(z.morning).toBe(null)
  })
  it('have a title that fits the card', () => {
    for (const s of SPECIES) for (const i of INVITES) expect(i.title({ n: 'Christopher', m: 'Alexandria', s: s.name, p: s.plural }).length, i.id).toBeLessThan(48)
    expect(new Set(INVITES.map((i) => i.id)).size).toBe(INVITES.length)
    for (const t of TRAIT_IDS) expect(new Set(INVITES.filter((i) => i.trait === t).map((i) => GROUP[i.reward])).size, t).toBe(2)
  })
  const card = (z: Zoo, reward: Invite['reward'], n = 0): Zoo => {
    const e = z.exhibits[0], c: Invite = { id: 'pair', reward, n, ex: e.id, species: 'zebra', names: ['Miles', 'Ava'], trait: 'curious' }
    return { ...z, morning: [c, { ...c, id: 'cover', reward: 'coins', n: 1 }] }
  }
  const pick = (z: Zoo) => run(z, { type: 'choose', card: 0 })
  it('do just what they say', () => {
    const z = roomy(); z.exhibits[0].nest = 0
    expect(pick(card(z, 'coins', 20)).coins).toBe(z.coins + 20)
    const [after, ev] = step(pick(card(z, 'guests', 7)), { type: 'openGates' })
    expect(ev.find((e) => e.type === 'dayEnd')!.guests).toBe(5 + 7)
    expect([after.lastGuests, after.today]).toEqual([5, null])
    const joined = pick(card(z, 'join')), a = joined.exhibits[0].animals.at(-1)!
    expect(a).toMatchObject({ name: 'Miles', trait: 'curious', baby: BAL.growDays }); expect(joined.score.family).toBe(z.score.family + BAL.score.baby)
    const sale = pick(card(z, 'sale'))
    for (const s of ['zebra', 'dolphin']) expect(priceOf(sale, s, null)).toBe(Math.ceil(priceOf(z, s, null) / 2))
    expect(priceOf(run(sale, { type: 'openGates' }), 'zebra', null)).toBe(priceOf(z, 'zebra', null))
  })
  it('keep their promise of a baby, golden or not, whatever the odds', () => {
    for (let i = 0; i < 40; i++) {
      const z = roomy(); z.rng = i * 331; z.exhibits[0].nest = 0
      expect(step(pick(card(z, 'baby')), { type: 'openGates' })[1].some((e) => e.type === 'birth')).toBe(true)
      let g = pick(card(z, 'rainbow')); expect(g.rainbow).toBe(g.exhibits[0].id)
      while (!g.births) g = run(g, { type: 'openGates' })
      expect(g.exhibits[0].animals.find((a) => a.baby)!.golden).toBe(true); expect(g.rainbow).toBe(0)
    }
  })
  it('never outlive their exhibit, and an unplayed hand is simply put away', () => {
    const z = pick(card(roomy(), 'rainbow'))
    expect(run(z, { type: 'demolish', ex: z.exhibits[0].id }).rainbow).toBe(0)
    const dealt = card(roomy(), 'coins', 50), next = run(dealt, { type: 'openGates' })
    expect(next.morning?.some((c) => c.n === 50) ?? false).toBe(false)
  })
})

describe('money', () => {
  it('cannot be made by putting things up and taking them down', () => {
    for (const research of [[], RESEARCH.map((n) => n.id)]) for (const sale of [false, true]) {
      let z: Zoo = { ...flat(), coins: 500, research }
      z.today = sale ? { id: 'truck', reward: 'sale', n: 0, ex: 1, species: 'zebra', names: ['A', 'B'] } : null
      z.wish = null
      const before = z.coins, tiles = zebras(flat()).exhibits[0].tiles
      z = run(z, { type: 'fence', ex: null, tiles })
      const ex = z.exhibits.at(-1)!.id
      for (let i = 0; i < 2; i++) z = run(z, { type: 'adopt', ex, species: 'zebra' })
      const sold = z.exhibits.at(-1)!.animals.reduce((s, a) => run(s, { type: 'send', ex, animal: a.id }), z)
      expect(run(z, { type: 'demolish', ex }).coins, `${research} sale ${sale}`).toBeLessThanOrEqual(before)
      expect(run(sold, { type: 'demolish', ex }).coins, `${research} sale ${sale}`).toBeLessThanOrEqual(before)
    }
  })
})
