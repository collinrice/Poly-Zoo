export type ArmId = 'habitat' | 'family' | 'paths'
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

/**
 * Three arms, one for each thing you do: landscape, look after families and lay paths. Each makes a button you already use do more.
 * The first upgrade of an arm opens the others.
 */
export const RESEARCH: ResearchNode[] = [
  { id: 'reeds', arm: 'habitat', from: null, side: 0, cost: 0, name: 'Reeds', text: 'Grass beside water grows into reeds, everywhere in your zoo.', brief: 'Grass beside water', icon: 'h0' },
  { id: 'forest', arm: 'habitat', from: 'reeds', side: -1, cost: 0, name: 'Forest', text: 'Three trees together grow into a forest, everywhere in your zoo.', brief: '3 trees together', icon: 'h4' },
  { id: 'deep', arm: 'habitat', from: 'reeds', side: 0, cost: 0, name: 'Deep Water', text: 'Three waters together turn into deep water, everywhere in your zoo.', brief: '3 water together', icon: 'h3' },
  { id: 'den', arm: 'habitat', from: 'reeds', side: 1, cost: 0, name: 'Dens', text: 'Three rocks together pile up into a den, everywhere in your zoo.', brief: '3 rocks together', icon: 'h5' },
  { id: 'beach', arm: 'habitat', from: 'reeds', side: -0.5, ring: 2, cost: 0, name: 'Beach', text: 'Sand beside water turns into a beach, everywhere in your zoo.', brief: 'Sand beside water', icon: 'h1' },
  { id: 'ice', arm: 'habitat', from: 'reeds', side: 0.5, ring: 2, cost: 0, name: 'Ice', text: 'Snow beside water freezes into ice, everywhere in your zoo.', brief: 'Snow beside water', icon: 'h2' },

  { id: 'nest', arm: 'family', from: null, side: 0, cost: 15, name: 'Nests', text: 'Each land gets a nest for one happy home. Babies come about twice as fast there.', brief: 'Babies twice as fast', icon: 'nest' },
  { id: 'share', arm: 'family', from: 'nest', side: -1, cost: 60, name: 'Shared Homes', text: 'Friends can move in with a happy family. They share the ground and the space, and draw extra guests together.', brief: 'Friends move in', icon: 'friends' },
  { id: 'pals', arm: 'family', from: 'share', side: -0.65, cost: 100, name: 'Pen Pals', text: 'Kids who leave for another zoo write home. About 1 in 5 has met an animal from a land you don\'t have.', brief: 'Kids find new animals', icon: 'letter' },
  { id: 'move', arm: 'family', from: 'nest', side: 0, cost: 80, name: 'Moving Day', text: 'Someone born in your zoo can start a home of their own. A partner joins them for free.', brief: 'Kids start a new home', icon: 'send' },
  { id: 'great', arm: 'family', from: 'move', side: -0.2, cost: 400, name: 'Great Herds', text: 'Homes can grow to 48 tiles. A family that fills one is a great herd. It gets a statue, and 20 more guests.', brief: 'Fill 48 tiles', icon: 'statue' },
  { id: 'toys', arm: 'family', from: 'nest', side: 1, cost: 60, name: 'Toys', text: 'Buy a ball, a slide or a waterfall for a happy home. Animals at play earn more points toward your stars.', brief: 'Points for coins', icon: 'toy' },
  { id: 'twins', arm: 'family', from: 'toys', side: 0.3, cost: 220, name: 'Twins', text: 'Babies from a nest often come in pairs, about 1 time in 2.', brief: 'Pairs from a nest', icon: 'twins' },
  { id: 'golden', arm: 'family', from: 'toys', side: 0.95, cost: 900, name: 'Golden Eggs', text: 'About 1 in 5 babies from a nest is golden. Each golden animal draws 8 more guests.', brief: 'Golden babies from a nest', icon: 'goldegg' },

  { id: 'plaza', arm: 'paths', from: null, side: 0, cost: 15, name: 'Plazas', text: 'Four path tiles in a square open up into a plaza, where hungry guests buy snacks.', brief: '4 path tiles in a square', icon: 'plaza' },
  { id: 'lookout', arm: 'paths', from: 'plaza', side: -1, cost: 80, name: 'Lookouts', text: 'A path that ends beside a home turns into a lookout. It fits 9 guests, not 3.', brief: 'Where a path ends', icon: 'lookout' },
  { id: 'lanterns', arm: 'paths', from: 'plaza', side: 0, cost: 350, name: 'Lantern Night', text: 'Hang lanterns along your paths for an evening. Half as many guests again come, and some nights a tour bus does too.', brief: 'A big evening, for coins', icon: 'lantern' },
  { id: 'boardwalk', arm: 'paths', from: 'plaza', side: 1, cost: 100, name: 'Boardwalks', text: 'A path over water turns into a boardwalk. It fits 6 guests on each tile, not 3.', brief: 'Path over water', icon: 'boardwalk' },
  { id: 'tunnel', arm: 'paths', from: 'boardwalk', side: 0.8, cost: 700, name: 'Glass Tunnels', text: 'Paths can run right through a home. A glass tunnel fits 12 guests on each tile.', brief: 'Path through a home', icon: 'tunnel' },
]
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]))
