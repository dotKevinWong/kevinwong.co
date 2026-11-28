import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react"

// Chakra's gray focus ring is gray.400 in light mode: 2.33:1 on the sidebar's gray.100
// and 2.56:1 on white, under WCAG 1.4.11's 3:1. Dark mode (gray.400 on #111, 7.37:1) is unchanged.
const config = defineConfig({
  theme: {
    semanticTokens: {
      colors: {
        gray: { focusRing: { value: { _light: "{colors.gray.500}", _dark: "{colors.gray.400}" } } },
      },
    },
  },
})

export const system = createSystem(defaultConfig, config)
