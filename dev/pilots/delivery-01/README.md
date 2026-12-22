# Delivery 01 character handoff

Rui approved the first rider (cream helmet and red jacket), the matching fall, granny, man, skater and three waving customers. He chose the original two-frame dog from the kit. The nine PNGs in [sprites](sprites/) are the approved set. [View the lineup](preview.png).

## Next step for Claude

Done: the nine sheets are in `assets/delivery/`, on Dev (`SHEETS` in `delivery.js`). Cars, buildings and the rest come in a later phase.

This pilot stores the art for a future Dev integration. Start from current main. Copy these nine files to assets/delivery/ when integrating. Use the existing Dev gate for City → Deliveries. Keep the procedural sprites from delivery.js art() available during loading and on decode failure. Apply each sheet only after decoding and validating its dimensions. Keep the existing collisions, draw order and anchor offsets.

Use the matching entries in [manifest.json](manifest.json), which describes the full source kit. All cells are native pixels in a single horizontal row. Rider pairs are left, straight, right, with the throwing arm on the second frame of each pair. The fall has one frame. Use both frames for each pedestrian, skater, dog and waving customer. Preserve the existing frame indexing in delivery.js. Cars, scenery and other objects still use the game's art.

## Verification

Overlay sprites/ on the [source kit](https://github.com/ruicasaisalves/pizza-magna/raw/5e7668ac8c9f4c48cc9a1a4c3ca6aa6d8903c07e/dev/pilots/delivery-01/delivery-art-kit.zip) and run python3 check.py. The approved set passed with zero errors and zero warnings. Check the three before/after scenes and contact sheet. During integration test steering, throwing, crashes, pedestrian movement and door waves on Dev, including offline play and a missing sheet. Verify the itch bundle before release. Rui requested that itch publishing be skipped for this handoff.
