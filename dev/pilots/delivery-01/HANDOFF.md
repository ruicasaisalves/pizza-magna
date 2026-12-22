# Handoff: better graphics for the delivery run

Pizza Magna is a pizzeria management game in 90s pixel art, for the browser and the phone. The delivery run is a minigame in it: a scooter rides up a street seen at an angle, the player throws pizzas at the doors that ordered and dodges what is in the way. The game plays well. **The task is only the art: redraw the sprites in `sprites/`, keeping their size, frames and anchor, so that they drop straight in.**

Target look: a late 16-bit console game. Hand-made pixel art with clear silhouettes, few and warm colours, and a friendly, slightly comic tone. Don't copy sprites, characters or logos from any existing game.

## What is in the kit
- `sprites/`: the 23 sheets to redraw (**work here, keep the names**). `manifest.json` has the cell, the anchor, the frames and what each one is.
- `reference/sprites-now/`: the same sheets as they are today. Don't change them; `check.py` compares against them.
- `scenes/`: three real frames of the game. `*-game.png` is the whole picture, `*-ground.png` the ground alone, `*.json` the sprites drawn on it, in order.
- `reference/game-*.png`: the rest of the game, for the style of the people, the colours and the outlines.
- `check.py`: run it after every change (`python3 check.py`, needs Pillow). It finds errors and draws before and after pictures in `out/`.
- `play.html`: open it in a browser to play with the sprites that are in `sprites/`. `delivery.js` is the game's code, for reference: don't change it.

## The view (the most important part)
There is one fixed angle for everything. Seen from the anchor, one step on the ground moves on the screen by:

| Direction | Screen x | Screen y (down is +) |
|---|---|---|
| across the street, to the right (u) | +1 | +0.5 |
| along the street, ahead (v) | +0.5 | −1 |
| up (z) | 0 | −1 |

So:
- Three faces show: the **top**, the **near side** (towards the bottom left of the screen) and the **right side**.
- Edges along the street climb 2 pixels for each 1 to the right. Edges across it drop 1 for each 2 to the right. Uprights are vertical.
- There is no perspective: nothing gets smaller further away.
- The light comes from above and from the right: the top is lightest (×1.12), the right side almost full (×0.96), the near side darkest (×0.76).
- The shadow lies on the ground, a little to the right, one flat colour: rgb(20, 10, 20) at alpha 90.

A sprite drawn from the side, from the front or in ordinary isometric will look wrong in the street. Compare with `scenes/street-game.png`.

## Rules for every sheet
1. A transparent PNG at 1×, frames side by side from left to right, with exactly the cell size and frame count of the manifest.
2. The anchor is the point on the ground under the middle of the object. It must stay where it is in every frame, or things float and jitter.
3. Hard pixels only: alpha 0 or 255, and 90 for the shadow. No blur, no glow, no half-transparent edges.
4. A dark outline of 1 pixel around the object, #1D0F0A. Inside, use darker shades of the same colour instead of black lines.
5. 32 colours or fewer in a frame. Main colours: red #C4352A, cream #F3E6C6, gold #E3B34A, wood #7A4520, green #2E7B2C, blue #2F4D86.
6. Keep roughly the present size on the ground, because collisions use it. Taller or livelier silhouettes are fine if they fit in the cell.
7. If you make pictures with an image generator, use them only as a sketch. The final sheet must be real pixels at 1×: scaling a big picture down gives noise, not pixel art.

## What to improve, in order
1. **rider** (6 frames). The player looks at it all the time. Today the pizza box hides almost all of the rider: show the helmet, the shoulders and the arms better, and make the scooter read as a scooter (rounded rear, mudguard, tail light, mirrors). Leaning left and right should be clear at a glance. In frames 1, 3 and 5 the left arm throws. **fall** goes with it.
2. **dog** (2). It hardly reads as a dog. It needs a clear head with ears, a muzzle and a tail. It runs to the right across the street.
3. **People.** granny, man: they cross the street, sometimes to the right and sometimes to the left, with the same sprite, so a view from the front that works both ways is best. skater: rides along the street towards us, so the face and the board must point down and to the left. customer-a, -b, -c: they stand at their door and look at the street (down and to the right), waving both arms. Make the three different at a glance.
4. **car-away, car-coming** (5 colours each). Too boxy: small European city cars with rounded corners, windows, lights and a number plate without text. The five frames are the same car in the colours of today. It must be clear which ones come towards us.
5. **house** (6). The front (door, windows, awning) is on the right side and faces the street. Keep the door where it is: the pizzas land on that doorstep. Keep the six different kinds; the one with blue and white tiles is Portuguese azulejo and must stay. More life: flower boxes, curtains, a cat in a window, a better roof edge.
6. **flame, ramp, barrier, cone, bin, pizza-box**: they must be understood in half a second at speed. The flame is good and the rest are to be avoided or jumped.
7. **tree, lamp, bench, garden-front, finish-arch**: scenery. Keep it a little calmer than the obstacles.

A few sheets done very well are worth more than all of them done halfway. Start with rider and dog, show them in a scene, and wait for an OK on the style before doing the rest.

## Optional extras (they need a change in the code, so put them in `extras/`)
- Longer runs: `dog-run.png`, `granny-walk.png`, `man-walk.png` with 4 frames each, same cell and anchor.
- Ground tiles, seen straight from above, that repeat without a seam: `grass.png`, `road.png`, `water.png` (64×64) and `pavement.png` (24×24). The game tilts them itself.

## What to send back
A ZIP with `sprites/`, `extras/` if there are any, the pictures of `out/`, and a short `NOTES.md` saying what changed and anything that doesn't follow the rules. `check.py` must end with 0 errors. Don't change the code, the manifest or the names.

## For whoever puts them in the game (Claude)
Start from an updated `main`. Load the sheets as files under `assets/delivery/`, still only on `/dev`, and keep the art drawn in code (`art()` in `delivery.js`) as the fallback while they load or if one is missing. Check the itch.io build and offline play. PR and merge only when Rui asks.
