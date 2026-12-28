/** The card between two days: what changed, and the one or two things worth remembering. */
import { SPECIES_BY_ID } from '../data/species.ts'
import { TRAITS } from '../data/traits.ts'
import { derive } from '../sim/derive.ts'
import { starTargets, totalScore } from '../sim/reduce.ts'
import type { Event, Zoo } from '../sim/types.ts'
import { advise } from './advice.ts'

export interface Story { about?: 'secret' | 'wish'; species?: string; golden?: boolean; icon?: string; title: string; text: string; tone: 'good' | 'care' }
export interface DayReport {
  day: number; season: number; sandbox: boolean
  guests: number
  /** Guests who came by luck, on top of the regular crowd. */
  extra: number
  /** Change in guests since the day before, or null on the very first day. */
  more: number | null
  coins: number; purse: number; points: number
  /** Where the points came from. */
  score: { care: number; family: number; crowd: number }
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
  const births = of('birth'), kids = births.flatMap((b) => b.kids), names = kids.map((k) => k.name), gifts = births.reduce((n, b) => n + b.gifts, 0)
  for (const b of births) for (const k of b.kids) if (k.golden) stories.push({ species: b.species, golden: true, title: `${k.name} was born golden!`, text: `A rare golden ${SPECIES_BY_ID[b.species].name.toLowerCase()}, now in your album.`, tone: 'good' })
  if (names.length && !stories.some((s) => s.golden && names.length === 1)) {
    const kinds = new Set(births.map((b) => b.species)), s = SPECIES_BY_ID[births[0].species], one = kids[0]
    stories.push({
      species: births[0].species, tone: 'good',
      title: names.length < 3 ? `${and(names)} ${names.length > 1 ? 'were' : 'was'} born!` : `${names.length} babies were born!`,
      text: names.length === 1 ? `${cap(TRAITS[one.trait].a)}${one.after ? ` like ${one.after}` : ''}.${gifts ? ` Presents: ${gifts} coins.` : ''}`
        : gifts ? `Visitors brought ${gifts} coins in presents.` : names.length > 2 ? and(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names) : kinds.size > 1 ? `Baby ${and([...kinds].map((k) => SPECIES_BY_ID[k].name.toLowerCase()))}` : `Two baby ${s.plural}`,
    })
  }
  const luck = of('luck'), bus = luck.find((e) => e.kind === 'bus'), feeding = luck.filter((e) => e.kind === 'feeding').sort((a, b) => b.amount - a.amount)[0], fed = feeding && plural(feeding.ex!)
  const visit = luck.find((e) => e.kind === 'visit')
  if (visit && before.today) stories.push({ species: before.today.species, title: before.today.id === 'school' ? 'The school class had a ball' : `They all came for ${before.today.names[0]}`, text: `${visit.amount} extra guests stopped by.`, tone: 'good' })
  if (bus) stories.push({ icon: 'bus', title: 'A tour bus pulled up!', text: `${bus.amount} extra guests came pouring out.`, tone: 'good' })
  if (fed) stories.push({ species: fed.id, title: `Feeding time for the ${fed.plural}!`, text: `${feeding.amount} extra ${feeding.amount === 1 ? 'guest' : 'guests'} came to watch.`, tone: 'good' })
  for (const e of of('wish')) stories.push({ about: 'wish', icon: 'check', title: 'Visitor wish granted', text: `They thanked you with ${e.wish.reward} coins.`, tone: 'good' })
  const sad = after.exhibits.find((e) => e.species && d.byId[e.id].face === 'yellow')
  if (sad) stories.push({ species: sad.species!, title: `${cap(SPECIES_BY_ID[sad.species!].plural)} ${advise(sad, d.byId[sad.id], after).short}`, text: 'Happy animals draw twice the guests.', tone: 'care' })
  const grown = of('grown')
  if (grown.length && plural(grown[0].ex)) stories.push({ species: plural(grown[0].ex)!.id, title: `${grown.length > 1 ? `${grown.length} babies are` : `${grown[0].name} is`} all grown up`, text: 'A bigger exhibit makes room for more babies.', tone: 'good' })
  // Small everyday luck fills quieter days, taking turns.
  const small = luck.filter((e) => ['snack', 'toy', 'friends'].includes(e.kind)), tale = small[before.day % Math.max(1, small.length)]
  if (tale && before.day % 2) stories.push(tale.kind === 'friends' ? { icon: 'friends', title: 'Guests brought their friends', text: `${tale.amount} more came along today.`, tone: 'good' } : tale.kind === 'toy' ? { icon: 'balloon', title: 'Balloons were a hit', text: `Guests spent ${tale.amount} coins on them.`, tone: 'good' } : { icon: 'snack', title: 'The snack cart was busy', text: `Hungry guests spent ${tale.amount} ${tale.amount === 1 ? 'coin' : 'coins'}.`, tone: 'good' })
  const top = [...of('guests')].sort((a, b) => b.amount - a.amount)[0], star = top && plural(top.ex)
  if (star) stories.push({ species: star.id, title: `Everyone loved the ${star.plural}`, text: `${top.amount} ${top.amount === 1 ? 'guest' : 'guests'} stopped to watch.`, tone: 'good' })
  else stories.push({ icon: 'noPath', title: 'No one came today', text: 'Guests need happy animals beside a path.', tone: 'care' })

  return {
    day: before.day, season: before.season, sandbox: before.phase === 'sandbox', guests: end.guests,
    more: before.day === 1 && before.season === 1 ? null : after.lastGuests - before.lastGuests,
    extra: end.guests - after.lastGuests,
    coins: after.coins - before.coins, purse: after.coins, points: score.care + score.family + score.crowd, score: { care: score.care, family: score.family, crowd: score.crowd }, toStar: next ? next - total : 0,
    stories: stories.slice(0, 2),
  }
}
