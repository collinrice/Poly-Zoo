/** Trees, rocks, gates, the snack cart and the bus. */
import type * as THREE from 'three'
import type { BiomeId } from '../data/species.ts'
import { ball, box, cone, merge, tube, type Part } from './geo.ts'

const BARK = 0x7a5230

const TREES: Record<string, () => Part[]> = {
  home: () => [tube(BARK, 0.05, 0.07, 0.3, 0, 0.15, 0), ball(0x4f8f3c, 0.27, 0, 0.5, 0, [1, 1.05, 1]), ball(0x67a848, 0.17, 0.1, 0.66, 0.06)],
  savanna: () => [tube(BARK, 0.035, 0.06, 0.46, 0, 0.23, 0, [0, 0, 0.12]), tube(0x7d9a3a, 0.3, 0.36, 0.11, -0.03, 0.52, 0, undefined, 7), tube(0x94b04a, 0.17, 0.24, 0.09, 0.03, 0.62, 0.02, undefined, 7)],
  rainforest: () => [tube(BARK, 0.05, 0.08, 0.36, 0, 0.18, 0), ball(0x2f7a45, 0.28, 0, 0.5, 0, [1, 0.8, 1]), ball(0x3f9455, 0.21, -0.05, 0.7, 0.05, [1, 0.8, 1]), ball(0x57ad63, 0.12, 0.05, 0.85, 0)],
  arctic: () => [tube(BARK, 0.045, 0.06, 0.16, 0, 0.08, 0), cone(0x3f7a68, 0.29, 0.36, 0, 0.32, 0), cone(0xf3f6f5, 0.21, 0.2, 0, 0.44, 0), cone(0x4a8a75, 0.21, 0.3, 0, 0.58, 0), cone(0xf3f6f5, 0.13, 0.17, 0, 0.71, 0)],
  bamboo: () => [[-0.15, -0.1, 0.8], [0.08, -0.17, 0.95], [0.17, 0.1, 0.72], [-0.06, 0.15, 0.9]].flatMap(([x, z, h]) => [
    tube(0x8fb848, 0.035, 0.035, h, x, h / 2, z, undefined, 5), box(0x6d9434, 0.085, 0.025, 0.085, x, h * 0.35, z), box(0x6d9434, 0.085, 0.025, 0.085, x, h * 0.65, z), cone(0x5fa043, 0.11, 0.2, x, h + 0.04, z, undefined, 4)]),
  wetlands: () => [tube(BARK, 0.05, 0.09, 0.34, 0, 0.17, 0), ball(0x6d9a4e, 0.27, 0, 0.52, 0, [1.1, 0.75, 1.1]), ...[0, 1, 2, 3, 4].map((i) => box(0x7fae5b, 0.09, 0.26, 0.09, Math.cos(i * 1.256) * 0.24, 0.24, Math.sin(i * 1.256) * 0.24, undefined, 1.3))],
  outback: () => [tube(0xd8c7ad, 0.045, 0.06, 0.4, 0, 0.2, 0, [0, 0, -0.1]), ball(0x86a06a, 0.21, 0.08, 0.52, 0, [1, 0.8, 1]), ball(0x9bb47c, 0.17, -0.13, 0.62, 0.05, [1, 0.8, 1]), ball(0x768f5b, 0.13, 0.05, 0.72, -0.05)],
}
const ROCK_COLORS: Record<string, [number, number]> = {
  home: [0x9b9a94, 0xb5b3ab], savanna: [0xb08a62, 0xc9a67a], rainforest: [0x7f8a83, 0x9aa59b], arctic: [0x9fb4c2, 0xe9f1f4], bamboo: [0x8d9199, 0xabafb5], wetlands: [0x8a8a7a, 0xa5a592], outback: [0xb5583a, 0xd0734e],
}
const cache = new Map<string, THREE.BufferGeometry>()
const memo = (key: string, make: () => Part[]) => { let g = cache.get(key); if (!g) cache.set(key, (g = merge(make()))); return g }

export const treeGeometry = (b: BiomeId) => memo(`tree-${b}`, TREES[b])
export const rockGeometry = (b: BiomeId) => memo(`rock-${b}`, () => {
  const [a, c] = ROCK_COLORS[b]
  return [ball(a, 0.27, -0.05, 0.13, 0.03, [1.1, 0.85, 1], 0, [0.3, 0.4, 0]), ball(c, 0.17, 0.2, 0.09, -0.13, [1, 0.9, 1], 0, [0.8, 0, 0.3]), ball(c, 0.13, 0.13, 0.07, 0.24, [1, 0.8, 1], 0)]
})
export const tuftGeometry = () => memo('tuft', () => [cone(0xffffff, 0.035, 0.15, 0, 0.07, 0, [0, 0, 0.15], 4), cone(0xffffff, 0.03, 0.12, 0.05, 0.05, 0.03, [0, 0, -0.35], 4), cone(0xffffff, 0.03, 0.1, -0.05, 0.05, -0.02, [0, 0, 0.5], 4)])

const wheel = (x: number, z: number, r = 0.1) => tube(0x4a3a34, r, r, 0.07, x, r, z, [Math.PI / 2, 0, 0], 8)
/** A little cart with one striped roof. */
export const cartGeometry = () => memo('cart', () => [
  box(0xfbf0d6, 0.62, 0.3, 0.42, 0, 0.12, 0), box(0xe2543f, 0.66, 0.06, 0.46, 0, 0.4, 0), wheel(-0.18, 0.22), wheel(0.18, 0.22),
  box(0x8a5a34, 0.04, 0.42, 0.04, -0.26, 0.44, 0), box(0x8a5a34, 0.04, 0.42, 0.04, 0.26, 0.44, 0),
  ...[0, 1, 2, 3, 4].map((i) => box(i % 2 ? 0xfbf6e9 : 0xe2543f, 0.16, 0.16, 0.62, -0.32 + i * 0.16, 0.84, 0, undefined, 1, 0.4))])
/** The tour bus, nose toward +x. */
export const busGeometry = () => memo('bus', () => [
  box(0xf7c43c, 2.3, 0.44, 0.78, 0, 0.14, 0), box(0x4a8fb0, 2.16, 0.3, 0.74, 0, 0.58, 0), box(0xfbf6e9, 2.3, 0.1, 0.8, 0, 0.88, 0),
  ...[-0.72, -0.24, 0.24, 0.72].map((x) => box(0xf7c43c, 0.08, 0.3, 0.78, x, 0.58, 0)), box(0xe9584f, 2.32, 0.07, 0.8, 0, 0.3, 0),
  box(0xfff3d8, 0.04, 0.1, 0.14, 1.15, 0.2, 0.24), box(0xfff3d8, 0.04, 0.1, 0.14, 1.15, 0.2, -0.24), wheel(-0.7, 0.38, 0.15), wheel(0.7, 0.38, 0.15), wheel(-0.7, -0.38, 0.15), wheel(0.7, -0.38, 0.15)])

/** Gate arch across the entry path. Guests walk in along -z. */
export const gateGeometry = () => memo('gate', () => [
  box(0x7a4d2b, 0.13, 0.95, 0.13, -0.5, 0, 0), box(0x7a4d2b, 0.13, 0.95, 0.13, 0.5, 0, 0), box(0x9c6638, 1.34, 0.24, 0.1, 0, 0.84, 0), box(0xf6e2b4, 1.1, 0.13, 0.12, 0, 0.895, 0),
  ball(0xe9584f, 0.075, -0.5, 1.03, 0), ball(0xf7c43c, 0.075, 0.5, 1.03, 0), ...[-0.32, -0.11, 0.1, 0.31].map((x, i) => box([0x5b9b46, 0xe9584f, 0x3f9ec4, 0xf7c43c][i], 0.13, 0.07, 0.13, x, 0.925, 0))])


/** Little signs that rise from an animal: a heart, a sleepy Z and a golden sparkle. Flat, and turned to the camera by the caller. */
export const EMOTES: Record<'heart' | 'zzz' | 'spark', () => THREE.BufferGeometry> = {
  heart: () => merge([ball(0xff5f8f, 0.085, -0.06, 0.05, 0, [1, 1, 0.7]), ball(0xff5f8f, 0.085, 0.06, 0.05, 0, [1, 1, 0.7]), cone(0xff5f8f, 0.135, 0.18, 0, -0.06, 0, [Math.PI, Math.PI / 4, 0], 4)]),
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
