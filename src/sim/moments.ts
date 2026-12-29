/** Finds what is worth a picture today. Photos only fill the album, so nothing here is part of the rules. */
import type { PhotoId } from '../data/photos.ts'
import type { TraitId } from '../data/traits.ts'
import { everyone, wayOf, type Derived } from './derive.ts'
import type { Zoo } from './types.ts'

/** `animal` is the star of the picture and `mate` who is beside them, if it takes two. */
export interface Moment { id: PhotoId; ex: number; animal: number; mate?: number }
const BY_TRAIT: Record<TraitId, PhotoId> = { showoff: 'flip', sleepy: 'nap', goofball: 'tumble', cuddler: 'hug', zoomer: 'laps', shy: 'shy', curious: 'hello' }

export function momentsOf(z: Zoo, d: Derived): Moment[] {
  const out: Moment[] = []
  for (const e of z.exhibits) {
    const i = d.byId[e.id], all = everyone(e)
    // Someone has to be there to see it.
    if (!i?.guests || i.face === 'red') continue
    const happy = i.face === 'green', add = (id: PhotoId, animal: number, mate?: number) => out.push({ id, ex: e.id, animal, mate })
    for (const [k, f] of [e, ...(e.friend ? [e.friend] : [])].entries()) {
      for (const a of f.animals) {
        const mate = f.animals.find((x) => x !== a)?.id, id = BY_TRAIT[a.trait]
        if (a.baby) add('baby', a.id, f.animals.find((x) => !x.baby)?.id)
        if (a.golden) add('gold', a.id)
        if (id === 'hug' ? happy && mate : id === 'flip' || id === 'tumble' ? happy : true) add(id, a.id, id === 'hug' ? mate : undefined)
        if (f.species === 'dolphin') add('splash', a.id)
        if (f.species === 'unicorn' || f.species === 'triceratops') add('secret', a.id)
      }
      if (i.families[k]?.great) add('herd', f.animals[0].id)
    }
    if (e.friend && happy) add('pals', e.animals[0].id, e.friend.animals[0].id)
    if (e.toy && happy) add(e.toy, all[0].id)
    if (e.tiles.some((t) => z.over[t] && d.linked.has(t) && wayOf(z, t) === 'tunnel')) add('tunnel', all[0].id)
    if (z.lanterns) add('lights', all[0].id)
  }
  return out
}
