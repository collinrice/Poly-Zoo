import { expect, it } from 'vitest'
import { STYLES, play } from '../scripts/bot.ts'

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
const logs = (name: string) => Array.from({ length: 6 }, (_, i) => play(500 + i * 91, STYLES.find((s) => s.name === name)!))

it('keeps the zoo fair for different ways of playing', { timeout: 60_000 }, () => {
  const by = Object.fromEntries(STYLES.map((s) => [s.name, logs(s.name)]))
  const stars = (n: string) => avg(by[n].flatMap((l) => l.stars))
  const total = (n: string) => avg(by[n].map((l) => l.totals.reduce((a, b) => a + b, 0)))
  expect(stars('casual')).toBeGreaterThan(1.8)
  expect(stars('casual')).toBeLessThan(3.6)
  for (const n of ['care', 'family', 'crowd']) expect(Math.max(...by[n].flatMap((l) => l.stars)), n).toBeGreaterThanOrEqual(4)
  expect(total('balanced')).toBeGreaterThan(total('noresearch'))
  for (const k of [0, 1, 2]) expect(avg(by.balanced.flatMap((l) => l.share.map((s) => s[k])))).toBeLessThan(0.5)
  expect(med(by.balanced.map((l) => l.dolphin))).toBeLessThanOrEqual(9)
})
