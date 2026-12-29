import { describe, expect, it } from 'vitest'
import { KEEP, readPictures } from '../src/save/photos.ts'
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
  it('from the version before bring their zoos along, with the nearest new upgrades', () => {
    const { nests: _n, pals: _p, unanswered: _u, mailed: _m, lanterns: _l, ...old } = newZoo(5), p = parseBackup(file([null, { ...old, v: 6, research: ['reeds', 'snacks', 'nests', 'toys', 'friends', 'twins', 'fever'] }, null]))!
    expect(p.zoos[1]).toEqual({ ...newZoo(5), research: ['reeds', 'plaza', 'nest', 'boardwalk', 'twins', 'golden'] })
    expect(p).toMatchObject({ active: 1, guideDone: true })
  })
  it('from before posters and photos open as they are', () => {
    const { poster: _a, posters: _b, pastPosters: _c, photos: _d, ...old } = newZoo(6)
    expect(parseBackup(file([old, null, null]))!.zoos[0]).toEqual(newZoo(6))
  })
  it('that are damaged are turned away', () => {
    for (const bad of ['', '{', '{}', 'null', '[]', file([null]), file([1, 2, 3])]) expect(parseBackup(bad), bad.slice(0, 20)).toBeNull()
  })
})

describe('pictures', () => {
  const shot = (day: number, over = {}) => ({ id: 'nap', url: 'data:image/jpeg;base64,/9j/4AAQ', who: 'Emily', species: 'capybara', zoo: 'Oak Hollow', season: 2, day, ...over })
  it('come back in order, without anything that does not belong to them', () => {
    expect(readPictures([shot(1, { extra: 1 }), shot(2, { id: 'flip' })])).toEqual([shot(1), shot(2, { id: 'flip' })])
  })
  it('keep the newest few of each moment', () => {
    const all = Array.from({ length: KEEP + 3 }, (_, i) => shot(i + 1))
    expect(readPictures([...all, shot(1, { id: 'hug' })]).map((p) => [p.id, p.day])).toEqual([...all.slice(-KEEP).map((p) => ['nap', p.day]), ['hug', 1]])
  })
  it('are left out when they are not pictures', () => {
    const bad = [null, 7, 'x', {}, shot(1, { id: 'toString' }), shot(1, { species: 'dragon' }), shot(1, { day: '1' }), shot(1, { who: null }), shot(1, { url: 'https://example.com/a.jpg' }), shot(1, { url: 'data:image/svg+xml;base64,AAAA' }), shot(1, { url: 'data:image/jpeg;base64,AA"onerror="x' })]
    expect(readPictures([...bad, shot(5)])).toEqual([shot(5)])
    for (const list of [null, undefined, {}, 'x']) expect(readPictures(list)).toEqual([])
  })
  it('stay out of the profile when a backup is read', () => {
    expect(parseBackup(JSON.stringify({ ...JSON.parse(file([newZoo(3), null, null])), pictures: [shot(1)] }))).not.toHaveProperty('pictures')
  })
})
