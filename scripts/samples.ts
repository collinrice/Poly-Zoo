/** Writes sample zoos played by the bot, for screenshots and browser tests. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { STYLES, play } from './bot.ts'
const dir = process.argv[2] ?? 'tests/e2e/shots'
mkdirSync(dir, { recursive: true })
play(1037, STYLES[1], (z) => {
  const tag = z.phase === 'build' ? (z.day === 1 || z.day === 9 ? `s${z.season}d${z.day}` : '') : z.phase === 'finale' ? 'finale' : `end${z.season}`
  if (tag) writeFileSync(`${dir}/${tag}.json`, JSON.stringify(z))
})
