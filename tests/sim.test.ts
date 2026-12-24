import { describe, expect, it } from 'vitest'
import { BAL } from '../src/data/balance.ts'
import { NAMES } from '../src/data/names.ts'
import { RESEARCH } from '../src/data/research.ts'
import { SPECIES } from '../src/data/species.ts'
import { derive } from '../src/sim/derive.ts'
import { GATES, at, largestGroup, slotTiles, startPath } from '../src/sim/grid.ts'
import { newZoo, reduce, starsFor, starTargets } from '../src/sim/reduce.ts'
import type { Action, Zoo } from '../src/sim/types.ts'

/** A flat, rich zoo so each rule can be tested alone. */
function flat(coins = 5000): Zoo {
  const z = newZoo(1)
  for (const t of slotTiles(0)) z.ground[t] = 0
  z.coins = coins
  z.wish = null
  return z
}
const run = (z: Zoo, ...as: Action[]) => as.reduce((s, a) => {
  const r = reduce(s, a)
  if (!r.ok) throw new Error(`${a.type}: ${r.why}`)
  return r.state
}, z)
const why = (z: Zoo, a: Action) => { const r = reduce(z, a); return r.ok ? null : r.why }
const rect = (x: number, y: number, w: number, h: number) => Array.from({ length: w * h }, (_, i) => at(x + (i % w), y + Math.floor(i / w)))
// Beside the starting path at x=34, y=27..29.
const PEN = rect(35, 26, 3, 4)
const zebras = (z = flat(), n = 2) => {
  let s = run(z, { type: 'fence', ex: null, tiles: PEN }, { type: 'paint', tiles: [PEN[8]], terrain: 4 })
  for (let i = 0; i < n; i++) s = run(s, { type: 'adopt', ex: s.exhibits[0].id, species: 'zebra' })
  return s
}
const info = (z: Zoo) => derive(z).list[0]

describe('fencing', () => {
  it('charges per tile and rejects bad shapes', () => {
    const z = flat()
    expect(run(z, { type: 'fence', ex: null, tiles: PEN }).coins).toBe(5000 - 12)
    expect(why(z, { type: 'fence', ex: null, tiles: rect(35, 27, 3, 1) })).toMatch(/At least/)
    expect(why(z, { type: 'fence', ex: null, tiles: [...rect(35, 27, 3, 1), ...rect(35, 29, 3, 1)] })).toMatch(/connect/)
    expect(why(z, { type: 'fence', ex: null, tiles: rect(34, 27, 2, 3) })).toMatch(/in the way/)
    expect(why(z, { type: 'fence', ex: null, tiles: rect(29, 27, 2, 3) })).toMatch(/Outside/)
    expect(why(flat(3), { type: 'fence', ex: null, tiles: PEN })).toMatch(/coins/)
  })
  it('reshapes and charges only for added tiles', () => {
    const z = zebras()
    const bigger = run(z, { type: 'fence', ex: z.exhibits[0].id, tiles: [...PEN, at(38, 26)] })
    expect(bigger.coins).toBe(z.coins - 1)
    const smaller = run(z, { type: 'fence', ex: z.exhibits[0].id, tiles: PEN.slice(0, 8) })
    expect(smaller.coins).toBe(z.coins)
    expect(smaller.owner[PEN[8]]).toBe(0)
  })
  it('refunds half on removal', () => {
    const z = zebras()
    const r = run(z, { type: 'demolish', ex: z.exhibits[0].id })
    expect(r.coins - z.coins).toBe(Math.floor((12 + 20) / 2))
    expect(r.exhibits).toHaveLength(0)
  })
})

describe('faces', () => {
  it('goes green only when every need is met', () => {
    expect(info(zebras()).face).toBe('green')
    expect(info(zebras(flat(), 1)).face).toBe('yellow')
    const z = zebras()
    expect(info(run(z, { type: 'paint', tiles: PEN, terrain: 2 })).face).toBe('yellow')
  })
  it('goes red below half', () => {
    let z = run(flat(), { type: 'fence', ex: null, tiles: PEN.slice(0, 6) }, { type: 'paint', tiles: PEN.slice(0, 6), terrain: 2 })
    z = run(z, { type: 'adopt', ex: z.exhibits[0].id, species: 'zebra' })
    expect(info(z).face).toBe('red')
    expect(info(z).guests).toBe(0)
  })
  it('needs one connected pool for dolphins', () => {
    const tiles = rect(35, 25, 4, 3)
    let z = run(flat(), { type: 'fence', ex: null, tiles }, { type: 'paint', tiles: tiles.slice(4, 8), terrain: 5 })
    z = run(z, { type: 'paint', tiles: [...tiles.slice(0, 4), ...tiles.slice(8)], terrain: 3 })
    const id = z.exhibits[0].id
    z = run(z, { type: 'adopt', ex: id, species: 'dolphin' }, { type: 'adopt', ex: id, species: 'dolphin' })
    expect(info(z).face).toBe('yellow')
    z = run(z, { type: 'paint', tiles: tiles.slice(5, 8), terrain: 3 })
    expect(info(z).face).toBe('green')
  })
  it('allows one species per exhibit', () => {
    const z = zebras()
    expect(why(z, { type: 'adopt', ex: z.exhibits[0].id, species: 'otter' })).toMatch(/One species/)
    expect(why(z, { type: 'adopt', ex: z.exhibits[0].id, species: 'lion' })).toMatch(/discovered/)
  })
})

describe('paths and guests', () => {
  it('counts connected viewing spots and caps guests', () => {
    const z = zebras()
    expect(info(z)).toMatchObject({ spots: 3, draw: 5, guests: 5, spotsWanted: 2 })
    const one = run(z, { type: 'erase', tiles: [at(34, 27), at(34, 28)] })
    expect(info(one)).toMatchObject({ spots: 1, guests: 3 })
  })
  it('ignores paths cut off from a gate', () => {
    const z = run(zebras(), { type: 'erase', tiles: [at(34, 28)] })
    expect(info(z).spots).toBe(1)
    expect(derive(z).linked.has(at(34, 27))).toBe(false)
  })
  it('never lets the gate be erased', () => {
    expect(why(flat(), { type: 'erase', tiles: [GATES[0]] })).toMatch(/Nothing/)
  })
  it('halves the draw of a repeated species', () => {
    let z = zebras()
    const tiles = rect(31, 26, 3, 4)
    z = run(z, { type: 'fence', ex: null, tiles }, { type: 'paint', tiles: [tiles[0]], terrain: 4 })
    const id = z.exhibits[1].id
    z = run(z, { type: 'adopt', ex: id, species: 'zebra' }, { type: 'adopt', ex: id, species: 'zebra' })
    expect(derive(z).list[1]).toMatchObject({ face: 'green', twin: true, draw: 3 })
  })
  it('pays one coin per guest and scores the day', () => {
    const z = zebras()
    const n = run(z, { type: 'openGates' })
    expect(n.coins).toBe(z.coins + 5)
    expect(n.score).toMatchObject({ care: 1, crowd: 5 })
    expect(n.day).toBe(2)
  })
})

describe('babies', () => {
  it('arrive after four green days, then grow up', () => {
    let z = zebras()
    for (let i = 0; i < 4; i++) z = run(z, { type: 'openGates' })
    expect(info(z).babies).toBe(1)
    expect(NAMES).toContain(z.exhibits[0].animals[2].name)
    expect(info(z).draw).toBe(7)
    for (let i = 0; i < 3; i++) z = run(z, { type: 'openGates' })
    expect(info(z)).toMatchObject({ babies: 0, adults: 3 })
  })
  it('pause when there is no room', () => {
    let z = zebras(flat(), 3)
    expect(info(z)).toMatchObject({ full: true, canBreed: false })
    for (let i = 0; i < 6; i++) z = run(z, { type: 'openGates' })
    expect(z.exhibits[0].animals).toHaveLength(3)
  })
})

describe('research', () => {
  const with_ = (z: Zoo, ...ids: string[]) => ({ ...z, research: ids })
  it('opens on day 3 and unlocks outward', () => {
    const z = flat()
    expect(why(z, { type: 'research', id: 'garden' })).toMatch(/day 3/)
    const later = { ...z, day: 3 }
    expect(why(later, { type: 'research', id: 'greenthumb' })).toMatch(/Garden first/)
    expect(run(later, { type: 'research', id: 'garden' }, { type: 'research', id: 'greenthumb' }).research).toHaveLength(2)
  })
  it('can be bought in full', () => {
    let z = { ...flat(), day: 3 }
    for (const n of RESEARCH) z = run(z, { type: 'research', id: n.id })
    expect(z.research).toHaveLength(RESEARCH.length)
  })
  it('branches: one building opens three choices, and one of those leads on', () => {
    const z = { ...flat(), coins: 9999, day: 3 }
    for (const arm of ['care', 'family', 'crowd']) {
      const [root, ...rest] = RESEARCH.filter((n) => n.arm === arm), kids = rest.filter((n) => n.from === root.id), last = rest.find((n) => n.from !== root.id)!
      expect([root.from, kids.length, rest.length]).toEqual([null, 3, 4])
      const open = run(z, { type: 'research', id: root.id })
      for (const k of kids) expect(run(open, { type: 'research', id: k.id }).coins).toBe(open.coins - k.cost)
      expect(why(open, { type: 'research', id: last.id })).toMatch(/first/)
      run(open, { type: 'research', id: last.from! }, { type: 'research', id: last.id })
    }
  })
  it('keeps every tree bought in the first version valid', () => {
    for (const chain of [['garden', 'greenthumb', 'cozy', 'star'], ['nursery', 'partners', 'twins', 'proud'], ['snack', 'wide', 'treats', 'gate']]) for (let n = 1; n <= 4; n++) {
      const own = chain.slice(0, n)
      for (const r of RESEARCH.filter((x) => own.includes(x.id))) expect(!r.from || own.includes(r.from), r.id).toBe(true)
    }
  })
  it('garden adds draw and fills missing terrain', () => {
    const z = with_(zebras(), 'garden')
    const g = run(z, { type: 'build', tile: at(34, 26), kind: 'garden' })
    expect(info(g).draw).toBe(9)
    expect(info(run(g, { type: 'paint', tiles: [PEN[8]], terrain: 0 })).face).toBe('green')
  })
  it('nursery saves a day', () => {
    let z = run(with_(zebras(), 'nursery'), { type: 'build', tile: at(34, 26), kind: 'nursery' })
    for (let i = 0; i < 3; i++) z = run(z, { type: 'openGates' })
    expect(info(z).babies).toBe(1)
  })
  it('snack stands earn, and treats triple it', () => {
    const z = run(with_(zebras(), 'snack'), { type: 'build', tile: at(34, 26), kind: 'snack' })
    expect(derive(z).income).toBe(8)
    expect(derive(with_(z, 'snack', 'treats')).income).toBe(14)
  })
  it('applies every other upgrade', () => {
    const z = zebras()
    expect(run(with_(z, 'greenthumb'), { type: 'paint', tiles: PEN, terrain: 1 }).coins).toBe(z.coins)
    expect(info(with_(z, 'cozy')).needs.find((n) => n.kind === 'space')!.want).toBe(2)
    const steady = structuredClone(z); steady.exhibits[0].greenDays = 3
    expect(info(with_(steady, 'star')).draw).toBe(13)
    const a = z.exhibits[0].animals[0].id, ex = z.exhibits[0].id
    expect(run(z, { type: 'send', ex, animal: a }).coins - z.coins).toBe(5)
    expect(run(with_(z, 'partners'), { type: 'send', ex, animal: a }).coins - z.coins).toBe(10)
    const baby = structuredClone(z); baby.exhibits[0].animals.push({ id: 99, name: 'Zed', baby: 2 })
    expect(info(with_(baby, 'proud')).draw - info(baby).draw).toBe(4)
    const long = run(z, { type: 'erase', tiles: [at(34, 27), at(34, 28)] })
    expect(info(with_(long, 'wide')).guests).toBe(5)
    expect(derive(with_(z, 'gate')).income).toBe(6)
    expect(derive(with_(z, 'souvenirs')).income).toBe(8)
    const nest = with_(structuredClone(z), 'gifts'); nest.exhibits[0].nest = 3
    expect(run(nest, { type: 'openGates' }).coins - z.coins).toBe(20)
    const bed = run(with_(z, 'garden'), { type: 'build', tile: at(34, 26), kind: 'garden' })
    expect(info(with_(bed, 'garden', 'blooms')).draw - info(bed).draw).toBe(4)
    let t = with_(structuredClone(z), 'twins', 'cozy'); t.births = 2; t.exhibits[0].nest = 3
    t = run(t, { type: 'openGates' })
    expect(info(t).babies).toBe(2)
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
    expect(derive(z).linked.has(startPath(1)[2])).toBe(true)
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
      expect(largestGroup(slotTiles(0).filter((t) => z.ground[t] === 3)), `seed ${s}`).toBeGreaterThanOrEqual(12)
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
