import { describe, expect, it } from 'vitest'
import { STYLES, play } from '../scripts/bot.ts'
import { newZoo, reduce, starTargets, totalScore } from '../src/sim/reduce.ts'
import type { Action, Zoo } from '../src/sim/types.ts'
import { dayReport } from '../src/ui/report.ts'

const run = (z: Zoo, ...list: Action[]) => list.reduce((s, a) => { const r = reduce(s, a); if (!r.ok) throw new Error(r.why); return r.state }, z)
const day = (z: Zoo) => { const r = reduce(z, { type: 'openGates' }); if (!r.ok) throw new Error(r.why); return dayReport(z, r.state, r.events) }

describe('the daily report', () => {
  it('explains an empty first day', () => {
    expect(day(newZoo(5))).toMatchObject({ day: 1, guests: 0, more: null, coins: 0, points: 0, stories: [{ title: 'No one came today', tone: 'care' }] })
  })
  it('agrees with the rules on every day of whole zoos, and stays short', { timeout: 30_000 }, () => {
    const seen = new Set<string>()
    let days = 0
    for (const [seed, style] of [[1037, STYLES[1]], [77, STYLES[0]]] as const) play(seed, style, (z) => {
      if (z.phase !== 'build') return
      const before = structuredClone(z), r = reduce(before, { type: 'openGates' })
      if (!r.ok) throw new Error(r.why)
      const d = dayReport(before, r.state, r.events), total = totalScore(r.state.score)
      expect(d.coins).toBe(r.state.coins - before.coins)
      expect(d.points).toBe(total - totalScore(before.score))
      expect(d.guests - d.extra).toBe(r.state.lastGuests)
      expect(d.extra).toBeGreaterThanOrEqual(0)
      if (d.toStar) expect(starTargets(z.season)).toContain(total + d.toStar)
      expect(d.stories.length).toBeGreaterThan(0)
      expect(d.stories.length).toBeLessThanOrEqual(2)
      for (const s of d.stories) { expect(`${s.title}${s.text}`).not.toMatch(/undefined|NaN|null/); expect(s.title.length, s.title).toBeLessThan(40); expect(s.text.length, s.text).toBeLessThan(56); seen.add(s.title.replace(/^[A-Z][a-z]+( and [A-Z][a-z]+)? /, '').replace(/\d+/, 'n')) }
      // News never goes missing.
      if (r.events.some((e) => e.type === 'birth')) expect(d.stories.some((s) => /born/.test(s.title))).toBe(true)
      if (r.events.some((e) => e.type === 'secret')) expect(d.stories[0].title).toMatch(/Surprise/)
      days++
    })
    expect(days).toBe(180)
    expect(seen.size).toBeGreaterThan(5)
  })
  it('names one, two or many babies', () => {
    const z = run(newZoo(5), { type: 'openGates' }), done = run(z, { type: 'openGates' })
    const end = [{ type: 'score', care: 0, family: 0, crowd: 0 }, { type: 'dayEnd', guests: 0, income: 0 }] as const
    const story = (...births: [string, string[]][]) => dayReport(z, done, [...births.map(([species, names]) => ({ type: 'birth' as const, ex: 1, kids: names.map((name) => ({ name, trait: 'shy' as const, golden: name === 'Goldie', after: name === 'Leo' ? 'Grace' : null })), species })), ...end]).stories[0]
    expect(story(['zebra', ['Miles']])).toMatchObject({ title: 'Miles was born!', text: 'A shy one.' })
    expect(story(['zebra', ['Leo']]).text).toBe('A shy one like Grace.')
    expect(story(['zebra', ['Goldie']])).toMatchObject({ title: 'Goldie was born golden!', golden: true })
    expect(story(['zebra', ['Miles', 'Ava']])).toMatchObject({ title: 'Miles and Ava were born!', text: 'Two baby zebras' })
    expect(story(['zebra', ['Miles', 'Ava']], ['otter', ['Leo', 'Mia', 'Zoe']])).toMatchObject({ title: '5 babies were born!', text: 'Miles, Ava, Leo and 2 more' })
  })
  it('tells of a lantern evening even when babies were born, and names both kinds in a shared home', () => {
    const z = run(newZoo(5), { type: 'openGates' }), done = run(z, { type: 'openGates' }), end = [{ type: 'score', care: 0, family: 0, crowd: 0 }, { type: 'dayEnd', guests: 40, income: 0 }] as const
    const kid = (name: string) => ({ name, trait: 'shy' as const, golden: name === 'Goldie', after: null }), lights = { type: 'luck', kind: 'lanterns', amount: 12 } as const
    const titles = (...names: string[]) => dayReport(z, done, [{ type: 'birth', ex: 1, species: 'zebra', kids: names.map(kid) }, lights, ...end]).stories.map((x) => x.title)
    expect(titles('Miles')).toEqual(['What a lovely lantern night', 'Miles was born!'])
    expect(titles('Goldie', 'Miles')).toEqual(['Goldie was born golden!', 'What a lovely lantern night'])
    const one = (id: number) => [{ id, name: 'Pip', baby: 0, trait: 'shy' as const }]
    const home = { ...done, exhibits: [{ id: 1, species: 'zebra', tiles: [], animals: one(1), nest: 0, greenDays: 0, friend: { species: 'emu', animals: one(2), nest: 0 } }] }
    expect(dayReport(z, home, [{ type: 'guests', ex: 1, amount: 9 }, ...end]).stories.some((x) => x.title === 'Everyone loved the zebras and emus')).toBe(true)
  })
})
