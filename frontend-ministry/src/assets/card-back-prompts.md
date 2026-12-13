# Card back prompts

Prompts for the three development-card backs, one per tier. They replace the
single beige pen-and-ink back (`backside_card.png`), which the app currently
recolours with CSS filters (`BACK_METALS` in `src/components/game/Card.tsx`).

## Why three backs

The fronts are oil paintings: mines for tier I, prospectors for tier II,
cafés for tier III. A flat engraving tinted in CSS never sits with them. Each
tier gets its own painted back, in the same oil style as the fronts, with the
same layout so the three read as one set. Each is told apart by its metal:
**I copper, II silver, III gold**.

## How the backs are seen

- On the board a back is small, about **75 × 100 px**. What has to read at that
  size is one bold central emblem against a dark field, plus the metal colour.
  Fine detail is a bonus for larger views, not the point.
- The card is 4 : 5.4. The art is generated at 2 : 3 and stretched to fit
  (`object-fill`, about 10% shorter), so the border shows on all four sides.
- The app draws the tier dots near the bottom edge and the count badge in the
  top-right corner. Keep those areas plain.
- **No text in the art.** Image models garble lettering. If a "Splendor·AI"
  mark is wanted, the app can draw it on top.

## Where the files go

| Stage | Path | Format |
| --- | --- | --- |
| Source (generated) | `src/assets/images/hi-res/backside_tier1.png` (`tier2`, `tier3`) | 1024 × 1536 PNG |
| Shipped (downscaled) | `src/assets/images/backside_tier1.png` (`tier2`, `tier3`) | 300 × 450 PNG |

`backend/py/utils/downscale_images.py` forces only `backside_card` to
300 × 450; other names keep their aspect ratio, which for a 1024 × 1536 source
also gives 300 × 450. Like the noble portraits, the shipped folder is wiped on
each run, so keep sources in `hi-res/`.

The generated backs came out with the same green velvet, so they are
colour-graded before use. The raw images live in `src/assets/card-backs/`
(`raw_tier{n}.webp`, kept outside `images/` so the downscaler leaves them
alone), and `backend/py/utils/grade_card_backs.py` recolours the velvet per tier
(I green, II navy, III oxblood), leaving metal and gem untouched, and writes
both the hi-res and shipped `backside_tier{n}.png`. `CardBack` picks the image
by tier from `CARD_BACKS` in `src/lib/splendor.ts`.

## Prompts

Each prompt is complete and ready to paste as is.

### Tier I: copper (`backside_tier1.png`)

```text
The back of an ornate antique playing card, painted in oil on canvas, portrait 2:3, perfectly symmetrical and seen straight on. A deep bottle-green velvet field, almost black at the edges, with a faint damask pattern pressed into the nap. In the exact centre, a large rough-cut gemstone still half-embedded in raw ore, held in an oval medallion of hammered, patinated copper with a rope-twist rim; the copper is warm orange-brown with verdigris in the recesses. Four thin copper filigree tendrils curl out from the medallion toward the corners, simple and bold. A narrow copper border runs around the whole card with small rivet-like studs at the corners. Low warm light from the upper left, soft chiaroscuro, the gem catching one bright highlight. The emblem must read clearly as a single bold shape even when the card is shrunk to the size of a thumbnail. Keep the top-right corner and the bottom tenth of the card plain velvet. Fine craquelure and varnish texture, rich but muted palette in the style of a 16th-century Flemish still life. No text, no letters, no numbers, no logo, no watermark, no signature, no people.
```

### Tier II: silver (`backside_tier2.png`)

```text
The back of an ornate antique playing card, painted in oil on canvas, portrait 2:3, perfectly symmetrical and seen straight on. A deep bottle-green velvet field, almost black at the edges, with a faint damask pattern pressed into the nap. In the exact centre, a large faceted gemstone in a classic oval brilliant cut, set in an oval medallion of engraved sterling silver with a beaded rim; the silver is cool and slightly tarnished, bright on the raised edges and grey-blue in the engraving. Four silver filigree scrolls, a little more elaborate than simple tendrils, sweep out from the medallion toward the corners. A narrow engraved silver border runs around the whole card with small fleur-de-lis at the corners. Low warm light from the upper left, soft chiaroscuro, the gem catching one bright highlight and casting a faint spark on the velvet. The emblem must read clearly as a single bold shape even when the card is shrunk to the size of a thumbnail. Keep the top-right corner and the bottom tenth of the card plain velvet. Fine craquelure and varnish texture, rich but muted palette in the style of a 16th-century Flemish still life. No text, no letters, no numbers, no logo, no watermark, no signature, no people.
```

### Tier III: gold (`backside_tier3.png`)

```text
The back of an ornate antique playing card, painted in oil on canvas, portrait 2:3, perfectly symmetrical and seen straight on. A deep bottle-green velvet field, almost black at the edges, with a faint damask pattern pressed into the nap. In the exact centre, a large flawless faceted gemstone in a cushion cut, set in an oval medallion of burnished antique gold with a laurel-wreath rim and a small crown at its top; the gold is deep and warm, not brassy or yellow, with darker amber in the recesses. Four rich gold acanthus scrolls sweep out from the medallion toward the corners, the most ornate of the set but still bold and readable. A narrow gilded border runs around the whole card with small rosettes at the corners. Low warm light from the upper left, soft chiaroscuro, the gem catching one bright highlight and a gentle glow on the gold. The emblem must read clearly as a single bold shape even when the card is shrunk to the size of a thumbnail. Keep the top-right corner and the bottom tenth of the card plain velvet. Fine craquelure and varnish texture, rich but muted palette in the style of a 16th-century Flemish still life. No text, no letters, no numbers, no logo, no watermark, no signature, no people.
```

## Notes for the generator

- Generate tier I first, then give it to the model as a reference for tiers II
  and III, so the velvet, framing and lighting stay the same across the set.
- If a result comes out too busy, add: "Fewer, larger shapes; more plain
  velvet."
- If the gold comes out lemon-yellow, add: "Old, burnished gold like an
  antique picture frame."
