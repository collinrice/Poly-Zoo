import type { BiomeId } from '../data/species.ts'

/** 0 grass, 1 sand, 2 snow, 3 water, 4 tree, 5 rock */
export type Terrain = 0 | 1 | 2 | 3 | 4 | 5
export const TERRAINS: Terrain[] = [0, 1, 2, 3, 4, 5]
export const TERRAIN_NAMES = ['grass', 'sand', 'snow', 'water', 'tree', 'rock'] as const

/** 0 nothing, 1 path, 2 garden, 3 nursery, 4 snack stand */
export type Over = 0 | 1 | 2 | 3 | 4
export type BuildingKind = 'garden' | 'nursery' | 'snack'
export const BUILDING_CODE: Record<BuildingKind, Over> = { garden: 2, nursery: 3, snack: 4 }
export const CODE_BUILDING: Record<number, BuildingKind> = { 2: 'garden', 3: 'nursery', 4: 'snack' }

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
  /** Days of progress toward the next baby. */
  nest: number
  greenDays: number
}

export interface Wish { id: string; n: number; reward: number }

export interface Score { care: number; family: number; crowd: number }

export type Phase = 'build' | 'seasonEnd' | 'finale' | 'sandbox'

export interface SeasonResult { season: number; score: Score; total: number; stars: number }

export interface Zoo {
  /** Save format. 1 had 8 x 8 plots, 2 has 10 x 10. */
  v: 2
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
  lastGuests: number
}

export type Action =
  | { type: 'fence'; ex: number | null; tiles: number[] }
  | { type: 'demolish'; ex: number }
  | { type: 'adopt'; ex: number; species: string }
  | { type: 'send'; ex: number; animal: number }
  | { type: 'paint'; tiles: number[]; terrain: Terrain }
  | { type: 'path'; tiles: number[] }
  | { type: 'erase'; tiles: number[] }
  | { type: 'build'; tile: number; kind: BuildingKind }
  | { type: 'research'; id: string }
  | { type: 'renameAnimal'; ex: number; animal: number; name: string }
  | { type: 'renameZoo'; name: string }
  | { type: 'openGates' }
  | { type: 'choosePlot'; biome: BiomeId }
  | { type: 'finishFinale' }

export type Event =
  | { type: 'coins'; amount: number; tile?: number; ex?: number }
  | { type: 'guests'; ex: number; amount: number }
  | { type: 'snack'; tile: number; amount: number }
  | { type: 'birth'; ex: number; names: string[]; species: string }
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
