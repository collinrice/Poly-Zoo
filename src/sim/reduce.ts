import { BAL } from '../data/balance.ts'
import { BIOMES, CHOICE_BIOMES } from '../data/biomes.ts'
import { NAMES, ZOO_PLACES, ZOO_WORDS } from '../data/names.ts'
import { GROUP, INVITES, type InviteDef } from '../data/invites.ts'
import { RESEARCH_BY_ID } from '../data/research.ts'
import { HABITAT_BY_ID } from '../data/habitats.ts'
import { friendsOf } from '../data/friends.ts'
import { PHOTO_BY_ID } from '../data/photos.ts'
import { POSTERS, type PosterId } from '../data/posters.ts'
import { TOY_BY_ID, type ToyId } from '../data/toys.ts'
import { SPECIES, SPECIES_BY_ID, type BiomeId, type Species } from '../data/species.ts'
import { TRAIT_IDS, traitFor } from '../data/traits.ts'
import { TUTORIAL, WISHES } from '../data/wishes.ts'
import { compute, everyone, familiesOf, hasNest, hasRoom, kindsOf, landOf, maxFence, mover, plazasWanted, sharedSpace, sleeps, tilesFor, welcomes, type FamilyInfo } from './derive.ts'
import { CELLS, GATE, N4, PLOT, SLOTS, START, at, connected, inGrid, slotTiles, xOf, yOf } from './grid.ts'
import { roadInto } from './plan.ts'
import type { Action, Animal, Event, Exhibit, Family, Invite, Kid, Score, Terrain, Zoo } from './types.ts'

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
  // New land comes with a free road from the paths that are already there.
  const entry = slot ? roadInto(z, slot) : START
  const own = new Set(tiles)
  const keep = new Set(entry.flatMap((t) => [t, ...N4[t]]))
  // The first plot always has a clearing near the gate for the first exhibit.
  if (!slot) {
    const [px, py] = SLOTS[0], x = px * PLOT + (rand(z) < 0.5 ? 0 : 7)
    for (const t of tiles) if (xOf(t) >= x && xOf(t) < x + 5 && yOf(t) >= py * PLOT + 3 && yOf(t) < py * PLOT + 8) keep.add(t)
  }
  for (const t of tiles) z.ground[t] = b.base
  const open = () => tiles.filter((t) => z.ground[t] === b.base && !keep.has(t))
  for (const [terrain, size, count] of b.blobs) {
    for (let c = 0; c < count; c++) {
      // The first lagoon begins up at the back, where it always has room to grow.
      const start = open().filter((t) => slot || yOf(t) < SLOTS[0][1] * PLOT + 5)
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
    v: 7, seed, rng: seed | 0, nextId: 1, name: '', season: 1, day: 1, phase: 'build', coins: BAL.startCoins,
    plots: [], offer: [], ground: Array(CELLS).fill(-1), over: Array(CELLS).fill(0), owner: Array(CELLS).fill(0),
    exhibits: [], research: [], births: 0, usedNames: [], seen: [], secrets: [], nests: [], pals: [], unanswered: 0, mailed: false, lanterns: false,
    score: { care: 0, family: 0, crowd: 0 }, results: [], wish: null, wishesDone: 0, lastGuests: 0,
    morning: null, today: null, rainbow: 0, quiet: BAL.cardChance.length, dealt: [],
    poster: null, posters: null, pastPosters: [], photos: [],
  }
  addPlot(z, 'home')
  z.name = `${pick(z, ZOO_WORDS)} ${pick(z, ZOO_PLACES)}`
  setWish(z)
  return z
}

/* ---------- queries used by the UI ---------- */
export const available = (z: Zoo, s: Species) => (s.biome === 'secret' ? z.secrets.includes(s.id) : z.plots.includes(s.biome) || z.pals.includes(s.id))
/** Price of one animal for an exhibit. Prices grow with the zoo, and with every other home the species already has. */
export const priceOf = (z: Zoo, speciesId: string, ex: number | null) => {
  const homes = z.exhibits.filter((e) => (e.species === speciesId || e.friend?.species === speciesId) && e.id !== ex).length
  const full = Math.round(SPECIES_BY_ID[speciesId].cost * BAL.priceByPlots[z.plots.length - 1] * (1 + homes * BAL.sameAgain))
  return z.today?.reward === 'sale' ? Math.ceil(full / 2) : full
}
/** Chance that a baby comes on this day of waiting. */
export const babyChance = (nest: boolean, day: number) => { const c = nest ? BAL.nestChance : BAL.babyChance; return c[Math.min(day - 1, c.length - 1)] }
/** Animals that only a letter can bring: kinds from lands you do not have. */
export const faraway = (z: Zoo) => SPECIES.filter((s) => s.biome !== 'secret' && !available(z, s))
/** What a lantern night costs, and how many more guests it brings before any luck. */
export const lanternCost = (guests: number) => Math.max(20, Math.ceil((guests * BAL.lantern.price) / 5) * 5)
export const lanternGuests = (guests: number) => Math.round(guests * BAL.lantern.extra)
export const refund = (cost: number) => Math.floor(cost / 2)
export const sendPrice = (speciesId: string) => refund(SPECIES_BY_ID[speciesId].cost)
/** Points for each baby, which one of the posters doubles. */
export const babyPoints = (z: Pick<Zoo, 'poster'>) => BAL.score.baby * (z.poster === 'baby' ? 2 : 1)
/** Price of a toy for a home. The one that is there already is traded in for half of what it was worth. */
export const toyCost = (z: Zoo, e: Exhibit, id: ToyId) => Math.round(TOY_BY_ID[id].cost * BAL.priceByPlots[z.plots.length - 1]) - (e.toy ? refund(TOY_BY_ID[e.toy].cost) : 0)
/** What a magazine pays for the first picture of a moment. */
export const photoPay = (guests: number) => Math.max(BAL.photo.min, Math.round((guests * BAL.photo.coins) / 5) * 5)
/** Half of what a home cost. */
export const demolishRefund = (e: Exhibit) => refund(e.tiles.length * BAL.tileCost + (e.toy ? TOY_BY_ID[e.toy].cost : 0) + familiesOf(e).reduce((n, f) => n + SPECIES_BY_ID[f.species].cost * f.animals.length, 0))
/** Guests a new herd of friends would add to a home once both are happy. */
export const bondGain = (species: string, herd = SPECIES_BY_ID[species].herd) => SPECIES_BY_ID[species].draw + (herd - 1) * SPECIES_BY_ID[species].extra + BAL.bond
/** Friends of whoever lives in a home who could move in, whether or not it suits them yet. */
export const suitors = (z: Zoo, e: Exhibit) => (e.species && !e.friend ? friendsOf(e.species).filter((id) => available(z, SPECIES_BY_ID[id])) : [])
/** What keeps a kind of animal from moving in with whoever lives here, if anything does. */
export function joinProblem(z: Zoo, e: Exhibit, species: string): string | null {
  if (!welcomes(e, species)) return e.friend ? 'Two kinds is a full home' : 'They would not get along'
  if (!z.research.includes('share')) return 'Research Shared Homes first'
  if (e.tiles.length < sharedSpace(e.species!, species)) return 'Needs a bigger exhibit'
  return compute(z).byId[e.id].face === 'green' ? null : 'Only happy homes welcome friends'
}
/** Fencing costs a coin for every tile gained. Moving a home is free. */
export const fenceCost = (z: Zoo, tiles: number, ex: number | null) => Math.max(0, tiles - (z.exhibits.find((e) => e.id === ex)?.tiles.length ?? 0)) * BAL.tileCost
export const researchOpen = (z: Zoo) => z.season > 1 || z.day >= BAL.researchFromDay || z.research.length > 0
export const totalScore = (s: Score) => s.care + s.family + Math.floor(s.crowd / BAL.score.guestsPerPoint)
export const crowdPoints = (s: Score) => Math.floor(s.crowd / BAL.score.guestsPerPoint)
export const starTargets = (season: number) => BAL.stars[Math.min(season, BAL.seasons) - 1]
export const starsFor = (season: number, total: number) => starTargets(season).filter((t) => total >= t).length
/** Habitats cost more with each one you know, in whatever order you learn them. */
export const researchCost = (z: Zoo, id: string) => (id in HABITAT_BY_ID ? BAL.habitatCost[Math.min(Math.max(id === 'reeds' ? 0 : 1, z.research.filter((r) => r in HABITAT_BY_ID).length), BAL.habitatCost.length - 1)] : RESEARCH_BY_ID[id].cost)
export function canResearch(z: Zoo, id: string): 'owned' | 'ready' | 'locked' {
  if (z.research.includes(id)) return 'owned'
  const { from } = RESEARCH_BY_ID[id]
  return !from || z.research.includes(from) ? 'ready' : 'locked'
}

/** Whether an upgrade can be bought right now. */
export const canLearn = (z: Zoo, id: string) => id in RESEARCH_BY_ID && researchOpen(z) && canResearch(z, id) === 'ready' && researchCost(z, id) <= z.coins

/** Checks a drawn exhibit outline. Returns a reason if it cannot be fenced. */
export function fenceProblem(z: Zoo, tiles: number[], ex: number | null): string | null {
  const set = new Set(tiles)
  if (set.size > maxFence(z)) return `Up to ${maxFence(z)} tiles`
  for (const t of set) {
    if (z.ground[t] < 0) return 'Outside the zoo'
    // Paths can only run through a home as a glass tunnel.
    if (z.over[t] && z.owner[t] !== ex && !(z.research.includes('tunnel') && t !== GATE)) return 'A path is in the way'
    if (z.owner[t] && z.owner[t] !== ex) return 'Another exhibit is there'
  }
  if (set.size < BAL.minFence) return `At least ${BAL.minFence} tiles`
  if (!connected([...set])) return 'Tiles must connect'
  const e = z.exhibits.find((x) => x.id === ex)
  // Crowded homes from before may stay as small as they are, but not shrink further.
  if (e?.friend && set.size < Math.min(e.tiles.length, sharedSpace(e.species!, e.friend.species!))) return `Two families need ${sharedSpace(e.species!, e.friend.species!)} tiles`
  const big = e && familiesOf(e).sort((a, b) => tilesFor(b) - tilesFor(a))[0]
  if (e && big && set.size < Math.min(e.tiles.length, tilesFor(big))) return `${big.animals.length} ${SPECIES_BY_ID[big.species].plural} need ${tilesFor(big)} tiles`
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
  for (const id of ['share', 'toys', 'great']) if (z.research.includes(id)) options.push([id, now(id) + 1])
  const [id, n] = pick(z, options.filter((o) => o[0] !== last))
  z.wish = { id, n, reward: Math.max(10, Math.round((d.guests * 0.6) / 5) * 5) }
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
  const freeNow = ['renameAnimal', 'renameZoo', 'choosePlot', 'finishFinale', 'photo']
  if (!building && !freeNow.includes(a.type)) refuse('The season is over')

  switch (a.type) {
    case 'fence': {
      const tiles = [...new Set(a.tiles)]
      const problem = fenceProblem(z, tiles, a.ex)
      if (problem) refuse(problem)
      if (a.ex === null) {
        pay(z, fenceCost(z, tiles.length, null), ev, { tile: tiles[0] })
        const e: Exhibit = { id: z.nextId++, species: null, tiles, animals: [], nest: 0, greenDays: 0 }
        z.exhibits.push(e)
        for (const t of tiles) z.owner[t] = e.id
        ev.push({ type: 'fenced', ex: e.id })
      } else {
        const e = exhibit(z, a.ex)
        pay(z, fenceCost(z, tiles.length, e.id), ev, { ex: e.id })
        const [dx, dy] = a.shift ?? [0, 0]
        if (dx || dy) {
          // The ground is carried along. What was left behind stays as it is.
          const carried: [number, number][] = e.tiles.filter((t) => inGrid(xOf(t) + dx, yOf(t) + dy)).map((t) => [at(xOf(t) + dx, yOf(t) + dy), z.ground[t]])
          const now = new Set(tiles)
          for (const [t, ground] of carried) if (now.has(t)) z.ground[t] = ground as Terrain
        }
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
      if (z.rainbow === e.id) z.rainbow = 0
      break
    }
    case 'adopt': {
      const e = exhibit(z, a.ex)
      const s = SPECIES_BY_ID[a.species]
      if (!s || !available(z, s)) refuse('Not discovered yet')
      const f = settle(z, e, a.species)
      if (tilesFor(f, 1) > e.tiles.length) refuse('Needs a bigger exhibit')
      pay(z, priceOf(z, s.id, e.id), ev, { ex: e.id })
      f.animals.push({ id: z.nextId, name: nextName(z), baby: 0, trait: traitFor(z.seed, z.nextId++, f.animals.map((x) => x.trait)) })
      discover(z, a.species, ev)
      break
    }
    case 'send': {
      const e = exhibit(z, a.ex)
      const f = familiesOf(e).find((k) => k.animals.some((x) => x.id === a.animal)) ?? refuse('No animal there'), kind = f.species
      const [gone] = f.animals.splice(f.animals.findIndex((x) => x.id === a.animal), 1)
      gain(z, sendPrice(kind), ev, { ex: e.id })
      write(z, gone, kind, ev)
      if (e.friend && !e.friend.animals.length) delete e.friend
      if (!e.animals.length) {
        // Friends who stay behind have the home to themselves.
        if (e.friend) { Object.assign(e, e.friend); delete e.friend } else { e.species = null; e.nest = 0; e.greenDays = 0 }
        if (z.rainbow === e.id) z.rainbow = 0
      }
      break
    }
    case 'move': {
      if (!z.research.includes('move')) refuse('Research Moving Day first')
      const from = exhibit(z, a.ex), to = exhibit(z, a.to), { who, family } = mover(from) ?? refuse('Nobody is ready to move out')
      if (to.tiles.length < 2 * SPECIES_BY_ID[family.species].space) refuse('Needs a bigger exhibit')
      const mate: Animal = { id: z.nextId, name: nextName(z), baby: 0, trait: traitFor(z.seed, z.nextId++, [who.trait]) }
      const f = settle(z, to, family.species)
      if (f.animals.length) refuse('Someone lives there already')
      f.animals = [who, mate]
      family.animals = family.animals.filter((x) => x !== who)
      ev.push({ type: 'moved', from: from.id, ex: to.id, names: [who.name, mate.name] })
      break
    }
    case 'nest': {
      if (!z.research.includes('nest')) refuse('Research Nests first')
      const e = exhibit(z, a.ex)
      if (hasNest(z, e.id)) refuse('The nest is here already')
      if (compute(z).byId[e.id].face !== 'green') refuse('Nests go in happy homes')
      z.nests[landOf(e)] = e.id
      break
    }
    case 'lanterns': {
      if (!z.research.includes('lanterns')) refuse('Research Lantern Night first')
      if (z.lanterns) refuse('The lanterns are up already')
      const { guests } = compute(z)
      if (!guests) refuse('No guests would see them yet')
      pay(z, lanternCost(guests), ev)
      z.lanterns = true
      break
    }
    case 'toy': {
      if (!z.research.includes('toys')) refuse('Research Toys first')
      const e = exhibit(z, a.ex)
      if (!TOY_BY_ID[a.toy]) refuse('No such toy')
      if (!e.animals.length) refuse('Nobody lives here yet')
      if (e.toy === a.toy) refuse('They have one already')
      pay(z, Math.max(0, toyCost(z, e, a.toy)), ev, { ex: e.id })
      e.toy = a.toy
      break
    }
    case 'poster': {
      z.poster = z.posters?.[a.pick] ?? refuse('Nothing to choose')
      z.pastPosters.push(z.poster)
      z.posters = null
      return ev
    }
    case 'photo': {
      if (!PHOTO_BY_ID[a.id]) refuse('No such picture')
      if (z.photos.includes(a.id)) return ev
      z.photos.push(a.id)
      gain(z, photoPay(z.lastGuests), ev)
      return ev
    }
    case 'paint': {
      const tiles = [...new Set(a.tiles)].filter((t) => z.ground[t] >= 0 && (z.owner[t] || !z.over[t]) && z.ground[t] !== a.terrain)
      if (!tiles.length) refuse(a.tiles.some((t) => z.over[t] && !z.owner[t]) ? 'Clear the path first' : 'Nothing to change')
      pay(z, tiles.length * BAL.tileCost, ev, { tile: tiles[tiles.length - 1] })
      for (const t of tiles) z.ground[t] = a.terrain
      ev.push({ type: 'painted', tiles })
      break
    }
    case 'path': {
      const tiles = [...new Set(a.tiles)].filter((t) => z.ground[t] >= 0 && !z.over[t] && (!z.owner[t] || z.research.includes('tunnel')))
      if (!tiles.length) refuse('Paths go on open land')
      pay(z, tiles.length * BAL.tileCost, ev, { tile: tiles[tiles.length - 1] })
      for (const t of tiles) z.over[t] = 1
      break
    }
    case 'erase': {
      const tiles = [...new Set(a.tiles)].filter((t) => z.over[t] && t !== GATE)
      if (!tiles.length) refuse('Nothing to erase')
      for (const t of tiles) z.over[t] = 0
      break
    }
    case 'research': {
      if (!researchOpen(z)) refuse(`Opens on day ${BAL.researchFromDay}`)
      const n = RESEARCH_BY_ID[a.id] ?? refuse('No such research'), can = canResearch(z, n.id)
      if (can === 'owned') refuse('Already yours')
      if (can === 'locked') refuse(`Research ${RESEARCH_BY_ID[n.from!].name} first`)
      pay(z, researchCost(z, n.id), ev)
      z.research.push(a.id)
      break
    }
    case 'renameAnimal': {
      const x = everyone(exhibit(z, a.ex)).find((n) => n.id === a.animal) ?? refuse('No animal there')
      ;(x as Animal).name = a.name.trim().slice(0, 14) || (x as Animal).name
      return ev
    }
    case 'renameZoo': z.name = a.name.trim().slice(0, 24) || z.name; return ev
    case 'openGates': openGates(z, ev); break
    case 'choose': {
      const c = z.morning?.[a.card] ?? refuse('Nothing to choose'), e = z.exhibits.find((x) => x.id === c.ex)
      z.morning = null
      ev.push({ type: 'chosen', invite: c })
      if (c.reward === 'coins') gain(z, c.n, ev, { ex: c.ex })
      else if (c.reward === 'rainbow') z.rainbow = c.ex
      else if (c.reward !== 'join') z.today = c
      else {
        const f = e && familiesOf(e).find((k) => k.species === c.species)
        if (!f) break
        f.animals.push({ id: z.nextId++, name: c.names[0], baby: BAL.growDays, trait: c.trait! })
        z.score.family += babyPoints(z)
      }
      break
    }
    case 'choosePlot': {
      if (z.phase !== 'seasonEnd' || !z.offer.includes(a.biome)) refuse('Not on offer')
      addPlot(z, a.biome as Exclude<BiomeId, 'secret'>)
      z.offer = []
      z.season++
      z.day = 1
      z.score = { care: 0, family: 0, crowd: 0 }
      z.phase = 'build'
      z.poster = null
      z.posters = twoPosters(z)
      ev.push({ type: 'plot', biome: a.biome })
      return ev
    }
    case 'finishFinale':
      if (z.phase !== 'finale') refuse('Not yet')
      z.phase = 'sandbox'
      z.poster = null
      return ev
  }
  settleNests(z)
  if (z.phase === 'build' || z.phase === 'sandbox') checkWish(z, ev)
  return ev
}

/** Where newcomers of a kind belong in a home: with their own, in an empty home, or beside friends. */
function settle(z: Zoo, e: Exhibit, species: string): Family {
  const own = familiesOf(e).find((f) => f.species === species)
  if (own) return own
  if (!e.animals.length) { e.species = species; e.nest = e.greenDays = 0; return e }
  const why = joinProblem(z, e, species)
  if (why) refuse(why)
  return (e.friend = { species, animals: [], nest: 0 })
}
/** Two themes for the season ahead: one about animals you can have, and one about something you do, if there is one. */
function twoPosters(z: Zoo): [PosterId, PosterId] {
  const kinds = SPECIES.filter((s) => available(z, s)), makesSense = POSTERS.filter((p) => (p.paint === undefined ? !p.after || z.research.includes(p.after) : kinds.filter((s) => s.needs[p.paint!]).length >= 3))
  const fresh = makesSense.filter((p) => !z.pastPosters.includes(p.id)), from = fresh.length > 1 ? fresh : makesSense
  const doing = from.filter((p) => p.paint === undefined), a = pick(z, doing.length ? doing : from), rest = from.filter((p) => p !== a), living = rest.filter((p) => p.paint !== undefined), b = pick(z, living.length ? living : rest)
  return rand(z) < 0.5 ? [a.id, b.id] : [b.id, a.id]
}
/** Once a day, someone born here who left for another zoo may write home about an animal you have never met. */
function write(z: Zoo, who: Animal, kind: string, ev: Event[]) {
  if (!z.research.includes('pals') || !who.born || who.baby || z.mailed) return
  const far = faraway(z)
  if (!far.length) return
  z.mailed = true
  if (rand(z) >= BAL.letter[Math.min(z.unanswered++, BAL.letter.length - 1)]) return
  const met = pick(z, far)
  z.pals.push(met.id); z.unanswered = 0
  ev.push({ type: 'letter', from: who.name, kind, species: met.id })
}
/** Every land's nest has a home. If it has none, the happy family that draws the most guests gets it. */
function settleNests(z: Zoo) {
  if (!z.research.includes('nest')) return
  const land = new Map(z.exhibits.filter((e) => e.animals.length).map((e) => [e.id, landOf(e)]))
  const free = z.plots.map((_, slot) => slot).filter((slot) => land.get(z.nests[slot] ?? 0) !== slot)
  if (!free.length) return
  const d = compute(z), first = (list: number[]) => list.sort((a, b) => Number(d.byId[b].canBreed) - Number(d.byId[a].canBreed) || d.byId[b].best - d.byId[a].best)[0] ?? 0
  for (const slot of free) z.nests[slot] = first([...land].filter(([id, l]) => l === slot && d.byId[id].face === 'green').map(([id]) => id))
}

/** Two morning cards: often about the traits of animals in the zoo, and always with different kinds of reward. */
function deal(z: Zoo): [Invite, Invite] | null {
  const d = compute(z), options: { def: InviteDef; e: Exhibit; f: Family; star: Animal }[] = []
  const hosts = z.exhibits.filter((e) => d.byId[e.id].face === 'green' && d.byId[e.id].guests)
  for (const def of INVITES) {
    if (z.dealt.includes(def.id)) continue
    const fits = hosts.flatMap((e) => d.byId[e.id].families.flatMap((i, k) => {
      const f = k ? e.friend! : e
      if (def.reward === 'baby' && (i.adults < 2 || i.full)) return []
      if (def.reward === 'join' && !hasRoom(e, f)) return []
      // The next baby in the home is the golden one, so the card names whoever has the home first.
      if (def.reward === 'rainbow' && (k || !i.canBreed || z.rainbow || f.animals.some((a) => a.golden))) return []
      if (def.pals && !e.friend) return []
      return f.animals.filter((a) => (!def.trait || a.trait === def.trait) && (def.reward !== 'baby' || !a.baby)).map((star) => ({ def, e, f, star }))
    }))
    if (fits.length) options.push(pick(z, fits))
  }
  const draw = (list: typeof options) => { let r = rand(z) * list.reduce((n, o) => n + o.def.weight, 0); return list.find((o) => (r -= o.def.weight) < 0) ?? list[list.length - 1] }
  const a = draw(options), other = a ? options.filter((o) => GROUP[o.def.reward] !== GROUP[a.def.reward]) : []
  if (!a || !other.length) return null
  // The second card is about someone else whenever it can be.
  const apart = other.filter((o) => o.e !== a.e), b = draw(apart.length ? apart : other)
  z.dealt = [...z.dealt, a.def.id, b.def.id].slice(-8)
  const card = ({ def, e, f, star }: (typeof options)[0]): Invite => {
    const mates = (def.pals ? (f === e ? e.friend! : e) : f).animals.filter((x) => x !== star && (def.reward !== 'baby' || !x.baby)), c = BAL.card
    const n = def.reward === 'coins' ? Math.max(c.minCoins, Math.round((d.guests * c.coins) / 5) * 5) : def.reward === 'guests' ? Math.max(c.minGuests, Math.round(d.guests * c.guests)) : 0
    const it: Invite = { id: def.id, reward: def.reward, n, ex: e.id, species: f.species!, names: [star.name, mates.length ? pick(z, mates).name : star.name] }
    if (def.reward === 'join') { it.names = [nextName(z), star.name]; it.trait = pick(z, TRAIT_IDS) }
    return it
  }
  return [card(a), card(b)]
}
/** A new day begins, now and then with two cards to choose from. */
function nextDay(z: Zoo) {
  z.day++
  z.mailed = false
  if (z.season === 1 && z.day < BAL.cardsFromDay) return
  if (rand(z) < BAL.cardChance[Math.min(++z.quiet, BAL.cardChance.length - 1)] && (z.morning = deal(z))) z.quiet = 0
}

/** How many of `n` people do something that each does with this chance. */
const some = (z: Zoo, n: number, chance: number) => { let k = 0; for (let i = 0; i < n; i++) if (rand(z) < chance) k++; return k }

/** A night in the life of a family: kids grow up, some see the world, and a baby may come. */
function growUp(z: Zoo, e: Exhibit, f: Family & { species: string }, i: FamilyInfo, today: Invite | null, ev: Event[]) {
  const has = (id: string) => z.research.includes(id), nest = hasNest(z, e.id)
  for (const a of [...f.animals]) if (a.baby && --a.baby === 0) {
    ev.push({ type: 'grown', ex: e.id, name: a.name, species: f.species })
    // The nest is for the little ones. Whoever finds no room sees the world, but a golden animal always stays.
    const leaves = nest && f.animals.filter((x) => !x.baby).length > sleeps(e, f.species) ? [a, ...f.animals].find((x) => !x.baby && x.born && !x.golden) : null
    if (!leaves) continue
    f.animals.splice(f.animals.indexOf(leaves), 1)
    gain(z, sendPrice(f.species), ev, { ex: e.id })
    ev.push({ type: 'left', ex: e.id, name: leaves.name, species: f.species })
    write(z, leaves, f.species, ev)
  }
  // A baby that was promised this morning comes no matter what.
  if (today?.reward !== 'baby' || today.ex !== e.id || today.species !== f.species || i.adults < 2) {
    if (i.face !== 'green') { f.nest = 0; return }
    if (!i.canBreed) return
    if (rand(z) >= babyChance(nest, ++f.nest)) return
  }
  f.nest = 0
  const kids: Kid[] = [], parents = f.animals.filter((a) => !a.baby)
  const gold = (nest && has('golden') ? BAL.goldenNest : BAL.golden) + (parents.some((a) => a.golden) ? BAL.goldenParent : 0)
  for (let n = nest && has('twins') && rand(z) < BAL.twins ? 2 : 1; n > 0; n--) {
    const parent = pick(z, parents), after = rand(z) < BAL.takesAfter, trait = after ? parent.trait : pick(z, TRAIT_IDS), rainbow = z.rainbow === e.id && f === e
    const golden = rand(z) < gold || rainbow, name = nextName(z)
    if (rainbow) z.rainbow = 0
    kids.push({ name, trait, golden, after: after ? parent.name : null })
    f.animals.push({ id: z.nextId++, name, baby: BAL.growDays, trait, born: true, ...(golden && { golden: true as const }) })
  }
  z.births++
  z.score.family += babyPoints(z) * kids.length
  ev.push({ type: 'birth', ex: e.id, kids, species: f.species })
}

function openGates(z: Zoo, ev: Event[]) {
  const d = compute(z)
  const before = { ...z.score }, today = z.today
  z.morning = z.today = null
  let guests = d.guests
  for (const i of d.list) if (i.guests) ev.push({ type: 'guests', ex: i.id, amount: i.guests })
  if (z.lanterns && guests) {
    const n = lanternGuests(guests), bus = rand(z) < BAL.lantern.bus
    ev.push({ type: 'luck', kind: 'lanterns', amount: n })
    if (bus) ev.push({ type: 'luck', kind: 'bus', amount: n })
    guests += bus ? n * 2 : n
  }
  const lit = z.lanterns && z.poster === 'lights'
  z.lanterns = false
  z.posters = null
  if (today?.reward === 'guests' && guests) { guests += today.n; ev.push({ type: 'luck', kind: 'visit', amount: today.n, ex: today.ex }) }
  // Each plaza feeds its share of the crowd, for as long as there are guests to go around.
  let income = guests
  for (const [i, tile] of d.plazas.slice(0, plazasWanted(guests)).entries()) {
    const amount = some(z, Math.max(0, Math.min(BAL.plaza.serves, guests - i * BAL.plaza.serves)), BAL.plaza.snack)
    if (amount) ev.push({ type: 'luck', kind: 'snack', amount, tile })
    income += amount
  }
  z.coins += income
  z.lastGuests = d.guests
  z.score.crowd += guests * (lit ? 2 : 1)
  z.score.care += d.list.reduce((n, i) => n + i.points, 0)

  for (const e of z.exhibits) {
    e.greenDays = d.byId[e.id].face === 'green' ? e.greenDays + 1 : 0
    for (const [k, f] of familiesOf(e).entries()) growUp(z, e, f, d.byId[e.id].families[k], today, ev)
  }

  const greenLong = z.exhibits.length >= 5 && z.exhibits.every((e) => e.greenDays >= 3)
  const kinds = new Set(z.exhibits.flatMap(kindsOf)).size
  if (greenLong && !z.secrets.includes('unicorn')) { z.secrets.push('unicorn'); ev.push({ type: 'secret', species: 'unicorn' }) }
  if (kinds >= 12 && !z.secrets.includes('triceratops')) { z.secrets.push('triceratops'); ev.push({ type: 'secret', species: 'triceratops' }) }

  ev.push({
    type: 'score', care: z.score.care - before.care, family: z.score.family - before.family,
    crowd: crowdPoints(z.score) - crowdPoints(before),
  })
  ev.push({ type: 'dayEnd', guests, income })

  if (z.phase === 'sandbox' || z.day < BAL.daysPerSeason) return nextDay(z)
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
