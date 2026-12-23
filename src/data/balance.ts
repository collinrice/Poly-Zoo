export const BAL = {
  startCoins: 65,
  /** Animal and upgrade prices grow with each plot, so coins keep mattering. */
  priceByPlots: [1, 1.9, 3.2, 4.8, 6.6, 9],
  daysPerSeason: 15,
  seasons: 6,
  minFence: 4,
  maxFence: 16,
  tileCost: 1,
  guestsPerSpot: 3,
  babyDays: 4,
  growDays: 3,
  babyDraw: 2,
  buildingCost: { garden: 12, nursery: 12, snack: 12 },
  researchFromDay: 3,
  score: { care: 1, baby: 3, species: 6, guestsPerPoint: 12 },
  /** Season score that earns 3 stars. */
  target: [80, 205, 360, 535, 730, 930],
  starSteps: [0.35, 0.65, 1, 1.22, 1.5],
}
