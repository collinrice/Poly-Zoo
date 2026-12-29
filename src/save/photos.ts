/** The pictures themselves. They are far bigger than everything else, so they are saved apart from the zoos. */
import { PHOTO_BY_ID, type PhotoId } from '../data/photos.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { get, put } from './db.ts'

export interface Picture { id: PhotoId; url: string; who: string; species: string; zoo: string; season: number; day: number }
/** Newest last. The album keeps a few of each moment. */
export let pictures: Picture[] = []
export const KEEP = 4
export const picturesOf = (id: PhotoId) => pictures.filter((p) => p.id === id)

const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/
const isPicture = (x: unknown): x is Picture => {
  const p = x as Picture | null
  return !!p && typeof p.id === 'string' && Object.hasOwn(PHOTO_BY_ID, p.id) && typeof p.url === 'string' && p.url.length < 2e6 && JPEG.test(p.url)
    && typeof p.who === 'string' && typeof p.species === 'string' && Object.hasOwn(SPECIES_BY_ID, p.species) && typeof p.zoo === 'string' && Number.isInteger(p.season) && Number.isInteger(p.day)
}
/** Reads pictures from storage or a backup and leaves out whatever is not one. */
export function readPictures(list: unknown): Picture[] {
  if (!Array.isArray(list)) return []
  const all = list.filter(isPicture).map(({ id, url, who, species, zoo, season, day }) => ({ id, url, who: who.slice(0, 20), species, zoo: zoo.slice(0, 30), season, day }))
  return all.filter((p, i) => all.slice(i + 1).filter((q) => q.id === p.id).length < KEEP)
}
let chain: Promise<unknown> = Promise.resolve()
const store = () => { chain = chain.then(() => put('photos', pictures)).catch(() => { /* No room or no storage. The picture stays until the game is closed. */ }) }
export const picturesSaved = () => chain
export async function loadPictures() { try { pictures = readPictures(await get('photos')) } catch { /* Private browsing. */ } }
export function setPictures(list: Picture[]) { pictures = list; store() }
/** Puts a picture in the album. The oldest of its kind makes room once there are enough. */
export function addPicture(p: Picture): Picture {
  const own = picturesOf(p.id), old = own.length >= KEEP ? own[0] : null
  pictures = [...pictures.filter((x) => x !== old), p]
  store()
  return p
}
