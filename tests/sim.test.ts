import { describe, expect, it } from 'vitest'
import { BAL } from '../src/data/balance.ts'
import { NAMES } from '../src/data/names.ts'
import { HABITATS } from '../src/data/habitats.ts'
import { RESEARCH } from '../src/data/research.ts'
import { PAIRS, friendsOf } from '../src/data/friends.ts'
import { SPECIES, SPECIES_BY_ID } from '../src/data/species.ts'
import { derive, everyone, hasRoom, isSpecial, kindsOf, needsOf, nextFit, plazasWanted, sharedSpace, wayOf } from '../src/sim/derive.ts'
import { GATE, GW, at, slotTiles } from '../src/sim/grid.ts'
import { mainPart } from '../src/sim/plan.ts'
import { lanternCost, lanternGuests, newZoo, priceOf, reduce, researchCost, starsFor, starTargets } from '../src/sim/reduce.ts'
import type { Action, Exhibit, Terrain, Zoo } from '../src/sim/types.ts'
import { flat, run, why, rect, PEN, zebras, info } from './helpers.ts'

describe('fencing', () => {
  it('charges per tile and rejects bad shapes', () => {
    const z = flat()
    expect(run(z, { type: 'fence', ex: null, tiles: PEN }).coins).toBe(5000 - 18)
    expect(why(z, { type: 'fence', ex: null, tiles: rect(42, 33, 4, 2) })).toMatch(/At least/)
    expect(why(z, { type: 'fence', ex: null, tiles: [...rect(42, 28, 3, 3), ...rect(42, 32, 3, 3)] })).toMatch(/connect/)
    expect(why(z, { type: 'fence', ex: null, tiles: rect(41, 33, 3, 3) })).toMatch(/in the way/)
    expect(why(z, { type: 'fence', ex: null, tiles: rect(34, 33, 3, 3) })).toMatch(/Outside/)
    expect(why(flat(3), { type: 'fence', ex: null, tiles: PEN })).toMatch(/coins/)
  })
  it('reshapes and charges only for added tiles', () => {
    const z = zebras()
    const bigger = run(z, { type: 'fence', ex: z.exhibits[0].id, tiles: [...PEN, at(45, 30)] })
    expect(bigger.coins).toBe(z.coins - 1)
    const smaller = run(z, { type: 'fence', ex: z.exhibits[0].id, tiles: PEN.slice(0, 12) })
    expect(smaller.coins).toBe(z.coins)
    expect(smaller.owner[PEN[14]]).toBe(0)
  })
  it('takes any connected shape', () => {
    const ell = [...rect(42, 28, 1, 6), ...rect(43, 33, 3, 1)]
    expect(run(flat(), { type: 'fence', ex: null, tiles: ell }).exhibits[0].tiles).toHaveLength(9)
  })
  it('carries a home with its ground and animals, for free', () => {
    const z = zebras(), id = z.exhibits[0].id, there = PEN.map((t) => t - 2 * GW + 1), old = [...z.ground]
    const m = run(z, { type: 'fence', ex: id, tiles: there, shift: [1, -2] })
    expect(m.coins).toBe(z.coins)
    expect(there.map((t) => m.ground[t])).toEqual(PEN.map((t) => old[t]))
    expect(m.exhibits[0].animals).toEqual(z.exhibits[0].animals)
    expect(info(m).face).toBe('green')
    expect(m.owner.filter(Boolean)).toHaveLength(18)
    // Trimmed on the way, it still charges nothing. One tile more costs one coin.
    expect(run(z, { type: 'fence', ex: id, tiles: there.slice(0, 12), shift: [1, -2] }).coins).toBe(z.coins)
    expect(run(z, { type: 'fence', ex: id, tiles: [...there, there[0] - GW], shift: [1, -2] }).coins).toBe(z.coins - 1)
  })
  it('never squeezes a family out of its home', () => {
    const z = zebras(flat(), 3)
    expect(why(z, { type: 'fence', ex: z.exhibits[0].id, tiles: PEN.slice(0, 15) })).toBe('3 zebras need 18 tiles')
    // A home that was already too crowded can still be moved or enlarged.
    const old = structuredClone(z); old.exhibits[0].animals.push({ id: 77, name: 'Zed', baby: 0, trait: 'shy' })
    expect(why(old, { type: 'fence', ex: old.exhibits[0].id, tiles: PEN.map((t) => t + 1), shift: [1, 0] })).toBeNull()
  })
  it('refunds half on removal', () => {
    const z = zebras()
    const r = run(z, { type: 'demolish', ex: z.exhibits[0].id })
    expect(r.coins - z.coins).toBe(Math.floor((18 + 20) / 2))
    expect(r.exhibits).toHaveLength(0)
  })
})

describe('landscaping', () => {
  it('works on any land, inside a fence or not, for a coin a tile', () => {
    const z = flat(), out = [at(46, 25), at(46, 26)], r = run(z, { type: 'paint', tiles: [...out, -1, 0], terrain: 3 })
    expect(out.map((t) => r.ground[t])).toEqual([3, 3]); expect(r.coins).toBe(z.coins - 2 * BAL.tileCost); expect(r.ground[0]).toBe(z.ground[0])
    expect(why(r, { type: 'paint', tiles: out, terrain: 3 })).toMatch(/Nothing/)
  })
  it('leaves paths alone, and water outside a fence still makes a shore', () => {
    const z = zebras(), lane = z.over.findIndex((o) => o === 1)
    expect(why(z, { type: 'paint', tiles: [lane], terrain: 3 })).toMatch(/path/)
    const beside = PEN[2] + 1, wet = run(z, { type: 'paint', tiles: [beside], terrain: 3 })
    expect(z.owner[beside]).toBe(0); expect(isSpecial({ ...wet, research: ['reeds'] }, PEN[2])).toBe(true); expect(isSpecial({ ...z, research: ['reeds'] }, PEN[2])).toBe(false)
  })
})

describe('homes', () => {
  it('goes green when the ground is right, and nothing else matters', () => {
    expect(info(zebras()).face).toBe('green')
    expect(info(zebras(flat(), 1)).face).toBe('green')
    const z = zebras(), bare = run(z, { type: 'paint', tiles: PEN, terrain: 2 })
    expect(info(bare)).toMatchObject({ face: 'red', best: 5, draw: 2, guests: 2 })
    expect(info(bare).needs.map((n) => n.kind)).toEqual([0, 4])
  })
  it('doubles the crowd with each better face, and only happy homes have babies', () => {
    // Three flamingos: 3 grass and 3 water, and they love reeds.
    const tiles = PEN, pen = run(flat(), { type: 'fence', ex: null, tiles }, { type: 'adopt', ex: 1, species: 'flamingo' }, { type: 'adopt', ex: 1, species: 'flamingo' }, { type: 'adopt', ex: 1, species: 'flamingo' })
    const face = (z: Zoo) => [info(z).face, info(z).draw, info(z).canBreed]
    expect(info(pen).best).toBe(5)
    expect(face(pen)).toEqual(['red', 2, false])
    const wet = run(pen, { type: 'paint', tiles: tiles.slice(0, 3), terrain: 3 })
    expect(face(wet)).toEqual(['yellow', 3, false])
    expect(face({ ...wet, research: ['reeds'] })).toEqual(['green', 5, true])
  })
  it('says how many more tiles the next animal takes', () => {
    const z = zebras(), e = z.exhibits[0], size = (n: number) => nextFit({ ...e, tiles: Array.from({ length: n }, (_, i) => i) })
    for (let n = 1; n < 40; n++) {
      const up = size(n)!, holds = (k: number) => Math.floor(k / SPECIES_BY_ID.zebra.space)
      expect(up.species).toBe('zebra'); expect(up.more).toBeGreaterThan(0)
      expect(holds(n + up.more)).toBe(holds(n) + 1); expect(holds(n + up.more - 1)).toBe(holds(n))
    }
    expect(nextFit({ ...e, species: null, animals: [] })).toBeUndefined()
  })
  it('keeps kinds apart that are no friends', () => {
    const z = zebras()
    expect(why(z, { type: 'adopt', ex: z.exhibits[0].id, species: 'otter' })).toMatch(/not get along/)
    expect(why(z, { type: 'adopt', ex: z.exhibits[0].id, species: 'lion' })).toMatch(/discovered/)
  })
})

describe('paths and guests', () => {
  it('counts connected viewing spots and caps guests', () => {
    const z = zebras()
    expect(info(z)).toMatchObject({ spots: 3, draw: 5, guests: 5, room: 9, spotsWanted: 3 })
    const one = run(z, { type: 'erase', tiles: [at(41, 33), at(41, 34)] })
    expect(info(one)).toMatchObject({ spots: 1, guests: 3, room: 3, spotsWanted: 2 })
  })
  it('ignores paths cut off from the gate', () => {
    const z = run(zebras(), { type: 'erase', tiles: [at(41, 34)] })
    expect(info(z).spots).toBe(1)
    expect(derive(z).linked.has(at(41, 33))).toBe(false)
  })
  it('never lets the gate be erased', () => {
    expect(why(flat(), { type: 'erase', tiles: [GATE] })).toMatch(/Nothing/)
  })
  it('charges more for a second home of the same animal, and lets it draw in full', () => {
    let z = zebras()
    const tiles = rect(38, 30, 3, 6)
    z = run(z, { type: 'fence', ex: null, tiles }, { type: 'paint', tiles: [tiles[0]], terrain: 4 })
    const [a, b] = z.exhibits.map((e) => e.id)
    expect([priceOf(z, 'zebra', a), priceOf(z, 'zebra', b), priceOf(z, 'zebra', null)]).toEqual([10, 20, 20])
    z = run(z, { type: 'adopt', ex: b, species: 'zebra' }, { type: 'adopt', ex: b, species: 'zebra' })
    expect(derive(z).list[1]).toMatchObject({ face: 'green', draw: 5 })
  })
  it('pays one coin per guest and scores the day', () => {
    const z = zebras()
    const n = run(z, { type: 'openGates' })
    expect(n.coins).toBe(z.coins + 5)
    expect(n.score).toMatchObject({ care: 1, crowd: 5 })
    expect(n.day).toBe(2)
  })
})

describe('research', () => {
  const with_ = (z: Zoo, ...ids: string[]) => ({ ...z, research: ids })
  it('opens on day 3 and unlocks outward', () => {
    const z = flat()
    expect(why(z, { type: 'research', id: 'reeds' })).toMatch(/day 3/)
    const later = { ...z, day: 3 }
    expect(why(later, { type: 'research', id: 'ice' })).toMatch(/Reeds first/)
    expect(run(later, { type: 'research', id: 'reeds' }, { type: 'research', id: 'ice' }).research).toHaveLength(2)
  })
  it('can be bought in full, from the hub outward', () => {
    let z: Zoo = { ...flat(9999), day: 3 }
    for (let left = [...RESEARCH]; left.length; left = left.filter((n) => !z.research.includes(n.id))) for (const n of left) if (!n.from || z.research.includes(n.from)) z = run(z, { type: 'research', id: n.id })
    expect(z.research).toHaveLength(RESEARCH.length)
  })
  it('branches: one upgrade opens three choices, and some of those lead on', () => {
    const z = { ...flat(), coins: 9999, day: 3 }
    for (const arm of ['family', 'paths']) {
      const [root, ...rest] = RESEARCH.filter((n) => n.arm === arm), kids = rest.filter((n) => n.from === root.id), later = rest.filter((n) => n.from !== root.id)
      expect([root.from, kids.length, later.length]).toEqual([null, 3, arm === 'family' ? 4 : 1])
      const open = run(z, { type: 'research', id: root.id })
      for (const k of kids) expect(run(open, { type: 'research', id: k.id }).coins).toBe(open.coins - k.cost)
      for (const last of later) { expect(why(open, { type: 'research', id: last.id })).toMatch(/first/); run(open, { type: 'research', id: last.from! }, { type: 'research', id: last.id }) }
    }
  })
  it('teaches the habitats in any order after reeds, and each one costs more than the last', () => {
    const z = { ...flat(9999), day: 3 }, rest = HABITATS.map((h) => h.id).filter((id) => id !== 'reeds')
    for (const order of [rest, [...rest].reverse()]) {
      let s = run(z, { type: 'research', id: 'reeds' }), spent = [z.coins - s.coins]
      for (const id of order) { const cost = researchCost(s, id), n = run(s, { type: 'research', id }); expect(s.coins - n.coins).toBe(cost); spent.push(cost); s = n }
      expect(spent).toEqual(BAL.habitatCost); expect([...spent].sort((a, b) => a - b)).toEqual(spent)
    }
  })
  it('says where habitats grow in the same words', () => {
    for (const n of RESEARCH.filter((x) => x.arm === 'habitat')) expect(n.text.endsWith('everywhere in your zoo.'), n.id).toBe(true)
  })
  it('changes how many guests a home draws only through habitats, and how many fit only through paths', () => {
    const z = zebras(flat(), 3), others = RESEARCH.filter((n) => n.arm !== 'habitat').map((n) => n.id)
    expect(info(with_(z, ...others)).draw).toBe(info(z).draw)
    expect(info(with_(z, ...RESEARCH.filter((n) => n.arm !== 'paths').map((n) => n.id))).room).toBe(info(z).room)
  })
  it('never fills the bus when nobody can come', () => {
    for (let i = 0; i < 60; i++) { const r = reduce({ ...with_(flat(), ...RESEARCH.map((n) => n.id)), rng: i }, { type: 'openGates' }); expect(r.ok && r.events.some((e) => e.type === 'luck')).toBe(false) }
  })
})

describe('what paths turn into', () => {
  const with_ = (z: Zoo, ...ids: string[]) => ({ ...z, research: ids })
  it('stays plain until it is learned, everywhere at once', () => {
    // The path beside the pen ends at (41, 33).
    const z = zebras(), end = at(41, 33)
    expect([wayOf(z, end), wayOf(with_(z, 'lookout'), end), wayOf(with_(z, 'lookout'), at(41, 34))]).toEqual(['path', 'lookout', 'path'])
    expect(info(with_(z, 'lookout')).room).toBe(BAL.fits.lookout + BAL.fits.path * 2)
    // A longer path has its end somewhere else, and one that ends in a meadow is no lookout.
    const on = run(with_(z, 'lookout'), { type: 'path', tiles: [at(41, 32)] })
    expect([wayOf(on, end), wayOf(on, at(41, 32))]).toEqual(['path', 'lookout'])
    expect(wayOf(run(on, { type: 'path', tiles: [at(40, 32)] }), at(40, 32))).toBe('path')
  })
  it('crosses water on a boardwalk', () => {
    const z = zebras(); z.ground[at(41, 34)] = 3
    expect([wayOf(z, at(41, 34)), wayOf(with_(z, 'boardwalk'), at(41, 34))]).toEqual(['path', 'boardwalk'])
    expect(info(with_(z, 'boardwalk')).room - info(z).room).toBe(BAL.fits.boardwalk - BAL.fits.path)
  })
  it('runs through a home in a glass tunnel, and hides nothing there', () => {
    const z = zebras(), row = [at(42, 33), at(43, 33)]
    expect(why(z, { type: 'path', tiles: row })).toMatch(/open land/)
    const t = run(with_(z, 'tunnel'), { type: 'path', tiles: row })
    expect(row.map((x) => wayOf(t, x))).toEqual(['tunnel', 'tunnel'])
    expect(info(t)).toMatchObject({ face: 'green', draw: info(z).draw, room: info(z).room + 2 * BAL.fits.tunnel, spots: 5 })
    // A new fence may go over a path too, but never over the gate.
    const open = with_(flat(), 'tunnel')
    expect(why(open, { type: 'fence', ex: null, tiles: rect(41, 31, 3, 3) })).toBeNull()
    expect(why(open, { type: 'fence', ex: null, tiles: rect(41, 33, 3, 3) })).toMatch(/in the way/)
  })
  it('opens into plazas that never share a tile, and sells snacks to the crowd it can serve', () => {
    const wide = [at(40, 32), at(41, 32), at(40, 33), at(40, 34), at(40, 35)], z = run(zebras(), { type: 'path', tiles: wide })
    expect(derive(z).plazas).toEqual([]); expect(derive(with_(z, 'plaza')).plazas).toEqual([at(40, 32), at(40, 34)])
    const n = BAL.plaza.serves; expect([0, n, n + 1, n * 5].map(plazasWanted)).toEqual([1, 1, 2, 5])
    let sold = 0; const days = 600
    for (let i = 0; i < days; i++) {
      const s = { ...with_(z, 'plaza'), rng: i * 104729 }, r = reduce(s, { type: 'openGates' }); if (!r.ok) throw new Error(r.why)
      const snacks = r.events.flatMap((e) => (e.type === 'luck' && e.kind === 'snack' ? [e] : [])), n = snacks.reduce((a, e) => a + e.amount, 0)
      expect(r.state.coins - s.coins).toBe(5 + n); expect(n).toBeLessThanOrEqual(5); for (const e of snacks) expect(derive(s).plazas).toContain(e.tile)
      sold += n
    }
    expect(sold / days).toBeGreaterThan(5 * BAL.plaza.snack * 0.85); expect(sold / days).toBeLessThan(5 * BAL.plaza.snack * 1.15)
  })
  it('glows for one evening with lanterns, and the extra guests all count', () => {
    const z = with_(zebras(), 'lanterns'), cost = lanternCost(5)
    expect(why(zebras(), { type: 'lanterns' })).toMatch(/first/); expect(why(with_(flat(), 'lanterns'), { type: 'lanterns' })).toMatch(/No guests/)
    const lit = run(z, { type: 'lanterns' }); expect(z.coins - lit.coins).toBe(cost); expect(why(lit, { type: 'lanterns' })).toMatch(/already/)
    let buses = 0; const days = 600
    for (let i = 0; i < days; i++) {
      const s = { ...lit, rng: i * 104729 }, r = reduce(s, { type: 'openGates' }); if (!r.ok) throw new Error(r.why)
      const luck = r.events.filter((e) => e.type === 'luck'), extra = luck.reduce((a, e) => a + e.amount, 0), bus = luck.some((e) => e.kind === 'bus')
      expect(extra).toBe(lanternGuests(5) * (bus ? 2 : 1)); if (bus) buses++
      expect(r.state).toMatchObject({ lanterns: false, coins: s.coins + 5 + extra, lastGuests: 5 }); expect(r.state.score.crowd).toBe(5 + extra)
    }
    expect(buses / days).toBeGreaterThan(BAL.lantern.bus * 0.75); expect(buses / days).toBeLessThan(BAL.lantern.bus * 1.25)
  })
  it('sells nothing when nobody comes', () => {
    for (let i = 0; i < 60; i++) { const r = reduce({ ...with_(flat(), ...RESEARCH.map((n) => n.id)), rng: i }, { type: 'openGates' }); expect(r.ok && r.events.some((e) => e.type === 'luck')).toBe(false) }
  })
})

describe('shared homes', () => {
  // Grass, trees and sand enough for zebras and emus together, in 18 tiles.
  const ground = (z: Zoo) => { for (const [i, t] of PEN.entries()) z.ground[t] = (i < 7 ? 0 : i < 11 ? 4 : 1) as Terrain; return z }
  const home = (...research: string[]) => { const z = ground(zebras()); z.plots.push('outback'); z.research = ['share', 'forest', ...research]; return z }
  const invite = (z: Zoo, species = 'emu', n = SPECIES_BY_ID[species].herd) => run(z, ...Array.from({ length: n }, (): Action => ({ type: 'adopt', ex: z.exhibits[0].id, species })))
  const night = (z: Zoo) => { const r = reduce(z, { type: 'openGates' }); if (!r.ok) throw new Error(r.why); return [r.state, r.events] as const }

  it('give every animal a friend, never itself, and keep each pair once', () => {
    expect(new Set(PAIRS.map((p) => [...p].sort().join())).size).toBe(PAIRS.length)
    for (const [a, b] of PAIRS) { expect(SPECIES_BY_ID[a] && SPECIES_BY_ID[b], `${a} and ${b}`).toBeTruthy(); expect(a).not.toBe(b) }
    for (const s of SPECIES) { expect(friendsOf(s.id).length, s.id).toBeGreaterThan(0); for (const f of friendsOf(s.id)) expect(friendsOf(f)).toContain(s.id) }
  })
  it('suit both kinds exactly when they suit each one', () => {
    for (const [a, b] of PAIRS) {
      const A = SPECIES_BY_ID[a], B = SPECIES_BY_ID[b]
      expect(sharedSpace(a, b), `${a} and ${b}`).toBeLessThanOrEqual(BAL.maxFence)
      expect(new Set([...Object.keys(A.needs), ...Object.keys(B.needs)]).size, `${a} and ${b}`).toBeLessThanOrEqual(3)
      // Whoever loves a paint that both use also wants the most of it.
      for (const k of [0, 1, 2, 3, 4, 5] as Terrain[]) if (A.needs[k] && B.needs[k] && A.loves.includes(k) !== B.loves.includes(k)) expect(A.loves.includes(k) ? A.needs[k]! >= B.needs[k]! : B.needs[k]! >= A.needs[k]!, `${a} and ${b}, paint ${k}`).toBe(true)
    }
    // The same over random ground, a paint at a time.
    let r = 3; const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    for (const [a, b] of PAIRS) for (let i = 0; i < 30; i++) {
      const z = { ...flat(), research: HABITATS.map((h) => h.id as string) }, paints = [...new Set([...Object.keys(SPECIES_BY_ID[a].needs), ...Object.keys(SPECIES_BY_ID[b].needs)])].map(Number)
      for (const t of slotTiles(0)) z.ground[t] = paints[Math.floor(rnd() * paints.length)] as Terrain
      const e = { tiles: rect(40, 26, 5, 6) } as Exhibit, ok = (...ids: string[]) => needsOf(z, e, ...ids).every((n) => n.ok), basic = (...ids: string[]) => needsOf(z, e, ...ids).every((n) => n.basic)
      expect([ok(a, b), basic(a, b)], `${a} and ${b}`).toEqual([ok(a) && ok(b), basic(a) && basic(b)])
    }
  })
  it('open once they are learned, to friends only, and only while the family is happy', () => {
    const z = home(), ask = (s: Zoo, species = 'emu') => why(s, { type: 'adopt', ex: s.exhibits[0].id, species })
    expect(ask(z)).toBeNull()
    expect(ask({ ...z, research: ['forest'] })).toMatch(/Shared Homes/)
    expect(ask(z, 'koala')).toMatch(/get along/)
    expect(ask(run(z, { type: 'paint', tiles: PEN, terrain: 2 }))).toMatch(/happy/)
    expect(ask(run(z, { type: 'fence', ex: z.exhibits[0].id, tiles: PEN.slice(0, 12) }))).toMatch(/bigger/)
    const both = invite(z)
    expect(kindsOf(both.exhibits[0])).toEqual(['zebra', 'emu'])
    both.plots.push('savanna'); expect(ask(both, 'giraffe')).toMatch(/Two kinds/)
    expect(both.score.family - z.score.family).toBe(BAL.score.species); expect(both.seen).toContain('emu')
  })
  it('share the space, so nobody has to go when friends move in', () => {
    const z = home(), both = invite(z), full = run(both, { type: 'adopt', ex: 1, species: 'zebra' })
    expect(hasRoom(full.exhibits[0])).toBe(false); expect(everyone(full.exhibits[0])).toHaveLength(3 + SPECIES_BY_ID.emu.herd)
    expect(why(full, { type: 'adopt', ex: 1, species: 'zebra' })).toMatch(/bigger/); expect(why(full, { type: 'adopt', ex: 1, species: 'emu' })).toBeNull()
    expect(why(both, { type: 'fence', ex: 1, tiles: PEN.slice(0, 12) })).toMatch(/Two families need/)
  })
  it('never cost a guest, and bring extra ones once both are happy', () => {
    const z = home(), one = info(z), both = invite(z), i = info(both)
    expect(i.families[0].draw).toBe(one.families[0].draw); expect(i.draw).toBeGreaterThan(one.draw)
    const happy = run(both, ...([[7, 0], [8, 4]] as const).map(([n, k]): Action => ({ type: 'paint', tiles: [PEN[n]], terrain: k })).filter((a) => why(both, a) === null))
    const all = info(happy).face === 'green' ? happy : both
    expect(info(all).face).toBe('green'); expect(info(all).bond).toBe(BAL.bond)
    expect(info(all).draw).toBe(info(all).families.reduce((n, f) => n + f.best, 0) + BAL.bond)
    // Without what one of them needs, the other stays happy.
    const dry = run(all, { type: 'paint', tiles: PEN.slice(11), terrain: 0 }); expect(info(dry).families.map((f) => f.face)).toEqual(['green', 'red']); expect(info(dry).face).toBe('red'); expect(info(dry).draw).toBeGreaterThanOrEqual(one.draw)
  })
  it('earn a point for each happy family, and both have babies', () => {
    const z = invite(home()); expect(info(z).face).toBe('green')
    const [next] = night(z); expect(next.score.care - z.score.care).toBe(2 * BAL.score.care)
    const kinds = new Set<string>()
    for (let i = 0; i < 60; i++) { const s = structuredClone(z); s.rng = i * 7919; s.exhibits[0].nest = s.exhibits[0].friend!.nest = 9; for (const e of night(s)[1]) if (e.type === 'birth') kinds.add(e.species) }
    expect([...kinds].sort()).toEqual(['emu', 'zebra'])
  })
  it('pass to the friends once the first family has gone', () => {
    let z = invite(home()); const pals = z.exhibits[0].friend!.animals.length
    for (const a of z.exhibits[0].animals) z = run(z, { type: 'send', ex: 1, animal: a.id })
    expect(z.exhibits[0]).toMatchObject({ species: 'emu' }); expect(z.exhibits[0].animals).toHaveLength(pals); expect(z.exhibits[0].friend).toBeUndefined()
    for (const a of z.exhibits[0].animals) z = run(z, { type: 'send', ex: 1, animal: a.id })
    expect(z.exhibits[0].species).toBeNull(); expect(info(z).face).toBe('none')
    let y = invite(home()); for (const a of y.exhibits[0].friend!.animals) y = run(y, { type: 'send', ex: 1, animal: a.id })
    expect(y.exhibits[0].friend).toBeUndefined(); expect(kindsOf(y.exhibits[0])).toEqual(['zebra'])
  })
  it('take in friends who move out of another home, for free', () => {
    const z = home('move'), pen2 = rect(38, 30, 3, 6), two = run(z, { type: 'fence', ex: null, tiles: pen2 }), b = two.exhibits[1]
    b.species = 'emu'; b.animals = [1, 2, 3].map((n) => ({ id: 900 + n, name: `Emu${n}`, baby: 0, trait: 'shy' as const, ...(n === 3 && { born: true as const }) }))
    const m = run(two, { type: 'move', ex: b.id, to: 1 })
    expect(m.coins).toBe(two.coins); expect(m.exhibits[0].friend!.animals.map((a) => a.name)[0]).toBe('Emu3'); expect(m.exhibits[0].friend!.animals).toHaveLength(2); expect(m.exhibits[1].animals).toHaveLength(2)
  })
  it('keep zoos from before working', () => {
    const z = JSON.parse(JSON.stringify(zebras())) as Zoo
    expect('friend' in z.exhibits[0]).toBe(false); expect(info(z).families).toHaveLength(1); expect(info(z).bond).toBe(0)
  })
})

describe('seasons', () => {
  it('ends on day 15, offers two plots and moves on', () => {
    let z = zebras()
    for (let i = 0; i < BAL.daysPerSeason; i++) z = run(z, { type: 'openGates' })
    expect(z.phase).toBe('seasonEnd')
    expect(new Set(z.offer).size).toBe(2)
    expect(why(z, { type: 'openGates' })).toMatch(/over/)
    z = run(z, { type: 'choosePlot', biome: z.offer[0] })
    expect(z).toMatchObject({ season: 2, day: 1, phase: 'build', score: { care: 0, family: 0, crowd: 0 } })
    expect(z.plots).toHaveLength(2)
    expect(slotTiles(1).some((t) => derive(z).linked.has(t))).toBe(true)
  })
  it('reaches the finale after six, then the sandbox runs on', () => {
    let z = flat()
    while (z.phase !== 'finale') z = run(z, z.phase === 'seasonEnd' ? { type: 'choosePlot', biome: z.offer[0] } : { type: 'openGates' })
    expect(z.results).toHaveLength(6)
    expect(z.plots).toHaveLength(6)
    z = run(z, { type: 'finishFinale' })
    for (let i = 0; i < 20; i++) z = run(z, { type: 'openGates' })
    expect(z.phase).toBe('sandbox')
  })
  it('rises in stars with score', () => {
    for (let s = 1; s <= 6; s++) {
      expect(starsFor(s, 0)).toBe(0)
      expect(starsFor(s, starTargets(s)[2])).toBe(3)
      expect(starsFor(s, 9999)).toBe(5)
    }
  })
})

describe('habitats', () => {
  const all = HABITATS.map((h) => h.id as string)
  /** Which tiles of a small painted patch are special. Letters stand for paints, `.` for a path. */
  const special = (rows: string[], research = all) => {
    const z = { ...flat(), research }, o = [38, 26]
    rows.forEach((row, y) => [...row].forEach((c, x) => { const t = at(o[0] + x, o[1] + y); if (c === '.') z.over[t] = 1; else z.ground[t] = 'gsnwtr'.indexOf(c) as Terrain }))
    return rows.map((row, y) => [...row].map((_, x) => (isSpecial(z, at(o[0] + x, o[1] + y)) ? 'X' : '-')).join(''))
  }
  it('grow from soft ground beside water, side by side and not across a corner', () => {
    expect(special(['sssss', 'ssnss', 'sgwss', 'sssss'])).toEqual(['-----', '--X--', '-X-X-', '--X--'])
  })
  it('grow where three trees, rocks or waters touch, in a row or around a corner', () => {
    expect(special(['tttsrr', 'sssssr', 'ttssss', 'ssstst'])).toEqual(['XXX-XX', '-----X', '------', '------'])
    expect(special(['nwwwn'])[0]).toBe('XXXXX')
    expect(special(['nwwnn'])[0]).toBe('X--X-')
  })
  it('need open ground: a path covers both the water and the shore', () => {
    expect(special(['tt.tt', 'ss.sw'])).toEqual(['-----', '---X-'])
  })
  it('stay plain until they are learned, one paint at a time', () => {
    const rows = ['tttgw']
    expect(special(rows, [])).toEqual(['-----']); expect(special(rows, ['forest'])).toEqual(['XXX--']); expect(special(rows, ['reeds'])).toEqual(['---X-'])
  })
  it('are each loved by someone, and every favorite is among the needs', () => {
    for (const h of HABITATS) expect(SPECIES.filter((s) => s.loves.includes(h.paint) && s.biome !== 'secret').length, h.id).toBeGreaterThan(1)
    for (const s of SPECIES) { expect(s.loves.every((k) => s.needs[k]), s.id).toBe(true); if (s.loves.some((k) => k < 3)) expect(s.needs[3], s.id).toBeGreaterThan(1); for (const k of s.loves) if (k > 2) expect(s.needs[k], s.id).toBeGreaterThan(2) }
  })
})

describe('data and determinism', () => {
  it('fits every species in a legal exhibit', () => {
    for (const s of SPECIES) {
      const terrain = Object.values(s.needs).reduce((a, b) => a + b!, 0)
      expect(Math.max(terrain, (s.herd + 1) * s.space), s.id).toBeLessThanOrEqual(BAL.maxFence)
    }
    expect(SPECIES).toHaveLength(24)
    expect(new Set(NAMES).size).toBe(NAMES.length)
  })
  it('gives the home plot a lagoon big enough for dolphins', () => {
    for (let s = 0; s < 200; s++) {
      const z = newZoo(s * 7919)
      expect(mainPart(slotTiles(0).filter((t) => z.ground[t] === 3)).length, `seed ${s}`).toBeGreaterThanOrEqual(14)
    }
  })
  it('replays identically and never changes the old state', () => {
    const a = newZoo(42), before = JSON.stringify(a)
    const b = run(a, { type: 'openGates' }), c = run(newZoo(42), { type: 'openGates' })
    expect(JSON.stringify(b)).toBe(JSON.stringify(c))
    expect(JSON.stringify(a)).toBe(before)
    expect(JSON.parse(JSON.stringify(b))).toEqual(b)
  })
})
