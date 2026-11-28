// Error text colour for the admin panel. red.500 fails contrast in light mode (3.4 to 3.8:1);
// red.700 passes. Dark mode already passes with red.500. No imports: client-safe.
export const ERROR_TEXT = { base: "red.700", _dark: "red.500" } as const;
