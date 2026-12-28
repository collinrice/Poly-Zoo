/** All 24 animals. Each faces +x, stands on y = 0 and fits roughly one tile. */
import * as THREE from 'three'
import { ball, box, cone, merge, type Part } from './geo.ts'

const INK = 0x2b2622, WHITE = 0xfbf6e9
const eyes = (x: number, y: number, z: number, s = 0.045): Part[] => [box(INK, s, s, s, x, y, z), box(INK, s, s, s, x, y, -z)]

interface Quad { c: number; belly?: number; legC?: number; hoof?: number; len: number; w: number; h: number; leg: number; lw?: number; t?: number }
function body(q: Quad): Part[] {
  const lw = q.lw ?? 0.09, lx = q.len / 2 - lw * 0.7, lz = q.w / 2 - lw * 0.6
  const out = [box(q.c, q.len, q.h, q.w, 0, q.leg, 0, undefined, q.t ?? 0.92, q.t ?? 0.86)]
  if (q.belly) out.push(box(q.belly, q.len * 0.94, 0.05, q.w * 0.94, 0, q.leg - 0.025, 0))
  for (const x of [lx, -lx]) for (const z of [lz, -lz]) {
    out.push(box(q.legC ?? q.c, lw, q.leg + 0.02, lw, x, 0, z))
    if (q.hoof) out.push(box(q.hoof, lw * 1.12, 0.05, lw * 1.12, x, 0, z))
  }
  return out
}
const ears = (c: number, x: number, y: number, z: number, w = 0.05, h = 0.1, d = 0.07): Part[] => [box(c, w, h, d, x, y, z, undefined, 0.6), box(c, w, h, d, x, y, -z, undefined, 0.6)]
const roundEars = (c: number, x: number, y: number, z: number, r = 0.06): Part[] => [ball(c, r, x, y, z, [0.6, 1, 1]), ball(c, r, x, y, -z, [0.6, 1, 1])]

/** Big cats share a build. */
function cat(c: number, belly: number, extra: Part[]): Part[] {
  return [
    ...body({ c, belly, len: 0.56, w: 0.26, h: 0.22, leg: 0.16, lw: 0.09 }),
    box(c, 0.22, 0.21, 0.24, 0.34, 0.27, 0, undefined, 0.9), box(belly, 0.1, 0.1, 0.15, 0.47, 0.27, 0), box(INK, 0.03, 0.04, 0.06, 0.525, 0.33, 0),
    ...eyes(0.455, 0.385, 0.075), ...roundEars(c, 0.31, 0.49, 0.09, 0.05),
    box(c, 0.26, 0.05, 0.05, -0.38, 0.32, 0, [0, 0, -0.5]), ...extra,
  ]
}
/** Bears and pandas share a build. */
function bear(c: number, leg: number, face: number, ear: number, extra: Part[] = []): Part[] {
  return [
    ...body({ c, legC: leg, len: 0.54, w: 0.36, h: 0.31, leg: 0.14, lw: 0.13, t: 0.86 }),
    box(face, 0.24, 0.25, 0.29, 0.36, 0.29, 0, undefined, 0.88), box(face, 0.1, 0.1, 0.14, 0.51, 0.3, 0), box(INK, 0.03, 0.05, 0.08, 0.565, 0.36, 0),
    ...roundEars(ear, 0.33, 0.55, 0.12, 0.065), ...extra,
  ]
}
/** Two-legged birds with long legs. */
function wader(c: number, legC: number, o: { leg: number; neck: number; body: number; head: number; beak: number }): Part[] {
  const y = o.leg
  return [
    box(legC, 0.035, y + 0.03, 0.035, 0, 0, 0.055), box(legC, 0.035, y + 0.03, 0.035, 0.02, 0, -0.055),
    box(legC, 0.09, 0.02, 0.05, 0.03, 0, 0.055), box(legC, 0.09, 0.02, 0.05, 0.05, 0, -0.055),
    ball(o.body, 0.16, 0, y + 0.12, 0, [1.25, 0.85, 0.85]), cone(o.body, 0.09, 0.18, -0.23, y + 0.14, 0, [0, 0, 1.25], 5),
    box(c, 0.055, o.neck, 0.055, 0.16, y + 0.14, 0, [0, 0, -0.12]),
    ball(o.head, 0.075, 0.2, y + 0.16 + o.neck, 0), cone(o.beak, 0.035, 0.12, 0.295, y + 0.13 + o.neck, 0, [0, 0, -1.9], 4),
    ...eyes(0.225, y + 0.16 + o.neck, 0.062, 0.03),
  ]
}

const BUILD: Record<string, () => Part[]> = {
  flamingo: () => wader(0xf58aa5, 0xe8697f, { leg: 0.3, neck: 0.26, body: 0xf27a98, head: 0xf58aa5, beak: INK }),
  emu: () => [...wader(0x8f9aa3, 0x4d443c, { leg: 0.26, neck: 0.24, body: 0x6b5644, head: 0x5a7f96, beak: 0x3b342e }), ball(0x5a4737, 0.13, -0.04, 0.43, 0, [1.3, 0.7, 1])],
  toucan: () => [
    box(0xb98a55, 0.44, 0.05, 0.06, 0, 0.1, 0), box(0xb98a55, 0.05, 0.12, 0.06, 0.1, 0, 0), box(0xb98a55, 0.05, 0.12, 0.06, -0.12, 0, 0),
    ball(0x29282d, 0.14, 0, 0.28, 0, [0.95, 1.2, 0.9]), box(WHITE, 0.06, 0.14, 0.15, 0.1, 0.3, 0, [0, 0, 0.1]), box(0x29282d, 0.2, 0.04, 0.09, -0.17, 0.14, 0, [0, 0, 0.7]),
    ball(0x29282d, 0.1, 0.06, 0.46, 0), box(0xf59b23, 0.24, 0.09, 0.075, 0.24, 0.42, 0, [0, 0, -0.12], 0.9), box(0xd8472b, 0.06, 0.085, 0.078, 0.34, 0.41, 0, [0, 0, -0.12]),
    ...eyes(0.11, 0.47, 0.085, 0.035), box(0x3fa7d6, 0.02, 0.06, 0.19, 0.1, 0.455, 0),
  ],
  penguin: () => [
    ball(0x2a313c, 0.17, 0, 0.23, 0, [0.9, 1.3, 0.95]), ball(WHITE, 0.145, 0.055, 0.21, 0, [0.85, 1.25, 0.85]), ball(0x2a313c, 0.115, 0.01, 0.47, 0),
    box(WHITE, 0.03, 0.07, 0.13, 0.1, 0.43, 0), cone(0xf59b23, 0.035, 0.1, 0.155, 0.46, 0, [0, 0, -1.57], 4), ...eyes(0.1, 0.48, 0.055, 0.032),
    box(0xf59b23, 0.12, 0.03, 0.08, 0.05, 0, 0.07), box(0xf59b23, 0.12, 0.03, 0.08, 0.05, 0, -0.07),
    box(0x2a313c, 0.08, 0.24, 0.035, 0, 0.15, 0.17, [0.25, 0, 0]), box(0x2a313c, 0.08, 0.24, 0.035, 0, 0.15, -0.17, [-0.25, 0, 0]),
  ],
  zebra: () => {
    const p = [...body({ c: 0xf4efe2, hoof: INK, len: 0.52, w: 0.22, h: 0.21, leg: 0.24, lw: 0.07 }),
      box(0xf4efe2, 0.14, 0.27, 0.13, 0.28, 0.38, 0, [0, 0, -0.45]), box(0xf4efe2, 0.24, 0.13, 0.13, 0.42, 0.55, 0, [0, 0, -0.25], 0.9), box(INK, 0.07, 0.11, 0.12, 0.54, 0.525, 0, [0, 0, -0.25]),
      ...eyes(0.43, 0.61, 0.065, 0.035), ...ears(0xf4efe2, 0.33, 0.68, 0.045), box(INK, 0.06, 0.32, 0.04, 0.2, 0.44, 0, [0, 0, -0.45]), box(INK, 0.04, 0.2, 0.04, -0.29, 0.22, 0, [0, 0, -0.25])]
    for (const x of [-0.19, -0.08, 0.03, 0.14]) p.push(box(INK, 0.045, 0.19, 0.226, x, 0.25, 0, undefined, 1, 0.87))
    p.push(box(INK, 0.145, 0.035, 0.136, 0.31, 0.47, 0, [0, 0, -0.45]))
    return p
  },
  otter: () => [
    box(0x7a5237, 0.5, 0.15, 0.19, 0, 0.06, 0, undefined, 0.94, 0.8), box(0xd9b48c, 0.44, 0.04, 0.17, 0.03, 0.035, 0), box(0x7a5237, 0.3, 0.07, 0.09, -0.37, 0.05, 0, undefined, 0.8),
    box(0x7a5237, 0.19, 0.17, 0.19, 0.3, 0.13, 0, undefined, 0.86), box(0xd9b48c, 0.08, 0.08, 0.14, 0.4, 0.14, 0), box(INK, 0.03, 0.035, 0.05, 0.445, 0.195, 0),
    ...eyes(0.39, 0.245, 0.06, 0.035), ...roundEars(0x5e3e29, 0.27, 0.3, 0.09, 0.035),
    ...[0.17, -0.17].flatMap((x) => [0.09, -0.09].map((z) => box(0x5e3e29, 0.08, 0.07, 0.06, x, 0, z))),
  ],
  dolphin: () => [
    ball(0x9ac3db, 0.17, 0, 0.17, 0, [2.05, 0.95, 0.95]), ball(0xffffff, 0.145, 0.03, 0.125, 0, [2, 0.8, 0.88]), ball(0x9ac3db, 0.125, 0.26, 0.19, 0, [1, 0.95, 0.95]),
    box(0x9ac3db, 0.15, 0.05, 0.08, 0.41, 0.14, 0, undefined, 0.85), box(0xffffff, 0.14, 0.025, 0.076, 0.41, 0.12, 0), ...eyes(0.32, 0.19, 0.105, 0.03),
    cone(0x6b9ab8, 0.085, 0.17, -0.03, 0.37, 0, [0, 0, 0.45], 4), box(0x9ac3db, 0.2, 0.09, 0.08, -0.36, 0.15, 0, [0, 0, 0.15], 0.8),
    box(0x6b9ab8, 0.12, 0.03, 0.3, -0.48, 0.17, 0, [0, 0, 0.2], 0.8), box(0x6b9ab8, 0.12, 0.03, 0.13, 0.12, 0.07, 0.17, [0.5, 0.4, 0]), box(0x6b9ab8, 0.12, 0.03, 0.13, 0.12, 0.07, -0.17, [-0.5, -0.4, 0]),
  ],
  giraffe: () => {
    const c = 0xf0c05a, s = 0xa8622e
    return [...body({ c, hoof: 0x6b4526, len: 0.42, w: 0.21, h: 0.2, leg: 0.36, lw: 0.065 }),
      box(c, 0.1, 0.52, 0.1, 0.25, 0.48, 0, [0, 0, -0.2], 0.8), box(c, 0.2, 0.11, 0.11, 0.37, 0.96, 0, [0, 0, -0.15], 0.9), box(0xe0a844, 0.07, 0.08, 0.1, 0.47, 0.945, 0, [0, 0, -0.15]),
      ...eyes(0.37, 1.015, 0.055, 0.035), ...ears(c, 0.27, 1.02, 0.08, 0.04, 0.05, 0.08), box(s, 0.025, 0.1, 0.025, 0.31, 1.06, 0.03), box(s, 0.025, 0.1, 0.025, 0.31, 1.06, -0.03),
      box(s, 0.11, 0.1, 0.216, -0.12, 0.42, 0), box(s, 0.09, 0.09, 0.216, 0.05, 0.4, 0), box(s, 0.08, 0.02, 0.12, -0.02, 0.55, 0), box(s, 0.07, 0.07, 0.106, 0.26, 0.62, 0, [0, 0, -0.2]), box(s, 0.07, 0.07, 0.1, 0.29, 0.78, 0, [0, 0, -0.2]),
      box(s, 0.04, 0.2, 0.03, -0.24, 0.32, 0, [0, 0, -0.2])]
  },
  lion: () => cat(0xe0a448, 0xf3d9a4, [ball(0x9a5527, 0.2, 0.28, 0.38, 0, [0.75, 1.05, 1.05]), ball(0x9a5527, 0.055, -0.5, 0.26, 0)]),
  elephant: () => {
    const c = 0x8f9aa6, d = 0x7a8591
    return [...body({ c, len: 0.6, w: 0.42, h: 0.38, leg: 0.22, lw: 0.15, t: 0.84 }),
      box(c, 0.28, 0.32, 0.3, 0.42, 0.36, 0, undefined, 0.86), box(c, 0.1, 0.3, 0.11, 0.58, 0.2, 0, [0, 0, 0.12], 1.15), box(d, 0.09, 0.09, 0.1, 0.61, 0.12, 0, [0, 0, 0.5]),
      box(d, 0.07, 0.3, 0.22, 0.34, 0.36, 0.25, [0, -0.45, 0], 0.85), box(d, 0.07, 0.3, 0.22, 0.34, 0.36, -0.25, [0, 0.45, 0], 0.85),
      cone(WHITE, 0.03, 0.2, 0.58, 0.36, 0.11, [0, 0, -1.9], 5), cone(WHITE, 0.03, 0.2, 0.58, 0.36, -0.11, [0, 0, -1.9], 5), ...eyes(0.555, 0.54, 0.1, 0.04), box(d, 0.03, 0.22, 0.03, -0.32, 0.28, 0, [0, 0, -0.2])]
  },
  gorilla: () => {
    const c = 0x3a3b42, g = 0x6d6f78
    return [ball(c, 0.23, -0.06, 0.33, 0, [1.1, 1, 1]), box(g, 0.24, 0.05, 0.28, -0.12, 0.5, 0, [0, 0, 0.35]), box(c, 0.13, 0.36, 0.13, 0.16, 0, 0.17, [0, 0, -0.1], 1.15), box(c, 0.13, 0.36, 0.13, 0.16, 0, -0.17, [0, 0, -0.1], 1.15),
      box(c, 0.15, 0.17, 0.12, -0.19, 0, 0.12), box(c, 0.15, 0.17, 0.12, -0.19, 0, -0.12), box(c, 0.21, 0.23, 0.22, 0.2, 0.43, 0, undefined, 0.8), box(g, 0.07, 0.15, 0.18, 0.31, 0.43, 0, undefined, 0.9), ...eyes(0.345, 0.525, 0.045, 0.035), box(INK, 0.02, 0.025, 0.09, 0.35, 0.46, 0)]
  },
  tiger: () => {
    const s = [-0.18, -0.06, 0.06, 0.17].map((x) => box(INK, 0.04, 0.17, 0.266, x, 0.22, 0, undefined, 1, 0.87))
    return cat(0xef8a33, 0xfbeedd, [...s, box(INK, 0.03, 0.05, 0.246, 0.31, 0.44, 0), box(INK, 0.06, 0.052, 0.052, -0.45, 0.375, 0, [0, 0, -0.5]), box(0xfbeedd, 0.04, 0.09, 0.246, 0.4, 0.28, 0)])
  },
  seal: () => [
    ball(0x87939e, 0.18, -0.02, 0.16, 0, [1.7, 0.85, 1]), ball(0xc4ccd1, 0.15, 0.06, 0.13, 0, [1.6, 0.75, 0.95]), ball(0x87939e, 0.13, 0.27, 0.29, 0), box(0xc4ccd1, 0.08, 0.07, 0.13, 0.37, 0.22, 0), box(INK, 0.03, 0.03, 0.05, 0.415, 0.27, 0),
    ...eyes(0.36, 0.32, 0.065, 0.045), box(0x6c7883, 0.13, 0.03, 0.17, 0.1, 0.02, 0.2, [0, 0.4, 0]), box(0x6c7883, 0.13, 0.03, 0.17, 0.1, 0.02, -0.2, [0, -0.4, 0]), box(0x6c7883, 0.14, 0.04, 0.24, -0.36, 0.1, 0, [0, 0, 0.3]),
  ],
  polarbear: () => bear(0xf6f3ea, 0xeae5d8, 0xf6f3ea, 0xe3dccb, eyes(0.485, 0.46, 0.085)),
  redpanda: () => {
    const c = 0xc4562a, k = 0x3a2620
    return [...body({ c, legC: k, len: 0.42, w: 0.23, h: 0.19, leg: 0.12, lw: 0.08 }), box(c, 0.2, 0.19, 0.24, 0.27, 0.22, 0, undefined, 0.88), box(WHITE, 0.07, 0.08, 0.13, 0.385, 0.22, 0), box(INK, 0.03, 0.035, 0.05, 0.425, 0.275, 0),
      box(WHITE, 0.03, 0.06, 0.244, 0.35, 0.3, 0), ...eyes(0.37, 0.335, 0.06, 0.035), ...ears(WHITE, 0.25, 0.39, 0.095, 0.05, 0.09, 0.075),
      ...[0, 1, 2, 3, 4].map((i) => box(i % 2 ? 0xf0b27a : c, 0.075, 0.12, 0.12, -0.24 - i * 0.07, 0.17 + i * 0.022, 0, [0, 0, -0.3]))]
  },
  panda: () => bear(0xf7f3e8, 0x2b2b30, 0xf7f3e8, 0x2b2b30, [box(0x2b2b30, 0.13, 0.318, 0.366, 0.16, 0.14, 0, undefined, 0.87), box(0x2b2b30, 0.03, 0.1, 0.09, 0.475, 0.4, 0.08), box(0x2b2b30, 0.03, 0.1, 0.09, 0.475, 0.4, -0.08), box(WHITE, 0.02, 0.03, 0.03, 0.492, 0.45, 0.07), box(WHITE, 0.02, 0.03, 0.03, 0.492, 0.45, -0.07)]),
  snowleopard: () => {
    const s: Part[] = []
    for (const [x, y] of [[-0.18, 0.28], [-0.06, 0.22], [0.05, 0.29], [0.17, 0.23]]) s.push(box(0x5d6068, 0.06, 0.06, 0.262, x, y, 0))
    for (const x of [-0.12, 0.02, 0.13]) s.push(box(0x5d6068, 0.06, 0.02, 0.1, x, 0.37, 0))
    s.push(box(0xdcdcd6, 0.2, 0.09, 0.09, -0.52, 0.4, 0, [0, 0, -0.3]), box(0x5d6068, 0.06, 0.095, 0.095, -0.6, 0.42, 0, [0, 0, -0.3]))
    return cat(0xdcdcd6, 0xf8f6ee, s)
  },
  capybara: () => [...body({ c: 0xa87444, legC: 0x7f5632, len: 0.46, w: 0.27, h: 0.24, leg: 0.1, lw: 0.08, t: 0.86 }), box(0xa87444, 0.27, 0.2, 0.2, 0.31, 0.24, 0, [0, 0, -0.08], 0.92), box(0x7f5632, 0.05, 0.14, 0.17, 0.45, 0.235, 0, [0, 0, -0.08]),
    ...eyes(0.34, 0.385, 0.095, 0.035), ...roundEars(0x7f5632, 0.21, 0.45, 0.075, 0.035)],
  crocodile: () => {
    const c = 0x5f8f4a, d = 0x487238
    return [box(c, 0.5, 0.13, 0.25, -0.03, 0.06, 0, undefined, 0.95, 0.8), box(0xd8dba0, 0.48, 0.03, 0.22, -0.03, 0.04, 0), box(c, 0.2, 0.1, 0.13, -0.36, 0.06, 0, undefined, 0.9, 0.7), box(c, 0.17, 0.07, 0.07, -0.53, 0.06, 0),
      box(c, 0.32, 0.07, 0.16, 0.36, 0.12, 0, undefined, 0.96, 0.85), box(0xd8dba0, 0.3, 0.04, 0.15, 0.36, 0.075, 0), ...[0.3, 0.38, 0.46].map((x) => box(WHITE, 0.03, 0.03, 0.165, x, 0.1, 0)),
      box(c, 0.07, 0.07, 0.06, 0.25, 0.18, 0.05), box(c, 0.07, 0.07, 0.06, 0.25, 0.18, -0.05), ...eyes(0.285, 0.205, 0.055, 0.03), ...[-0.42, -0.28, -0.14, 0, 0.12].map((x) => box(d, 0.07, 0.05, 0.08, x, 0.18, 0, undefined, 0.3)),
      ...[0.15, -0.2].flatMap((x) => [0.15, -0.15].map((z) => box(d, 0.1, 0.08, 0.08, x, 0, z)))]
  },
  hippo: () => {
    const c = 0x9a7f95, p = 0xd9a2ab
    return [...body({ c, legC: 0x856b80, len: 0.56, w: 0.4, h: 0.33, leg: 0.12, lw: 0.13, t: 0.85 }), box(c, 0.24, 0.26, 0.29, 0.36, 0.22, 0, undefined, 0.88), box(c, 0.18, 0.18, 0.33, 0.53, 0.18, 0, undefined, 0.92), box(p, 0.17, 0.05, 0.3, 0.53, 0.15, 0),
      box(p, 0.03, 0.03, 0.04, 0.6, 0.345, 0.08), box(p, 0.03, 0.03, 0.04, 0.6, 0.345, -0.08), ...eyes(0.45, 0.43, 0.105, 0.045), ...roundEars(p, 0.31, 0.51, 0.11, 0.045)]
  },
  koala: () => {
    const c = 0x9aa2aa
    return [ball(c, 0.19, -0.02, 0.2, 0, [0.95, 1.05, 1]), ball(WHITE, 0.14, 0.06, 0.18, 0, [0.8, 1, 0.85]), box(c, 0.25, 0.23, 0.27, 0.05, 0.33, 0, undefined, 0.88), box(0x2f2b2d, 0.06, 0.11, 0.08, 0.19, 0.39, 0), ...eyes(0.175, 0.47, 0.085, 0.04),
      ball(c, 0.1, 0.02, 0.54, 0.17, [0.5, 1, 1]), ball(c, 0.1, 0.02, 0.54, -0.17, [0.5, 1, 1]), ball(WHITE, 0.06, 0.055, 0.54, 0.17, [0.5, 1, 1]), ball(WHITE, 0.06, 0.055, 0.54, -0.17, [0.5, 1, 1]),
      box(c, 0.17, 0.08, 0.08, 0.12, 0.2, 0.15), box(c, 0.17, 0.08, 0.08, 0.12, 0.2, -0.15), box(c, 0.17, 0.09, 0.1, 0.1, 0, 0.12), box(c, 0.17, 0.09, 0.1, 0.1, 0, -0.12)]
  },
  kangaroo: () => {
    const c = 0xb87545, b = 0xe9c9a0
    return [box(c, 0.25, 0.36, 0.24, -0.04, 0.16, 0, [0, 0, -0.25], 0.65), box(b, 0.06, 0.22, 0.15, 0.09, 0.19, 0, [0, 0, -0.1]), box(c, 0.26, 0.07, 0.08, 0.02, 0, 0.12), box(c, 0.26, 0.07, 0.08, 0.02, 0, -0.12), box(c, 0.18, 0.2, 0.09, -0.06, 0.06, 0.13), box(c, 0.18, 0.2, 0.09, -0.06, 0.06, -0.13),
      box(c, 0.42, 0.08, 0.09, -0.32, 0.05, 0, [0, 0, -0.18], 0.9), box(c, 0.2, 0.13, 0.13, 0.14, 0.56, 0, [0, 0, -0.15], 0.88), box(b, 0.06, 0.08, 0.1, 0.24, 0.555, 0), box(INK, 0.025, 0.03, 0.05, 0.275, 0.6, 0), ...eyes(0.17, 0.635, 0.06, 0.035), ...ears(c, 0.07, 0.68, 0.045, 0.045, 0.16, 0.06), box(c, 0.12, 0.05, 0.05, 0.14, 0.4, 0.09, [0, 0, -0.5]), box(c, 0.12, 0.05, 0.05, 0.14, 0.4, -0.09, [0, 0, -0.5])]
  },
  unicorn: () => {
    const c = 0xfdf8f5
    return [...body({ c, hoof: 0xe7b84a, len: 0.52, w: 0.22, h: 0.21, leg: 0.25, lw: 0.07 }), box(c, 0.14, 0.27, 0.13, 0.28, 0.39, 0, [0, 0, -0.45]), box(c, 0.24, 0.13, 0.13, 0.42, 0.56, 0, [0, 0, -0.25], 0.9), box(0xf3c9d3, 0.06, 0.1, 0.12, 0.54, 0.535, 0, [0, 0, -0.25]),
      ...eyes(0.43, 0.62, 0.065, 0.035), ...ears(c, 0.33, 0.69, 0.045), cone(0xf2b632, 0.035, 0.25, 0.47, 0.8, 0, [0, 0, -0.5], 5),
      box(0xe87fa8, 0.08, 0.12, 0.07, 0.25, 0.66, 0, [0, 0, -0.45]), box(0xa77fd6, 0.08, 0.12, 0.07, 0.19, 0.56, 0, [0, 0, -0.45]), box(0x63b7dd, 0.08, 0.12, 0.07, 0.14, 0.45, 0, [0, 0, -0.45]),
      box(0xe87fa8, 0.07, 0.17, 0.06, -0.3, 0.33, 0, [0, 0, -0.5]), box(0xa77fd6, 0.07, 0.15, 0.06, -0.35, 0.22, 0, [0, 0, -0.2])]
  },
  triceratops: () => {
    const c = 0x6fa287, d = 0x4f7f68
    return [...body({ c, belly: 0xd9d3a4, legC: d, len: 0.58, w: 0.4, h: 0.32, leg: 0.17, lw: 0.13, t: 0.8 }), box(c, 0.3, 0.13, 0.16, -0.4, 0.24, 0, [0, 0, 0.25], 0.8), box(c, 0.15, 0.09, 0.09, -0.58, 0.17, 0, [0, 0, 0.3]),
      box(0xd98a4c, 0.07, 0.42, 0.5, 0.32, 0.32, 0, [0, 0, 0.4], 1, 0.7), box(c, 0.09, 0.32, 0.4, 0.35, 0.33, 0, [0, 0, 0.4], 1, 0.7), box(c, 0.3, 0.2, 0.23, 0.48, 0.26, 0, undefined, 0.85), box(0xd9d3a4, 0.09, 0.12, 0.13, 0.64, 0.25, 0, undefined, 0.7),
      cone(WHITE, 0.04, 0.27, 0.6, 0.57, 0.09, [0, 0, -0.9], 5), cone(WHITE, 0.04, 0.27, 0.6, 0.57, -0.09, [0, 0, -0.9], 5), cone(WHITE, 0.035, 0.12, 0.62, 0.47, 0, [0, 0, -0.5], 5), ...eyes(0.54, 0.41, 0.105, 0.04)]
  },
}

const SCALE: Record<string, number> = { flamingo: 0.95, zebra: 0.95, otter: 0.9, dolphin: 1, giraffe: 1, elephant: 1.02, toucan: 0.95, penguin: 0.85, capybara: 0.9, triceratops: 1.05, lion: 0.98, koala: 0.92 }

const cache = new Map<string, THREE.BufferGeometry>()
export function animalGeometry(id: string): THREE.BufferGeometry {
  let g = cache.get(id)
  if (!g) {
    g = merge(BUILD[id]())
    const s = SCALE[id] ?? 1
    g.scale(s, s, s)
    g.computeBoundingBox()
    cache.set(id, g)
  }
  return g
}
/** The same animal in gold: light parts shine, dark parts turn to bronze, and the eyes stay as they are. */
export function goldenGeometry(id: string): THREE.BufferGeometry {
  const key = `${id}*`
  let g = cache.get(key)
  if (!g) {
    g = animalGeometry(id).clone()
    const c = g.attributes.color, ink = new THREE.Color(INK), dark = new THREE.Color(0xa8650f), mid = new THREE.Color(0xffc21f), light = new THREE.Color(0xfff0a0), v = new THREE.Color()
    for (let i = 0; i < c.count; i++) {
      v.fromBufferAttribute(c, i)
      if (Math.abs(v.r - ink.r) + Math.abs(v.g - ink.g) + Math.abs(v.b - ink.b) < 0.002) continue
      const l = Math.sqrt(v.r * 0.3 + v.g * 0.59 + v.b * 0.11)
      if (l < 0.6) v.lerpColors(dark, mid, l / 0.6); else v.lerpColors(mid, light, (l - 0.6) / 0.4)
      c.setXYZ(i, v.r, v.g, v.b)
    }
    cache.set(key, g)
  }
  return g
}
export const MOVES: Record<string, 'swim' | 'both' | 'walk' | 'hop' | 'still'> = {
  dolphin: 'swim', seal: 'both', otter: 'both', hippo: 'both', crocodile: 'both', penguin: 'both', flamingo: 'both', capybara: 'both', kangaroo: 'hop', koala: 'still', toucan: 'still', polarbear: 'both',
}
