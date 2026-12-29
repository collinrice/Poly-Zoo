import { describe, expect, it } from 'vitest'
import { parseBackup } from '../src/save/store.ts'
import { newZoo } from '../src/sim/reduce.ts'

const best = { total: 90, stars: 3, zoo: 'Oak Hollow' }
const file = (zoos: unknown[]) => JSON.stringify({ v: 1, active: 1, zoos, album: ['zebra', 'dolphin'], golden: ['zebra'], bestSeason: [best, null, null, null, null, null], bestZoo: null, installSeen: true, guide: null, guideDone: true, tips: ['baby'] })

describe('backups', () => {
  it('bring back zoos, the album and the records', () => {
    const z = newZoo(3), p = parseBackup(file([null, z, null]))!
    expect(p.zoos).toEqual([null, z, null])
    expect(p).toMatchObject({ active: 1, album: ['zebra', 'dolphin'], golden: ['zebra'], guideDone: true })
  })
  it('from before habitats keep the album and records, free the zoo places and start the guide again', () => {
    const p = parseBackup(file([{ ...newZoo(3), v: 5 }, newZoo(4), null]))!
    expect(p.zoos.map((z) => z?.seed ?? null)).toEqual([null, newZoo(4).seed, null])
    expect(p).toMatchObject({ album: ['zebra', 'dolphin'], golden: ['zebra'], bestSeason: [best, null, null, null, null, null], installSeen: true, guide: null, guideDone: false, tips: [] })
  })
  it('that are damaged are turned away', () => {
    for (const bad of ['', '{', '{}', 'null', '[]', file([null]), file([1, 2, 3])]) expect(parseBackup(bad), bad.slice(0, 20)).toBeNull()
  })
})
