import { describe, expect, it } from 'vitest'
import { Color } from 'three'
import { BIOMES } from '../src/data/biomes.ts'
import { TIMES, timeOf } from '../src/data/times.ts'
import { treeGeometry } from '../src/render/scenery.ts'

const LANDS = Object.keys(BIOMES) as (keyof typeof BIOMES)[]
/** Colors of a tree with the share of its surface that each covers. */
function colors(g: ReturnType<typeof treeGeometry>): Map<string, number> {
  const p = g.attributes.position, c = g.attributes.color, out = new Map<string, number>(), at = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)]
  let all = 0
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, d] = [at(i), at(i + 1), at(i + 2)], u = b.map((v, k) => v - a[k]), v = d.map((w, k) => w - a[k])
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]), key = new Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString()
    out.set(key, (out.get(key) ?? 0) + area); all += area
  }
  for (const [k, n] of out) out.set(k, n / all)
  return out
}

describe('the time of the year', () => {
  it('moves on with every season, and keeps turning in free play', () => {
    expect([1, 2, 3, 4, 5, 6].map((season) => timeOf({ season, day: 15 }))).toEqual(['spring', 'summer', 'autumn', 'winter', 'spring', 'summer'])
    expect([15, 16, 30, 31, 46, 61].map((day) => timeOf({ season: 6, day }))).toEqual(['summer', 'autumn', 'autumn', 'winter', 'spring', 'summer'])
  })
  it('gives the trees of every land another look each time', () => {
    for (const b of LANDS) expect(new Set(TIMES.map((t) => [...colors(treeGeometry(b, t)).keys()].sort().join())).size, b).toBe(4)
  })
  it('never makes a tree so white that it looks like snowy ground', () => {
    for (const b of LANDS) {
      const white = colors(treeGeometry(b, 'winter')).get('f3f6f5') ?? 0
      expect(white, b).toBeGreaterThan(0); expect(white, b).toBeLessThan(b === 'arctic' ? 0.55 : 0.3)
    }
  })
  it('costs about as much to draw as before', () => {
    for (const b of LANDS) for (const t of TIMES) expect(treeGeometry(b, t).attributes.position.count, `${b} in ${t}`).toBeLessThanOrEqual(treeGeometry(b, 'summer').attributes.position.count + 480)
  })
})
