export const BAL = {
  startCoins: 85,
  /** Animal and upgrade prices grow with each plot, so coins keep mattering. */
  priceByPlots: [1, 1.7, 2.7, 4.2, 6.2, 8.5],
  /** Each other home a species already has adds this much to its price, so variety pays. */
  sameAgain: 1,
  daysPerSeason: 15,
  seasons: 6,
  minFence: 9,
  maxFence: 36,
  /** The same once great herds are learned. A family big enough to fill such a home is one, and draws this many more guests. */
  greatFence: 48,
  great: 20,
  tileCost: 1,
  /** Guests who fit on a tile of path by a fence, and on its special forms. */
  fits: { path: 3, boardwalk: 6, lookout: 9, tunnel: 12 },
  /** Chance of a baby on each day since the family settled in or last had one. It averages four days. */
  babyChance: [0, 0.15, 0.3, 0.45, 0.7, 1],
  /** The same in a home with a nest. It averages two days. */
  nestChance: [0.3, 0.6, 1],
  /** How often a nest brings twins, with that upgrade. */
  twins: 0.5,
  /** How often a baby takes after a parent. */
  takesAfter: 0.6,
  /** How often a baby is born golden, how much more often with a golden parent, and in a nest with that upgrade. */
  golden: 0.04,
  goldenParent: 0.16,
  goldenNest: 0.2,
  /** Spare tiles that a shared home needs on top of the ground its animals want. */
  elbow: 3,
  /** Extra guests who come to see two kinds of friends together, once both are happy. */
  bond: 5,
  /** Extra guests a golden animal draws. */
  goldenDraw: 8,
  growDays: 3,
  /** Guests each plaza can serve, and how many of them buy a snack for a coin. */
  plaza: { serves: 60, snack: 0.33 },
  /** A lantern night: coins for each guest expected, the share that comes on top, and how often a bus brings as many again. */
  lantern: { price: 2, extra: 0.5, bus: 0.25 },
  /** How often a letter comes back from a faraway zoo, by how many sent before went without. One a day can bring one. */
  letter: [0.13, 0.13, 0.14, 0.16, 0.2, 0.3, 0.5, 1],
  /** Price of the next habitat, by how many are known already. */
  habitatCost: [15, 50, 90, 150, 220, 300],
  /** Share of the crowd that comes to a home by how well it suits: a need is missing, comfortable, or thriving with a favorite. */
  crowd: { red: 0.25, yellow: 0.5, green: 1 },
  researchFromDay: 3,
  /** Morning cards begin on this day of the first season. */
  cardsFromDay: 4,
  /** Chance of cards on each day since the last ones. It averages three days. */
  cardChance: [0, 0, 0.35, 0.6, 1],
  /** Coins and guests on a card, as a share of a normal day's guests, and the least they can be. */
  card: { coins: 0.5, minCoins: 10, guests: 0.3, minGuests: 4 },
  /** Coins for the first picture of each moment in a zoo, as a share of a normal day's guests, and the least it can be. */
  photo: { coins: 0.25, min: 10 },
  /** How often there is something to photograph on each day since the last time. */
  photoChance: [0.3, 0.5, 1],
  photoFromDay: 3,
  score: { care: 1, baby: 3, species: 8, guestsPerPoint: 12 },
  /** Season score that earns each star. The last two pull ahead in later seasons, when shared homes, toys and great herds set a careful zoo apart. */
  stars: [
    [33, 62, 95, 116, 142],
    [95, 175, 275, 365, 465],
    [210, 390, 620, 840, 1080],
    [340, 640, 1020, 1430, 1850],
    [500, 950, 1520, 2160, 2830],
    [660, 1250, 1980, 2850, 3800],
  ],
}
