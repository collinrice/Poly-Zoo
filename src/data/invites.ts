/** The two cards that some mornings begin with. Both are good news, and they never offer the same kind of reward. */
import type { TraitId } from './traits.ts'

/** Coins now, guests today, a baby today, a baby who moves in, cheaper animals today, or a golden baby to come. */
export type Reward = 'coins' | 'guests' | 'baby' | 'join' | 'sale' | 'rainbow'
export type RewardGroup = 'money' | 'crowd' | 'family'
export const GROUP: Record<Reward, RewardGroup> = { coins: 'money', sale: 'money', guests: 'crowd', baby: 'family', join: 'family', rainbow: 'family' }

export interface InviteDef {
  id: string
  reward: Reward
  /** Only for animals with this trait. */
  trait?: TraitId
  /** Only for friends of two kinds who share a home. */
  pals?: true
  weight: number
  /** `n` is the star of the card, `m` a housemate, `s` one of the species and `p` many of them. */
  title: (w: { n: string; m: string; s: string; p: string }) => string
}

const of = (trait: TraitId, id: string, reward: Reward, title: InviteDef['title']): InviteDef => ({ id, reward, trait, weight: 2, title })
const any = (id: string, reward: Reward, weight: number, title: InviteDef['title']): InviteDef => ({ id, reward, weight, title })

export const INVITES: InviteDef[] = [
  of('showoff', 'backflip', 'guests', ({ n }) => `${n} learned a new trick`),
  of('showoff', 'talent', 'coins', ({ n }) => `${n} won the talent show`),
  of('shy', 'friend', 'baby', ({ n, m }) => `Shy ${n} is sweet on ${m}`),
  of('shy', 'wave', 'guests', ({ n }) => `${n} waved at someone!`),
  of('sleepy', 'pillow', 'coins', ({ n }) => `${n} starred in a pillow ad`),
  of('sleepy', 'snore', 'guests', ({ n }) => `Everyone wants to hear ${n} snore`),
  of('zoomer', 'race', 'coins', ({ n }) => `${n} won the big race`),
  of('zoomer', 'laps', 'guests', ({ n }) => `${n} is out for a lap record`),
  of('goofball', 'bucket', 'guests', ({ n }) => `${n} is wearing a bucket`),
  of('goofball', 'movie', 'coins', ({ n }) => `${n} got a part in a movie`),
  of('cuddler', 'nest', 'baby', ({ n, m }) => `${n} is making a nest with ${m}`),
  of('cuddler', 'hugs', 'guests', ({ n }) => `${n} is giving out free hugs`),
  of('curious', 'wallet', 'coins', ({ n }) => `${n} found a lost wallet`),
  of('curious', 'hat', 'guests', ({ n }) => `${n} borrowed a guest's hat`),
  { ...any('duo', 'guests', 3, ({ n, m }) => `${n} and ${m} are best friends`), pals: true },
  { ...any('game', 'coins', 3, ({ n, m }) => `${n} taught ${m} a new game`), pals: true },
  any('school', 'guests', 1.5, ({ p }) => `A school class loves ${p}`),
  any('birthday', 'guests', 1.5, ({ n }) => `It's ${n}'s birthday!`),
  any('cover', 'coins', 1.5, ({ n }) => `A magazine wants ${n} on the cover`),
  any('letter', 'coins', 1.5, ({ n }) => `${n} got a letter from a fan`),
  any('truck', 'sale', 2.5, () => 'The animal truck is in town'),
  any('orphan', 'join', 3, ({ s }) => `A baby ${s} needs a home`),
  any('pair', 'baby', 1.5, ({ n, m }) => `${n} and ${m} are inseparable`),
  any('rainbow', 'rainbow', 1, ({ p }) => `A rainbow over the ${p}`),
]
export const INVITE_BY_ID = Object.fromEntries(INVITES.map((i) => [i.id, i]))
