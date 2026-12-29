/** Usage: node scripts/balance.ts [seeds] [style,style]. Plays whole zoos and prints a summary. */
import { STYLES, play } from './bot.ts'
const seeds = Number(process.argv[2] ?? 24)
const only = process.argv[3]?.split(',')
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1)
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
for (const st of STYLES) {
  if (only && !only.includes(st.name)) continue
  const t0 = performance.now()
  const logs = Array.from({ length: seeds }, (_, i) => play(1000 + i * 37, st))
  const col = (f: (l: (typeof logs)[0], s: number) => number, dp = 0) => [0, 1, 2, 3, 4, 5].map((s) => avg(logs.map((l) => f(l, s))).toFixed(dp).padStart(5)).join('')
  console.log(`\n${st.name}  dolphin day ${med(logs.map((l) => l.dolphin))} (max ${Math.max(...logs.map((l) => l.dolphin))})  species ${avg(logs.map((l) => l.species)).toFixed(1)}  research ${avg(logs.map((l) => l.researchDone)).toFixed(1)} full in S${med(logs.map((l) => l.treeSeason))}  herds ${avg(logs.map((l) => l.herds)).toFixed(1)}  toys ${avg(logs.map((l) => l.toys)).toFixed(1)}  shared ${avg(logs.map((l) => l.shared)).toFixed(1)}  ${((performance.now() - t0) / seeds).toFixed(0)}ms/zoo`)
  console.log('  stars ', col((l, s) => l.stars[s], 1))
  console.log('  total ', col((l, s) => l.totals[s]))
  console.log('  care% ', col((l, s) => l.share[s][0] * 100))
  console.log('  fam%  ', col((l, s) => l.share[s][1] * 100))
  console.log('  crowd%', col((l, s) => l.share[s][2] * 100))
  console.log('  guests', col((l, s) => l.guests[s]))
  console.log('  coins ', col((l, s) => l.coins[s]))
  console.log('  acts  ', col((l, s) => l.actions[s]))
}
