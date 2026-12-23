/** Says in plain words how an exhibit is doing and what would help most. */
import { SPECIES_BY_ID } from '../data/species.ts'
import type { ExhibitInfo } from '../sim/derive.ts'
import { TERRAIN_NAMES, type Exhibit, type Terrain } from '../sim/types.ts'

export interface Advice { text: string; short: string; fix: 'pick' | 'paint' | 'add' | 'resize' | 'path' | '' }

export function advise(e: Exhibit, i: ExhibitInfo): Advice {
  if (!e.species) return { text: 'Choose who lives here', short: 'needs animals', fix: 'pick' }
  const s = SPECIES_BY_ID[e.species], miss = i.needs.filter((n) => !n.ok)
  const land = miss.find((n) => typeof n.kind === 'number'), herd = miss.find((n) => n.kind === 'herd'), space = miss.find((n) => n.kind === 'space')
  if (land) {
    const k = land.want - land.have, name = TERRAIN_NAMES[land.kind as Terrain], many = k > 1 && (name === 'tree' || name === 'rock') ? `${name}s` : name
    return { text: `Paint ${k} more ${many}${s.pool && land.kind === 3 ? ' in one pool' : ''}`, short: `need ${many}`, fix: 'paint' }
  }
  if (space) return { text: `Too crowded. Add ${space.want - space.have} tiles`, short: 'need more room', fix: 'resize' }
  if (herd) return i.babies ? { text: 'Waiting for the babies to grow up', short: 'are growing up', fix: '' } : { text: `Lonely. Add ${herd.want - herd.have} more`, short: 'want company', fix: 'add' }
  if (!i.spots) return { text: 'Happy, but no one can see them', short: 'need a path', fix: 'path' }
  if (i.spots < i.spotsWanted) return { text: 'Happy, and more guests want to watch', short: 'need more path', fix: 'path' }
  if (i.full) return { text: 'Happy! Resize to make room for babies', short: 'are full', fix: 'resize' }
  if (i.canBreed) { const d = i.nestDays - e.nest; return { text: `Happy! Baby in ${d} ${d === 1 ? 'day' : 'days'}`, short: 'are happy', fix: '' } }
  return { text: 'Happy, with a great view', short: 'are happy', fix: '' }
}
