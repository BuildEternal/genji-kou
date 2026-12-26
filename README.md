# 源氏香 Genji-kō

A small browser game modeled on **Genji-kō (源氏香)**, the incense game named after
*The Tale of Genji*. In Genji-kō, guests smell five incenses and answer with one of
52 patterns showing which were the same. Here the incense is poetry: read five waka
one at a time, remember their wording and imagery, then group the ones that belong to
the same moment in the Tale.

## How the game plays

1. The game draws from the **full collection** of 795 waka. Each poem is shown as a
   provisional English gloss with the Japanese original beneath it
   (`data/genji_glosses.json`).
2. The home screen has **Start Game**, **How to Play** and **Credits**. Start Game lists
   the presets: **Easy** (reopen any poem while grouping, scored by points) and **Normal**
   (each poem is gone once you move on, scored by 玉). Pick one and select **Begin**, or
   **Customize** to change the number of rounds (1 to 10), rereading, scoring and the
   seed. How to Play explains the game and holds the unscored **Practice Round**.
3. A game is five rounds unless customized. Each round's shape comes from the real Genji-kō draw
   (25 packets, 5 drawn; `src/genjikou.ts`), so every one of the 52 patterns appears
   with its real odds. Read each poem and select **Next Poem**. There is no timer.
4. Color the five poem buttons into groups. Positions count from the right, as in the
   traditional diagrams, and the Genji-kō pattern draws itself as you go.
5. With 玉 scoring, only an exact pattern earns a 玉. With points scoring (the rule from
   the Genji-kō workshop that inspired the game), each poem in exactly the right group
   earns a point, up to 5 a round. The reveal shows your pattern and the true one,
   the poems, the wording that links them (in Japanese with a provisional English
   rendering, and marked inside the poems), notes, and source links. After the last round
   a final record shows your 玉 count or your points.

Every game has a **seed** of six characters (for example `4f7k2q`), shown with a Copy
button after each round and on the final record. Typing it into the seed field in
**Customize** plays the same rounds again; **Replay** on the final record replays the same
seed with the same settings.

Sound is on by default and can be turned off with the speaker button; the choice is remembered.
Sound and font credits are in `ASSETS.md` and the in-game **Credits**. The page icon is
the 真木柱 pattern, drawn in code in `index.html`.

## Running it

Install **Node.js 24 LTS** (24.15 or newer; 22.22.2 or newer in the 22.x line also
works). From the repository root:

```sh
npm ci
npm run dev       # local dev server; open the Local URL Vite prints
npm test          # Vitest logic and interface tests
npm run lint      # look for mistakes in the stylesheets
npm run check:layout  # look for overlaps, cut-off text and small shifts at every window size (needs Chrome)
npm run build     # type-check and build static files into dist/
npm run preview   # serve the build locally
npm run demo      # build, then package dist/genji-kou.html
```

`npm run demo` writes a single self-contained HTML file with the app, data, fonts and
sounds embedded. It opens offline in any modern browser; only the source links need
internet access.

### Deploying

The site is hosted as a Cloudflare Worker that only serves static files, configured in
`wrangler.jsonc`. Cloudflare's Workers Builds runs `npm run build` on every push. A push
to `main` then runs `npx wrangler deploy` (the live site); a push to any other branch runs
`npx wrangler preview`, which publishes a separate Preview URL for that branch and comments
it on the pull request. Wrangler is a dev dependency, so both commands use the pinned
version instead of downloading it each build.

Tests cover the data schemas, unique IDs, preserved Japanese, the Genji-kō patterns and
draw odds, seeded round generation and the round rules, label-invariant scoring, glosses,
and the full player flow in a simulated DOM.

## Repository structure

```text
.
├── AGENTS.md                         # Development and editorial guidelines
├── ASSETS.md                         # Sound and font credits and licenses
├── README.md
├── data/
│   ├── genji_poems.json              # All 795 waka (text, speaker, sources)
│   ├── genji_buckets.json            # 428 buckets: shared words, edges, highlights
│   ├── genji_buckets_README.md       # How buckets, shared words, edges and glosses work
│   └── genji_glosses.json            # Provisional English gloss per poem
├── docs/PROJECT_CONTEXT.md           # Design rationale, trials, decisions
├── scripts/
│   ├── check-layout.mjs              # Check every screen in every window size
│   ├── make-demo.mjs                 # Package the single-file offline demo
│   └── subset_fonts.py               # Rebuild the bundled font subsets
├── src/
│   ├── main.ts                       # Validate the data and start the game
│   ├── app.ts                        # The game: moves between the screens
│   ├── screens/                      # One .ts (content, controls) and one .css (looks) per screen
│   │   ├── home, howto, credits, start, custom   # Before a game
│   │   ├── reading, grouping, popup              # A round (popup: a reopened poem)
│   │   ├── results, summary                      # The reveal and the final record
│   │   └── screen.ts                 # What a screen is, and what it can ask the game to do
│   ├── shared/                       # What several screens use on purpose
│   │   ├── index.css                 # Loads the shared styles, in order
│   │   ├── base, controls, stage, menus, play, paper, patterns (.css)
│   │   └── top-bar, poem, parts, text, motion (.ts)
│   ├── game.ts                       # Settings, presets, scoring, practice round
│   ├── state.ts                      # Everything that changes while the game runs
│   ├── round.ts                      # Round generator and round rules
│   ├── genjikou.ts                   # The 52 patterns, draw odds, diagram SVG
│   ├── buckets.ts                    # Bucket, shared-word and gloss schemas and checks
│   ├── normalize.ts                  # Kana and English normalization for the echo check
│   ├── sound.ts                      # Sound playback and the on/off setting
│   ├── touch.ts                      # Taps and holds on phones; no zoom on quick taps
│   └── assets/                       # Fonts and sounds (see ASSETS.md)
├── tests/                            # Vitest tests
├── index.html
├── package.json, package-lock.json
├── tsconfig.json, vite.config.ts
├── wrangler.jsonc                    # Cloudflare Worker config (static assets, previews)
└── .nvmrc
```

Start with the [project context](docs/PROJECT_CONTEXT.md), then the
[bucket documentation](data/genji_buckets_README.md).

## Current status and limits

Built with **TypeScript, Vite, Zod, and Vitest** and plain HTML/CSS. The full collection
(`data/genji_buckets.json`, 428 buckets) is the game, built by `src/round.ts` under
the round rules in `data/genji_buckets_README.md`.

There is no backend, persistence beyond the sound setting, telemetry, or public hosting.
Reloading starts over. Round difficulty is not calibrated, so do not treat scores as a
validated measure of skill. Data is bundled in the client; hiding metadata during play is
a presentation rule, not protection against inspection.

English glosses are **provisional interpretations**. Classical Japanese review, comparison
with a critical edition, precise source anchors, publication permissions and attribution
review, and gameplay calibration remain outstanding. `cross_checked` does not imply full
scholarly approval. No external translations have been added.
