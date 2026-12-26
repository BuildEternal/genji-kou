// What a stylesheet may say. Stylelint's standard rules catch plain mistakes: misspelled properties
// and values, the same selector twice, one setting undoing another. The rules below are the game's own.

/** Any color written out. Only shared/base.css, which gives every color its name, may do that. */
const colorFunctions = ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch'];

/** Shares of the window. */
const windowUnits = ['vw', 'vh', 'dvw', 'dvh', 'svw', 'svh', 'lvw', 'lvh', 'vi', 'vb', 'vmin', 'vmax'];

/** @type {import('stylelint').Config} */
export default {
  extends: 'stylelint-config-standard',
  referenceFiles: ['src/**/*.css'], // names and animations set in one file are used in others
  reportNeedlessDisables: true,
  rules: {
    // There are three layouts, so no other window size, and nothing but a poem's paper has a size that
    // its own contents follow.
    'media-feature-name-value-allowed-list': { width: ['40rem'], height: ['38rem'] },
    'at-rule-disallowed-list': ['container'],
    // Shares of the window are for how tall a screen or a popup is, not for text, gaps or margins.
    // Gaps, margins and paddings have names, in shared/base.css; em is for spaces that belong to the text.
    // Only the first of these lines that fits a property counts for it.
    'declaration-property-unit-disallowed-list': { '/^(margin|padding|.*gap$)/': ['rem', 'px', ...windowUnits], '/^(?!.*height$)/': windowUnits },
    // Colors and text sizes have names, in shared/base.css.
    'color-no-hex': true,
    'function-disallowed-list': colorFunctions,
    'declaration-property-value-allowed-list': {
      'font-size': ['/^var\\(--size-[\\w-]+\\)$/', '/^[\\d.]+em$/', 'inherit', '/^clamp\\(1rem, min\\(var/'], // the last is a poem's, which follows its paper
      font: ['/var\\(--size-[\\w-]+\\)/', 'inherit'],
    },
    'no-unknown-custom-properties': true,
    'no-unknown-animations': true,

    'no-descending-specificity': null, // it compares rules that are for different elements
    'import-notation': 'string',
    'value-keyword-case': ['lower', { ignoreProperties: ['/^--/'] }], // the name of a font
  },
  overrides: [
    { files: ['src/shared/base.css'], rules: { 'color-no-hex': null, 'function-disallowed-list': null } },
    { files: ['src/shared/paper.css', 'src/screens/popup.css'], rules: { 'at-rule-disallowed-list': null } },
  ],
};
