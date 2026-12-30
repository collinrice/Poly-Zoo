/** Trees, rocks, habitats, what paths turn into, nests, lanterns, the gate and the bus. */
import * as THREE from 'three'
import type { BiomeId } from '../data/species.ts'
import type { Time } from '../data/times.ts'
import { ball, box, cone, merge, tint, tube, type Part } from './geo.ts'

const BARK = 0x7a5230

/** Snow on top of a crown in winter. It stays small, so that a tree is never taken for snowy ground. */
const cap = (r: number, x: number, y: number, z: number): Part => ball(0xf3f6f5, r, x, y, z, [1, 0.55, 1])
/** Colors of a crown in each time of the year, from the biggest part to the smallest. */
type Crown = Record<Time, number[]>
const CROWN = {
  home: { spring: [0x62a34a, 0xf5b3c8, 0xf9cbd9], summer: [0x4f8f3c, 0x67a848], autumn: [0xd8762c, 0xeda03c], winter: [0x5c8a5a, 0x74a06c] },
  savanna: { spring: [0x8fae42, 0xf0dc7a], summer: [0x7d9a3a, 0x94b04a], autumn: [0xbf6a2c, 0xd98a3c], winter: [0x7c8c50, 0x93a265] },
  rainforest: { spring: [0x2f7a45, 0x3f9455, 0xf28fb0], summer: [0x2f7a45, 0x3f9455, 0x57ad63], autumn: [0x4a7d3c, 0xc9803a, 0xe2a243], winter: [0x2f7050, 0x3f8660, 0x57ad63] },
  arctic: { spring: [0x4a8f6c, 0x62ab7e], summer: [0x3f7a68, 0x4a8a75], autumn: [0x8a8a42, 0xb99a48], winter: [0x34695c, 0x3f7a68] },
  bamboo: { spring: [0x9cca50, 0x84c052], summer: [0x8fb848, 0x5fa043], autumn: [0xb9a848, 0xdf9a3a], winter: [0x86a552, 0x5f9450] },
  wetlands: { spring: [0x8dbb55, 0xb4d670], summer: [0x6d9a4e, 0x7fae5b], autumn: [0xc98a34, 0xdfa948], winter: [0x68886a, 0x7fa07c] },
  outback: { spring: [0x86a06a, 0xf2cf4a, 0xf6dc78], summer: [0x86a06a, 0x9bb47c, 0x768f5b], autumn: [0xb0603c, 0xd08048, 0xa05434], winter: [0x7a9474, 0x8fa88a, 0x6e8768] },
} satisfies Record<Exclude<BiomeId, 'secret'>, Crown>

const TREES: Record<Exclude<BiomeId, 'secret'>, (c: number[], t: Time) => Part[]> = {
  home: ([a, b, d], t) => [tube(BARK, 0.05, 0.07, 0.3, 0, 0.15, 0), ball(a, 0.27, 0, 0.5, 0, [1, 1.05, 1]), ball(b, 0.17, 0.1, 0.66, 0.06), ...(t === 'spring' ? [ball(d, 0.13, -0.13, 0.6, 0.15, undefined, 0), ball(b, 0.11, 0.2, 0.47, 0.14, undefined, 0)] : t === 'winter' ? [cap(0.17, 0.07, 0.77, 0.03)] : [])],
  savanna: ([a, b], t) => [tube(BARK, 0.035, 0.06, 0.46, 0, 0.23, 0, [0, 0, 0.12]), tube(a, 0.3, 0.36, 0.11, -0.03, 0.52, 0, undefined, 7), tube(b, 0.17, 0.24, 0.09, 0.03, 0.62, 0.02, undefined, 7), ...(t === 'winter' ? [tube(0xf3f6f5, 0.13, 0.17, 0.035, 0.03, 0.68, 0.02, undefined, 7)] : [])],
  rainforest: ([a, b, d], t) => [tube(BARK, 0.05, 0.08, 0.36, 0, 0.18, 0), ball(a, 0.28, 0, 0.5, 0, [1, 0.8, 1]), ball(b, 0.21, -0.05, 0.7, 0.05, [1, 0.8, 1]), ball(d, 0.12, 0.05, 0.85, 0), ...(t === 'spring' ? [ball(d, 0.08, 0.2, 0.6, 0.14, undefined, 0), ball(d, 0.07, -0.15, 0.62, 0.22, undefined, 0)] : t === 'winter' ? [cap(0.11, 0.05, 0.94, 0)] : [])],
  // Snow lies on these all year. There is less of it in spring and summer, and more in winter.
  arctic: ([a, b], t) => { const s = t === 'winter' ? 1.2 : t === 'spring' ? 0.75 : 1; return [tube(BARK, 0.045, 0.06, 0.16, 0, 0.08, 0), cone(a, 0.29, 0.36, 0, 0.32, 0), cone(0xf3f6f5, 0.21 * s, 0.2 * s, 0, 0.44 + (1 - s) * 0.1, 0), cone(b, 0.21, 0.3, 0, 0.58, 0), cone(0xf3f6f5, 0.13 * s, 0.17 * s, 0, 0.71, 0)] },
  bamboo: ([a, b], t) => [[-0.15, -0.1, 0.8], [0.08, -0.17, 0.95], [0.17, 0.1, 0.72], [-0.06, 0.15, 0.9]].flatMap(([x, z, h]) => [
    tube(a, 0.035, 0.035, h, x, h / 2, z, undefined, 5), box(0x6d9434, 0.085, 0.025, 0.085, x, h * 0.35, z), box(0x6d9434, 0.085, 0.025, 0.085, x, h * 0.65, z), cone(b, 0.11, 0.2, x, h + 0.04, z, undefined, 4), ...(t === 'winter' ? [cone(0xf3f6f5, 0.065, 0.11, x, h + 0.095, z, undefined, 4)] : [])]),
  wetlands: ([a, b], t) => [tube(BARK, 0.05, 0.09, 0.34, 0, 0.17, 0), ball(a, 0.27, 0, 0.52, 0, [1.1, 0.75, 1.1]), ...[0, 1, 2, 3, 4].map((i) => box(b, 0.09, 0.26, 0.09, Math.cos(i * 1.256) * 0.24, 0.24, Math.sin(i * 1.256) * 0.24, undefined, 1.3)), ...(t === 'winter' ? [cap(0.19, 0, 0.67, 0)] : [])],
  outback: ([a, b, d], t) => [tube(0xd8c7ad, 0.045, 0.06, 0.4, 0, 0.2, 0, [0, 0, -0.1]), ball(a, 0.21, 0.08, 0.52, 0, [1, 0.8, 1]), ball(b, 0.17, -0.13, 0.62, 0.05, [1, 0.8, 1]), ball(d, 0.13, 0.05, 0.72, -0.05), ...(t === 'winter' ? [cap(0.11, 0.05, 0.81, -0.05), cap(0.12, -0.13, 0.73, 0.05)] : [])],
}
const ROCK_COLORS: Record<string, [number, number]> = {
  home: [0x9b9a94, 0xb5b3ab], savanna: [0xb08a62, 0xc9a67a], rainforest: [0x7f8a83, 0x9aa59b], arctic: [0x9fb4c2, 0xe9f1f4], bamboo: [0x8d9199, 0xabafb5], wetlands: [0x8a8a7a, 0xa5a592], outback: [0xb5583a, 0xd0734e],
}
/** Stone differs only in color from land to land, so nearly all of it is drawn in one go. Snowy peaks have white tops and stay apart. */
export type Stone = 'plain' | 'arctic'
export const stoneOf = (b: BiomeId): Stone => (b === 'arctic' ? 'arctic' : 'plain')
export const stoneColor = (b: BiomeId) => (b === 'arctic' ? 0xffffff : ROCK_COLORS[b][1])
/** Plain stone is white here, a little darker for the big lump, and takes its color from the land. */
const STONES: Record<Stone, [big: number, small: number, hole: number]> = { plain: [0xd7d7d7, 0xffffff, 0x403835], arctic: [...ROCK_COLORS.arctic, 0x2c2522] }
const cache = new Map<string, THREE.BufferGeometry>()
const memo = (key: string, make: () => Part[]) => { let g = cache.get(key); if (!g) cache.set(key, (g = merge(make()))); return g }

export const treeGeometry = (b: Exclude<BiomeId, 'secret'>, t: Time) => memo(`tree-${b}-${t}`, () => TREES[b](CROWN[b][t], t))
export const rockGeometry = (k: Stone) => memo(`rock-${k}`, () => {
  const [a, c] = STONES[k]
  return [ball(a, 0.27, -0.05, 0.13, 0.03, [1.1, 0.85, 1], 0, [0.3, 0.4, 0]), ball(c, 0.17, 0.2, 0.09, -0.13, [1, 0.9, 1], 0, [0.8, 0, 0.3]), ball(c, 0.13, 0.13, 0.07, 0.24, [1, 0.8, 1], 0)]
})
export const tuftGeometry = () => memo('tuft', () => [cone(0xffffff, 0.035, 0.15, 0, 0.07, 0, [0, 0, 0.15], 4), cone(0xffffff, 0.03, 0.12, 0.05, 0.05, 0.03, [0, 0, -0.35], 4), cone(0xffffff, 0.03, 0.1, -0.05, 0.05, -0.02, [0, 0, 0.5], 4)])

/** What grows on ground in its special form. Deep water needs only a deeper blue, and a forest its own bigger trees. */
export const reedsGeometry = () => memo('reeds', () => [[-0.3, -0.22, 0.42], [-0.12, 0.2, 0.5], [0.1, -0.12, 0.44], [0.3, 0.16, 0.54], [-0.32, 0.3, 0.34], [0.28, -0.32, 0.38], [0.02, 0.36, 0.4], [-0.05, -0.36, 0.33]].flatMap(([x, z, h], i) => [
  tube(i % 2 ? 0x5f9440 : 0x75aa4c, 0.016, 0.026, h, x, h / 2, z, [0, 0, (i % 3 - 1) * 0.08], 4), ...(i < 5 ? [tube(0x7a4a26, 0.04, 0.04, 0.14, x - (i % 3 - 1) * h * 0.08, h + 0.02, z, undefined, 6)] : [cone(0x8cc25a, 0.05, h * 0.9, x + 0.05, h * 0.42, z, [0, 0, -0.25], 4)])]))
export const beachGeometry = () => memo('beach', () => [
  ...[0, 1, 2, 3, 4].map((i) => box(0xf08a6a, 0.055, 0.035, 0.17, -0.2 + Math.sin(i * 1.2566) * 0.07, 0, -0.16 + Math.cos(i * 1.2566) * 0.07, [0, i * 1.2566, 0], 0.5)),
  cone(0xfff6ea, 0.085, 0.12, 0.24, 0.05, 0.06, [0.5, 0, 0.6], 6), ball(0xf3cfd4, 0.06, 0.08, 0.03, 0.3, [1.2, 0.6, 1]), ball(0xd9c09a, 0.05, 0.32, 0.02, -0.3, [1.2, 0.6, 1]), tube(0xb08d62, 0.035, 0.045, 0.42, -0.22, 0.04, 0.24, [0, 0.5, Math.PI / 2], 5)])
export const iceGeometry = () => memo('ice', () => [box(0xd6f1fb, 0.9, 0.09, 0.9, 0, 0, 0, undefined, 0.92), box(0xf7fdff, 0.34, 0.16, 0.28, -0.2, 0.06, -0.22, [0, 0.4, 0], 0.7), box(0xa9dff2, 0.2, 0.26, 0.2, 0.26, 0.06, 0.2, [0, 0.8, 0], 0.55), box(0xe9f8fd, 0.13, 0.13, 0.13, 0.06, 0.06, 0.32, [0, 0.2, 0], 0.6), box(0xffffff, 0.4, 0.005, 0.035, 0.12, 0.092, -0.06, [0, 0.7, 0])])
export const denGeometry = (k: Stone) => memo(`den-${k}`, () => { const [a, c, hole] = STONES[k]; return [
  ball(a, 0.42, -0.04, 0.26, -0.06, [1.15, 1, 0.95], 0, [0.3, 0.4, 0]), ball(c, 0.27, 0.26, 0.3, -0.16, [1, 1.1, 1], 0, [0.8, 0, 0.3]), ball(c, 0.23, -0.26, 0.52, -0.12, [1.1, 0.8, 1], 0, [0.2, 0.7, 0]),
  ball(hole, 0.17, 0.08, 0.13, 0.27, [1, 1.05, 0.7], 1), ball(a, 0.12, 0.36, 0.07, 0.26, [1, 0.8, 1], 0), ball(c, 0.1, -0.32, 0.06, 0.32, [1, 0.8, 1], 0)] })
export const underGeometry = () => memo('under', () => [ball(0x3f7a35, 0.12, -0.3, 0.07, 0.26, [1.2, 0.8, 1]), ball(0x5f9a45, 0.1, 0.3, 0.06, 0.3, [1.2, 0.8, 1]), ball(0x4a8a3c, 0.1, 0.32, 0.06, -0.24, [1, 0.9, 1]), tube(0xf6efe0, 0.02, 0.025, 0.09, 0.08, 0.045, 0.36, undefined, 5), cone(0xe2543f, 0.06, 0.06, 0.08, 0.11, 0.36, undefined, 6)])

const wheel = (x: number, z: number, r = 0.1) => tube(0x4a3a34, r, r, 0.07, x, r, z, [Math.PI / 2, 0, 0], 8)
/* ---------- what paths turn into ---------- */
/** Tiny stands in the corners of a plaza, no taller than the people who shop there: snacks, ice cream and balloons. The front corner stays open. */
export const plazaGeometry = () => memo('plaza', () => {
  const at = (x: number, z: number, turn: number, parts: Part[]) => parts.map((p) => p.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0.05, z)))
  const slices = (g: Part, color: number) => tint(g, (x, _, z) => (Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 2 ? 0xfbf6e9 : color))
  return [
    // A few warm stones mark the middle.
    tube(0xe0b981, 0.3, 0.3, 0.012, 0, 0.058, 0, [0, Math.PI / 8, 0], 8), tube(0xf3dfb4, 0.19, 0.19, 0.012, 0, 0.066, 0, [0, Math.PI / 8, 0], 8),
    ...at(-0.7, -0.7, Math.PI / 4, [
      box(0xb57a45, 0.36, 0.17, 0.18), box(0xfbf0d6, 0.4, 0.03, 0.22, 0, 0.17, 0), ...[-0.16, 0.16].map((x) => box(0x8a5a34, 0.024, 0.42, 0.024, x, 0, -0.08)),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => box(i % 2 ? 0xfbf6e9 : 0xe2543f, 0.062, 0.03, 0.27, (i - 3) * 0.062, 0.42, 0.02, [0.38, 0, 0])), ball(0xf0a63c, 0.036, -0.09, 0.225, 0.02), ball(0xe2543f, 0.036, 0, 0.225, 0.04), ball(0x8cc152, 0.036, 0.09, 0.225, 0.02)]),
    ...at(0.72, -0.72, -Math.PI / 4, [
      box(0x8fd3e0, 0.28, 0.15, 0.17, 0, 0.07, 0), box(0xfbf6e9, 0.3, 0.025, 0.19, 0, 0.22, 0), tube(0x4a3a34, 0.065, 0.065, 0.02, -0.07, 0.065, 0.095, [Math.PI / 2, 0, 0], 8), tube(0x4a3a34, 0.065, 0.065, 0.02, 0.07, 0.065, 0.095, [Math.PI / 2, 0, 0], 8),
      tube(0x8a5a34, 0.011, 0.011, 0.26, 0, 0.36, 0, undefined, 4), slices(cone(0xffffff, 0.19, 0.1, 0, 0.51, 0, undefined, 8), 0xffc936), cone(0xe3b06a, 0.028, 0.07, 0.1, 0.27, 0.02, [Math.PI, 0, 0], 5), ball(0xf7a8c0, 0.034, 0.1, 0.32, 0.02)]),
    ...at(-0.72, 0.72, 0, [
      box(0xc98f55, 0.15, 0.13, 0.15), box(0xfbf0d6, 0.17, 0.022, 0.17, 0, 0.13, 0), tube(0x8a5a34, 0.01, 0.01, 0.3, 0, 0.29, 0, undefined, 4),
      ball(0xe9584f, 0.062, -0.055, 0.47, 0.02, [1, 1.15, 1]), ball(0x3f9ec4, 0.062, 0.06, 0.46, 0.03, [1, 1.15, 1]), ball(0xf7c43c, 0.062, 0.005, 0.545, -0.04, [1, 1.15, 1])]),
  ]
})
/** A wooden deck with a telescope, looking toward +x. */
export const lookoutGeometry = () => memo('lookout', () => [
  box(0x8a5a34, 0.98, 0.1, 0.98), ...[-0.36, -0.12, 0.12, 0.36].map((z) => box(0xc98f55, 0.98, 0.04, 0.215, 0, 0.1, z)), box(0x8a5a34, 0.12, 0.06, 0.6, -0.54, 0, 0),
  ...[-0.45, 0.45].flatMap((z) => [box(0xf6e2b4, 0.07, 0.34, 0.07, 0.45, 0.12, z), box(0xf6e2b4, 0.07, 0.34, 0.07, -0.3, 0.12, z), box(0xf6e2b4, 0.8, 0.05, 0.05, 0.08, 0.38, z)]), box(0xf6e2b4, 0.05, 0.05, 0.95, 0.45, 0.38, 0),
  tube(0x5b4636, 0.03, 0.045, 0.4, 0.3, 0.32, 0), tube(0x3f9ec4, 0.055, 0.085, 0.34, 0.33, 0.56, 0, [0, 0, Math.PI / 2 + 0.2], 7), tube(0x22495a, 0.09, 0.09, 0.05, 0.5, 0.525, 0, [0, 0, Math.PI / 2 + 0.2], 7)])
/** A rail along one side of a boardwalk tile. It runs along z, with the water toward +x. */
export const railGeometry = () => memo('rail', () => [box(0xf6e2b4, 0.05, 0.045, 1, 0.45, 0.22, 0), ...[-0.33, 0.33].map((z) => box(0xf6e2b4, 0.07, 0.28, 0.07, 0.45, -0.02, z, undefined, 0.85))])

/** Points of the arch of a glass tunnel, from one foot to the other. */
const ARCH: [number, number][] = [[-0.46, 0], [-0.46, 0.34], [-0.26, 0.64], [0.26, 0.64], [0.46, 0.34], [0.46, 0]]
/** Panes between arches, as pairs of [x of the near arch, x of the far arch]. */
function panes(quads: number[][][]): THREE.BufferGeometry {
  const at: number[] = []
  for (const [a, b, c, d] of quads) at.push(...a, ...b, ...c, ...a, ...c, ...d)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.computeVertexNormals()
  return g
}
/** Half a tile of glass tunnel, from the middle of the tile to its edge at +x. */
export const vaultGeometry = () => panes(ARCH.slice(1).map(([z, y], i) => { const [pz, py] = ARCH[i]; return [[0, py, pz], [0.5, py, pz], [0.5, y, z], [0, y, z]] }))
/** A glass dome for where a tunnel bends, forks or ends. */
export const domeGeometry = () => panes([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => ARCH.slice(3).reverse().slice(1).map(([r, y], k) => {
  const [pr, py] = [...ARCH.slice(3)].reverse()[k], a = ((i + 0.5) / 8) * Math.PI * 2, b = ((i + 1.5) / 8) * Math.PI * 2, p = (rr: number, w: number, h: number) => [Math.cos(w) * rr * 1.08, h, Math.sin(w) * rr * 1.08]
  return [p(pr, b, py), p(pr, a, py), p(r, a, y), p(r, b, y)]
}).concat([[[0, 0.64, 0], [0, 0.64, 0], [Math.cos(((i + 1.5) / 8) * Math.PI * 2) * 0.281, 0.64, Math.sin(((i + 1.5) / 8) * Math.PI * 2) * 0.281], [Math.cos(((i + 0.5) / 8) * Math.PI * 2) * 0.281, 0.64, Math.sin(((i + 0.5) / 8) * Math.PI * 2) * 0.281]]])))
/** The white frame of a tunnel, standing at the origin across the way it runs. */
export const ribGeometry = () => memo('rib', () => ARCH.slice(1).map(([z, y], i) => { const [pz, py] = ARCH[i], len = Math.hypot(z - pz, y - py); return box(0xffffff, 0.055, len + 0.03, 0.05, 0, -(len + 0.03) / 2, 0) .rotateX(Math.atan2(z - pz, y - py)).translate(0, (y + py) / 2, (z + pz) / 2) }))

/* ---------- families and lanterns ---------- */
export const nestGeometry = () => memo('nest', () => [
  tube(0xa5703a, 0.36, 0.26, 0.17, 0, 0.085, 0, undefined, 9), tube(0x6b4226, 0.26, 0.26, 0.02, 0, 0.17, 0, undefined, 9), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9; return box(i % 2 ? 0xd9a85c : 0xc08a48, 0.3, 0.045, 0.045, Math.cos(a) * 0.31, 0.12 + (i % 3) * 0.025, Math.sin(a) * 0.31, [0, -a + 1.25, (i % 3 - 1) * 0.16]) })])
export const eggGeometry = () => memo('egg', () => [ball(0xffffff, 0.12, 0, 0.14, 0, [0.85, 1.15, 0.85], 1)])
/** A post with an arm that a lantern hangs from, toward +x. */
export const postGeometry = () => memo('post', () => [tube(0x6b4226, 0.022, 0.032, 0.86, 0, 0.43, 0, undefined, 5), box(0x6b4226, 0.24, 0.035, 0.035, 0.1, 0.82, 0)])
/** A paper lantern hanging from the origin. Its own light, so it takes no shading. */
export const lanternGeometry = () => memo('lantern', () => [
  box(0x7a4a26, 0.12, 0.035, 0.12, 0, -0.06, 0), tube(0xffd98a, 0.125, 0.09, 0.07, 0, -0.095, 0, undefined, 8), tube(0xffe9b8, 0.125, 0.125, 0.07, 0, -0.165, 0, undefined, 8), tube(0xffd98a, 0.09, 0.125, 0.07, 0, -0.235, 0, undefined, 8), box(0x7a4a26, 0.12, 0.03, 0.12, 0, -0.3, 0)])
/* ---------- toys and great herds ---------- */
/** A striped beach ball around the origin. */
export const beachBallGeometry = () => memo('beachball', () => [tint(ball(0xffffff, 0.19, 0, 0, 0, undefined, 2), (x, y, z) => (Math.abs(y) > 0.165 ? 0xffffff : [0xe9584f, 0xfffaf0, 0x3f9ec4, 0xfffaf0, 0xffc936, 0xfffaf0][Math.floor((Math.atan2(z, x) / Math.PI + 1) * 3) % 6]))])
/** Where a slide starts and ends, measured along +x from the middle of its tile. */
export const SLIDE = { top: [-0.3, 0.72], end: [0.6, 0.1] } as const
/** A playground slide that runs down toward +x, with its ladder at the back. */
export const slideGeometry = () => memo('slide', () => {
  const [tx, ty] = SLIDE.top, [ex, ey] = SLIDE.end, len = Math.hypot(ex - tx, ty - ey), a = -Math.atan2(ty - ey, ex - tx), x = (tx + ex) / 2, y = (ty + ey) / 2
  return [
    box(0xffc936, len, 0.05, 0.36, x, y - 0.06, 0, [0, 0, a]), ...[-0.2, 0.2].map((z) => box(0xe9584f, len + 0.04, 0.15, 0.05, x, y - 0.06, z, [0, 0, a])),
    box(0xffc936, 0.24, 0.05, 0.4, tx - 0.06, ty - 0.05, 0), ...[-0.2, 0.2].flatMap((z) => [box(0x3f9ec4, 0.055, ty + 0.3, 0.055, tx + 0.04, 0, z), box(0x3f9ec4, 0.055, ty + 0.3, 0.055, tx - 0.17, 0, z), box(0x3f9ec4, 0.27, 0.05, 0.05, tx - 0.065, ty + 0.26, z)]),
    ...[0.14, 0.3, 0.46, 0.6].map((h) => box(0xfffaf0, 0.05, 0.045, 0.4, tx - 0.17, h, 0)), box(0x3f9ec4, 0.055, ey + 0.02, 0.36, ex - 0.06, 0, 0)]
})
/** A rocky waterfall that pours toward +x into a small pool. */
export const fallsGeometry = () => memo('falls', () => [
  tube(0x8d8a80, 0.46, 0.5, 0.07, 0.2, 0.02, 0, undefined, 9), tube(0x6cc4e4, 0.38, 0.38, 0.03, 0.22, 0.06, 0, undefined, 9),
  ball(0x9b9a94, 0.33, -0.2, 0.2, 0.05, [1.05, 1.05, 1.15], 0, [0.3, 0.4, 0]), ball(0xb5b3ab, 0.27, -0.16, 0.5, -0.12, [1.1, 1, 1.1], 0, [0.9, 0.2, 0.3]), ball(0x8d8a80, 0.24, -0.24, 0.68, 0.08, [1.1, 0.9, 1.1], 0, [0.2, 0.8, 0.1]), ball(0xb5b3ab, 0.17, -0.02, 0.18, 0.32, [1, 1, 1], 0, [0.5, 0, 0.3]), ball(0x9b9a94, 0.18, -0.04, 0.16, -0.33, [1, 1, 1], 0, [0.2, 0.6, 0.3]),
  ball(0x67a848, 0.13, -0.3, 0.87, -0.06, [1.3, 0.6, 1.2], 0), ball(0x5f9440, 0.09, -0.06, 0.36, 0.33, [1.2, 0.6, 1.1], 0),
  box(0x8fd8f0, 0.26, 0.05, 0.3, -0.03, 0.8, 0), box(0x6cc4e4, 0.05, 0.78, 0.3, 0.09, 0.05, 0), ...[-0.09, 0.03, 0.1].map((z, i) => box(0xe4f7fd, 0.02, 0.6 - i * 0.09, 0.035, 0.12, 0.12 + i * 0.05, z)),
  ...[-0.14, 0, 0.14].map((z, i) => ball(0xffffff, 0.07 + (i % 2) * 0.02, 0.15, 0.09, z, [1, 0.7, 1], 0))])
/** What the statue of a great herd stands on. */
export const plinthGeometry = () => memo('plinth', () => [
  box(0xa29d8e, 0.92, 0.1, 0.92), box(0xc4bfae, 0.8, 0.2, 0.8, 0, 0.1, 0, undefined, 0.92), box(0xa29d8e, 0.82, 0.06, 0.82, 0, 0.3, 0),
  box(0xffc936, 0.03, 0.12, 0.34, 0.385, 0.13, 0), box(0xffc936, 0.34, 0.12, 0.03, 0, 0.13, 0.385)])
/** How high the statue stands on it. */
export const PLINTH = 0.36
/** Where the season's poster hangs, as seen from +z: its frame, and the size of the paper. */
export const POSTER = { w: 1.02, h: 1.3, y: 0.5 } as const
export const easelGeometry = () => memo('easel', () => {
  const { w, h, y } = POSTER, bar = (bw: number, bh: number, x: number, at: number) => box(0x8a5a34, bw, bh, 0.1, x, at, 0)
  return [box(0x6b4226, w, h, 0.05, 0, y, -0.02), bar(w + 0.16, 0.09, 0, y - 0.07), bar(w + 0.16, 0.09, 0, y + h - 0.02), bar(0.09, h, -w / 2 - 0.035, y), bar(0.09, h, w / 2 + 0.035, y),
    ...[-0.36, 0.36].flatMap((x) => [box(0x8a5a34, 0.1, y + 0.02, 0.1, x, 0, -0.02), box(0xcbb28a, 0.2, 0.08, 0.24, x, 0, 0)]), cone(0xffc936, 0.09, 0.14, 0, y + h + 0.13, 0, undefined, 4)]
})

/** The tour bus, nose toward +x. */
export const busGeometry = () => memo('bus', () => [
  box(0xf7c43c, 2.3, 0.44, 0.78, 0, 0.14, 0), box(0x4a8fb0, 2.16, 0.3, 0.74, 0, 0.58, 0), box(0xfbf6e9, 2.3, 0.1, 0.8, 0, 0.88, 0),
  ...[-0.72, -0.24, 0.24, 0.72].map((x) => box(0xf7c43c, 0.08, 0.3, 0.78, x, 0.58, 0)), box(0xe9584f, 2.32, 0.07, 0.8, 0, 0.3, 0),
  box(0xfff3d8, 0.04, 0.1, 0.14, 1.15, 0.2, 0.24), box(0xfff3d8, 0.04, 0.1, 0.14, 1.15, 0.2, -0.24), wheel(-0.7, 0.38, 0.15), wheel(0.7, 0.38, 0.15), wheel(-0.7, -0.38, 0.15), wheel(0.7, -0.38, 0.15)])

/** Half the width of the gateway, where the doors hang. */
export const DOORWAY = 0.68
/** The entrance: two pillars, a sign that says ZOO and a bit of fence to either side. Guests walk in along -z. */
export const gateGeometry = () => memo('gate', () => {
  const W = DOORWAY + 0.15, letter = (c: number, x: number, bars: [number, number, number, number, number?][]) => bars.map(([w, h, bx, by, r]) => box(c, w, h, 0.05, x + bx, 1.05 + by, 0.09, r ? [0, 0, r] : undefined))
  const o: [number, number, number, number][] = [[0.055, 0.25, -0.085, 0], [0.055, 0.25, 0.085, 0], [0.2, 0.06, 0, 0], [0.2, 0.06, 0, 0.19]]
  return [
    ...[-W, W].flatMap((x, i) => [box(0xcbb28a, 0.36, 0.22, 0.36, x, 0, 0, undefined, 0.88), box(0x8a5a34, 0.24, 1.2, 0.24, x, 0, 0), box(0x6b4226, 0.32, 0.07, 0.32, x, 1.2, 0), cone(i ? 0xf7c43c : 0xe9584f, 0.17, 0.26, x, 1.4, 0, undefined, 4)]),
    box(0x8a5a34, W * 2 + 0.1, 0.46, 0.1, 0, 0.94, 0), box(0xf6e2b4, W * 2 - 0.26, 0.34, 0.12, 0, 1, 0.01),
    ...letter(0xe9584f, -0.36, [[0.22, 0.06, 0, 0], [0.22, 0.06, 0, 0.19], [0.27, 0.06, 0, 0.095, 0.86]]), ...letter(0x3f9ec4, 0, o), ...letter(0x5b9b46, 0.34, o),
    ...[-1, 1].flatMap((s) => [box(0x6b4226, 0.86, 0.05, 0.05, s * (W + 0.58), 0.12, 0), box(0x6b4226, 0.86, 0.05, 0.05, s * (W + 0.58), 0.29, 0), ...[0.28, 0.5, 0.72, 0.94].map((x) => box(0xf6e2b4, 0.11, 0.42, 0.07, s * (W + x), 0, 0.01))])]
})
/** One door leaf, hinged at the origin and reaching toward +x. */
export const doorGeometry = () => memo('door', () => [
  box(0x6b4226, DOORWAY - 0.04, 0.06, 0.05, DOORWAY / 2, 0.16, 0), box(0x6b4226, DOORWAY - 0.04, 0.06, 0.05, DOORWAY / 2, 0.46, 0),
  ...[0.09, 0.25, 0.41, 0.57].map((x, i) => box([0xe9584f, 0xf6e2b4][i % 2], 0.12, 0.56 + i * 0.045, 0.07, x, 0.04, 0.01))])

/** A pool of light on the ground, bright in the middle and gone at the rim. */
export function glowGeometry(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), n = g.attributes.position.count, c = new Float32Array(n * 3)
  c.fill(1, 0, 3)
  return g.setAttribute('color', new THREE.BufferAttribute(c, 3))
}

/** Little signs that rise from an animal: a heart, a sleepy Z and a golden sparkle, and a splash of water. Flat, and turned to the camera by the caller. */
export const EMOTES: Record<'heart' | 'zzz' | 'spark' | 'drop', () => THREE.BufferGeometry> = {
  heart: () => merge([ball(0xff5f8f, 0.085, -0.06, 0.05, 0, [1, 1, 0.7]), ball(0xff5f8f, 0.085, 0.06, 0.05, 0, [1, 1, 0.7]), cone(0xff5f8f, 0.135, 0.18, 0, -0.06, 0, [Math.PI, Math.PI / 4, 0], 4)]),
  drop: () => merge([ball(0xaee6f7, 0.045, 0, 0, 0, [1, 1.15, 1], 0)]),
  zzz: () => merge([box(0xffffff, 0.2, 0.045, 0.05, 0, 0.075, 0), box(0xffffff, 0.2, 0.045, 0.05, 0, -0.105, 0), box(0xffffff, 0.23, 0.045, 0.05, 0.015, -0.03, 0, [0, 0, 0.75])]),
  spark: () => merge([cone(0xfff2a8, 0.045, 0.13, 0, 0.065, 0, undefined, 4), cone(0xfff2a8, 0.045, 0.13, 0, -0.065, 0, [Math.PI, 0, 0], 4), cone(0xffd84f, 0.045, 0.13, 0.065, 0, 0, [0, 0, -Math.PI / 2], 4), cone(0xffd84f, 0.045, 0.13, -0.065, 0, 0, [0, 0, Math.PI / 2], 4)]),
}
/** A low-poly rainbow, one unit wide, standing on two small clouds. */
export function rainbowGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [], N = 14
  for (const [k, c] of [0xe9584f, 0xf59b3a, 0xffd84f, 0x6cc24a, 0x4aa8e0, 0x9a6fd0].entries()) {
    const r = 0.5 - k * 0.032
    for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * Math.PI; parts.push(box(c, (Math.PI * r) / N + 0.012, 0.034, 0.05, Math.cos(a) * r, Math.sin(a) * r - 0.017, 0, [0, 0, a + Math.PI / 2])) }
  }
  for (const s of [-0.42, 0.42]) parts.push(ball(0xffffff, 0.1, s, 0.03, 0, [1.2, 0.8, 1]), ball(0xffffff, 0.075, s - 0.1, 0.01, 0.02, [1, 0.8, 1]), ball(0xffffff, 0.08, s + 0.1, 0.01, 0.02, [1, 0.8, 1]))
  return merge(parts)
}
