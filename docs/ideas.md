# Ideas for the future

Ideas on hold, with no plan or date yet.

## Logo generator for the pizzeria
- After the player types the chef's and the pizzeria's names, generate a pixel-art logo.
- Parts to combine: badge shape (circle, shield, ribbon, sign), colours, an icon (pizza, oven, chef's hat, basil leaf) and the pizzeria's name in pixel lettering.
- An "Another one" button to generate variations; the chosen one is saved with the chef.
- Uses: at the top of the game instead of the current logo, and on the shared card, next to the "Made by …" signature.

## Shopping by weight
- Every topping already has a weight (`GRAMS` in `index.html`); grated pieces weigh less (`portion()`).
- Later: buy stock by the kilo, and each pizza sold uses its weight from the stock.

## Several suppliers
- Done in part: one supplier at a time, chosen in the Shop as a quality level (`SUPPLIER`). Still an idea: Later: several suppliers (the market, a wholesaler, a delicatessen, a farm) with different prices, quality and delivery days.
- Gives the player more to do in tier 3 (you run everything): find the cheapest or the best place for each topping and plan the pantry around deliveries.
- Quality from a better supplier could raise the pizza's quality a little; a cheap one could lower it.

## Promotions (on hold)
- The rival's 2-for-1 comes every 6 days; the player has no promotions yet, only flyers.
- Ideas: a "Promotion" in the Shop for the next day (pick a pizza, 2 for 1: more customers and reputation, twice the cost and capacity; worse if repeated); answering the rival's 2-for-1 on the same day; group promotions (a student menu, a pizza of the day for families, a free tasting at contests for gourmets); showing when the rival's next 2-for-1 comes.

## Baking in the wood oven (built, switched off)
- Judged a bad idea for the game now, but kept in the code: `= THE OVEN =` in `index.html`, off with `OVEN_ON=false`. Set it to `true` to bring it back.
- What it does: a flame button on the bench opens the oven, the pizza browns as the minutes pass and the player takes it out by its look; just right gives +5 quality, raw −16, burnt −20. Optional: otherwise the cooks bake it.
- Not built: toppings that go on after the oven (rocket, prosciutto, burrata, balsamic), worse if they are baked.
