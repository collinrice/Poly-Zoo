import { isInstalled } from './sheets.ts'

/**
 * On iOS 26, an app added to the Home Screen with a see-through status bar gets a page that is too short by exactly
 * the height of that bar, which leaves a strip under the dock. Asking for the whole screen fixes it.
 */
export function fillScreen() {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;visibility:hidden;padding-top:env(safe-area-inset-top)'
  document.body.append(probe)
  const bar = probe.offsetHeight
  probe.remove()
  if (isInstalled() && bar > 0 && Math.abs(screen.height - innerHeight - bar) < 3) document.documentElement.style.setProperty('--full', `${screen.height}px`)
}

/** Keeps the page itself still: only lists scroll, and any other scroll (such as the keyboard's) is undone once typing ends. */
export function holdStill() {
  const home = () => { if (scrollY && !(document.activeElement instanceof HTMLInputElement)) scrollTo(0, 0) }
  document.addEventListener('touchmove', (e) => { if (!(e.target as Element).closest?.('.scroll, .cards, input')) e.preventDefault() }, { passive: false })
  document.addEventListener('focusout', () => setTimeout(home, 50))
  addEventListener('scroll', home)
}
