/** Every animal has one trait. It shows in how the animal moves, never in how many guests come. */
export type TraitId = 'showoff' | 'shy' | 'sleepy' | 'zoomer' | 'goofball' | 'cuddler' | 'curious'

export interface Trait { name: string; /** As in "Miles is ...". */ a: string; text: string }

export const TRAITS: Record<TraitId, Trait> = {
  showoff: { name: 'Show-off', a: 'a show-off', text: 'Does flips for the crowd' },
  shy: { name: 'Shy', a: 'a shy one', text: 'Likes the quiet corner' },
  sleepy: { name: 'Sleepyhead', a: 'a sleepyhead', text: 'Naps most of the day' },
  zoomer: { name: 'Zoomer', a: 'a zoomer', text: 'Runs laps just for fun' },
  goofball: { name: 'Goofball', a: 'a goofball', text: 'Tumbles for no reason' },
  cuddler: { name: 'Cuddler', a: 'a cuddler', text: 'Stays close to a friend' },
  curious: { name: 'Curious', a: 'a curious one', text: 'Greets guests at the fence' },
}
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[]

/** The trait of an animal that was not born here. It depends only on the zoo and the animal, and housemates differ where they can. */
export function traitFor(seed: number, id: number, taken: TraitId[] = []): TraitId {
  let h = Math.imul(seed ^ Math.imul(id, 0x9e3779b1), 0x85ebca6b)
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  const n = TRAIT_IDS.length, start = (h >>> 0) % n
  for (let i = 0; i < n; i++) { const t = TRAIT_IDS[(start + i) % n]; if (!taken.includes(t)) return t }
  return TRAIT_IDS[start]
}
