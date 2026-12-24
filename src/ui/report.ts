/** The card between two days: what changed, and the one or two things worth remembering. */
import { BAL } from '../data/balance.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { derive } from '../sim/derive.ts'
import { starTargets, totalScore } from '../sim/reduce.ts'
import type { Event, Zoo } from '../sim/types.ts'
import { advise } from './advice.ts'

export interface Story { about?: 'secret' | 'wish'; species?: string; icon?: string; title: string; text: string; tone: 'good' | 'care' }
export interface DayReport {
  day: number; season: number; sandbox: boolean
  guests: number
  /** Change in guests since the day before, or null on the very first day. */
  more: number | null
  coins: number; purse: number; points: number
  /** Points still missing for the next star, or 0 with all five. */
  toStar: number
  stories: Story[]
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const and = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`)

export function dayReport(before: Zoo, after: Zoo, events: Event[]): DayReport {
  const of = <T extends Event['type']>(t: T) => events.filter((e): e is Extract<Event, { type: T }> => e.type === t)
  const end = of('dayEnd')[0], score = of('score')[0], total = totalScore(after.score), next = starTargets(after.season).find((t) => t > total)
  const plural = (ex: number) => { const s = after.exhibits.find((e) => e.id === ex)?.species; return s ? SPECIES_BY_ID[s] : null }
  const d = derive(after), stories: Story[] = []

  for (const e of of('secret')) stories.push({ about: 'secret', species: e.species, title: `Surprise! ${cap(SPECIES_BY_ID[e.species].plural)}`, text: 'A secret animal wants to move in.', tone: 'good' })
  const births = of('birth'), names = births.flatMap((b) => b.names)
  if (names.length) {
    const kinds = new Set(births.map((b) => b.species)), s = SPECIES_BY_ID[births[0].species]
    stories.push({
      species: births[0].species, tone: 'good',
      title: names.length < 3 ? `${and(names)} ${names.length > 1 ? 'were' : 'was'} born!` : `${names.length} babies were born!`,
      text: names.length > 2 ? and(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names) : kinds.size > 1 ? `Baby ${and([...kinds].map((k) => SPECIES_BY_ID[k].name.toLowerCase()))}` : names.length > 1 ? `Two baby ${s.plural}` : `Baby ${s.name.toLowerCase()}, all grown up in ${BAL.growDays} days`,
    })
  }
  for (const e of of('wish')) stories.push({ about: 'wish', icon: 'check', title: 'Visitor wish granted', text: `They thanked you with ${e.wish.reward} coins.`, tone: 'good' })
  const sad = after.exhibits.find((e) => e.species && ['red', 'yellow'].includes(d.byId[e.id].face) && advise(e, d.byId[e.id]).fix)
  if (sad) stories.push({ species: sad.species!, title: `${cap(SPECIES_BY_ID[sad.species!].plural)} ${advise(sad, d.byId[sad.id]).short}`, text: 'Unhappy animals draw fewer guests.', tone: 'care' })
  const grown = of('grown')
  if (grown.length && plural(grown[0].ex)) stories.push({ species: plural(grown[0].ex)!.id, title: `${grown.length > 1 ? `${grown.length} babies are` : `${grown[0].name} is`} all grown up`, text: 'Their homes may need more room.', tone: 'good' })
  const top = [...of('guests')].sort((a, b) => b.amount - a.amount)[0], star = top && plural(top.ex)
  if (star) stories.push({ species: star.id, title: `Everyone loved the ${star.plural}`, text: `${top.amount} ${top.amount === 1 ? 'guest' : 'guests'} stopped to watch.`, tone: 'good' })
  else stories.push({ icon: 'noPath', title: 'No one came today', text: 'Guests need happy animals beside a path.', tone: 'care' })

  return {
    day: before.day, season: before.season, sandbox: before.phase === 'sandbox', guests: end.guests,
    more: before.day === 1 && before.season === 1 ? null : end.guests - before.lastGuests,
    coins: after.coins - before.coins, purse: after.coins, points: score.care + score.family + score.crowd, toStar: next ? next - total : 0,
    stories: stories.slice(0, 2),
  }
}
