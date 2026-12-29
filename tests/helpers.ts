import { derive } from '../src/sim/derive.ts'
import { at, slotTiles } from '../src/sim/grid.ts'
import { newZoo, reduce } from '../src/sim/reduce.ts'
import type { Action, Event, Zoo } from '../src/sim/types.ts'

/** A flat, rich zoo so each rule can be tested alone. */
export function flat(coins = 5000): Zoo {
  const z = newZoo(1)
  for (const t of slotTiles(0)) z.ground[t] = 0
  z.coins = coins
  z.wish = null
  return z
}
export const run = (z: Zoo, ...as: Action[]) => as.reduce((s, a) => {
  const r = reduce(s, a)
  if (!r.ok) throw new Error(`${a.type}: ${r.why}`)
  return r.state
}, z)
export const why = (z: Zoo, a: Action) => { const r = reduce(z, a); return r.ok ? null : r.why }
export const rect = (x: number, y: number, w: number, h: number) => Array.from({ length: w * h }, (_, i) => at(x + (i % w), y + Math.floor(i / w)))
// Beside the starting path at x=41, y=33..35. Room for three zebras.
export const PEN = rect(42, 30, 3, 6)
export const zebras = (z = flat(), n = 2) => {
  let s = run(z, { type: 'fence', ex: null, tiles: PEN }, { type: 'paint', tiles: [PEN[8]], terrain: 4 })
  for (let i = 0; i < n; i++) s = run(s, { type: 'adopt', ex: s.exhibits[0].id, species: 'zebra' })
  return s
}
export const info = (z: Zoo) => derive(z).list[0]
/** A happy zebra home with room to grow and a path beside it. */
export const roomy = () => { const z = zebras(); z.day = 5; return z }
export const step = (z: Zoo, a: Action): [Zoo, Event[]] => { const r = reduce(z, a); if (!r.ok) throw new Error(r.why); return [r.state, r.events] }
