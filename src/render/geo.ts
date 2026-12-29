/** Small kit for building flat-shaded, vertex-colored models from simple solids. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Part = THREE.BufferGeometry
type V3 = [number, number, number]

function finish(g: THREE.BufferGeometry, color: number, pos: V3, rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]): Part {
  const n = g.index ? g.toNonIndexed() : g
  n.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)))
  n.deleteAttribute('uv')
  n.computeVertexNormals()
  const c = new THREE.Color(color)
  const arr = new Float32Array(n.attributes.position.count * 3)
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b }
  n.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return n
}

/** Box centered on x and z, sitting on y. `t` narrows the top. */
export function box(color: number, w: number, h: number, d: number, x = 0, y = 0, z = 0, rot?: V3, t = 1, tz = t): Part {
  const g = new THREE.BoxGeometry(w, h, d)
  if (t !== 1 || tz !== 1) {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * t); p.setZ(i, p.getZ(i) * tz) }
  }
  return finish(g, color, [x, y + h / 2, z], rot)
}
export const ball = (color: number, r: number, x: number, y: number, z: number, scale?: V3, detail = 1, rot?: V3) =>
  finish(new THREE.IcosahedronGeometry(r, detail), color, [x, y, z], rot, scale)
export const cone = (color: number, r: number, h: number, x: number, y: number, z: number, rot?: V3, seg = 6) =>
  finish(new THREE.ConeGeometry(r, h, seg), color, [x, y, z], rot)
export const tube = (color: number, r1: number, r2: number, h: number, x: number, y: number, z: number, rot?: V3, seg = 6) =>
  finish(new THREE.CylinderGeometry(r1, r2, h, seg), color, [x, y, z], rot)

/** Colors each facet by where its middle lies. */
export function tint(g: Part, color: (x: number, y: number, z: number) => number): Part {
  const p = g.attributes.position, a = g.attributes.color, c = new THREE.Color()
  for (let i = 0; i < p.count; i += 3) {
    const mid = (get: (k: number) => number) => (get(i) + get(i + 1) + get(i + 2)) / 3
    c.set(color(mid((k) => p.getX(k)), mid((k) => p.getY(k)), mid((k) => p.getZ(k))))
    for (let k = i; k < i + 3; k++) a.setXYZ(k, c.r, c.g, c.b)
  }
  return g
}
export const merge = (parts: Part[]): THREE.BufferGeometry => mergeGeometries(parts)!
