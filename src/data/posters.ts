/** Themes for a season. Every one of them says the same thing about something else: it earns double points. */
import type { Terrain } from '../sim/types.ts'

export type PosterId = 'grass' | 'sand' | 'snow' | 'water' | 'tree' | 'rock' | 'baby' | 'friends' | 'play' | 'lights'
export interface Poster {
  id: PosterId
  name: string
  /** What earns double points, as the start of a sentence. */
  what: string
  icon: string
  /** Doubles happy animals that need this paint. */
  paint?: Terrain
  /** Upgrade that has to be learned before this one makes sense. */
  after?: string
  /** Sky, rays and ground of the picture. */
  colors: [string, string, string]
}
export const POSTERS: Poster[] = [
  { id: 'grass', name: 'Year of the Meadow', what: 'Happy animals that need grass', icon: 't0', paint: 0, colors: ['#ffd977', '#ffe9a8', '#7fae4e'] },
  { id: 'sand', name: 'Year of the Sun', what: 'Happy animals that need sand', icon: 't1', paint: 1, colors: ['#ff9f5a', '#ffc27a', '#e3b873'] },
  { id: 'snow', name: 'Year of the Snow', what: 'Happy animals that need snow', icon: 't2', paint: 2, colors: ['#7cc3e6', '#a9dcf3', '#f4f8f8'] },
  { id: 'water', name: 'Year of the Water', what: 'Happy animals that need water', icon: 't3', paint: 3, colors: ['#ffb58f', '#ffd3b0', '#3fa3c9'] },
  { id: 'tree', name: 'Year of the Forest', what: 'Happy animals that need trees', icon: 't4', paint: 4, colors: ['#8fd0b4', '#b9e6cd', '#3f7a3a'] },
  { id: 'rock', name: 'Year of the Mountain', what: 'Happy animals that need rocks', icon: 't5', paint: 5, colors: ['#c79be0', '#dfc0ee', '#8f8a80'] },
  { id: 'baby', name: 'Baby Boom', what: 'Babies', icon: 'baby', colors: ['#ff9dbb', '#ffc4d6', '#f7e6be'] },
  { id: 'friends', name: 'Best Friends', what: 'Happy friends who share a home', icon: 'friends', after: 'share', colors: ['#f28fb0', '#ffd0a6', '#8cc152'] },
  { id: 'play', name: 'Playtime', what: 'Toys in happy homes', icon: 'toy', after: 'toys', colors: ['#57c0ea', '#9adcf5', '#ffc936'] },
  { id: 'lights', name: 'Festival of Lights', what: 'Guests on lantern nights', icon: 'lantern', after: 'lanterns', colors: ['#2d3f6e', '#46598c', '#6b4226'] },
]
export const POSTER_BY_ID = Object.fromEntries(POSTERS.map((p) => [p.id, p])) as Record<PosterId, Poster>
