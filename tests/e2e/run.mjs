/** Builds sample zoos, serves the production build and runs the browser checks side by side. */
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const root = new URL('../../', import.meta.url).pathname, port = 4179, url = `http://localhost:${port}/Poly-Zoo/?test`
const npm = spawnSync('npm', ['root', '-g'], { encoding: 'utf8' }).stdout.trim()
execFileSync('node', ['scripts/samples.ts', 'tests/e2e/shots/zoos'], { cwd: root })
const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore', detached: true })
const env = { ...process.env, NODE_PATH: npm, ZOO_START: readFileSync(`${root}tests/e2e/shots/zoos/s1d1.json`, 'utf8') }
const run = (args) => new Promise((done) => {
  const c = spawn('node', [`tests/e2e/${args[0]}.mjs`, url, ...args.slice(1)], { cwd: root, env }); let out = ''
  c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d))
  c.on('close', (code) => { console.log(`\n${code ? 'FAIL' : 'PASS'} ${args.join(' ')}\n${out}`); done(code) })
})
for (let i = 0; i < 50; i++) { try { await fetch(url); break } catch { await new Promise((r) => setTimeout(r, 100)) } }
const jobs = [['season', 'iphone'], ['season', 'se'], ['layout', 'iphone'], ['layout', 'se'], ['layout', 'max'], ['offline'], ['finale'], ['notch'], ['guide', 'iphone', '11', 'shots'], ['guide', 'iphone', '7919'], ['guide', 'iphone', '424242'], ['guide', 'se', '11'], ['guide', 'se', '7919'], ['guide', 'se', '424242'], ['habitats'], ['branches', 'iphone'], ['branches', 'se'], ['sharing', 'iphone'], ['sharing', 'se'], ['clarity'], ['landscape', 'iphone'], ['landscape', 'se'], ['gates', 'iphone'], ['gates', 'se'], ['photos', 'iphone'], ['photos', 'se'], ['extras', 'iphone'], ['extras', 'se'], ['regulars', 'iphone'], ['regulars', 'se']], codes = []
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) codes.push(await run(jobs.shift())) }))
process.kill(-server.pid)
process.exit(codes.some(Boolean) ? 1 : 0)
