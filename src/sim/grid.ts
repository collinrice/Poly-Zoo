export const PLOT = 12
export const GW = PLOT * 4
export const GH = PLOT * 3
export const CELLS = GW * GH

/** Plot slots step up the screen in a zigzag, so a full zoo fills a portrait phone. */
export const SLOTS: [number, number][] = [[3, 2], [2, 2], [2, 1], [1, 1], [1, 0], [0, 0]]

/** Which plot a tile belongs to, or -1 for land that is never sold. */
export const slotAt = (t: number) => SLOT_AT[t] ?? -1

export const at = (x: number, y: number) => y * GW + x
export const xOf = (i: number) => i % GW
export const yOf = (i: number) => Math.floor(i / GW)
export const inGrid = (x: number, y: number) => x >= 0 && y >= 0 && x < GW && y < GH

/** The one way in and out of the zoo, on the front edge of the first plot. */
export const GATE = at(SLOTS[0][0] * PLOT + 5, SLOTS[0][1] * PLOT + PLOT - 1)
/** The path every zoo begins with. */
export const START = [GATE, GATE - GW, GATE - 2 * GW]
/** Where guests gather outside the gate. These tiles lie beyond the grid and are only ever walked on. */
export const PLAZA = [GATE + 2 * GW, GATE + GW]

function neighbors(i: number, diag: boolean): number[] {
  const x = xOf(i), y = yOf(i), out: number[] = []
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((!dx && !dy) || (!diag && dx && dy)) continue
    if (inGrid(x + dx, y + dy)) out.push(at(x + dx, y + dy))
  }
  return out
}
const SLOT_AT = Array.from({ length: CELLS }, (_, i) => SLOTS.findIndex(([x, y]) => x === Math.floor(xOf(i) / PLOT) && y === Math.floor(yOf(i) / PLOT)))
export const N4: number[][] = Array.from({ length: CELLS }, (_, i) => neighbors(i, false))
export const N8: number[][] = Array.from({ length: CELLS }, (_, i) => neighbors(i, true))

export function slotTiles(slot: number): number[] {
  const [px, py] = SLOTS[slot], out: number[] = []
  for (let y = 0; y < PLOT; y++) for (let x = 0; x < PLOT; x++) out.push(at(px * PLOT + x, py * PLOT + y))
  return out
}

/** Size of the biggest 4-connected group in a list of tiles. */
function largestGroup(tiles: number[]): number {
  const left = new Set(tiles)
  let best = 0
  while (left.size) {
    const first = left.values().next().value as number
    left.delete(first)
    const stack = [first]
    let n = 0
    while (stack.length) {
      const t = stack.pop()!
      n++
      for (const m of N4[t]) if (left.delete(m)) stack.push(m)
    }
    best = Math.max(best, n)
  }
  return best
}

export const connected = (tiles: number[]) => tiles.length > 0 && largestGroup(tiles) === new Set(tiles).size
