import { expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { promisify } from 'node:util'
import { STYLES, type Log } from '../scripts/bot.ts'

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
const SEEDS = Array.from({ length: 6 }, (_, i) => 500 + i * 91)
/** Plays every style, a few zoos per process, on as many cores as there are. */
async function playAll(): Promise<Record<string, Log[]>> {
  const by: Record<string, Log[]> = Object.fromEntries(STYLES.map((s) => [s.name, []]))
  const jobs = STYLES.flatMap((s) => [0, 2, 4].map((i) => [s.name, SEEDS.slice(i, i + 2)] as const))
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) by[job[0]].push(...JSON.parse((await promisify(execFile)('node', ['scripts/play.ts', job[0], job[1].join()])).stdout))
  }))
  return by
}

it('keeps the zoo fair for different ways of playing', { timeout: 120_000 }, async () => {
  const by = await playAll()
  for (const s of STYLES) expect(by[s.name], s.name).toHaveLength(SEEDS.length)
  const stars = (n: string) => avg(by[n].flatMap((l) => l.stars))
  const total = (n: string) => avg(by[n].map((l) => l.totals.reduce((a, b) => a + b, 0)))
  expect(stars('casual')).toBeGreaterThan(1.8)
  expect(stars('casual')).toBeLessThan(3.6)
  for (const n of ['care', 'family', 'crowd']) expect(Math.max(...by[n].flatMap((l) => l.stars)), n).toBeGreaterThanOrEqual(4)
  expect(total('balanced')).toBeGreaterThan(total('noresearch'))
  for (const k of [0, 1, 2]) expect(avg(by.balanced.flatMap((l) => l.share.map((s) => s[k])))).toBeLessThan(0.5)
  expect(med(by.balanced.map((l) => l.dolphin))).toBeLessThanOrEqual(9)
})
