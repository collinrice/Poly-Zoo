import { BAL } from './balance.ts'

/** What the trees look like. Every season of the zoo is the next time of the year, and free play goes on turning. */
export const TIMES = ['spring', 'summer', 'autumn', 'winter'] as const
export type Time = (typeof TIMES)[number]
export const timeOf = (z: { season: number; day: number }): Time => TIMES[(z.season - 1 + Math.floor((z.day - 1) / BAL.daysPerSeason)) % TIMES.length]
