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
  /** The same in two or three words, for the map. */
  brief: string
  icon: string
}

/** Each arm is about one group: keepers, babies or guests. Its first upgrade opens three choices, and one leads on to a finale. */
export const RESEARCH: ResearchNode[] = [
  { id: 'keepers', arm: 'care', from: null, side: 0, cost: 15, name: 'Zoo Keepers', text: 'Keepers join your zoo and do all the painting for free.', brief: 'Free painting', icon: 'keeper' },
  { id: 'handy', arm: 'care', from: 'keepers', side: -1, cost: 50, name: 'Handy Keepers', text: 'Keepers put up fences and paths for free too.', brief: 'Free fences and paths', icon: 'hammer' },
  { id: 'cozy', arm: 'care', from: 'keepers', side: 0, cost: 120, name: 'Cozy Corners', text: 'Keepers find room for more. Every animal needs 1 tile less.', brief: '1 tile less each', icon: 'space' },
  { id: 'feeding', arm: 'care', from: 'keepers', side: 1, cost: 160, name: 'Feeding Time', text: 'Keepers sometimes feed the animals by hand, and twice the crowd comes to watch.', brief: 'Sometimes twice the crowd', icon: 'bucket' },
  { id: 'famous', arm: 'care', from: 'feeding', side: 1, cost: 600, name: 'Star Keepers', text: 'Keepers become famous. Feeding time comes three times as often.', brief: 'Feeding 3 times as often', icon: 'star' },

  { id: 'nests', arm: 'family', from: null, side: 0, cost: 15, name: 'Soft Nests', text: 'Babies arrive about a day sooner.', brief: 'Babies a day sooner', icon: 'nest' },
  { id: 'gifts', arm: 'family', from: 'nests', side: -1, cost: 50, name: 'Baby Gifts', text: 'Babies get presents. Visitors leave a few coins at every birth.', brief: 'Coins at every birth', icon: 'gift' },
  { id: 'little', arm: 'family', from: 'nests', side: 0, cost: 80, name: 'Snuggle Up', text: 'Babies take up no room until they are grown.', brief: 'Babies need no room', icon: 'heart' },
  { id: 'twins', arm: 'family', from: 'nests', side: 1, cost: 160, name: 'Twins', text: 'Babies sometimes arrive in pairs.', brief: 'Sometimes two at once', icon: 'twins' },
  { id: 'fever', arm: 'family', from: 'twins', side: 1, cost: 600, name: 'Baby Fever', text: 'Babies are the talk of the town. Each one draws 6 more guests.', brief: '6 guests per baby', icon: 'baby' },

  { id: 'snacks', arm: 'crowd', from: null, side: 0, cost: 15, name: 'Snack Cart', text: 'Guests sometimes buy a snack for an extra coin.', brief: 'Now and then 1 coin', icon: 'snack' },
  { id: 'wide', arm: 'crowd', from: 'snacks', side: -1, cost: 80, name: 'Wide Paths', text: 'Guests fit closer together. Each path tile holds 5, not 3.', brief: '5 guests per path tile', icon: 'path' },
  { id: 'toys', arm: 'crowd', from: 'snacks', side: 0, cost: 100, name: 'Balloons', text: 'Guests sometimes take home a balloon for 5 coins.', brief: 'Now and then 5 coins', icon: 'balloon' },
  { id: 'friends', arm: 'crowd', from: 'snacks', side: 1, cost: 160, name: 'Bring a Friend', text: 'Guests sometimes bring a friend along.', brief: 'Sometimes one more guest', icon: 'friends' },
  { id: 'bus', arm: 'crowd', from: 'friends', side: 1, cost: 600, name: 'Tour Bus', text: 'Guests sometimes come by the busload, and the whole crowd doubles.', brief: 'Sometimes a double day', icon: 'bus' },
]
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]))
