import { createSystem, defaultConfig, defineConfig, defineRecipe } from "@chakra-ui/react"

// Chakra's gray focus ring is gray.400 in light mode: 2.33:1 on the sidebar's gray.100
// and 2.56:1 on white, under WCAG 1.4.11's 3:1. Dark mode (gray.400 on #111, 7.37:1) is unchanged.
// The Link recipe's default underline is currentColor/20, too faint to be the non-colour cue for links in running text.
const linkRecipe = defineRecipe({
  variants: { variant: { underline: { textDecorationColor: "currentColor" } } },
})

const config = defineConfig({
  theme: {
    recipes: { link: linkRecipe },
    semanticTokens: {
      colors: {
        gray: { focusRing: { value: { _light: "{colors.gray.500}", _dark: "{colors.gray.400}" } } },
      },
    },
  },
})

export const system = createSystem(defaultConfig, config)
