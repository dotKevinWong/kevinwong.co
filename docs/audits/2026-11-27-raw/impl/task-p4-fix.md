# P4 fix: full-strength underline for Link variant="underline"

Changed `components/theme.ts` only: imported `defineRecipe` and added
`theme.recipes.link = defineRecipe({ variants: { variant: { underline: { textDecorationColor: "currentColor" } } } })`
with a one-line comment (default currentColor/20 is too faint for the non-colour link cue).

Verified in node (system built from theme.ts): merged link underline variant =
color colorPalette.fg, textDecoration underline, textUnderlineOffset 3px, textDecorationColor currentColor;
plain variant unchanged (hover underline, currentColor/20); base unchanged; gray.focusRing still
{_light: gray.500, _dark: gray.400}.

Checks: lint clean, tsc clean, unit 358/358, integration 215/215.

Browser checks not run (orchestrator): underline on Home links, blog MDX links and the Contact keyserver link
is visibly full-strength in light and dark mode; plain-variant links still show only a hover underline.
