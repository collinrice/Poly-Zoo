/** Renders each model once into a small picture, so cards and badges match the board. */
import * as THREE from 'three'
import { REGULARS } from '../data/regulars.ts'
import { SPECIES } from '../data/species.ts'
import { animalGeometry, goldenGeometry } from './animals.ts'
import { groupPortrait, portrait } from './people.ts'
import { beachBallGeometry, fallsGeometry, slideGeometry } from './scenery.ts'

const urls: Record<string, string> = {}
export const thumb = (id: string, golden = false) => urls[golden ? `${id}*` : id] ?? ''
/** The same pictures ready to be painted onto a poster. */
export const cutouts: Record<string, HTMLCanvasElement> = {}

export function makeThumbs(size = 168) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(size, size, false)
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xfff6e0, 0xb59a78, 2.1))
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2)
  sun.position.set(1.5, 3, 2.4)
  scene.add(sun)
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat)
  scene.add(mesh)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const shoot = (id: string, g: THREE.BufferGeometry, turn: number) => {
    mesh.geometry = g
    mesh.rotation.y = turn
    mesh.updateMatrixWorld()
    const b = new THREE.Box3().setFromObject(mesh, true)
    const c = b.getCenter(new THREE.Vector3())
    cam.position.set(c.x, c.y + 1.3, c.z + 4)
    cam.lookAt(c)
    cam.updateMatrixWorld()
    // Fit the model's real outline to the frame.
    let x = 0, y = 0
    const p = g.attributes.position, v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(cam.matrixWorldInverse)
      x = Math.max(x, Math.abs(v.x)); y = Math.max(y, Math.abs(v.y))
    }
    const h = Math.max(x, y) * 1.05
    cam.left = cam.bottom = -h; cam.right = cam.top = h
    cam.updateProjectionMatrix()
    r.render(scene, cam)
    urls[id] = r.domElement.toDataURL()
    if (id.endsWith('*')) return
    const own = cutouts[id] = document.createElement('canvas')
    own.width = own.height = size
    own.getContext('2d')!.drawImage(r.domElement, 0, 0)
  }
  for (const s of SPECIES) { shoot(s.id, animalGeometry(s.id), -0.6); shoot(`${s.id}*`, goldenGeometry(s.id), -0.6) }
  shoot('guests', groupPortrait(), -1.2)
  for (const p of REGULARS) shoot(p.id, portrait(p.outfit), -1.15)
  shoot('ball', beachBallGeometry(), 1.9); shoot('slide', slideGeometry(), -0.5); shoot('falls', fallsGeometry(), -0.7)
  mat.dispose()
  r.dispose()
  r.forceContextLoss()
}
