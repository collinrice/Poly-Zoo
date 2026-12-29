export type ArmId = 'habitat' | 'family' | 'crowd'
export interface ResearchNode {
  id: string
  arm: ArmId
  /** The upgrade this one grows out of, or null for the three beside the hub. */
  from: string | null
  /** Where it sits among its siblings, from -1 on the left to 1 on the right. */
  side: number
  /** Steps from the hub, if that is not one more than the upgrade it grows out of. */
  ring?: number
  /** Coins. Habitats are priced by how many you know already: see BAL.habitatCost. */
  cost: number
  name: string
  text: string
  /** The same in two or three words, for the map. */
  brief: string
  icon: string
}

/** Three arms: habitats to paint with, babies and guests. The first upgrade of an arm opens the others. */
export const RESEARCH: ResearchNode[] = [
  { id: 'reeds', arm: 'habitat', from: null, side: 0, cost: 0, name: 'Reeds', text: 'Grass beside water grows into reeds, everywhere in your zoo.', brief: 'Grass beside water', icon: 'h0' },
  { id: 'forest', arm: 'habitat', from: 'reeds', side: -1, cost: 0, name: 'Forest', text: 'Three trees together grow into a forest, everywhere in your zoo.', brief: '3 trees together', icon: 'h4' },
  { id: 'deep', arm: 'habitat', from: 'reeds', side: 0, cost: 0, name: 'Deep Water', text: 'Three waters together turn into deep water, everywhere in your zoo.', brief: '3 water together', icon: 'h3' },
  { id: 'den', arm: 'habitat', from: 'reeds', side: 1, cost: 0, name: 'Dens', text: 'Three rocks together pile up into a den, everywhere in your zoo.', brief: '3 rocks together', icon: 'h5' },
  { id: 'beach', arm: 'habitat', from: 'reeds', side: -0.5, ring: 2, cost: 0, name: 'Beach', text: 'Sand beside water turns into a beach, everywhere in your zoo.', brief: 'Sand beside water', icon: 'h1' },
  { id: 'ice', arm: 'habitat', from: 'reeds', side: 0.5, ring: 2, cost: 0, name: 'Ice', text: 'Snow beside water freezes into ice, everywhere in your zoo.', brief: 'Snow beside water', icon: 'h2' },

  { id: 'nests', arm: 'family', from: null, side: 0, cost: 15, name: 'Soft Nests', text: 'Babies arrive about a day sooner.', brief: 'Babies a day sooner', icon: 'nest' },
  { id: 'gifts', arm: 'family', from: 'nests', side: -1, cost: 50, name: 'Baby Gifts', text: 'Babies get presents. Visitors leave 8 to 20 coins for each one.', brief: '8 to 20 coins per baby', icon: 'gift' },
  { id: 'little', arm: 'family', from: 'nests', side: 0, cost: 80, name: 'Snuggle Up', text: 'Babies take up no room until they are grown, so the next one can come sooner.', brief: 'Babies need no room', icon: 'heart' },
  { id: 'twins', arm: 'family', from: 'nests', side: 1, cost: 160, name: 'Twins', text: 'Babies sometimes arrive in pairs: about 3 births in 10.', brief: '3 births in 10 are twins', icon: 'twins' },
  { id: 'fever', arm: 'family', from: 'twins', side: 1, cost: 600, name: 'Baby Fever', text: 'Babies are the talk of the town. Each one draws 6 more guests until it is grown.', brief: '+6 guests per baby', icon: 'baby' },

  { id: 'snacks', arm: 'crowd', from: null, side: 0, cost: 15, name: 'Snack Cart', text: 'Guests get hungry. About 1 in 5 buys a snack for 1 coin.', brief: '1 in 5 pays 1 coin more', icon: 'snack' },
  { id: 'wide', arm: 'crowd', from: 'snacks', side: -1, cost: 80, name: 'Wide Paths', text: 'Guests fit closer together. Each path tile holds 5, not 3.', brief: '5 guests per path tile', icon: 'path' },
  { id: 'toys', arm: 'crowd', from: 'snacks', side: 0, cost: 100, name: 'Balloons', text: 'Guests love balloons. About 1 in 25 takes one home for 5 coins.', brief: '1 in 25 pays 5 coins', icon: 'balloon' },
  { id: 'friends', arm: 'crowd', from: 'snacks', side: 1, cost: 160, name: 'Bring a Friend', text: 'Guests tell their friends. About 1 in 10 brings one along.', brief: '1 in 10 brings a friend', icon: 'friends' },
  { id: 'bus', arm: 'crowd', from: 'friends', side: 1, cost: 600, name: 'Tour Bus', text: 'Guests come by the busload about 1 day in 5, and the whole crowd doubles.', brief: '1 day in 5, twice the crowd', icon: 'bus' },
]
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]))
