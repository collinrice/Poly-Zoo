/** Zoo guests: little low-poly people built from a few shared parts, each tinted per person. */
import * as THREE from 'three'
import type { Outfit } from '../data/regulars.ts'
import { ball, box, merge, tube, type Part } from './geo.ts'

/** White takes the person's own color. Everything else darkens it. */
const W = 0xffffff, SHOE = 0x5b4636, EYE = 0x33231a

/** Models face +x. Limbs hang from the origin so they can swing. */
const MODELS = {
  leg: () => [box(W, 0.066, 0.12, 0.06, 0, -0.12, 0), box(SHOE, 0.1, 0.036, 0.066, 0.014, -0.137, 0)],
  arm: () => [box(W, 0.044, 0.145, 0.044, 0, -0.145, 0)],
  shirt: () => [box(W, 0.115, 0.165, 0.155, 0, 0.125, 0, undefined, 0.8), box(W, 0.07, 0.07, 0.06, 0, 0.215, 0.083), box(W, 0.07, 0.07, 0.06, 0, 0.215, -0.083)],
  dress: () => [tube(W, 0.05, 0.115, 0.21, 0, 0.185, 0, undefined, 7), box(W, 0.07, 0.06, 0.055, 0, 0.222, 0.075), box(W, 0.07, 0.06, 0.055, 0, 0.222, -0.075)],
  head: () => [ball(W, 0.092, 0, 0.37, 0), box(EYE, 0.014, 0.026, 0.018, 0.084, 0.36, 0.032), box(EYE, 0.014, 0.026, 0.018, 0.084, 0.36, -0.032)],
  short: () => [ball(W, 0.098, -0.022, 0.395, 0, [1, 0.86, 1.04])],
  long: () => [ball(W, 0.099, -0.022, 0.395, 0, [1, 0.86, 1.06]), box(W, 0.06, 0.15, 0.17, -0.062, 0.255, 0, undefined, 0.9)],
  bun: () => [ball(W, 0.098, -0.022, 0.393, 0, [1, 0.86, 1.04]), ball(W, 0.045, -0.06, 0.485, 0)],
  cap: () => [tube(W, 0.066, 0.104, 0.07, -0.008, 0.44, 0, undefined, 8), box(W, 0.09, 0.018, 0.12, 0.11, 0.405, 0)],
  sunhat: () => [tube(W, 0.16, 0.17, 0.018, -0.004, 0.42, 0, undefined, 9), tube(W, 0.066, 0.09, 0.07, -0.004, 0.46, 0, undefined, 8)],
  balloon: () => [ball(W, 0.095, 0, 0.42, 0, [1, 1.16, 1]), box(0xd8d2c4, 0.008, 0.33, 0.008)],
} satisfies Record<string, () => Part[]>
type PartId = keyof typeof MODELS
const DOUBLE: PartId[] = ['leg', 'arm']

const SHIRTS = [0xe9584f, 0x3f9ec4, 0xf7c43c, 0x5fae4a, 0xb487d8, 0xf08b4a, 0xfbf6e9, 0xef8fae]
const PANTS = [0x40618f, 0xc7a671, 0x4d4a57, 0x3b7d7a, 0xa8573c, 0x6e86b0]
const SKIN = [0xf6d3ad, 0xe5b283, 0xbe7f53, 0x8a5733, 0x633f28]
const HAIR = [0x33231a, 0x5f3a22, 0x9c5d2e, 0xe0b25c, 0xb9492c, 0xd9d5cc]
const HATS = [0xfff3d8, 0xe9584f, 0x3f9ec4, 0xf7c43c]

export interface Look { shirt: number; pants: number; skin: number; hair: number; hat: number; body: 'shirt' | 'dress'; style: 'short' | 'long' | 'bun'; wears: 'cap' | 'sunhat' | ''; balloon: number; size: number }
/** Draws one person at random. `r(n)` returns a steady number from 0 to 1. */
export function makeLook(r: (n: number) => number, child: boolean): Look {
  const of = <T,>(n: number, list: T[]) => list[Math.floor(r(n) * list.length)]
  const body = r(1) < 0.3 ? 'dress' : 'shirt', skin = of(2, SKIN)
  return {
    shirt: of(3, SHIRTS), pants: body === 'dress' ? skin : of(4, PANTS), skin, hair: of(5, child ? HAIR.slice(0, 5) : HAIR), hat: of(6, HATS), body,
    style: body === 'dress' ? of(7, ['long', 'bun'] as const as ('long' | 'bun')[]) : of(7, ['short', 'short', 'long'] as ('short' | 'long')[]),
    wears: r(8) < 0.2 ? 'cap' : r(8) > 0.84 ? 'sunhat' : '', balloon: child && r(9) < 0.55 ? of(10, SHIRTS.slice(0, 6)) : 0, size: child ? 0.7 : 1,
  }
}
export interface Pose { x: number; y: number; z: number; face: number; scale: number; stride: number; arms: number; sway: number }

/** One batch per body part keeps a full crowd cheap to draw. */
export class People {
  private parts = {} as Record<PartId, THREE.InstancedMesh>
  private base = new THREE.Object3D()
  private bit = new THREE.Object3D()
  private m = new THREE.Matrix4()
  private tint = new THREE.Color()

  constructor(parent: THREE.Object3D, mat: THREE.Material, max: number) {
    for (const id of Object.keys(MODELS) as PartId[]) {
      const mesh = new THREE.InstancedMesh(merge(MODELS[id]()), mat, DOUBLE.includes(id) ? max * 2 : max)
      // The head's own shadow is as wide as hair and caps.
      mesh.castShadow = !['short', 'long', 'bun', 'cap', 'arm'].includes(id)
      mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false
      mesh.setColorAt(0, this.tint.set(W))
      parent.add(mesh)
      this.parts[id] = mesh
    }
  }
  begin() { for (const p of Object.values(this.parts)) p.count = 0 }
  private put(id: PartId, color: number, x = 0, y = 0, z = 0, swing = 0, lean = 0) {
    const p = this.parts[id], b = this.bit
    b.position.set(x, y, z); b.rotation.set(lean, 0, swing); b.updateMatrix()
    p.setMatrixAt(p.count, this.m.multiplyMatrices(this.base.matrix, b.matrix))
    p.setColorAt(p.count++, this.tint.set(color))
  }
  add(l: Look, p: Pose) {
    const o = this.base
    o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.face, 0); o.scale.setScalar(Math.max(0.001, p.scale * l.size)); o.updateMatrix()
    this.put('leg', l.pants, 0, 0.137, 0.036, p.stride); this.put('leg', l.pants, 0, 0.137, -0.036, -p.stride)
    this.put(l.body, l.shirt)
    // A raised arm swings up past the front. The balloon hand stays put.
    const hold = l.balloon ? 1.9 : 0
    this.put('arm', l.skin, 0, 0.25, 0.092, -p.stride * 0.8 + p.arms * 2.9, p.arms * 0.65)
    this.put('arm', l.skin, 0, 0.25, -0.092, hold || p.stride * 0.8 + p.arms * 2.9, hold ? 0 : p.arms * -0.65)
    this.put('head', l.skin)
    // Hats press the hair down, and a bun would poke through.
    this.put(l.wears && l.style === 'bun' ? 'long' : l.style, l.hair, 0, l.wears ? -0.035 : 0)
    if (l.wears) this.put(l.wears, l.hat)
    if (l.balloon) this.put('balloon', l.balloon, 0.11, 0.29, -0.1, p.sway, p.sway * 0.7)
  }
  end() {
    for (const p of Object.values(this.parts)) {
      p.visible = p.count > 0
      if (!p.count) continue
      p.instanceMatrix.needsUpdate = true
      if (p.instanceColor) p.instanceColor.needsUpdate = true
    }
  }
}

/** Still models of guests, for pictures in the interface. */
function still(...people: [look: Look, x: number, z: number, wave: number][]): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [], c = new THREE.Color()
  for (const [l, x, z, wave] of people) {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3().setScalar(l.size))
    const put = (id: PartId, color: number, at: [number, number, number] = [0, 0, 0], swing = 0) => {
      const g = merge(MODELS[id]()), k = g.attributes.color
      c.set(color)
      for (let i = 0; i < k.count; i++) k.setXYZ(i, k.getX(i) * c.r, k.getY(i) * c.g, k.getZ(i) * c.b)
      out.push(g.applyMatrix4(new THREE.Matrix4().makeRotationZ(swing).setPosition(...at)).applyMatrix4(place))
    }
    put('leg', l.pants, [0, 0.137, 0.036]); put('leg', l.pants, [0, 0.137, -0.036]); put(l.body, l.shirt)
    put('arm', l.skin, [0, 0.25, 0.092], wave * 2.7); put('arm', l.skin, [0, 0.25, -0.092], l.balloon ? 1.9 : 0)
    put('head', l.skin); put(l.wears && l.style === 'bun' ? 'long' : l.style, l.hair, [0, l.wears ? -0.035 : 0, 0]); if (l.wears) put(l.wears, l.hat); if (l.balloon) put('balloon', l.balloon, [0.11, 0.29, -0.1])
  }
  return merge(out)
}
/** Someone who is always dressed the same way. */
export const dressedAs = (o: Outfit): Look => ({ ...o, pants: o.body === 'dress' ? o.skin : o.pants, balloon: 0, size: 1 })
export const portrait = (o: Outfit) => still([dressedAs(o), 0, 0, 0.9])
/** A few guests together. */
export const groupPortrait = () => still(
  [{ shirt: 0x3f9ec4, pants: 0x40618f, skin: SKIN[1], hair: HAIR[1], hat: 0xe9584f, body: 'shirt', style: 'short', wears: 'cap', balloon: 0, size: 1 }, 0, 0.17, 1],
  [{ shirt: 0xf7c43c, pants: SKIN[3], skin: SKIN[3], hair: HAIR[0], hat: 0, body: 'dress', style: 'bun', wears: '', balloon: 0, size: 1 }, -0.04, -0.17, 0],
  [{ shirt: 0xe9584f, pants: 0x4d4a57, skin: SKIN[0], hair: HAIR[3], hat: 0, body: 'shirt', style: 'short', wears: '', balloon: 0, size: 0.72 }, 0.14, 0, 0.9],
)
