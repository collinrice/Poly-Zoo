/** The card between two days: what changed, and the one or two things worth remembering. */
import { BAL } from '../data/balance.ts'
import { REGULAR_BY_ID, type RegularId } from '../data/regulars.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { TRAITS } from '../data/traits.ts'
import { derive } from '../sim/derive.ts'
import { canLearn, starTargets, totalScore } from '../sim/reduce.ts'
import type { Visit } from '../sim/regulars.ts'
import type { Event, Zoo } from '../sim/types.ts'
import { advise, folk } from './advice.ts'

export interface Story { about?: 'secret' | 'wish' | 'letter' | 'great'; /** A regular, whose portrait goes with it. */ who?: RegularId; species?: string; golden?: boolean; icon?: string; title: string; text: string; tone: 'good' | 'care' }
export interface DayReport {
  day: number; season: number; sandbox: boolean
  guests: number
  /** Guests who came for lanterns, a card or a bus, on top of the regular crowd. */
  extra: number
  /** Change in guests since the day before, or null on the very first day. */
  more: number | null
  coins: number; purse: number; points: number
  /** Where the points came from. */
  score: { care: number; family: number; crowd: number }
  /** Points still missing for the next star, or 0 with all five. */
  toStar: number
  stories: Story[]
  /** The regular who came, or null if there was no room for their story. */
  regular: Visit | null
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const and = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`)

/** What a regular has to say. A baby they met beats everything else. */
function visitStory({ id, past, baby }: Visit): Story {
  const r = REGULAR_BY_ID[id], s = SPECIES_BY_ID[r.species]
  if (!past) return { who: id, title: `${r.name} loves your ${s.plural}`, text: 'A new regular, now in your album.', tone: 'good' }
  return { who: id, title: baby ? `${r.name} met little ${baby}` : `${r.name} is back`, text: baby ? `It was love at first sight.` : r.lines[(past - 1) % r.lines.length], tone: 'good' }
}

/** `visit` is the regular who could come today. They only do if nothing bigger fills the report. */
export function dayReport(before: Zoo, after: Zoo, events: Event[], visit: Visit | null = null): DayReport {
  const of = <T extends Event['type']>(t: T) => events.filter((e): e is Extract<Event, { type: T }> => e.type === t)
  const end = of('dayEnd')[0], score = of('score')[0], total = totalScore(after.score), next = starTargets(after.season).find((t) => t > total)
  const d = derive(after), stories: Story[] = []

  for (const e of of('secret')) stories.push({ about: 'secret', species: e.species, title: `Surprise! ${cap(SPECIES_BY_ID[e.species].plural)}`, text: 'A secret animal wants to move in.', tone: 'good' })
  for (const i of d.list) for (const f of i.families) if (f.great && !derive(before).byId[i.id]?.families.some((x) => x.species === f.species && x.great)) stories.push({ about: 'great', icon: 'statue', title: `${cap(SPECIES_BY_ID[f.species].plural)}: a great herd!`, text: `A statue, and ${BAL.great} more guests a day.`, tone: 'good' })
  const births = of('birth'), kids = births.flatMap((b) => b.kids), names = kids.map((k) => k.name)
  for (const e of of('letter')) stories.push({ about: 'letter', species: e.species, title: `A letter from ${e.from}`, text: `“I met some ${SPECIES_BY_ID[e.species].plural}!” You can welcome them now.`, tone: 'good' })
  for (const b of births) for (const k of b.kids) if (k.golden) stories.push({ species: b.species, golden: true, title: `${k.name} was born golden!`, text: `A rare golden ${SPECIES_BY_ID[b.species].name.toLowerCase()}, now in your album.`, tone: 'good' })
  const luck = of('luck'), bus = luck.find((e) => e.kind === 'bus')
  // Lanterns cost coins, so their evening is told before everyday births. Only rarer news goes ahead of it.
  const lights = luck.find((e) => e.kind === 'lanterns'), evening: Story | null = !lights ? null : bus ? { icon: 'bus', title: 'A tour bus came for the lanterns!', text: `${lights.amount + bus.amount} extra guests filled the paths.`, tone: 'good' } : { icon: 'lantern', title: 'What a lovely lantern night', text: `${lights.amount} extra guests came to see the lights.`, tone: 'good' }
  const rare = stories.some((s) => s.about)
  if (evening && !rare) stories.splice(Math.min(1, stories.length), 0, evening)
  if (names.length && !stories.some((s) => s.golden && names.length === 1)) {
    const kinds = new Set(births.map((b) => b.species)), s = SPECIES_BY_ID[births[0].species], one = kids[0]
    stories.push({
      species: births[0].species, tone: 'good',
      title: names.length < 3 ? `${and(names)} ${names.length > 1 ? 'were' : 'was'} born!` : `${names.length} babies were born!`,
      text: names.length === 1 ? `${cap(TRAITS[one.trait].a)}${one.after ? ` like ${one.after}` : ''}.`
        : names.length > 2 ? and(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names) : kinds.size > 1 ? `Baby ${and([...kinds].map((k) => SPECIES_BY_ID[k].name.toLowerCase()))}` : `Two baby ${s.plural}`,
    })
  }
  if (evening && rare) stories.push(evening)
  const fans = luck.find((e) => e.kind === 'visit')
  if (fans && before.today) stories.push({ species: before.today.species, title: before.today.id === 'school' ? 'The school class had a ball' : `They all came for ${before.today.id === 'duo' ? and(before.today.names) : before.today.names[0]}`, text: `${fans.amount} extra guests stopped by.`, tone: 'good' })
  for (const e of of('wish')) stories.push({ about: 'wish', icon: 'check', title: 'Visitor wish granted', text: `They thanked you with ${e.wish.reward} coins.`, tone: 'good' })
  // Whoever could be happier, as long as there is something to do about it today.
  const sad = after.exhibits.filter((e) => e.species && ['red', 'yellow'].includes(d.byId[e.id].face)).map((e) => ({ e, a: advise(e, d.byId[e.id], after) })).find(({ a }) => !a.learn || canLearn(after, a.learn))
  if (sad) stories.push({ species: sad.e.species!, title: `${cap(folk(sad.e))} ${sad.a.short}`, text: sad.a.learn ? 'You can learn it in Research today.' : 'A better home doubles their crowd.', tone: 'care' })
  // With cards on the table there is room for one story only. Regulars come on quiet days, and before everyday news.
  const regular = visit && stories.length < (after.morning ? 1 : 2) ? visit : null
  if (regular) stories.push(visitStory(regular))
  const gone = of('left')
  if (gone.length) stories.push({ species: gone[0].species, title: `${and(gone.length > 2 ? [gone[0].name, `${gone.length - 1} others`] : gone.map((e) => e.name))} left the nest`, text: `All grown up, and off to live in ${gone.length > 1 ? 'other zoos' : 'a partner zoo'}.`, tone: 'good' })
  const grown = of('grown').filter((e) => !gone.some((x) => x.ex === e.ex && x.name === e.name))
  if (grown.length) stories.push({ species: grown[0].species, title: `${grown.length > 1 ? `${grown.length} babies are` : `${grown[0].name} is`} all grown up`, text: 'There may be another baby soon.', tone: 'good' })
  // Small everyday luck fills quieter days.
  const snacks = luck.filter((e) => e.kind === 'snack'), sold = snacks.reduce((n, e) => n + e.amount, 0)
  if (sold && before.day % 2) stories.push({ icon: 'plaza', title: snacks.length > 1 ? 'The plazas were busy' : 'The plaza was busy', text: `Hungry guests spent ${sold} ${sold === 1 ? 'coin' : 'coins'} on snacks.`, tone: 'good' })
  const top = [...of('guests')].sort((a, b) => b.amount - a.amount)[0], star = top && after.exhibits.find((e) => e.id === top.ex && e.species)
  if (star) stories.push({ species: star.species!, title: `Everyone loved the ${folk(star)}`, text: `${top.amount} ${top.amount === 1 ? 'guest' : 'guests'} stopped to watch.`, tone: 'good' })
  else stories.push({ icon: 'noPath', title: 'No one came today', text: 'Guests need happy animals beside a path.', tone: 'care' })

  return {
    day: before.day, season: before.season, sandbox: before.phase === 'sandbox', guests: end.guests,
    more: before.day === 1 && before.season === 1 ? null : after.lastGuests - before.lastGuests,
    extra: end.guests - after.lastGuests,
    coins: after.coins - before.coins, purse: after.coins, points: score.care + score.family + score.crowd, score: { care: score.care, family: score.family, crowd: score.crowd }, toStar: next ? next - total : 0,
    stories: stories.slice(0, 2), regular,
  }
}
