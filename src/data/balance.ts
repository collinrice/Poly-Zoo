export const BAL = {
  startCoins: 75,
  /** Animal and upgrade prices grow with each plot, so coins keep mattering. */
  priceByPlots: [1, 1.9, 3.3, 5, 7.2, 10.5],
  /** Each other home a species already has adds this much to its price, so variety pays. */
  sameAgain: 1,
  daysPerSeason: 15,
  seasons: 6,
  minFence: 6,
  maxFence: 25,
  tileCost: 1,
  guestsPerSpot: 3,
  /** Chance of a baby on each day since the family settled in or last had one. It averages four days. */
  babyChance: [0, 0.15, 0.3, 0.45, 0.7, 1],
  /** How often a birth is twins, with that upgrade. */
  twins: 0.3,
  growDays: 3,
  /** Extra guests per baby with Baby Fever. */
  fever: 6,
  /** Presents per baby: at least this many coins, and up to `giftMore` on top. */
  gift: 8,
  giftMore: 12,
  /** Everyday luck. Chances are per guest, except feeding (per happy exhibit) and the bus (per day). */
  luck: { snack: 0.2, toy: 0.04, toyCoins: 5, friend: 0.1, feeding: 0.08, famous: 0.24, bus: 0.2 },
  researchFromDay: 3,
  score: { care: 1, baby: 3, species: 6, guestsPerPoint: 12 },
  /** Season score that earns 3 stars. */
  target: [85, 215, 390, 590, 800, 1050],
  starSteps: [0.35, 0.65, 1, 1.22, 1.5],
}
