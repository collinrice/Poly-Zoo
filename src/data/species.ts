import type { Terrain } from '../sim/types.ts'

export type BiomeId = 'home' | 'savanna' | 'rainforest' | 'arctic' | 'bamboo' | 'wetlands' | 'outback' | 'secret'

export interface Species {
  id: string
  name: string
  plural: string
  biome: BiomeId
  cost: number
  /** Guests drawn by one happy herd. */
  draw: number
  /** Extra guests for each adult beyond the first. */
  extra: number
  /** Tiles of each paint it lives on. */
  needs: Partial<Record<Terrain, number>>
  /** Paints it wants in their special form. Those are its favorites, and what makes it thrive. */
  loves: Terrain[]
  herd: number
  space: number
  fact: string
}

const G = 0, S = 1, N = 2, W = 3, T = 4, R = 5

export const SPECIES: Species[] = [
  { id: 'flamingo', name: 'Flamingo', plural: 'flamingos', biome: 'home', cost: 8, draw: 3, extra: 1, needs: { [W]: 3, [G]: 3 }, loves: [G], herd: 3, space: 4, fact: 'Their pink comes from the food they eat.' },
  { id: 'zebra', name: 'Zebra', plural: 'zebras', biome: 'home', cost: 10, draw: 4, extra: 1, needs: { [G]: 6, [T]: 1 }, loves: [], herd: 2, space: 6, fact: 'No two zebras share the same stripes.' },
  { id: 'otter', name: 'Otter', plural: 'otters', biome: 'home', cost: 14, draw: 5, extra: 1, needs: { [W]: 3, [R]: 3 }, loves: [R], herd: 2, space: 6, fact: 'Sea otters hold paws so they do not drift apart.' },
  { id: 'dolphin', name: 'Dolphin', plural: 'dolphins', biome: 'home', cost: 30, draw: 12, extra: 3, needs: { [W]: 10, [R]: 1 }, loves: [W], herd: 2, space: 9, fact: 'Each dolphin has its own signature whistle.' },

  { id: 'giraffe', name: 'Giraffe', plural: 'giraffes', biome: 'savanna', cost: 38, draw: 12, extra: 3, needs: { [G]: 5, [T]: 4 }, loves: [T], herd: 2, space: 9, fact: 'A giraffe sleeps for only a few hours a day.' },
  { id: 'lion', name: 'Lion', plural: 'lions', biome: 'savanna', cost: 50, draw: 16, extra: 4, needs: { [S]: 5, [G]: 2, [R]: 3 }, loves: [R], herd: 2, space: 9, fact: 'A roar can be heard from miles away.' },
  { id: 'elephant', name: 'Elephant', plural: 'elephants', biome: 'savanna', cost: 75, draw: 23, extra: 6, needs: { [S]: 4, [W]: 3, [T]: 2 }, loves: [S], herd: 2, space: 12, fact: 'Elephants greet each other with their trunks.' },

  { id: 'toucan', name: 'Toucan', plural: 'toucans', biome: 'rainforest', cost: 24, draw: 9, extra: 2, needs: { [T]: 6 }, loves: [T], herd: 3, space: 4, fact: 'That huge beak is surprisingly light.' },
  { id: 'gorilla', name: 'Gorilla', plural: 'gorillas', biome: 'rainforest', cost: 52, draw: 17, extra: 4, needs: { [T]: 5, [G]: 3 }, loves: [T], herd: 2, space: 9, fact: 'Gorillas build a new nest every night.' },
  { id: 'tiger', name: 'Tiger', plural: 'tigers', biome: 'rainforest', cost: 68, draw: 21, extra: 5, needs: { [T]: 3, [W]: 3, [G]: 4 }, loves: [G], herd: 2, space: 12, fact: 'Tigers love to swim.' },

  { id: 'penguin', name: 'Penguin', plural: 'penguins', biome: 'arctic', cost: 22, draw: 8, extra: 2, needs: { [N]: 4, [W]: 3 }, loves: [N], herd: 3, space: 4, fact: 'Some penguins give pebbles as gifts.' },
  { id: 'seal', name: 'Seal', plural: 'seals', biome: 'arctic', cost: 40, draw: 13, extra: 3, needs: { [W]: 5, [N]: 2, [R]: 1 }, loves: [N], herd: 2, space: 6, fact: 'Seals can nap underwater.' },
  { id: 'polarbear', name: 'Polar Bear', plural: 'polar bears', biome: 'arctic', cost: 72, draw: 22, extra: 6, needs: { [N]: 5, [W]: 4 }, loves: [N], herd: 2, space: 12, fact: 'Under white fur, their skin is black.' },

  { id: 'redpanda', name: 'Red Panda', plural: 'red pandas', biome: 'bamboo', cost: 30, draw: 10, extra: 3, needs: { [T]: 4, [R]: 1 }, loves: [T], herd: 2, space: 6, fact: 'They use their tails as blankets.' },
  { id: 'panda', name: 'Panda', plural: 'pandas', biome: 'bamboo', cost: 60, draw: 19, extra: 5, needs: { [T]: 6, [G]: 3 }, loves: [T], herd: 2, space: 9, fact: 'A panda can eat bamboo for half the day.' },
  { id: 'snowleopard', name: 'Snow Leopard', plural: 'snow leopards', biome: 'bamboo', cost: 70, draw: 22, extra: 5, needs: { [N]: 4, [R]: 4 }, loves: [R], herd: 2, space: 12, fact: 'Snow leopards cannot roar.' },

  { id: 'capybara', name: 'Capybara', plural: 'capybaras', biome: 'wetlands', cost: 24, draw: 9, extra: 2, needs: { [W]: 3, [G]: 4 }, loves: [G], herd: 3, space: 4, fact: 'Birds love to ride on capybaras.' },
  { id: 'crocodile', name: 'Crocodile', plural: 'crocodiles', biome: 'wetlands', cost: 46, draw: 15, extra: 4, needs: { [W]: 4, [S]: 4 }, loves: [S], herd: 2, space: 9, fact: 'Crocodiles have been around since the dinosaurs.' },
  { id: 'hippo', name: 'Hippo', plural: 'hippos', biome: 'wetlands', cost: 66, draw: 21, extra: 5, needs: { [W]: 8, [G]: 3 }, loves: [W], herd: 2, space: 12, fact: 'Hippos make their own pink sunscreen.' },

  { id: 'emu', name: 'Emu', plural: 'emus', biome: 'outback', cost: 26, draw: 9, extra: 2, needs: { [S]: 5, [G]: 2 }, loves: [], herd: 2, space: 6, fact: 'Emu dads sit on the eggs.' },
  { id: 'koala', name: 'Koala', plural: 'koalas', biome: 'outback', cost: 44, draw: 15, extra: 4, needs: { [T]: 6 }, loves: [T], herd: 2, space: 6, fact: 'Koalas can sleep twenty hours a day.' },
  { id: 'kangaroo', name: 'Kangaroo', plural: 'kangaroos', biome: 'outback', cost: 58, draw: 18, extra: 5, needs: { [S]: 5, [G]: 2, [R]: 3 }, loves: [R], herd: 2, space: 9, fact: 'A newborn joey is the size of a jellybean.' },

  { id: 'unicorn', name: 'Unicorn', plural: 'unicorns', biome: 'secret', cost: 90, draw: 30, extra: 8, needs: { [W]: 2, [G]: 3, [T]: 3 }, loves: [G, T], herd: 2, space: 9, fact: 'Only seen in zoos where everyone is happy.' },
  { id: 'triceratops', name: 'Triceratops', plural: 'triceratops', biome: 'secret', cost: 120, draw: 38, extra: 10, needs: { [G]: 4, [T]: 4, [R]: 3 }, loves: [T, R], herd: 2, space: 12, fact: 'Sixty-six million years late for its visit.' },
]

export const SPECIES_BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]))

export const SECRET_HINTS: Record<string, string> = {
  unicorn: 'Keep 5 or more exhibits all green for 3 days.',
  triceratops: 'Care for 12 species in one zoo.',
}
