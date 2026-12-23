/** One-thumb gestures: tap, pan, draw, pinch, and double-tap-then-slide to zoom. */
export interface GestureHost {
  /** Whether a drag starting here should draw instead of pan. */
  drawing: (x: number, y: number) => boolean
  tap: (x: number, y: number) => void
  drawStart: (x: number, y: number) => void
  draw: (x: number, y: number) => void
  drawEnd: () => void
  /** A second finger landed, so the stroke was not meant. */
  drawCancel: () => void
  pan: (dx: number, dy: number) => void
  fling: (vx: number, vy: number) => void
  zoom: (x: number, y: number, factor: number) => void
  stop: () => void
}

const SLOP = 9, EDGE = 34

export function attachGestures(el: HTMLElement, h: GestureHost, area: () => { top: number; bottom: number }) {
  const pts = new Map<number, { x: number; y: number }>()
  let mode: 'idle' | 'press' | 'pan' | 'draw' | 'pinch' | 'slide' = 'idle'
  let sx = 0, sy = 0, lx = 0, ly = 0, t0 = 0, vx = 0, vy = 0, lt = 0
  let lastTap = { t: 0, x: 0, y: 0 }, dist = 0, raf = 0

  const pinch = () => {
    const [a, b] = [...pts.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }
  }
  // While drawing near an edge, the board scrolls under the thumb.
  const edge = () => {
    raf = 0
    if (mode !== 'draw') return
    const a = area(), dx = lx < EDGE ? 1 : lx > innerWidth - EDGE ? -1 : 0, dy = ly < a.top + EDGE ? 1 : ly > a.bottom - EDGE / 2 ? -1 : 0
    if (dx || dy) { h.pan(dx * 5, dy * 5); h.draw(lx, ly) }
    raf = requestAnimationFrame(edge)
  }

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button) return
    el.setPointerCapture(e.pointerId)
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    h.stop()
    if (pts.size === 2) {
      if (mode === 'draw') h.drawCancel()
      mode = 'pinch'
      const p = pinch(); lx = p.x; ly = p.y; dist = p.d
      return
    }
    if (pts.size > 2) return
    sx = lx = e.clientX; sy = ly = e.clientY; t0 = lt = e.timeStamp; vx = vy = 0
    const again = e.timeStamp - lastTap.t < 300 && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 40
    const draws = h.drawing(sx, sy)
    mode = again && !draws ? 'slide' : 'press'
    if (draws) { mode = 'draw'; h.drawStart(sx, sy); raf ||= requestAnimationFrame(edge) }
  })
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId)
    if (!p) return
    p.x = e.clientX; p.y = e.clientY
    if (mode === 'pinch' && pts.size >= 2) {
      const n = pinch()
      h.pan(n.x - lx, n.y - ly); h.zoom(n.x, n.y, n.d / dist)
      lx = n.x; ly = n.y; dist = n.d
      return
    }
    const dx = e.clientX - lx, dy = e.clientY - ly
    if (mode === 'press' && Math.hypot(e.clientX - sx, e.clientY - sy) > SLOP) mode = 'pan'
    else if (mode === 'press') return
    if (mode === 'pan') {
      h.pan(dx, dy)
      const dt = Math.max(1, e.timeStamp - lt) / 1000
      vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4
    } else if (mode === 'slide') h.zoom(sx, sy, Math.exp(dy * 0.011))
    else if (mode === 'draw') h.draw(e.clientX, e.clientY)
    lx = e.clientX; ly = e.clientY; lt = e.timeStamp
  })
  const up = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return
    const was = mode
    if (was === 'pinch') { if (!pts.size) mode = 'idle'; return }
    mode = 'idle'
    if (e.type === 'pointercancel') { if (was === 'draw') h.drawCancel(); return }
    if (was === 'draw') h.drawEnd()
    else if (was === 'pan' && e.timeStamp - lt < 60) h.fling(Math.max(-2600, Math.min(2600, vx)), Math.max(-2600, Math.min(2600, vy)))
    else if ((was === 'press' || was === 'slide') && e.timeStamp - t0 < 450 && Math.hypot(lx - sx, ly - sy) < SLOP) {
      lastTap = { t: was === 'slide' ? 0 : e.timeStamp, x: e.clientX, y: e.clientY }
      h.tap(e.clientX, e.clientY)
    }
  }
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  el.addEventListener('wheel', (e) => { e.preventDefault(); h.zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)) }, { passive: false })
  // iOS Safari fires its own page zoom for these.
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault())
}
