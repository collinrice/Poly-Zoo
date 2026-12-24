/** Says in plain words how an exhibit is doing, what would help most and what that is worth. */
import { SPECIES_BY_ID } from '../data/species.ts'
import type { ExhibitInfo } from '../sim/derive.ts'
import { TERRAIN_NAMES, type Exhibit } from '../sim/types.ts'

export interface Advice { text: string; short: string; fix: 'pick' | 'paint' | 'room' | 'path' | '' }

export function advise(e: Exhibit, i: ExhibitInfo): Advice {
  if (!e.species) return { text: 'Choose who lives here', short: 'needs animals', fix: 'pick' }
  const land = i.needs.find((n) => !n.ok)
  if (land) {
    const k = land.want - land.have, name = TERRAIN_NAMES[land.kind], many = k > 1 && (name === 'tree' || name === 'rock') ? `${name}s` : name
    return { text: `Paint ${k} more ${many}${SPECIES_BY_ID[e.species].pool && land.kind === 3 ? ' in one pool' : ''}`, short: `need ${many === 'tree' || many === 'rock' ? `a ${many}` : `more ${many}`}`, fix: 'paint' }
  }
  if (!i.spots) return { text: 'Happy, but no one can see them', short: 'need a path', fix: 'path' }
  if (i.guests < i.draw) return { text: `More path lets ${i.draw - i.guests} more guests in`, short: 'need more path', fix: 'path' }
  if (i.full) return { text: 'Happy! More room brings babies', short: 'are full', fix: 'room' }
  if (i.canBreed) return { text: e.nest > 1 ? 'Happy! A baby could come any day' : 'Happy, and settling in', short: 'are happy', fix: '' }
  return { text: 'Happy, with a great view', short: 'are happy', fix: '' }
}
