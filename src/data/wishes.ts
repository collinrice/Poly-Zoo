import type { Zoo } from '../sim/types.ts'
import { everyone, familiesOf, kindsOf, type Derived } from '../sim/derive.ts'
import { SPECIES_BY_ID } from './species.ts'

export interface WishDef {
  id: string
  icon: string
  text: (n: number) => string
  progress: (z: Zoo, d: Derived) => number
}

const all = (z: Zoo) => z.exhibits.flatMap(everyone)
const adults = (z: Zoo) => all(z).length
const speciesCount = (z: Zoo) => new Set(z.exhibits.flatMap(kindsOf)).size
const babies = (z: Zoo) => all(z).filter((a) => a.baby > 0).length
const greens = (_: Zoo, d: Derived) => d.list.filter((e) => e.face === 'green').length

export const WISHES: Record<string, WishDef> = {
  fence: { id: 'fence', icon: 'fence', text: () => 'Build an exhibit', progress: (z) => Math.max(0, ...z.exhibits.map((e) => e.tiles.length)) },
  adopt: { id: 'adopt', icon: 'paw', text: (n) => `Welcome ${n} animals to an exhibit`, progress: (z) => Math.max(0, ...z.exhibits.map((e) => everyone(e).length)) },
  green: { id: 'green', icon: 'faceGreen', text: (n) => (n === 1 ? 'Give them the ground they love for a green face' : `Have ${n} green exhibits`), progress: greens },
  seen: { id: 'seen', icon: 'path', text: () => 'Lead a path from the gate past an exhibit', progress: (_, d) => Math.max(0, ...d.list.filter((e) => e.adults).map((e) => e.spots)) },
  open: { id: 'open', icon: 'gate', text: () => 'Open the gates and welcome your guests', progress: (z) => (z.day > 1 || z.season > 1 ? 1 : 0) },
  dolphin: { id: 'dolphin', icon: 'heart', text: () => 'Bring home 2 dolphins', progress: (z) => z.exhibits.flatMap(familiesOf).filter((f) => f.species === 'dolphin').reduce((n, f) => n + f.animals.length, 0) },
  baby: { id: 'baby', icon: 'baby', text: (n) => (n === 1 ? 'Let visitors meet a baby' : `Have ${n} babies at once`), progress: babies },
  species: { id: 'species', icon: 'album', text: (n) => `Show visitors ${n} species`, progress: speciesCount },
  guests: { id: 'guests', icon: 'guest', text: (n) => `Draw ${n} guests in one day`, progress: (_, d) => d.guests },
  animals: { id: 'animals', icon: 'paw', text: (n) => `Care for ${n} animals`, progress: adults },
  share: { id: 'share', icon: 'friends', text: (n) => (n === 1 ? 'See two kinds share a home' : `Have ${n} shared homes`), progress: (z) => z.exhibits.filter((e) => e.friend).length },
  toys: { id: 'toys', icon: 'toy', text: (n) => (n === 1 ? 'See animals play with a toy' : `Have ${n} homes with a toy`), progress: (z) => z.exhibits.filter((e) => e.toy && e.animals.length).length },
  great: { id: 'great', icon: 'statue', text: (n) => (n === 1 ? 'See a great herd' : `Have ${n} great herds`), progress: (_, d) => d.list.reduce((n, i) => n + i.families.filter((f) => f.great).length, 0) },
  star: { id: 'star', icon: 'star', text: (n) => `Fill one exhibit with ${n} guests`, progress: (_, d) => Math.max(0, ...d.list.map((e) => e.guests)) },
}

/** The first wishes teach the game, in order. */
export const TUTORIAL: [string, number, number][] = [
  ['fence', 9, 5],
  ['adopt', 2, 5],
  ['green', 1, 5],
  ['seen', 2, 5],
  ['open', 1, 5],
  ['species', 2, 10],
  ['dolphin', 2, 15],
  ['baby', 1, 10],
]

export const speciesName = (id: string) => SPECIES_BY_ID[id].name
