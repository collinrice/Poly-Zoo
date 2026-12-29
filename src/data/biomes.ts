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
  home: { id: 'home', name: 'Home Lagoon', blurb: 'Meadow and clear water', base: 0, blobs: [[3, 30, 1]], scatter: [[4, 13], [5, 6], [1, 5]] },
  savanna: { id: 'savanna', name: 'Savanna', blurb: 'Golden plains, giant animals', base: 1, blobs: [[0, 26, 2], [3, 11, 1]], scatter: [[4, 15], [5, 7]] },
  rainforest: { id: 'rainforest', name: 'Rainforest', blurb: 'Thick trees and winding water', base: 0, blobs: [[4, 21, 2], [3, 15, 1]], scatter: [[4, 10], [5, 6]] },
  arctic: { id: 'arctic', name: 'Arctic', blurb: 'Snow, ice and cold seas', base: 2, blobs: [[3, 20, 2]], scatter: [[5, 12]] },
  bamboo: { id: 'bamboo', name: 'Bamboo Hills', blurb: 'Misty groves and rocky peaks', base: 0, blobs: [[4, 20, 2], [2, 26, 1]], scatter: [[5, 14]] },
  wetlands: { id: 'wetlands', name: 'Wetlands', blurb: 'Slow rivers and mud banks', base: 0, blobs: [[3, 21, 2], [1, 16, 1]], scatter: [[4, 10]] },
  outback: { id: 'outback', name: 'Outback', blurb: 'Red sand and gum trees', base: 1, blobs: [[4, 16, 2], [0, 19, 1]], scatter: [[5, 13]] },
}

export const CHOICE_BIOMES: Exclude<BiomeId, 'secret' | 'home'>[] = ['savanna', 'rainforest', 'arctic', 'bamboo', 'wetlands', 'outback']
