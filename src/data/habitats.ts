import type { Terrain } from '../sim/types.ts'

/**
 * Each paint has one special form, learned in Research. Two rules cover them all:
 * soft ground changes beside water, and trees, rocks and water change where three are together.
 */
export interface Habitat {
  id: 'reeds' | 'beach' | 'ice' | 'deep' | 'forest' | 'den'
  paint: Terrain
  name: string
  /** As in "They would love ...", and as in "They need ...". */
  a: string
  more: string
  /** How to make one, short enough for the dock. */
  how: string
}
/** In the order of the paints they grow from. */
export const HABITATS: Habitat[] = [
  { id: 'reeds', paint: 0, name: 'Reeds', a: 'reeds', more: 'more reeds', how: 'Paint grass beside water' },
  { id: 'beach', paint: 1, name: 'Beach', a: 'a beach', more: 'more beach', how: 'Paint sand beside water' },
  { id: 'ice', paint: 2, name: 'Ice', a: 'ice', more: 'more ice', how: 'Paint snow beside water' },
  { id: 'deep', paint: 3, name: 'Deep', a: 'deep water', more: 'more deep water', how: 'Put water together, 3 or more' },
  { id: 'forest', paint: 4, name: 'Forest', a: 'a forest', more: 'more forest', how: 'Plant trees together, 3 or more' },
  { id: 'den', paint: 5, name: 'Den', a: 'a den', more: 'a bigger den', how: 'Put rocks together, 3 or more' },
]
export const HABITAT_BY_ID: Record<string, Habitat> = Object.fromEntries(HABITATS.map((h) => [h.id, h]))
