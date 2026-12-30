# Poly Zoo

A one-thumb, low-poly zoo game for phones. Fence homes of any shape, landscape the ground your animals need, lead paths from the gate and open the doors. Each day guests walk in, visit, pay and go home. It installs from the browser, works offline and has no ads, accounts or audio.

**A zoo is six seasons of 15 days.** Each season is scored on Care, Family and Crowd, and ends with a choice of new land, all behind the same gate. Tap the star bar to see what earns points. After the finale the zoo is yours to keep playing.

**Opening the gates is a little film.** The camera waits at the doors, goes along with one family to a home worth seeing that day, and pulls back over the zoo as the sun goes down. A drag or a pinch takes over the camera, and Skip ends the day. With Reduce Motion on, the view stays still.

**Landscape anywhere.** A drawer on the right holds grass, sand, snow, water, trees and rocks. Pick one, and slide over any tile in the zoo to lay it.

**Ground grows into habitats.** Soft ground changes beside water: grass turns into reeds, sand into a beach, snow into ice. Trees, rocks and water change where three are together, into a forest, a den and deep water. You learn them in Research, and then they grow everywhere in the zoo. Most animals love one of them.

**The other upgrades grow out of things you already do.** Paths open into plazas, end in lookouts, cross water on boardwalks and run through homes in glass tunnels, and for some coins they are hung with lanterns for an evening. Happy homes get nests, grown-up kids start homes of their own, and some of those who move away write home about an animal you have never met.

**Friends can share a home.** Once you learn Shared Homes, a happy family can invite a second kind that it gets along with, such as giraffes with zebras. The two share the ground and the space, each keeps a face of its own, and once both are happy a few extra guests come to see them together. Who gets along with whom is in `src/data/friends.ts`, and in the album.

**Families can grow into great herds.** After you learn Great Herds, fences go up to 48 tiles. A family that fills one gets a statue in the middle of its home and draws 20 more guests a day.

**Homes can have a toy:** a ball, a slide or a waterfall. Happy animals play with it, and that earns extra Care points each day.

**Each new season has a poster.** You choose one of two, such as Year of the Water or Baby Boom, and whatever it shows earns double points until the season ends.

**Some days have a moment worth a photo.** A camera appears over an animal while guests visit, and one tap takes the picture. The first of each kind in a zoo pays a few coins. All 18 kinds have a place in the album, and you can share them from there. Missing one costs nothing.

**Three things decide how many guests an exhibit draws:** its animals, their home, and the path beside it. A home that misses something draws a quarter of the crowd, a comfy one half, and one with the habitat they love all of it, and babies. The number on its tag is the result, and tapping it inside an exhibit shows the sum. Golden animals draw eight more guests.

**Every animal has a personality** that shows in how it moves. Babies often take after a parent, and a few are born golden. Traits never change the numbers.

**Some mornings deal two cards.** Both are good, and one tap plays one.

## Run it

```bash
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Rules tests and a balance check played by bots |
| `npm run e2e` | Plays the production build by touch in Chromium (run `npm run build` first, needs Playwright installed globally) |
| `npm run balance` | Prints how six styles of play score across many zoos |
| `npm run build` | Type-checks and builds to `dist/` |

## Where things are

- `src/sim`: the rules. Pure and seeded, with no drawing code
- `src/data`: animals, land, research, wishes, names and every balance number
- `src/render`: the 3D board, animals and guests
- `src/guide.ts`: Pip the penguin, who walks new players through their first two exhibits
- `src/ui`, `src/input`, `src/save`: dock, panels, the ones that explain stars and guests (`explain.ts`), the research map (`tree.ts`), gestures, saves (zoos from before habitats start over, later ones are brought along, the album and records stay)
- `scripts/art.mjs`: redraws the app icons and splash screens

## Publish it

Pushing to `main` tests, builds and deploys to GitHub Pages. It needs **Settings → Pages → Source: GitHub Actions**, and a public repository unless the account has a paid plan. The game is served from `/Poly-Zoo/`. Set `BASE_PATH` when building for any other address.

Saves live only on the player's phone. Settings can export and import a backup file.
