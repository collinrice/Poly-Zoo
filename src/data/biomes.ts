import type { BiomeId } from './species.ts'
import type { Terrain } from '../sim/types.ts'

export interface Biome {
  id: BiomeId
  name: string
  blurb: string
  base: Terrain
  /** Blobs of terrain: [terrain, tiles, number of blobs]. */
  blobs: [Terrain, number, number][]
  /** Scattered single tiles: [terrain, count]. */
  scatter: [Terrain, number][]
}

export const BIOMES: Record<Exclude<BiomeId, 'secret'>, Biome> = {
  home: { id: 'home', name: 'Home Lagoon', blurb: 'Meadow and clear water', base: 0, blobs: [[3, 22, 1]], scatter: [[4, 9], [5, 4], [1, 4]] },
  savanna: { id: 'savanna', name: 'Savanna', blurb: 'Golden plains, giant animals', base: 1, blobs: [[0, 18, 2], [3, 7, 1]], scatter: [[4, 11], [5, 4]] },
  rainforest: { id: 'rainforest', name: 'Rainforest', blurb: 'Thick trees and winding water', base: 0, blobs: [[4, 15, 2], [3, 10, 1]], scatter: [[4, 7], [5, 4]] },
  arctic: { id: 'arctic', name: 'Arctic', blurb: 'Snow, ice and cold seas', base: 2, blobs: [[3, 14, 2]], scatter: [[5, 8]] },
  bamboo: { id: 'bamboo', name: 'Bamboo Hills', blurb: 'Misty groves and rocky peaks', base: 0, blobs: [[4, 14, 2], [2, 18, 1]], scatter: [[5, 10]] },
  wetlands: { id: 'wetlands', name: 'Wetlands', blurb: 'Slow rivers and mud banks', base: 0, blobs: [[3, 15, 2], [1, 11, 1]], scatter: [[4, 7]] },
  outback: { id: 'outback', name: 'Outback', blurb: 'Red sand and gum trees', base: 1, blobs: [[4, 11, 2], [0, 13, 1]], scatter: [[5, 9]] },
}

export const CHOICE_BIOMES: Exclude<BiomeId, 'secret' | 'home'>[] = ['savanna', 'rainforest', 'arctic', 'bamboo', 'wetlands', 'outback']
