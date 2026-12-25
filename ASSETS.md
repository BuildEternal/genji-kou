# Asset credits

Project rule (AGENTS.md): no AI-generated artistic assets. Every asset below was made by a
person, found online, and is used under its license. Visual elements (diagrams, smoke, slips,
seal, colours) are CSS and code-drawn SVG, not image files, except the papers listed below.

## Sounds (`src/assets/sounds/`)

Short clips were cut from the original recordings with ffmpeg: trimmed, faded, converted to
mono MP3, and level-adjusted. No other processing.

| File | Original | Author | License | Clip taken |
| --- | --- | --- | --- | --- |
| `click.mp3` | [Fischtrommel_Muyu.mp3](https://freesound.org/people/the_very_Real_Horst/sounds/205999/) | the_very_Real_Horst | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | one wood-block hit at 7.20 s |
| `paper.mp3` | [rustling paper.wav](https://freesound.org/s/181774/) | keweldog | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 1.0–1.9 s |
| `gyoku.mp3` | [Big Singing Bowl](https://freesound.org/s/116315/) | Garuda1982 | CC0 1.0 | 0.90–6.72 s |
| `begin.mp3` | [Tibetan_Singing_Bowls_Improv.wav](https://freesound.org/s/365416/) | RutgerMuller | CC0 1.0 | 1.40–5.38 s |
| `pluck1.mp3`, `pluck2.mp3`, `pluck3.mp3` | [Japan_Koto_My_Amateur_Improv_Session_2.wav](https://freesound.org/people/RutgerMuller/sounds/365215/) | RutgerMuller | CC0 1.0 | single notes at 178.80 s, 181.93 s, 13.02 s |

Credit for the CC BY sound: "Fischtrommel_Muyu.mp3" by the_very_Real_Horst
(https://freesound.org/s/205999/), licensed CC BY 4.0, trimmed and level-adjusted.

## Fonts (`src/assets/fonts/`)

Subsets made from the full fonts in the google/fonts repository. Both are under the SIL Open Font License 1.1; the license
texts sit next to the font files.

| File | Font | License |
| --- | --- | --- |
| `noto-serif-jp-500.woff2`, `noto-serif-jp-700.woff2` | [Noto Serif JP](https://github.com/notofonts/noto-cjk) by Google (subset to the characters the game uses, including the 〱 repeat mark; `scripts/subset_fonts.py`) | OFL 1.1 (`OFL-NotoSerifJP.txt`) |
| `newsreader.woff2`, `newsreader-italic.woff2` | [Newsreader](https://github.com/productiontype/Newsreader) by Production Type (Latin subset with macrons; `scripts/subset_fonts.py`) | OFL 1.1 (`OFL-Newsreader.txt`) |

## Papers (`src/assets/papers/`): candidates on trial, only the chosen one will stay

All are photographs from the Smithsonian's National Museum of Asian Art, Freer Gallery of Art
Collection, marked CC0 in the museum's records and downloaded from the Smithsonian Open Access bucket
(`smithsonian-open-access.s3-us-west-2.amazonaws.com/media/fs/<image>.jpg`). Each was cropped, scaled
and evenly brightened by 5 to 9% (`plain.webp`: not brightened, but turned on its side).

| File | Original | Image | Further changes |
| --- | --- | --- | --- |
| `marbled-1.webp` to `marbled-5.webp` | [Album of paintings and calligraphy depicting scenes from *The Tale of Genji*](https://asia.si.edu/object/F1932.27.1-30/), Tosa Mitsunori (1583-1638), early 17th century, F1932.27.1-30 | FS-8192_21, FS-8192_22, FS-8193_06, FS-8193_13, FS-8193_15 | The calligraphy was removed: the brush strokes (about 5 to 6% of each page) were filled from the paper around them with OpenCV's `inpaint` (Telea's method, 2004; not AI) |
| `plain.webp` | same album, the blank page beside a sheet | FS-8192_21 | none |
| `gold-mist.webp` | [Procession of an Imperial Messenger to the Iwashimizu Shrine](https://asia.si.edu/object/F1904.139/), late 18th-19th century, F1904.139 | FS-7872_02 | none (a blank stretch of the scroll) |
| `flake-frame.webp` | [Album of twenty-four paintings](https://asia.si.edu/object/F1904.119/), school of Kano Tan'yu, 17th century, F1904.119 | FS-7007_08 | only the gold-flecked mount around the painting is shown |

## Images

None yet. Candidates (public domain): Ogata Gekkō's *Genji gojūyon-jō*
(NDL Image Bank, credit required) and Hiroshige's 1852 *Fifty-four Chapters of the Tale of Genji*
(Art Institute of Chicago, CC0).
