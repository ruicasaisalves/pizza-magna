# Pizza Magna character pilot

The pack contains 21 customer looks, four waiters and five stationary cooks (the staff expansion adds waiters 05–09 and cooks 06–11, in the same format). Extract the ZIP and open preview.html in a browser to inspect the exported art. The game-facing identifiers are zero based. Folder 01 maps to look 0 and folder 21 maps to look 20.

## Customers

Each customers/NN/walk.png has five columns and four rows of 32 × 58. Use column 0 for idle and columns 1–4 for successive walking steps. Rows face down, right, up and left. Anchor the sprite at rounded x and rounded y + T − 58. Sort by y + T. The left-facing views of the new walking sheets mirror the corresponding right-facing views.

Each customers/NN/seated.png is a single column of four 32 × 48 cells in the same direction order. Offset each seated customer using the seat position and depth in the existing room layout. Chairs, tables, plates and pizzas have their own room layers. For customers 08–14 the package includes the chair-height correction.

## Waiters and cooks

Each waiters/NN/service.png has 32 × 58 cells. For each of the four directions there is an empty row followed by a carrying row. Use column 0 at rest, columns 1–4 in motion and column 5 for the delivery. At delivery show the empty row in the direction of the customer's seat for the existing 0.3 seconds of game time. The plate is part of the carrying sprite.

Each cooks/NN/idle.png is one front-facing 32 × 58 frame. Draw it at that cook's position with the same foot anchor as the customers.

## Handoff

Start a fresh branch from updated main. Load the new sheets behind PM_DEV after image decode and fall back to the shipped atlas while loading. Test normal and fast service, depth sorting, four directions at the table and the mobile room. The restaurant captures supplied with the download show a staged local scene. PR and merge require Rui's explicit instruction.

## Guests (in the game since 0.04l)

Extra customer looks in the same format (walk.png and seated.png), handed out by `guestLook()` in index.html, not like the 21 regulars: 22 the wizard and 23 the goth (2.5% of people each); the VIPs, by nickname only: 24 vipspeed (from 3 stars), 25 captain, 26 redsuit, 27 goldline (from 4 stars), 28 bow, 29 moustache (from 5 stars). See `VIPS` for how often each visits.

## Christmas guests (in the game since 0.05a)

Five more looks in the same format, from the Christmas pack v2 (its folders were named by role): 30 Santa (`santa`), 31 the holly elf (`holly-elf`), 32 the pine elf (`pine-elf`), 33 the reindeer guest (`reindeer-guest`), 34 the green monster hoodie (`monster-hoodie`, "Capuz Traquina"; it replaced a first green guest). Seasonal: they come only from 1 November to 31 January (`XMAS_ON()` in index.html, by the player's own date): Santa visits our pizzeria once a day after `XMAS_SANTA` (35%) of the day; the elves and the reindeer guest are `XMAS_P` (3%) of the people each, the hoodie half of that.

## Visitors (in the game since 0.1e, on Dev only for now)

Five more looks in the same format, from the visitors pack v9 (the idol from v10) (its folders were named by role): 35 the mobster (`mobster`), 36 the yakuza (`yakuza`), 37 the soldier (`soldier`), 38 Lin (`lin`), 39 the idol (`idol`). `VISIT_P` (1.5%) of the people each, only on `DEV` (pizzamagna.xyz/dev). The same pack redrew 29, the moustache VIP. Their outlines were cleaned on arrival (side views showed loose dark dots): dark pixels sticking out of the outline removed, dark specks inside the clothes evened out, and the gaps in the outline filled with its own colour. The idol comes from pack v10, redrawn with a lighter chin, cleaned the same way.
