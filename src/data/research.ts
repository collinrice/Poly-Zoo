export type ArmId = 'care' | 'family' | 'crowd'
export interface ResearchNode {
  id: string
  arm: ArmId
  /** The upgrade this one grows out of, or null for the three beside the hub. */
  from: string | null
  /** Where it sits among its siblings: -1, 0 or 1. */
  side: -1 | 0 | 1
  cost: number
  name: string
  text: string
  icon: string
}

/** Each building opens three choices, and one of those leads on to a finale. */
export const RESEARCH: ResearchNode[] = [
  { id: 'garden', arm: 'care', from: null, side: 0, cost: 15, name: 'Garden', text: 'New building. Exhibits around it draw 4 more guests, and it fills in for 2 missing terrain tiles.', icon: 'garden' },
  { id: 'greenthumb', arm: 'care', from: 'garden', side: -1, cost: 50, name: 'Green Thumb', text: 'Painting inside exhibits is free.', icon: 'brush' },
  { id: 'blooms', arm: 'care', from: 'garden', side: 0, cost: 120, name: 'Big Blooms', text: 'Gardens draw 8 more guests instead of 4.', icon: 'blooms' },
  { id: 'cozy', arm: 'care', from: 'garden', side: 1, cost: 160, name: 'Cozy Homes', text: 'Every exhibit needs 6 less space, so herds can grow.', icon: 'space' },
  { id: 'star', arm: 'care', from: 'cozy', side: 1, cost: 600, name: 'Star Care', text: 'Exhibits that stay green for 3 days draw 8 more guests.', icon: 'star' },

  { id: 'nursery', arm: 'family', from: null, side: 0, cost: 15, name: 'Nursery', text: 'New building. Babies arrive a day sooner in exhibits around it.', icon: 'nursery' },
  { id: 'partners', arm: 'family', from: 'nursery', side: -1, cost: 50, name: 'Partner Zoos', text: 'Sending an animal to a partner zoo pays double.', icon: 'send' },
  { id: 'gifts', arm: 'family', from: 'nursery', side: 0, cost: 80, name: 'Baby Gifts', text: 'Visitors bring 15 coins for every baby born.', icon: 'gift' },
  { id: 'twins', arm: 'family', from: 'nursery', side: 1, cost: 160, name: 'Twins', text: 'Every third birth is twins, if there is room.', icon: 'twins' },
  { id: 'proud', arm: 'family', from: 'twins', side: 1, cost: 600, name: 'Proud Parents', text: 'Each baby draws 6 more guests instead of 2.', icon: 'heart' },

  { id: 'snack', arm: 'crowd', from: null, side: 0, cost: 15, name: 'Snack Stand', text: 'New building. Earns 3 coins a day for each visited exhibit around it.', icon: 'snack' },
  { id: 'wide', arm: 'crowd', from: 'snack', side: -1, cost: 80, name: 'Wide Paths', text: 'Each viewing spot holds 5 guests instead of 3.', icon: 'path' },
  { id: 'souvenirs', arm: 'crowd', from: 'snack', side: 0, cost: 100, name: 'Souvenirs', text: 'Earn 3 coins a day for every species your guests can see.', icon: 'balloon' },
  { id: 'treats', arm: 'crowd', from: 'snack', side: 1, cost: 160, name: 'Tasty Treats', text: 'Snack stands pay triple.', icon: 'coin' },
  { id: 'gate', arm: 'crowd', from: 'treats', side: 1, cost: 600, name: 'Grand Gate', text: 'Earn 1 extra coin for every 3 guests.', icon: 'gate' },
]
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]))
