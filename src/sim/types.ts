import type { BiomeId } from '../data/species.ts'
import type { Reward } from '../data/invites.ts'
import type { TraitId } from '../data/traits.ts'
import type { PhotoId } from '../data/photos.ts'
import type { PosterId } from '../data/posters.ts'
import type { ToyId } from '../data/toys.ts'

/** 0 grass, 1 sand, 2 snow, 3 water, 4 tree, 5 rock */
export type Terrain = 0 | 1 | 2 | 3 | 4 | 5
export const TERRAINS: Terrain[] = [0, 1, 2, 3, 4, 5]
export const TERRAIN_NAMES = ['grass', 'sand', 'snow', 'water', 'tree', 'rock'] as const

export interface Animal {
  id: number
  name: string
  /** Days until grown. 0 means adult. */
  baby: number
  trait: TraitId
  /** A rare golden coat. */
  golden?: true
  /** Born in this zoo. */
  born?: true
}

/** One morning card, dealt for a certain exhibit and animal. */
export interface Invite {
  /** Entry in INVITES. */
  id: string
  reward: Reward
  /** Coins or guests. */
  n: number
  ex: number
  species: string
  /** The star of the card, and a housemate. */
  names: [string, string]
  /** Who moves in, for a card that brings a baby. */
  trait?: TraitId
}

export interface Kid { name: string; trait: TraitId; golden: boolean; /** The parent this baby takes after. */ after: string | null }

/** Animals of one kind that live together. */
export interface Family {
  species: string | null
  animals: Animal[]
  /** Days since the family settled in or last had a baby. */
  nest: number
}
/** A home is a family with land around it. */
export interface Exhibit extends Family {
  id: number
  tiles: number[]
  greenDays: number
  /** A second kind that shares the home. */
  friend?: Family
  toy?: ToyId
}

export interface Wish { id: string; n: number; reward: number }

export interface Score { care: number; family: number; crowd: number }

export type Phase = 'build' | 'seasonEnd' | 'finale' | 'sandbox'

export interface SeasonResult { season: number; score: Score; total: number; stars: number }

export interface Zoo {
  /** Save format. Zoos from before habitats and bigger land, up to 5, cannot be opened. */
  v: 7
  seed: number
  rng: number
  nextId: number
  name: string
  season: number
  day: number
  phase: Phase
  coins: number
  plots: BiomeId[]
  /** Two biomes offered at season end. */
  offer: BiomeId[]
  /** Terrain per tile, or -1 outside the zoo. */
  ground: number[]
  /** 1 where there is a path. */
  over: number[]
  /** Exhibit id per tile, 0 for none. */
  owner: number[]
  exhibits: Exhibit[]
  research: string[]
  births: number
  usedNames: number[]
  seen: string[]
  secrets: string[]
  /** The home that has each land's nest, or 0 while no family there is happy. */
  nests: number[]
  /** Animals met by letter, from lands you do not have. */
  pals: string[]
  /** Animals sent since the last letter, and whether the mail has gone out today. */
  unanswered: number
  mailed: boolean
  /** Whether lanterns hang along the paths tonight. */
  lanterns: boolean
  score: Score
  results: SeasonResult[]
  wish: Wish | null
  wishesDone: number
  /** Guests on the last day, not counting luck. */
  lastGuests: number
  /** Two cards waiting for a choice this morning. */
  morning: [Invite, Invite] | null
  /** The card that was chosen, while it lasts through the day. */
  today: Invite | null
  /** Exhibit whose next baby will be golden, or 0. */
  rainbow: number
  /** Days since the last morning cards, and the cards seen lately. */
  quiet: number
  dealt: string[]
  /** This season's theme, the two on offer as a season begins, and all that were chosen before. */
  poster: PosterId | null
  posters: [PosterId, PosterId] | null
  pastPosters: PosterId[]
  /** Moments photographed in this zoo. */
  photos: PhotoId[]
}

export type Action =
  /** Builds or changes an exhibit. `shift` says how far the home was carried, so its ground comes along. */
  | { type: 'fence'; ex: number | null; tiles: number[]; shift?: [number, number] }
  | { type: 'demolish'; ex: number }
  /** Brings in one animal. A new kind can join a happy home if the two are friends. */
  | { type: 'adopt'; ex: number; species: string }
  | { type: 'send'; ex: number; animal: number }
  /** Someone born here leaves for an empty home or one that friends live in, and a partner joins them. */
  | { type: 'move'; ex: number; to: number }
  | { type: 'nest'; ex: number }
  | { type: 'lanterns' }
  | { type: 'toy'; ex: number; toy: ToyId }
  /** Hangs one of the two posters on offer. */
  | { type: 'poster'; pick: 0 | 1 }
  /** A picture for the album. The first of each moment earns some coins. */
  | { type: 'photo'; id: PhotoId }
  | { type: 'paint'; tiles: number[]; terrain: Terrain }
  | { type: 'path'; tiles: number[] }
  | { type: 'erase'; tiles: number[] }
  | { type: 'research'; id: string }
  | { type: 'renameAnimal'; ex: number; animal: number; name: string }
  | { type: 'renameZoo'; name: string }
  | { type: 'openGates' }
  | { type: 'choose'; card: 0 | 1 }
  | { type: 'choosePlot'; biome: BiomeId }
  | { type: 'finishFinale' }

export type Luck = 'lanterns' | 'bus' | 'visit' | 'snack'
export type Event =
  | { type: 'coins'; amount: number; tile?: number; ex?: number }
  | { type: 'guests'; ex: number; amount: number }
  /** A stroke of luck. Lanterns, bus and visit count guests, snack counts coins. */
  | { type: 'luck'; kind: Luck; amount: number; ex?: number; tile?: number }
  | { type: 'birth'; ex: number; kids: Kid[]; species: string }
  /** News from an animal that was sent away, and the new kind it tells about. */
  | { type: 'letter'; from: string; kind: string; species: string }
  | { type: 'moved'; from: number; ex: number; names: [string, string] }
  /** Grew up in a home with a nest and no room, and went to live in a partner zoo. */
  | { type: 'left'; ex: number; name: string; species: string }
  | { type: 'chosen'; invite: Invite }
  | { type: 'grown'; ex: number; name: string; species: string }
  | { type: 'discover'; species: string }
  | { type: 'secret'; species: string }
  | { type: 'wish'; wish: Wish }
  | { type: 'fenced'; ex: number }
  | { type: 'painted'; tiles: number[] }
  | { type: 'score'; care: number; family: number; crowd: number }
  | { type: 'dayEnd'; guests: number; income: number }
  | { type: 'seasonEnd'; result: SeasonResult }
  | { type: 'plot'; biome: BiomeId }
