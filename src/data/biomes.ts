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
  home: { id: 'home', name: 'Home Lagoon', blurb: 'Meadow and clear water', base: 0, blobs: [[3, 13, 1]], scatter: [[4, 6], [5, 3], [1, 3]] },
  savanna: { id: 'savanna', name: 'Savanna', blurb: 'Golden plains, giant animals', base: 1, blobs: [[0, 12, 2], [3, 4, 1]], scatter: [[4, 7], [5, 2]] },
  rainforest: { id: 'rainforest', name: 'Rainforest', blurb: 'Thick trees and winding water', base: 0, blobs: [[4, 11, 2], [3, 6, 1]], scatter: [[4, 5], [5, 2]] },
  arctic: { id: 'arctic', name: 'Arctic', blurb: 'Snow, ice and cold seas', base: 2, blobs: [[3, 9, 2]], scatter: [[5, 5]] },
  bamboo: { id: 'bamboo', name: 'Bamboo Hills', blurb: 'Misty groves and rocky peaks', base: 0, blobs: [[4, 10, 2], [2, 12, 1]], scatter: [[5, 7]] },
  wetlands: { id: 'wetlands', name: 'Wetlands', blurb: 'Slow rivers and mud banks', base: 0, blobs: [[3, 10, 2], [1, 7, 1]], scatter: [[4, 4]] },
  outback: { id: 'outback', name: 'Outback', blurb: 'Red sand and gum trees', base: 1, blobs: [[4, 7, 2], [0, 8, 1]], scatter: [[5, 6]] },
}

export const CHOICE_BIOMES: Exclude<BiomeId, 'secret' | 'home'>[] = ['savanna', 'rainforest', 'arctic', 'bamboo', 'wetlands', 'outback']
