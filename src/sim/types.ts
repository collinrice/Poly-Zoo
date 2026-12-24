import type { BiomeId } from '../data/species.ts'

/** 0 grass, 1 sand, 2 snow, 3 water, 4 tree, 5 rock */
export type Terrain = 0 | 1 | 2 | 3 | 4 | 5
export const TERRAINS: Terrain[] = [0, 1, 2, 3, 4, 5]
export const TERRAIN_NAMES = ['grass', 'sand', 'snow', 'water', 'tree', 'rock'] as const

export interface Animal {
  id: number
  name: string
  /** Days until grown. 0 means adult. */
  baby: number
}

export interface Exhibit {
  id: number
  species: string | null
  tiles: number[]
  animals: Animal[]
  /** Days since the family settled in or last had a baby. */
  nest: number
  greenDays: number
}

export interface Wish { id: string; n: number; reward: number }

export interface Score { care: number; family: number; crowd: number }

export type Phase = 'build' | 'seasonEnd' | 'finale' | 'sandbox'

export interface SeasonResult { season: number; score: Score; total: number; stars: number }

export interface Zoo {
  /** Save format. 1 had 8 x 8 plots, 2 had buildings, 3 has neither. */
  v: 3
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
  score: Score
  results: SeasonResult[]
  wish: Wish | null
  wishesDone: number
  /** Guests on the last day, not counting luck. */
  lastGuests: number
}

export type Action =
  /** Builds or changes an exhibit. `shift` says how far the home was carried, so its ground comes along. */
  | { type: 'fence'; ex: number | null; tiles: number[]; shift?: [number, number] }
  | { type: 'demolish'; ex: number }
  | { type: 'adopt'; ex: number; species: string }
  | { type: 'send'; ex: number; animal: number }
  | { type: 'paint'; tiles: number[]; terrain: Terrain }
  | { type: 'path'; tiles: number[] }
  | { type: 'erase'; tiles: number[] }
  | { type: 'research'; id: string }
  | { type: 'renameAnimal'; ex: number; animal: number; name: string }
  | { type: 'renameZoo'; name: string }
  | { type: 'openGates' }
  | { type: 'choosePlot'; biome: BiomeId }
  | { type: 'finishFinale' }

export type Luck = 'feeding' | 'friends' | 'bus' | 'snack' | 'toy'
export type Event =
  | { type: 'coins'; amount: number; tile?: number; ex?: number }
  | { type: 'guests'; ex: number; amount: number }
  /** A stroke of luck. Feeding, friends and bus count guests, snack and toy count coins. */
  | { type: 'luck'; kind: Luck; amount: number; ex?: number }
  | { type: 'birth'; ex: number; names: string[]; species: string; gifts: number }
  | { type: 'grown'; ex: number; name: string }
  | { type: 'discover'; species: string }
  | { type: 'secret'; species: string }
  | { type: 'wish'; wish: Wish }
  | { type: 'fenced'; ex: number }
  | { type: 'painted'; tiles: number[] }
  | { type: 'score'; care: number; family: number; crowd: number }
  | { type: 'dayEnd'; guests: number; income: number }
  | { type: 'seasonEnd'; result: SeasonResult }
  | { type: 'plot'; biome: BiomeId }
