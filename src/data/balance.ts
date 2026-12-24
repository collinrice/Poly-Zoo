export const BAL = {
  startCoins: 75,
  /** Animal and upgrade prices grow with each plot, so coins keep mattering. */
  priceByPlots: [1, 1.9, 3.3, 5, 7.2, 10.5],
  daysPerSeason: 15,
  seasons: 6,
  minFence: 6,
  maxFence: 25,
  tileCost: 1,
  /** Space every exhibit saves with the Cozy Homes upgrade. */
  cozySpace: 6,
  guestsPerSpot: 3,
  babyDays: 4,
  growDays: 3,
  babyDraw: 2,
  /** Coins per birth with Baby Gifts, and per visible species with Souvenirs. */
  babyGift: 15,
  souvenir: 3,
  buildingCost: { garden: 12, nursery: 12, snack: 12 },
  researchFromDay: 3,
  score: { care: 1, baby: 3, species: 6, guestsPerPoint: 12 },
  /** Season score that earns 3 stars. */
  target: [85, 215, 390, 590, 800, 1050],
  starSteps: [0.35, 0.65, 1, 1.22, 1.5],
}
