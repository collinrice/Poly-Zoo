export const BAL = {
  startCoins: 85,
  /** Animal and upgrade prices grow with each plot, so coins keep mattering. */
  priceByPlots: [1, 1.7, 2.7, 3.9, 5.3, 7],
  /** Each other home a species already has adds this much to its price, so variety pays. */
  sameAgain: 1,
  daysPerSeason: 15,
  seasons: 6,
  minFence: 9,
  maxFence: 36,
  tileCost: 1,
  guestsPerSpot: 3,
  /** Chance of a baby on each day since the family settled in or last had one. It averages four days. */
  babyChance: [0, 0.15, 0.3, 0.45, 0.7, 1],
  /** How often a birth is twins, with that upgrade. */
  twins: 0.3,
  /** How often a baby takes after a parent. */
  takesAfter: 0.6,
  /** How often a baby is born golden, and how often with a golden parent. */
  golden: 0.04,
  goldenParent: 0.2,
  growDays: 3,
  /** Extra guests per baby with Baby Fever. */
  fever: 6,
  /** Presents per baby: at least this many coins, and up to `giftMore` on top. */
  gift: 8,
  giftMore: 12,
  /** Everyday luck. Chances are per guest, except the bus (per day). */
  luck: { snack: 0.2, toy: 0.04, toyCoins: 5, friend: 0.1, bus: 0.2 },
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
  score: { care: 1, baby: 3, species: 6, guestsPerPoint: 12 },
  /** Season score that earns 3 stars. */
  target: [70, 150, 300, 540, 790, 1100],
  starSteps: [0.35, 0.65, 1, 1.22, 1.5],
}
