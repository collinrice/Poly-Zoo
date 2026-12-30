# Poly Zoo

A cozy, one-thumb, low-poly zoo game: an installable, offline, portrait PWA for iPhone. Live at https://collinrice.github.io/Poly-Zoo/ from `main`.

Read before you change anything:
- [docs/DESIGN.md](docs/DESIGN.md): what the game is, every rule as it stands, and the look
- [docs/DECISIONS.md](docs/DECISIONS.md): why it is that way, what was tried and dropped, ideas still open. **Check it before you propose a feature**
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code fits together, and traps that already cost time

## Rules that hold for every change
- **Cozy and simple.** No spatial puzzle, no chores, no punishment, no timers or streaks, no losing. A new idea must not need a new currency or a new button on the main screen.
- **Few things affect a home:** its animals, its ground and the path beside it. Do not add a fourth.
- **One thumb, portrait.** Everyday controls sit in the dock at the bottom. Every tap target is at least 44 px.
- **The dock stays slim:** one line of text, one row of tools, one row with the big button. Only picking animals and drawing a new fence get a second row. `layout.mjs` checks this.
- **Say what things do** in plain words with real numbers: "Add 6 tiles for another zebra". Short sentences, no jargon.
- **Landscaping words, never "paint", in anything the player reads:** sow grass, spread sand or snow, dig water, plant trees, place rocks. The code still says `paint`.
- **No audio.** No emoji: icons come from `src/ui/icons.ts`.
- **Numbers live in `src/data/`,** above all `balance.ts`. After changing one, run `npm test` and `npm run balance`.

## Commands
```bash
npm run dev       # http://localhost:5173/Poly-Zoo/
npm test          # rules and a balance check by bots, about 30 s. Run it alone: beside browsers, some tests time out
npm run build     # type-check and build to dist/
npm run e2e       # 30 touch playthroughs of dist/ in Chromium, about 5 min. Build first
npm run balance   # how six styles of play score
```
One browser flow: `npx vite preview --port 4179`, then `node tests/e2e/layout.mjs "http://localhost:4179/Poly-Zoo/?test" se`. Flows that need sample zoos read `tests/e2e/shots/zoos/`, which `node scripts/samples.ts tests/e2e/shots/zoos` writes.

## Working on it
- Look at screenshots of every state you touch, at iPhone and SE size, before calling it done. Tests do not see ugly.
- `main` deploys itself after the unit tests pass. Open or merge a pull request only when the owner says so, each time.
- Nothing here can test a real iPhone. Say so, and name what to try on one.
- This repository is public. Keep personal details out of code, docs, commits and pull requests.
- When a change alters a rule, a choice or the structure, update the matching file in `docs/` in the same commit.
