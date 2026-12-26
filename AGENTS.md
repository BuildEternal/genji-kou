# Project development guidelines

## Read before changing the project

- Read `docs/PROJECT_CONTEXT.md`, then `data/genji_buckets_README.md` and the
  relevant records in `data/`.
- Respect the context's DECIDED, WORKING BASELINE, TENTATIVE, DEFERRED, and OPEN
  distinctions. Proposed milestones are not permission to implement everything.
- Keep changes within the requested scope. Do not silently settle open
  language-mode, difficulty, or UX choices.

## Preserve the curated material

- Treat `data/genji_poems.json`, `data/genji_buckets.json`, and
  `data/genji_glosses.json` as curated source material. Do not rewrite, reformat,
  reorder, or regenerate them as a side effect of tooling or file moves. Content
  changes require an explicit editorial task.
- Preserve original Japanese exactly: historical kana, variant characters,
  iteration marks, spelling, and the `/` separators between five verse units.
  Do not silently normalize Unicode or modernize orthography. Put any future
  normalized or display form in a separate derived field, retaining the source.
- Keep `bucket_id` and source `poem_id` values stable. Preserve source URLs,
  attribution details, verification notes, and documented uncertainty.
- For relocations, verify byte-for-byte equality against the original files.
  Avoid unrelated changes to the database or its editorial documentation.

## Scholarly accuracy and translation

- Check who composed each poem, who sent and received it, its chapter, and the
  evidence for a direct reply. Distinguish narrated anecdotes and replies
  composed on another character's behalf from simple speaker attribution.
- Group by documented bucket and link. Shared chapter, author, motifs, or English
  keywords alone do not establish a connection; two exchanges in one chapter
  (for example, the two chapter-46 exchanges in the trials) are separate groups.
- Never invent missing verses, trial poem IDs, source references, or certainty.
  Record unresolved questions for review rather than silently correcting data.
- For authorized editorial changes, document the source, precise location when
  available, rationale, and review status. Retain textual variants and distinguish
  source evidence from interpretation. `cross_checked` is not scholarly sign-off.
- Label `data/genji_glosses.json` glosses as provisional wherever they are presented. Show the Japanese original with them.
  Preserve clue-bearing imagery and explain puns or allusions without claiming
  that English fully captures them. Changes can alter game difficulty and need
  literary review and playtesting.
- Do not import modern published translations without appropriate permission.
  Keep translation credits and source attribution; review source terms before
  publication, distinguishing historical text from modern editorial work.

## Implementation and tests

- Preserve five unique poems per round, sequential presentation without access
  to earlier full texts on Normal (Easy may reopen them while grouping), and
  legitimate singleton groups. Easy and Normal are presets of four settings (rounds, rereading, 玉 or points scoring, seed) that Customize can change.
  Hide answer metadata until submission and explain actual exchanges afterward.
- The database (`data/genji_buckets.json`) has buckets of one to seven poems: show poems as a
  group only as a run joined by listed `edges`, never show two poems of one bucket as
  different groups, and never add an edge without shared wording marked in both
  poems. See `data/genji_buckets_README.md`.
- Use recorded random seeds for reproducible generation. Compare partitions by
  group relationships so equivalent relabelings score identically. Treat
  difficulty ratings as uncalibrated until supported by player evidence.
- Add focused automated tests alongside new behavior: schemas and required
  fields, unique IDs, preserved Japanese, the round rules, seeded generation,
  five-card uniqueness, singleton handling, pattern relabeling, and the player
  flow. Include invalid inputs and avoid tests that only duplicate
  implementation details.
- Keep the layout rules few and simple. The game has three layouts, and window sizes appear
  in `@media` rules only to choose between them: narrow, `(width < 40rem)`; low,
  `(width >= 40rem) and (height < 38rem)`; and the normal one. Do not add another.
- Within a layout, text, gaps and paddings have one fixed size. Do not add rules that only
  make resizing smoother: a clean switch from one layout to the next is right. Only a poem's
  paper and the board follow the window, and a poem's type follows its paper.
- Colors, text sizes and spaces (gaps, margins and paddings) have names, listed at the top of
  `src/shared/base.css`; use those, and add one only when none fits. A space that belongs to the
  text around it may be in `em`. `npm run lint` (Stylelint, `stylelint.config.js`) checks this,
  the window sizes, misspelled names, and a selector written twice. Do not turn a rule off to pass.
- Each screen has its own file and its own stylesheet in `src/screens`. Everything in that
  stylesheet sits inside the screen's own class, so it cannot reach another screen
  (`tests/styles.test.ts` checks this). Put styles or code in `src/shared` only when more
  than one screen needs them, and remember that a change there can change every screen.
- After any change to a stylesheet or to a screen's markup, run
  `npm run check:layout` before pushing. In every window size from the smallest
  supported phone up, it fails if something is cut off, overlaps, sticks out or scrolls
  when it should not, or if a size or an arrangement changes within a layout. Fix the cause
  instead of adding a rule to cover it.
- GitHub runs the linter, the tests, the build and the layout check on every pull request
  (`.github/workflows/checks.yml`).
- Run checks appropriate to the change (`npm run lint`, `npm test`, `npm run build`) and report
  results and gaps. For file moves, verify paths and unchanged source bytes.
  Schema tests establish neither literary nor scholarly accuracy.
- Keep the root README's layout, status, and build/test commands current.
  Preserve design rationale and trial findings when updating project context.

## Art and visual assets

- **No AI-generated artistic assets.** The project owner's rule: any texture,
  sprite, illustration, pattern image, animation, icon, sound, or font used in the
  game must be found on the internet and used ethically (public domain, or a
  license that permits this use, with attribution recorded). If a wanted asset
  cannot be found that way, change the design so it is not needed. Do not
  generate, upscale, or "touch up" art with AI tools.
- Record each asset's source URL, creator, and license in the repository next to
  the asset (e.g. an `ASSETS.md` credits file) when it is added.
- Plain CSS and code-drawn shapes (for example, Genji-kō diagrams drawn from their
  known stroke structure) are fine; they are not artistic assets in this sense.
