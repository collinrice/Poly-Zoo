export type ArmId = 'care' | 'family' | 'crowd'
export interface ResearchNode {
  id: string
  arm: ArmId
  ring: 1 | 2 | 3 | 4
  name: string
  text: string
  icon: string
}

export const RING_COST = [0, 15, 45, 160, 450]

export const RESEARCH: ResearchNode[] = [
  { id: 'garden', arm: 'care', ring: 1, name: 'Garden', text: 'New building. Exhibits around it draw 4 more guests, and it fills in for 2 missing terrain tiles.', icon: 'garden' },
  { id: 'greenthumb', arm: 'care', ring: 2, name: 'Green Thumb', text: 'Painting inside exhibits is free.', icon: 'brush' },
  { id: 'cozy', arm: 'care', ring: 3, name: 'Cozy Homes', text: 'Every exhibit needs 6 less space, so herds can grow.', icon: 'space' },
  { id: 'star', arm: 'care', ring: 4, name: 'Star Care', text: 'Exhibits that stay green for 3 days draw 8 more guests.', icon: 'star' },
  { id: 'nursery', arm: 'family', ring: 1, name: 'Nursery', text: 'New building. Babies arrive a day sooner in exhibits around it.', icon: 'nursery' },
  { id: 'partners', arm: 'family', ring: 2, name: 'Partner Zoos', text: 'Sending an animal to a partner zoo pays double.', icon: 'send' },
  { id: 'twins', arm: 'family', ring: 3, name: 'Twins', text: 'Every third birth is twins, if there is room.', icon: 'twins' },
  { id: 'proud', arm: 'family', ring: 4, name: 'Proud Parents', text: 'Each baby draws 6 more guests instead of 2.', icon: 'heart' },
  { id: 'snack', arm: 'crowd', ring: 1, name: 'Snack Stand', text: 'New building. Earns 3 coins a day for each visited exhibit around it.', icon: 'snack' },
  { id: 'wide', arm: 'crowd', ring: 2, name: 'Wide Paths', text: 'Each viewing spot holds 5 guests instead of 3.', icon: 'path' },
  { id: 'treats', arm: 'crowd', ring: 3, name: 'Tasty Treats', text: 'Snack stands pay triple.', icon: 'coin' },
  { id: 'gate', arm: 'crowd', ring: 4, name: 'Grand Gate', text: 'Earn 1 extra coin for every 3 guests.', icon: 'gate' },
]
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]))
