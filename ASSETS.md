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
(`smithsonian-open-access.s3-us-west-2.amazonaws.com/media/fs/<image>.jpg`). Each was cropped, only
ever scaled down, and lightened a little. No AI tool was used on any of them.

| File | Original | Image | Further changes |
| --- | --- | --- | --- |
| `washi-*.webp` (one sheet at three pixel densities; `tall` is turned on its side) | [The Calligrapher](https://asia.si.edu/object/F1904.214/), Katsushika Hokusai (1760-1849), F1904.214 | FS-F1904.214_001, the empty paper above the figure (5900 x 3280 px) | Brown age spots faded, large uneven patches evened out, color warmed; the fibers are untouched |
| `gold-rim.webp` | [Album of twenty-four paintings](https://asia.si.edu/object/F1904.119/), school of Kano Tan'yu, 17th century, F1904.119 | FS-7007_03 to FS-7010_01 | Strips of the gold-flaked mount from the edges of several pages, matched in tone and joined end to end where there are no flakes |
| `marbled-1.webp` to `marbled-5.webp` | [Album of paintings and calligraphy depicting scenes from *The Tale of Genji*](https://asia.si.edu/object/F1932.27.1-30/), Tosa Mitsunori (1583-1638) and court calligraphers, early 17th century, F1932.27.1-30 | FS-8192_21, FS-8192_22, FS-8192_09, FS-8193_13, FS-8193_15 | The calligraphy was removed: the brush strokes (about 5 to 6% of each page) were filled from the paper around them with OpenCV's `inpaint` (Telea's method, 2004), with grain copied from the same page |

## Icons (in `src/screens/grouping.ts`)

| Icon | Original | Author | License |
| --- | --- | --- | --- |
| Reread (open book) | [`book-open`](https://lucide.dev/icons/book-open), v1.96.0, line thinned from 2 to 1.6 | Lucide Icons and Contributors | [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE) |

ISC notice: Copyright (c) 2026 Lucide Icons and Contributors. Permission to use, copy, modify, and/or
distribute this software for any purpose with or without fee is hereby granted, provided that the
above copyright notice and this permission notice appear in all copies. THE SOFTWARE IS PROVIDED
"AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL,
DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE,
DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT
OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Images

None yet. Candidates (public domain): Ogata Gekkō's *Genji gojūyon-jō*
(NDL Image Bank, credit required) and Hiroshige's 1852 *Fifty-four Chapters of the Tale of Genji*
(Art Institute of Chicago, CC0).
