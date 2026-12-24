import { BAL } from '../data/balance.ts'
import { BIOMES, CHOICE_BIOMES } from '../data/biomes.ts'
import { NAMES, ZOO_PLACES, ZOO_WORDS } from '../data/names.ts'
import { RESEARCH_BY_ID } from '../data/research.ts'
import { SPECIES_BY_ID, type BiomeId, type Species } from '../data/species.ts'
import { TUTORIAL, WISHES } from '../data/wishes.ts'
import { compute, spaceDiscount } from './derive.ts'
import { CELLS, GATES, N4, PLOT, SLOTS, connected, slotTiles, startPath, xOf, yOf } from './grid.ts'
import { BUILDING_CODE, CODE_BUILDING, type Action, type Animal, type Event, type Exhibit, type Score, type Zoo } from './types.ts'

export type Result = { ok: true; state: Zoo; events: Event[] } | { ok: false; why: string }

/* ---------- seeded randomness ---------- */
function rand(z: Zoo): number {
  z.rng = (z.rng + 0x6d2b79f5) | 0
  let t = Math.imul(z.rng ^ (z.rng >>> 15), 1 | z.rng)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = <T,>(z: Zoo, list: readonly T[]): T => list[Math.floor(rand(z) * list.length)]

function nextName(z: Zoo): string {
  if (z.usedNames.length >= NAMES.length) z.usedNames = []
  let i = Math.floor(rand(z) * NAMES.length)
  while (z.usedNames.includes(i)) i = (i + 1) % NAMES.length
  z.usedNames.push(i)
  return NAMES[i]
}

/* ---------- land ---------- */
function addPlot(z: Zoo, biome: Exclude<BiomeId, 'secret'>) {
  const b = BIOMES[biome]
  const slot = z.plots.length
  const tiles = slotTiles(slot)
  const entry = startPath(slot)
  const own = new Set(tiles)
  const keep = new Set(entry.flatMap((t) => [t, ...N4[t]]))
  // The first plot always has a clearing near the gate for the first exhibit.
  if (!slot) {
    const [px, py] = SLOTS[0], x = px * PLOT + (rand(z) < 0.5 ? 0 : 6)
    for (const t of tiles) if (xOf(t) >= x && xOf(t) < x + 4 && yOf(t) >= py * PLOT + 2 && yOf(t) < py * PLOT + 6) keep.add(t)
  }
  for (const t of tiles) z.ground[t] = b.base
  const open = () => tiles.filter((t) => z.ground[t] === b.base && !keep.has(t))
  for (const [terrain, size, count] of b.blobs) {
    for (let c = 0; c < count; c++) {
      // The first lagoon begins up at the back, where it always has room to grow.
      const start = open().filter((t) => slot || yOf(t) < SLOTS[0][1] * PLOT + 4)
      if (!start.length) break
      const blob = [pick(z, start)]
      z.ground[blob[0]] = terrain
      for (let guard = 0; blob.length < size && guard < 300; guard++) {
        // Growing from tiles with more blob neighbours keeps shapes chunky.
        const edge = [...new Set(blob.flatMap((t) => N4[t]))].filter((t) => own.has(t) && z.ground[t] === b.base && !keep.has(t))
        if (!edge.length) break
        const scored = edge.map((t) => N4[t].filter((n) => blob.includes(n)).length)
        const top = Math.max(...scored)
        const next = pick(z, edge.filter((_, i) => scored[i] >= Math.min(top, 2)))
        z.ground[next] = terrain
        blob.push(next)
      }
    }
  }
  for (const [terrain, count] of b.scatter) for (let c = 0; c < count; c++) {
    const free = open()
    if (free.length) z.ground[pick(z, free)] = terrain
  }
  for (const t of entry) z.over[t] = 1
  z.plots.push(biome)
}

export function newZoo(seed: number): Zoo {
  const z: Zoo = {
    v: 2, seed, rng: seed | 0, nextId: 1, name: '', season: 1, day: 1, phase: 'build', coins: BAL.startCoins,
    plots: [], offer: [], ground: Array(CELLS).fill(-1), over: Array(CELLS).fill(0), owner: Array(CELLS).fill(0),
    exhibits: [], research: [], births: 0, usedNames: [], seen: [], secrets: [],
    score: { care: 0, family: 0, crowd: 0 }, results: [], wish: null, wishesDone: 0, lastGuests: 0,
  }
  addPlot(z, 'home')
  z.name = `${pick(z, ZOO_WORDS)} ${pick(z, ZOO_PLACES)}`
  setWish(z)
  return z
}

/* ---------- queries used by the UI ---------- */
export const available = (z: Zoo, s: Species) => (s.biome === 'secret' ? z.secrets.includes(s.id) : z.plots.includes(s.biome))
export const priceOf = (z: Zoo, speciesId: string) => Math.round(SPECIES_BY_ID[speciesId].cost * BAL.priceByPlots[z.plots.length - 1])
export const refund = (cost: number) => Math.floor(cost / 2)
export const sendPrice = (z: Zoo, speciesId: string) => refund(SPECIES_BY_ID[speciesId].cost) * (z.research.includes('partners') ? 2 : 1)
export const demolishRefund = (e: Exhibit) => refund(e.tiles.length * BAL.tileCost + (e.species ? SPECIES_BY_ID[e.species].cost * e.animals.length : 0))
export const buildingUnlocked = (z: Zoo, id: string) => z.research.includes(id)
export const researchOpen = (z: Zoo) => z.season > 1 || z.day >= BAL.researchFromDay || z.research.length > 0
export const totalScore = (s: Score) => s.care + s.family + Math.floor(s.crowd / BAL.score.guestsPerPoint)
export const crowdPoints = (s: Score) => Math.floor(s.crowd / BAL.score.guestsPerPoint)
export const starTargets = (season: number) => BAL.starSteps.map((m) => Math.round(BAL.target[Math.min(season, 6) - 1] * m))
export const starsFor = (season: number, total: number) => starTargets(season).filter((t) => total >= t).length
export function canResearch(z: Zoo, id: string): 'owned' | 'ready' | 'locked' {
  if (z.research.includes(id)) return 'owned'
  const { from } = RESEARCH_BY_ID[id]
  return !from || z.research.includes(from) ? 'ready' : 'locked'
}

/** Checks a drawn exhibit outline. Returns a reason if it cannot be fenced. */
export function fenceProblem(z: Zoo, tiles: number[], ex: number | null): string | null {
  const set = new Set(tiles)
  if (set.size > BAL.maxFence) return `Up to ${BAL.maxFence} tiles`
  for (const t of set) {
    if (z.ground[t] < 0) return 'Outside the zoo'
    if (z.over[t]) return 'Something is in the way'
    if (z.owner[t] && z.owner[t] !== ex) return 'Another exhibit is there'
  }
  if (set.size < BAL.minFence) return `At least ${BAL.minFence} tiles`
  if (!connected([...set])) return 'Tiles must connect'
  return null
}

/* ---------- wishes ---------- */
function setWish(z: Zoo) {
  const next = TUTORIAL[z.wishesDone]
  if (next) { z.wish = { id: next[0], n: next[1], reward: next[2] }; return }
  const d = compute(z)
  const last = z.wish?.id
  const now = (id: string) => WISHES[id].progress(z, d)
  const max = z.plots.reduce((n, p) => n + Object.values(SPECIES_BY_ID).filter((s) => s.biome === p).length, 0)
  const options: [string, number][] = [
    ['green', now('green') + 1],
    ['guests', Math.ceil((now('guests') * 1.25 + 5) / 5) * 5],
    ['animals', now('animals') + 4],
    ['baby', Math.max(1, now('baby') + 1)],
    ['star', Math.ceil(now('star') * 1.2) + 2],
  ]
  if (now('species') < max) options.push(['species', now('species') + 1])
  const [id, n] = pick(z, options.filter((o) => o[0] !== last))
  z.wish = { id, n, reward: Math.max(10, Math.round((d.income * 0.5) / 5) * 5) }
}

function checkWish(z: Zoo, ev: Event[]) {
  for (let i = 0; i < 4 && z.wish; i++) {
    if (WISHES[z.wish.id].progress(z, compute(z)) < z.wish.n) return
    z.coins += z.wish.reward
    ev.push({ type: 'wish', wish: z.wish })
    z.wishesDone++
    setWish(z)
  }
}

/* ---------- actions ---------- */
class Refused extends Error {}
const refuse = (why: string): never => { throw new Refused(why) }

function pay(z: Zoo, cost: number, ev: Event[], where: { tile?: number; ex?: number } = {}) {
  if (cost > z.coins) refuse('Not enough coins')
  z.coins -= cost
  if (cost) ev.push({ type: 'coins', amount: -cost, ...where })
}
function gain(z: Zoo, amount: number, ev: Event[], where: { tile?: number; ex?: number } = {}) {
  z.coins += amount
  if (amount) ev.push({ type: 'coins', amount, ...where })
}
const exhibit = (z: Zoo, id: number): Exhibit => z.exhibits.find((e) => e.id === id) ?? refuse('No exhibit there')

function discover(z: Zoo, speciesId: string, ev: Event[]) {
  if (z.seen.includes(speciesId)) return
  z.seen.push(speciesId)
  z.score.family += BAL.score.species
  ev.push({ type: 'discover', species: speciesId })
}

/** Changes `z` in place. Bots use this directly for speed. */
export function applyTo(z: Zoo, a: Action): Event[] {
  const ev: Event[] = []
  const building = z.phase === 'build' || z.phase === 'sandbox'
  const freeNow = ['renameAnimal', 'renameZoo', 'choosePlot', 'finishFinale']
  if (!building && !freeNow.includes(a.type)) refuse('The season is over')

  switch (a.type) {
    case 'fence': {
      const tiles = [...new Set(a.tiles)]
      const problem = fenceProblem(z, tiles, a.ex)
      if (problem) refuse(problem)
      if (a.ex === null) {
        pay(z, tiles.length * BAL.tileCost, ev, { tile: tiles[0] })
        const e: Exhibit = { id: z.nextId++, species: null, tiles, animals: [], nest: 0, greenDays: 0 }
        z.exhibits.push(e)
        for (const t of tiles) z.owner[t] = e.id
        ev.push({ type: 'fenced', ex: e.id })
      } else {
        const e = exhibit(z, a.ex)
        const added = tiles.filter((t) => z.owner[t] !== e.id)
        pay(z, added.length * BAL.tileCost, ev, { ex: e.id })
        for (const t of e.tiles) z.owner[t] = 0
        for (const t of tiles) z.owner[t] = e.id
        e.tiles = tiles
        ev.push({ type: 'fenced', ex: e.id })
      }
      break
    }
    case 'demolish': {
      const e = exhibit(z, a.ex)
      gain(z, demolishRefund(e), ev, { tile: e.tiles[0] })
      for (const t of e.tiles) z.owner[t] = 0
      z.exhibits = z.exhibits.filter((x) => x !== e)
      break
    }
    case 'adopt': {
      const e = exhibit(z, a.ex)
      const s = SPECIES_BY_ID[a.species]
      if (!s || !available(z, s)) refuse('Not discovered yet')
      if (e.species && e.animals.length && e.species !== a.species) refuse('One species per exhibit')
      if ((e.animals.length + 1) * s.space - spaceDiscount(z) > e.tiles.length) refuse('Needs a bigger exhibit')
      pay(z, priceOf(z, s.id), ev, { ex: e.id })
      e.species = a.species
      e.animals.push({ id: z.nextId++, name: nextName(z), baby: 0 })
      discover(z, a.species, ev)
      break
    }
    case 'send': {
      const e = exhibit(z, a.ex)
      const i = e.animals.findIndex((x) => x.id === a.animal)
      if (i < 0) refuse('No animal there')
      e.animals.splice(i, 1)
      gain(z, sendPrice(z, e.species!), ev, { ex: e.id })
      if (!e.animals.length) { e.species = null; e.nest = 0; e.greenDays = 0 }
      break
    }
    case 'paint': {
      const tiles = [...new Set(a.tiles)].filter((t) => z.owner[t] && z.ground[t] !== a.terrain)
      if (!tiles.length) refuse('Nothing to paint')
      pay(z, z.research.includes('greenthumb') ? 0 : tiles.length * BAL.tileCost, ev, { tile: tiles[tiles.length - 1] })
      for (const t of tiles) z.ground[t] = a.terrain
      ev.push({ type: 'painted', tiles })
      break
    }
    case 'path': {
      const tiles = [...new Set(a.tiles)].filter((t) => z.ground[t] >= 0 && !z.owner[t] && !z.over[t])
      if (!tiles.length) refuse('Paths go on open land')
      pay(z, tiles.length * BAL.tileCost, ev, { tile: tiles[tiles.length - 1] })
      for (const t of tiles) z.over[t] = 1
      break
    }
    case 'erase': {
      const tiles = [...new Set(a.tiles)].filter((t) => z.over[t] && !GATES.includes(t))
      if (!tiles.length) refuse('Nothing to erase')
      let back = 0
      for (const t of tiles) {
        const kind = CODE_BUILDING[z.over[t]]
        if (kind) back += refund(BAL.buildingCost[kind])
        z.over[t] = 0
      }
      gain(z, back, ev, { tile: tiles[0] })
      break
    }
    case 'build': {
      if (!z.research.includes(a.kind)) refuse('Research it first')
      if (z.ground[a.tile] < 0 || z.owner[a.tile] || z.over[a.tile]) refuse('Pick an open tile')
      if (!N4[a.tile].some((n) => z.over[n] === 1)) refuse('Must touch a path')
      pay(z, BAL.buildingCost[a.kind], ev, { tile: a.tile })
      z.over[a.tile] = BUILDING_CODE[a.kind]
      break
    }
    case 'research': {
      if (!researchOpen(z)) refuse(`Opens on day ${BAL.researchFromDay}`)
      const n = RESEARCH_BY_ID[a.id] ?? refuse('No such research'), can = canResearch(z, n.id)
      if (can === 'owned') refuse('Already yours')
      if (can === 'locked') refuse(`Research ${RESEARCH_BY_ID[n.from!].name} first`)
      pay(z, n.cost, ev)
      z.research.push(a.id)
      break
    }
    case 'renameAnimal': {
      const x = exhibit(z, a.ex).animals.find((n) => n.id === a.animal) ?? refuse('No animal there')
      ;(x as Animal).name = a.name.trim().slice(0, 14) || (x as Animal).name
      return ev
    }
    case 'renameZoo': z.name = a.name.trim().slice(0, 24) || z.name; return ev
    case 'openGates': openGates(z, ev); break
    case 'choosePlot': {
      if (z.phase !== 'seasonEnd' || !z.offer.includes(a.biome)) refuse('Not on offer')
      addPlot(z, a.biome as Exclude<BiomeId, 'secret'>)
      z.offer = []
      z.season++
      z.day = 1
      z.score = { care: 0, family: 0, crowd: 0 }
      z.phase = 'build'
      ev.push({ type: 'plot', biome: a.biome })
      return ev
    }
    case 'finishFinale':
      if (z.phase !== 'finale') refuse('Not yet')
      z.phase = 'sandbox'
      return ev
  }
  if (z.phase === 'build' || z.phase === 'sandbox') checkWish(z, ev)
  return ev
}

function openGates(z: Zoo, ev: Event[]) {
  const d = compute(z)
  const before = { ...z.score }
  for (const i of d.list) if (i.guests) ev.push({ type: 'guests', ex: i.id, amount: i.guests })
  for (const s of d.snacks) if (s.coins) ev.push({ type: 'snack', tile: s.tile, amount: s.coins })
  z.coins += d.income
  z.lastGuests = d.guests
  z.score.crowd += d.guests
  z.score.care += d.list.filter((i) => i.face === 'green').length * BAL.score.care

  for (const e of z.exhibits) {
    const i = d.byId[e.id]
    e.greenDays = i.face === 'green' ? e.greenDays + 1 : 0
    for (const a of e.animals) if (a.baby && --a.baby === 0) ev.push({ type: 'grown', ex: e.id, name: a.name })
    if (i.face !== 'green') { e.nest = 0; continue }
    if (!i.canBreed) continue
    if (++e.nest < i.nestDays) continue
    e.nest = 0
    z.births++
    const s = SPECIES_BY_ID[e.species!]
    const roomForTwo = (e.animals.length + 2) * s.space - spaceDiscount(z) <= e.tiles.length
    const count = z.research.includes('twins') && z.births % 3 === 0 && roomForTwo ? 2 : 1
    const names: string[] = []
    for (let n = 0; n < count; n++) {
      const name = nextName(z)
      names.push(name)
      e.animals.push({ id: z.nextId++, name, baby: BAL.growDays })
    }
    z.score.family += BAL.score.baby * count
    if (z.research.includes('gifts')) gain(z, BAL.babyGift * count, ev, { ex: e.id })
    ev.push({ type: 'birth', ex: e.id, names, species: e.species! })
  }

  const greenLong = z.exhibits.length >= 5 && z.exhibits.every((e) => e.greenDays >= 3)
  const kinds = new Set(z.exhibits.filter((e) => e.animals.length).map((e) => e.species)).size
  if (greenLong && !z.secrets.includes('unicorn')) { z.secrets.push('unicorn'); ev.push({ type: 'secret', species: 'unicorn' }) }
  if (kinds >= 12 && !z.secrets.includes('triceratops')) { z.secrets.push('triceratops'); ev.push({ type: 'secret', species: 'triceratops' }) }

  ev.push({
    type: 'score', care: z.score.care - before.care, family: z.score.family - before.family,
    crowd: crowdPoints(z.score) - crowdPoints(before),
  })
  ev.push({ type: 'dayEnd', guests: d.guests, income: d.income })

  if (z.phase === 'sandbox') { z.day++; return }
  if (z.day < BAL.daysPerSeason) { z.day++; return }
  const total = totalScore(z.score)
  const result = { season: z.season, score: { ...z.score }, total, stars: starsFor(z.season, total) }
  z.results.push(result)
  ev.push({ type: 'seasonEnd', result })
  if (z.season >= BAL.seasons) { z.phase = 'finale'; return }
  z.phase = 'seasonEnd'
  const left = CHOICE_BIOMES.filter((b) => !z.plots.includes(b))
  const a = pick(z, left)
  z.offer = [a, pick(z, left.filter((b) => b !== a))]
}

export function reduce(state: Zoo, action: Action): Result {
  const z = structuredClone(state)
  try {
    return { ok: true, events: applyTo(z, action), state: z }
  } catch (e) {
    if (e instanceof Refused) return { ok: false, why: e.message }
    throw e
  }
}
