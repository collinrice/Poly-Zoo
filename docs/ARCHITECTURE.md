# Architecture

Vite, TypeScript, Three.js and `vite-plugin-pwa`. The interface is plain DOM drawn from strings, with no framework. Nothing talks to a server.

```
 finger ─► input/gestures ─► game.ts ─► sim/reduce(state, action) ─► new state + events
 button ─► main.ts acts ──►    │                                            │
                               ├─► sim/derive(state): faces, guests, needs ◄┘
                               ├─► render/board, life, overlay: sync to the state, play the events
                               └─► onChange ─► main.ts render(): hud, dock, side, sheet, coach as strings
```

## The rules: `src/sim`, `src/data`
- `reduce.ts`: `reduce(state, action)` returns a new state and events, or a reason why not. **Pure and seeded:** chance comes from `z.rng`, never `Math.random`. It draws nothing, so bots and tests play whole zoos in seconds.
- `derive.ts`: everything that follows from a state (needs, faces, guests, connected paths). `derive(z)` is cached per state object. Use `compute(z)` on a state that is still being changed. **Never store what can be derived.**
- `plan.ts`: suggestions, meaning where a home fits, which ground comes next (`nextPaint`, `paintSpots`), where a path should go (`laneFor`). The glow, the guide, the tips and the bots all use it, so what the game recommends is always possible.
- `grid.ts`: one 48×36 grid. A tile is one number, `y * GW + x`. Lands are 12×12 slots in the order of `SLOTS`.
- `moments.ts`: what is worth a photo today. Not part of the rules.
- `regulars.ts`: which regular could come today. Not part of the rules either: it depends only on the zoo, the day and the visits so far. `dayReport` has the last word, and turns them away when there is no room for their story.
- `types.ts`: `Zoo` (the save), `Action`, `Event`.
- `src/data`: animals, lands, habitats, research, friends, traits, toys, posters, photos, regulars, cards, wishes. `times.ts` says what time of the year it is, which only the picture uses. `balance.ts` holds the numbers.

## The game: `src/game.ts`
The one controller. It holds what is not saved: the mode (`idle`, `fence`, `path`, `erase`, `exhibit`), the open home, the ground in hand (`paint`), whether the drawer is open (`land`), the outline, the open panel (`sheet`) and undo history. `act(action)` runs the rules, saves and refreshes. It also runs the day: the film, timed events and photos.

## The picture: `src/render`
- `stage.ts`: renderer, camera and frame loop, which slows down when nothing moves. `drive` lets the film steer the camera.
- `board.ts`: ground, paths, fences and scenery in instanced pools, so a full zoo stays cheap. `fence` draws both finished fences and the outline of one that is being changed.
- `life.ts`, `people.ts`, `animals.ts`: everything that moves. At most 90 guests are drawn, shared out so that every open home gets one.
- `film.ts`: camera work of a day. `scenery.ts`, `geo.ts`: models built from code. `thumbs.ts`: renders each model once into a picture for cards and tags.

## The interface: `src/ui`, `src/main.ts`, `src/style.css`
- `render()` in `main.ts` builds each area as a string and replaces it only when the string changed.
- A button is `data-act="name:arg"`, handled in `acts` in `main.ts`. It fires on finger-up by position, so a redraw during a press cannot swallow a tap.
- `dock.ts`: top bar, dock, Landscape drawer, coach and floating tip. `sheets.ts`: panels. `explain.ts`: where stars and guests come from. `advice.ts`: what would help a home most, in words. `overlay.ts`: tags and popups over the board. `tree.ts`: research map.
- Heights of the dock are `--ctx`, `--row` and `--main` in `style.css`, with smaller ones for short phones. `measure()` tells the board how much is covered (`--dock`, `--low`).
- `guide.ts`: Pip's steps. Each names a button or tiles to point at.

## Saves: `src/save`
IndexedDB holds one `Profile`: three zoos, album, visits of regulars, records, guide progress. Photos are kept apart because they are big. `Zoo.v` is the format, now 7. `store.ts` brings version 6 along and frees the slot of anything older. A new field needs a default in `EMPTY`. Settings can export and import a backup.

## Tests
- `tests/*.test.ts`: rules, suggestions, reports, saves. `balance.test.ts` lets bots play whole zoos and checks the goals in DESIGN.md.
- `tests/e2e/*.mjs`: real touches in Chromium against `dist/`, four at a time, at SE (375×667), iPhone (390×844) and Max (440×956) size. `?test` in the address puts `game`, `profile` and `render` on `window`.
- `layout.mjs` opens every state and panel, and checks target sizes, cut-off text, reach and the height of the dock. Add new states there.
- `finale.mjs` allows fewer than 130 draw calls with a full crowd. It is about 121, so there is little room: put new models into an existing pool.
- `guide.mjs` plays a new zoo by following only Pip's hand. If a control moves, it breaks first.

## Traps
- **iOS status bar.** Never add `apple-mobile-web-app-status-bar-style`. "black-translucent" made iOS 26 blur the top and leave a strip below the dock. The rest of that fix is `ui/screen.ts` and `#edge`.
- **Seams between tiles.** Boxes side by side show dotted lines where they meet, from their own darker sides. For one continuous surface use flat sheets that overlap a little, as paths do (`pave` pool in `board.ts`).
- **Installed app and Safari keep separate saves,** which is why the title screen asks to install first.
- **Share and file pickers need a real click event** on iPhone: see `CLICK_ONLY` in `main.ts`.
- **CSS class names are global.** `.open` is the green button, and `.tiles` and `.needs` are taken. Search before naming one.
- **Vocabulary.** The code says exhibit, paint, plot and over; players read home, landscape, land and path.
- **TypeScript runs directly in Node** for bots and scripts. Import with the `.ts` ending, and use no enums or parameter properties.
- **One preview server at a time,** on port 4179. A second one makes the browser suite fail.
- **An update shows on the second launch.** The service worker fetches it in the background during the first.
