# Design

How the game works today. For the reasons, see [DECISIONS.md](DECISIONS.md). Exact numbers live in `src/data/`, so this file names them only where they explain the idea.

## What it is
A phone-sized take on the zoo games of the early 2000s. It keeps three pleasures and cuts the rest:
1. Perfecting homes for animals
2. Collecting animals and their babies
3. Watching a busy zoo grow

Anything new should make one of those three better. The board should be readable in seconds, and a session is a few minutes.

## The shape of a game
- One permanent zoo, played as **6 seasons of 15 days**. Each season is scored from 1 to 5 stars. Then comes a finale, and free play without end.
- After each of the first five seasons you pick 1 of 2 new lands. Every land is 12×12 tiles. There are six to choose from, so each zoo misses one.
- **One gate** for the whole park. New land gets a free road from the paths you have.
- You cannot lose. Coins never go below zero, animals never die or leave unhappy, and Undo works until the gates open.
- Three save slots. The album and the records are shared by all of them.

## A day
1. **Morning.** On some days, two cards are dealt and you play one. Both are always good, and they never offer the same kind of reward.
2. **Build,** in any order. Coins are the only limit.
3. **Open gates.** A film of 8 to 10 seconds: close on the doors, along with one family to a home worth seeing, back over the zoo at sunset as guests go home. A drag takes over the camera, Skip ends the day, and Reduce Motion keeps the view still. On some days a camera bubble offers a photo.
4. **Daily report.** What changed, and the one or two best stories. The button for the next day sits where Open gates was.

## Homes
- A fence is any connected shape from 9 to 36 tiles (48 with Great Herds). It can be moved, drawn onto, trimmed or removed at any time. Moving is free and carries ground and animals along. While you edit, the tile count floats over the outline, and the dock says who fits and how many tiles one more takes.
- Six kinds of ground: grass, sand, snow, water, trees, rocks. One per tile, 1 coin each, anywhere in the zoo except on paths.
- **Two rules make habitats**, once learned in Research, all over the zoo at once:
  - Soft ground changes beside water: grass to reeds, sand to beach, snow to ice.
  - Trees, rocks and water change where three touch: forest, den, deep water.
- Special ground still counts as its plain kind. Water outside the fence counts as a shore. Nothing ever counts against you.

| Face | Meaning | Guests |
|---|---|---|
| Red | A need is missing | a quarter |
| Yellow | Comfy, but without the habitat it loves | half |
| Green | Has everything | all, plus babies |

Zebras and emus love no habitat, so a first home is an easy green. The two secret animals love two.

**What decides a home's guests:** its animals, how well the ground suits them, and how many guests fit on the path beside it. That is all. The tag shows the result, and tapping the number inside a home shows the sum. An animal costs more for each other home of its kind, so variety pays.

## Animals
- 24 kinds: 4 at home, 3 in each of the six lands, and 2 secret ones (unicorn: 5 homes all green for 3 days; triceratops: 12 kinds in one zoo).
- Everyone has a name (popular US names, can be changed) and one of seven **traits**. Traits show in how they move and never change a number.
- Green homes with a pair have babies by light chance, about every four days. A few are golden, and draw 8 more guests.
- **Friends** can share a home once that is learned: at most two kinds, only from the pairs in `friends.ts`, never more than three kinds of ground, and nobody loses a guest by it.

## Regulars
- Nine guests have a name, their own clothes and a favorite animal: three from the first land, and one from each land that can follow.
- They come once a family of that kind is happy and has guests, but **only on quiet days**: their story never takes the place of a baby or other news. Someone new comes at the first chance, the others take turns, about every other quiet day.
- On such a day the film often goes along with them, under a name tag, and the report says how it went. The album has a page for them, shared by all zoos.
- They bring no extra guests, coins or points, and never leave or sulk.

## Paths
Guests walk only on paths that reach the gate, and 3 fit on each tile beside a fence. Paths that do not connect are bare dirt. The Path button in a home suggests a route, and a slide draws one.

## Research
A map to drag and pinch, open from day 3. Three branches, one for each thing you do, and each upgrade makes a button you already use do more:

| Branch | Upgrades |
|---|---|
| **Habitats** | Reeds first, then forest, deep water, dens, beach and ice in any order. The price rises with each one known |
| **Family** | Nests · Shared Homes → Pen Pals · Moving Day → Great Herds · Toys → Twins, Golden Eggs |
| **Paths** | Plazas · Lookouts · Lantern Night · Boardwalks → Glass Tunnels |

- **Chance is light and always kind.** A baby could come any day; twins, golden babies, letters and the tour bus are nice surprises. The text gives the real odds.
- Most path upgrades appear by themselves where the shape is right: four path tiles in a square become a plaza, a path that ends at a home becomes a lookout, a path over water becomes a boardwalk.

## Stars
Three bars add up: **Care** (happy families and toys, each day), **Family** (babies and kinds new to the zoo) and **Crowd** (guests). From season 2 a **poster**, one of two, doubles what it shows for that season. Tapping the star bar explains all of it with today's numbers.

Balance goals, played by bots: casual play earns about 2 to 3 stars a season, focused play 3 to 5. Every style can reach 4. No bar gives more than half of a balanced score, and skipping Research scores worse.

## The screen
- **Top:** coins, guests a day, the day, Settings, and the star bar. All but Settings explain themselves when tapped.
- **Dock:** always the same three lines. What is going on, a row of tools, and Undo, See all and the big button. The big button never moves. It is green when it does something (Open gates, Build it, Save) and pale when it only leaves (Done, Not now).
- **What a home needs** is a tab on the dock's top edge, with a count or a check for each kind of ground. It opens the Landscape drawer.
- **Landscape drawer** on the right edge: pick a kind of ground, it slides away and stays in hand. In a home, the right kind glows, and then the right tiles glow.
- **Floating tip** above the dock: the one thing that would help most, with the guests it is worth.
- **Tags** over homes: face when it is not green, animal, guests. Readable from far away.
- **Pip the penguin** walks new players through two homes and the first days, one pointed step at a time, then gives one-time tips.
- Gestures: drag pans, pinch zooms, tap opens, a slide draws while a tool is in hand. No double-tap zoom.

## The look
Nostalgia in the colors, modern in the shapes.
- True 3D, flat-shaded, low-poly, fixed isometric camera, one warm light, soft shadows.
- Grassy greens, wooden brown panels, cream paper, the rounded Fredoka typeface. Water, faces, coins and babies are the only very bright things.
- **The year turns.** Seasons 1 to 6 are spring, summer, autumn, winter, spring and summer, and free play goes on every 15 days. Trees, small flowers and a few drifting petals, leaves or snowflakes change. **The ground never does,** and in winter trees only get white tops, because snow is a kind of ground.
- Every kind of ground is told apart at a glance. Paths are one **smooth, seamless** pale walkway with a slim darker edge; plazas are a shade lighter; sand is yellow with ripples.
- Fences are wood: a post at every tile, and a top rail painted in the color of the face, as bright as the tag. From far away the rail gets thicker. Homes that touch each keep their own fence. Faces differ in shape as well as color.
- Whole numbers pop up over what earned them, and never overlap.
- Things built on the map are **small**. A plaza is three tiny stands, each about as tall as a guest, not a building.
- Motion explains: bouncing babies, habitats that bloom outward from the gate, guests who cheer. No audio.
