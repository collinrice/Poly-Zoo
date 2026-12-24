/** Usage: node scripts/play.ts <style> <seed,seed>. Plays whole zoos and prints their logs as JSON. */
import { STYLES, play } from './bot.ts'
const [style, seeds] = process.argv.slice(2)
console.log(JSON.stringify(seeds.split(',').map((s) => play(Number(s), STYLES.find((x) => x.name === style)!))))
