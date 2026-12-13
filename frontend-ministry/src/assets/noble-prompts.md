# Noble portrait prompts

Prompts for generating the ten noble portraits. Each one ties the sitter to
the lore in `src/lib/splendor.ts` (`NOBLE_LORE`) and to the gems the noble
costs, so the colours on the tile match the colours in the painting.

## Where the files go

| Stage | Path | Format |
| --- | --- | --- |
| Source (generated) | `src/assets/images/hi-res/noble_<name>.png` | 1024 × 1024 PNG |
| Shipped (downscaled) | `src/assets/images/noble_<name>.png` | 300 × 300 PNG |

`backend/scripts/downscale_images.py` makes the shipped copies from the
sources. Run it from `backend/scripts/`, because its paths are relative.
**It deletes every file directly inside `src/assets/images/` before
rebuilding**, so keep nothing else there. This file lives one folder up for
that reason.

The app finds a portrait by file name (`nobleArt(name)` →
`noble_${name}.png`). The `<name>` must match the backend's noble key: the
`magellan` file is Columbus, `korina` is Ebba Brahe, and so on.

## Prompts

Each prompt below is complete, ready to paste into the image generator as is. The shared style and composition rules are already part of every prompt.

On the board, the left 30% of each tile is covered by the parchment strip that shows the prestige and costs. That's why every prompt keeps the subject to the right.

### 1. `magellan`: Christopher Columbus (diamond · ruby · onyx)

Save as `hi-res/noble_magellan.png`.

```text
A weathered Genoese navigator in his fifties with greying auburn hair, wearing a fur-trimmed doublet of dark green and rust, with a rope of rubies and a clear diamond pinned at his collar. He leans hard over a sea chart spread on a table, one fist planted on it and the other jabbing a pair of dividers westward. His jaw is set and his eyes are fixed past the viewer, stubborn and obsessed. Behind him is the cramped stern cabin of a caravel: creaking timber beams, a swinging oil lamp, a brass astrolabe hanging from a hook, and through the stern windows a stormy grey Atlantic at dusk. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 2. `teresa`: Teresa of Ávila (sapphire · emerald · ruby)

Save as `hi-res/noble_teresa.png`.

```text
A Carmelite nun in her fifties in a brown habit with a white-and-black veil. She is caught in a moment of rapture while writing: quill lifted from the page, head tilted up, eyes bright, lips parted as if mid-sentence, her free hand pressed to her heart. A sapphire rosary is wound around her wrist and a plain cross with one small ruby hangs at her chest. She sits in a bare whitewashed cell lit by a single shaft of light from a high window. Beyond it is a green cloister garden with a stone fountain and climbing vines. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 3. `victoria`: Queen Victoria (emerald · ruby)

Save as `hi-res/noble_victoria.png`.

```text
An older queen in black mourning silk with a white lace widow's cap and a small diamond crown, wearing a heavy emerald-and-ruby necklace and a blue sash. She sits very upright in a carved throne-like chair, chin raised, gazing coolly down at the viewer with faint disapproval. One gloved hand grips a closed fan like a sceptre; the other rests on a small dog at her side. Behind her is a sumptuous dim palace drawing room: crimson damask walls, gilt picture frames, heavy velvet curtains half drawn, and a marble bust of her late husband in the shadows. Painted with old-master technique, even though she is from a later era. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 4. `isabella`: Isabella of Castile (diamond · sapphire · emerald)

Save as `hi-res/noble_isabella.png`.

```text
A regal queen in her forties with auburn hair under a jewelled gold circlet and a deep crimson-and-gold brocade gown. She stands at an open window with one arm extended, pointing decisively out to sea, while her other hand holds an open jewel casket spilling sapphires, emeralds and a large table-cut diamond. Her expression is shrewd and determined. Behind her is a Moorish-style palace hall with carved stucco arches and tiled walls. Through the window, a bright harbour with three small ships under sail. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 5. `joan`: Joan of Arc (diamond · onyx)

Save as `hi-res/noble_joan.png`.

```text
A young woman of about nineteen with short dark hair cut like a page's and a fierce, determined face, eyes raised as if listening to a distant voice. She wears dented black plate armour over a dark tunic. She holds her sword upright before her in both hands, the hilt close to her lips as in a vow, a clear crystal set in its pommel. A white banner whips in the wind behind her shoulder. She stands on a muddy battlefield at dawn, with smoke drifting, siege ladders against the walls of Orléans in the distance, and a pale gold sky breaking through grey clouds. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 6. `korina`: Countess Ebba Brahe (diamond · sapphire · onyx)

Save as `hi-res/noble_korina.png`.

```text
A noblewoman in her twenties with dark curls under a pearl-and-diamond diadem, wearing a deep sapphire-blue velvet gown with gold embroidery and a white ruff, a black onyx cameo at her throat. She half turns away from the viewer, glancing back over her shoulder with a proud, wounded look. In one hand she holds a love letter just above a candle flame, about to let it burn. Behind her is a cold Swedish castle chamber with a tall leaded window. Outside, a frozen lake and snow-laden pines under blue winter twilight. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 7. `legaspi`: Miguel López de Legazpi (emerald · ruby · onyx)

Save as `hi-res/noble_legaspi.png`.

```text
A Basque conquistador and administrator in his sixties with a grey beard and a hard, practical face. He wears a black doublet, a steel gorget and a white collar, with an emerald ring and a ruby cross pendant. He stands on the deck of a galleon, one boot on a treasure chest of silver coins, one hand on the hilt of his sword, the other shading his eyes as he squints toward land. Behind him, rigging and billowing sails frame a turquoise tropical bay, a palm-lined shore and the wooden palisade of a new settlement. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 8. `pastor`: The Pastor (diamond · sapphire)

Save as `hi-res/noble_pastor.png`.

```text
A humble village pastor in his forties with a neat beard, a kindly but tired face, a white ruff and a plain black cassock, with a small silver cross bearing one clear stone. He is caught mid-step, leaning on his shepherd's crook, with a newborn lamb tucked into the crook of his other arm. He glances at the viewer with a gentle, knowing half-smile. Behind him is an open hillside at golden hour: a flock of sheep, a dry-stone wall, a small village church with a steeple, and long evening shadows. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 9. `peter`: Tsar Pyotr Alekseyevich (ruby · onyx)

Save as `hi-res/noble_peter.png`.

```text
A towering, broad-shouldered Russian ruler in his thirties with a short beard and an intense, impatient stare. His ermine-lined crimson robe is thrown carelessly over a shoulder, and his shirt sleeves are rolled up. He grips a shipwright's adze in one rough hand, sawdust on his forearm, with a ruby on a heavy gold chain swinging at his chest. Behind him is a busy shipyard: the half-built wooden ribs of a warship on its slipway, scaffolding, coils of rope, and a grey northern river under a low sky. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

### 10. `sultan`: The Sultan (sapphire · emerald)

Save as `hi-res/noble_sultan.png`.

```text
An Ottoman sultan in his forties with a black beard and a calm, appraising gaze, under a tall white turban with a plume and an emerald aigrette. He wears a brocade kaftan of gold and deep green over blue silk, with strands of pearls and sapphires. He reclines against silk cushions, holding a large uncut emerald up to the light between thumb and forefinger and examining it with faint amusement. Behind him is a lavish palace pavilion with blue-and-white Iznik tile walls, a carved lattice screen and hanging brass lanterns. Through a pointed arch, minarets and a sunlit sea. Square 1:1 half-length portrait, oil on canvas, in the manner of a 16th-century court portrait. Realistic face with weathered, characterful skin, not idealised. Rich but muted palette, dramatic chiaroscuro lighting, deep shadows. The pose is caught mid-gesture, natural and expressive rather than stiffly posed. Fine craquelure and varnish texture. No text, no lettering, no frame, no border, no watermark, no signature. Keep the face and hands in the right two-thirds of the frame; the left third should be quiet, darker background.
```

## Card back

`backside_noble.png` is the back of the noble tiles, also square. If it
ever needs regenerating:

```text
Square ornate back of a playing tile: dark burnished leather, tooled gold filigree border, and a central heraldic crest of a crown above crossed keys. Symmetrical, centred, no text, no lettering.
```
