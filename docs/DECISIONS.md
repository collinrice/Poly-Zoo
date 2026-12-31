# Decisions

Why the game is the way it is. Newest first. Add to it when a choice is made or reversed; the sections at the end hold open ideas and what was turned down.

## What playtesting taught
Each of these came from people playing on a real phone, in December 2026.

| Change | Why |
|---|---|
| **Slim dock** (Dec 30): one row of tools in place of two, needs moved to a tab on its edge, about a quarter lower | The bar took nearly a third of the screen. The needs row had also become a second copy of the Landscape drawer |
| **Smooth paths** (Dec 30) | Brick slabs and stone slabs were both tried. Any pattern that starts over on each tile looks wrong where tiles meet |
| **Landscape drawer, on any tile** (Dec 30) | Ground should not be tied to an open home. The drawer slides away so the board stays clear |
| **"Landscape", not "paint"** (Dec 30) | Zookeepers sow, dig and plant. Painting was a tool from a drawing app |
| **Tile counts while fencing** (Dec 30) | Nobody could tell how big a home was, or what the next animal would take |
| **Opening the gates is a film** (Dec 30) | Zooming out took you away from the biggest moment of the day. Photos stay a "lucky if you see it" extra |
| **Plazas are tiny stands** (Dec 30) | One big umbrella per plaza was ugly, more so side by side |
| **One gate** (Dec 28) | A gate for each land made the park feel like separate places. Fences move easily, so blocking someone is no big problem |
| **Guests go home each evening** (Dec 28) | A day needs an ending |
| **Three things affect a home** (Dec 24) | Herd minimums, building bonuses and "a second home draws half" were too much to keep in mind |
| **No buildings to place** (Dec 24) | Gardens, nurseries and snack stands did not fit the minimal look. What they did became upgrades that appear by themselves |
| **Chance in place of "every third"** (Dec 24) | Counting is sterile. Light luck feels like a zoo |
| **Fences of any shape that can be moved** (Dec 24) | Tracing tiles was awkward, and rectangles were dull |
| **Daily report** (Dec 24) | It breaks up the days. The best-liked addition so far, so keep it short |
| **A labeled dock with one big button, and Pip** (Dec 23) | The first version hid how to build a second home behind icons nobody could read |

## Choices behind the design
- **One permanent zoo with scored seasons.** An endless map loses its pull once you are rich. Short runs throw your zoo away. Seasons give goals and stopping points, and the zoo stays yours.
- **Habitats from two rules.** Getting a home right used to be trivial, and no animal was ever just "okay". Blended ground made yellow mean something. The danger was a complex spatial puzzle, so: two rules cover all six, special ground still counts as plain, nothing is ever bad, and following the glow always works.
- **Research gives verbs, not percentages.** Every upgrade makes something you already do go further. Free ground and free fences were dropped, because they took choices away.
- **Friends share needs instead of adding them up,** at most two kinds. It gives a reason to return to finished homes without a new puzzle.
- **Traits never touch numbers.** They are there to be loved, not optimized.
- **Toys and posters give only star points, great herds only guests.** Animals never need more than ground.
- **Prices grow with each land,** or coins pile up and choices stop mattering.
- **Old saves are not a priority.** Break them when a better design needs it, but keep the album and the records, and say why on the title screen.

## Known loose ends
- Casual players still end with thousands of unspent coins. Lanterns, toys and great herds helped but did not solve it.
- From season 3 on, nearly every home turns green, and about half the homes repeat a kind.
- Balance is tuned to bots. Real players may find seasons easier or harder.
- Not confirmed on a real iPhone: smoothness of a full late zoo, the share menu for photos, whether the camera bubble stays long enough.

## Ideas still open
Discussed and liked, not built:
- **Good neighbors:** animals that enjoy what lives next door, with hearts over the fence and an album entry. It must not add guests, or it becomes a fourth thing that affects a home.
- **Decorating for its own sake:** flowers, benches, lanterns, with no effect on numbers.
- **Regular visitors:** a few named guests with a favorite animal.
- **Seasons that look different:** autumn leaves, snow.
- **Rare sightings** to tap if you notice: a shooting star, a wild fox.

## A later game: the zoo on foot
An idea for a **separate, standalone game**, once Poly Zoo is dialed in. Nothing is built. It does not loosen any rule of Poly Zoo, where chores stay turned down.

**What it is:** split-screen co-op for two on a couch, on PC with two controllers, closer to Stardew Valley. You walk around the zoo as a person. In one line: look after your animals, show them off, and use what you earn to give them better homes and more friends.

**A day**
1. **Before opening:** feed, brush, clean up, check on babies.
2. **Gates open:** guests arrive. Feeding time is a small show that draws a crowd, so care is also how the zoo earns.
3. **After closing:** empty the bins, spend the day's money on building and planting, end the day together.

**Leanings, not yet tested**
- Chores fit here because two people share them side by side. Care for the animals is the heart of it.
- Feeding and brushing build a bond with an animal that has a name and a trait. Waste and trash are only upkeep: quick, satisfying, sometimes with a small find.
- Chores must shrink as the zoo grows. Upgrades or keepers take over the upkeep, never the affection.
- Skipping a day never hurts. An animal that was cared for does something extra.
- Shared money, and either player can do anything, so nobody ends up with only the chores.
- Also raised: befriending new animals out in wild lands instead of buying them, and jobs that are nicer with two.

**What carries over:** the rules in `src/sim`, which know nothing about the screen, much of `src/data`, and the models. **What does not:** `game.ts` and `src/ui`, built for one player and one thumb, and the 12×12 lands, which are small on foot.

**First prototype:** one home, three animals, two controllers, one full day. Go on only if both players want a second day.

**Open questions:** which part of animal care matters most (petting, collecting, naming, a full barn), and whether the day has a clock or ends when both players choose.

## Turned down
- Hunger, cleaning, sickness, staff to hire, loans, price sliders, breakouts: chores and stress.
- Daily streaks, energy, waiting on timers, ads, accounts.
- Losing or repeating a season.
- Audio of any kind.
- A second currency, or more buttons on the main screen.
- Families whose needs grow with every few animals: a chore with 30 homes.
- Double-tap-and-slide zoom: pinch is enough.
- Being a copy of another strategy game. The dashed borders, bold colors and number popups are borrowed for how fast they read, not for the genre.
