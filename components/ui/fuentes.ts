import localFont from "next/font/local";

/**
 * JetBrains Mono (OFL) for all the code on the student screen. Local files from
 * @fontsource-variable/jetbrains-mono, like Geist in the layout: the build
 * downloads nothing. It sets --font-codigo; components use the CODIGO class.
 */
export const fuenteCodigo = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
      style: "normal",
      weight: "100 800",
    },
    {
      path: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-italic.woff2",
      style: "italic",
      weight: "100 800",
    },
  ],
  variable: "--font-codigo",
  display: "swap",
  fallback: ["ui-monospace", "Consolas", "Menlo", "monospace"],
  adjustFontFallback: false,
});

/**
 * Plus Jakarta Sans (OFL) for the text of every screen: professional and easy
 * to read, with rounded geometric shapes that give it energy. Local files from @fontsource-variable/plus-jakarta-sans.
 * Applied with `className` on each page's <main>.
 */
export const fuenteTexto = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
      style: "normal",
      weight: "200 800",
    },
    {
      path: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-italic.woff2",
      style: "italic",
      weight: "200 800",
    },
  ],
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});
