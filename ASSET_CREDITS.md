# Stardew Valley asset credits

Collected on 16 October 2026 for this Stardew Valley fan calculator.

Stardew Valley, its artwork, and game glyphs belong to Eric Barone / ConcernedApe and ConcernedApe LLC.
The asset collections' software licenses do not transfer ownership of the game artwork.

## Item and interface sprites

All crop sprites, machines, fertilizer bags, quality stars, season icons, profession icons, tools, and products are original game artwork.
They were downloaded from the [Stardew Valley Wiki](https://wiki.stardewvalley.net/).
The wiki is linked from the [official Stardew Valley website](https://www.stardewvalley.net/).

The local files are under `public/assets/stardew/`.
[`sources.json`](public/assets/stardew/sources.json) records each filename, exact download URL, original item name, byte size, and dimensions.
It preserves the downloaded file hash as `source_sha256` and records the shipping file hash as `sha256`.
The PNGs retain their source dimensions and transparency.
They were not redrawn, rescaled, or converted to a lossy format.
Each shipping PNG contains its origin in an `impeccable:prompt` text chunk.
This field describes the source; it does not claim an image generation prompt.
Only this metadata was added. Original image chunks and decoded pixels remain unchanged.

The crop group covers all 42 IDs in `src/data/crops.ts`.
Both Ancient Fruit variants use the same original Ancient Fruit sprite.
The `harvest` sprite is the original Green Bean item.
The `book` sprite is the original Book of Stars item.
The `seeds` sprite is the original Mixed Seeds item.
The `farming` sprite is the original Farming Skill Icon.

## Official website artwork

These files come directly from the official Stardew Valley website:

| Local file | Original source |
| --- | --- |
| `logo.png` | [Main logo](https://stardewvalley.net/wp-content/uploads/2017/12/main_logo.png) |
| `menuBorder.png` | [Menu border](https://stardewvalley.net/wp-content/uploads/2017/12/menu_border_noshadowtopleft.png) |

## Extracted game interface textures

The following textures come from [Huu-Yuu's StardewValley-Assets archive](https://github.com/Huu-Yuu/StardewValley-Assets).
That repository identifies its contents as extracted original game artwork.
The archive contains these assets under `Stardew valley/LooseSprites/`:

| Local file | Original archive filename |
| --- | --- |
| `panorama.png` | `stardewPanorama..png` |
| `journal.png` | `Cursors..png`, rectangle `(383, 493, 11, 14)` |

The journal PNG is an exact crop of the game's quest journal button.
Its rectangle is corroborated by [DayTimeMoneyBox.cs](https://github.com/WeDias/StardewValley/blob/main/Menus/DayTimeMoneyBox.cs).
Cropping preserves the original pixels.
The complete cursor sheet is not included in the application.
Unused website backgrounds, parallax layers, banners, and interface frame alternatives were removed from the shipping assets.
The application ships 101 PNGs, totalling 229,667 bytes including origin metadata.

## Game glyphs and web font

The web font uses ASCII and Cyrillic glyphs from the game's Russian font through [Jolesh's StardewEsperanto pack](https://github.com/jolesh/StardewEsperanto).
Jolesh describes copying `Russian.fnt` and `Russian_0.png` from the game in the [official localization forum](https://forums.stardewvalley.net/threads/localization-need-a-help-for-fonts-etc-im-translating-a-game-into-mongolian.38116/).
The pack then adds Esperanto letters in [commit 7879ab9](https://github.com/jolesh/StardewEsperanto/commit/7879ab953a8063758eab209065a8fc713f67d330).

Source files:

- [Esperanto.fnt](https://raw.githubusercontent.com/jolesh/StardewEsperanto/7879ab953a8063758eab209065a8fc713f67d330/assets/Esperanto.fnt)
- [Esperanto_0.png](https://raw.githubusercontent.com/jolesh/StardewEsperanto/7879ab953a8063758eab209065a8fc713f67d330/assets/Esperanto_0.png)

The BMFont face is `BasicSmaller4Ext`, at 15 source pixels.
The supplied pack includes 462 characters, including ASCII and all 256 Cyrillic codepoints.
Its twelve added Esperanto letters are excluded from this application's conversion:
`U+0108`, `U+0109`, `U+011C`, `U+011D`, `U+0124`, `U+0125`, `U+0134`, `U+0135`, `U+015C`, `U+015D`, `U+016C`, `U+016D`.

The original game glyphs are repacked and converted into the local web font.
This is a web conversion of game-derived glyphs, not an untouched original game font file.
Development copies of the BMFont sources are kept under the ignored `.qa/font-source/` directory; they are not included in Git.
For optional font regeneration, download the two source files linked above into a directory of your choice.
Install Python, Pillow, fontTools and brotli, then run `python scripts/build-game-font.py --source-dir PATH-TO-SOURCES`.
Normal installation, tests and builds use the committed WOFF2 and do not require Python or those source files.
