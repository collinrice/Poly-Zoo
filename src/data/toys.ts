/** Things to play with. Each home has a place for one. */
export type ToyId = 'ball' | 'slide' | 'falls'
export interface Toy {
  id: ToyId
  name: string
  /** As in "They would love ...". */
  a: string
  text: string
  /** Coins, before prices grow with the zoo. */
  cost: number
  /** Points toward Care that it adds each day, while the home is happy. */
  points: number
}
export const TOYS: Toy[] = [
  { id: 'ball', name: 'Ball', a: 'a ball', text: 'Fun to chase', cost: 80, points: 1 },
  { id: 'slide', name: 'Slide', a: 'a slide', text: 'Up, and wheee!', cost: 220, points: 2 },
  { id: 'falls', name: 'Waterfall', a: 'a waterfall', text: 'Splash about', cost: 500, points: 3 },
]
export const TOY_BY_ID = Object.fromEntries(TOYS.map((t) => [t.id, t])) as Record<ToyId, Toy>
