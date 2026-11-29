import type { Metadata } from "next";
// Local font files (package `geist`): the build doesn't download anything from Google.
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Suspense, type ReactNode } from "react";
import { ProveedorIdioma } from "@/lib/i18n/cliente";
import { IDIOMA_POR_DEFECTO, LANG_HTML } from "@/lib/i18n/idiomas";
import { getIdioma, getT } from "@/lib/i18n/servidor";
import { DICCIONARIOS } from "@/lib/i18n/traducir";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("comun.app"), description: t("comun.descripcion") };
}

/**
 * The language comes from the `idioma` cookie (#265), so it is read per request, inside a
 * <Suspense> (Cache Components): the whole app goes in it, with the language's dictionary.
 * The static <html lang> says Catalan, the default; <ProveedorIdioma> sets the real one.
 */
async function ConIdioma({ children }: { children: ReactNode }) {
  const idioma = await getIdioma();
  return (
    <ProveedorIdioma idioma={idioma} diccionario={DICCIONARIOS[idioma]}>
      {children}
    </ProveedorIdioma>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={LANG_HTML[IDIOMA_POR_DEFECTO]}
      // <ProveedorIdioma> changes `lang` before hydration ends.
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense>
          <ConIdioma>{children}</ConIdioma>
        </Suspense>
      </body>
    </html>
  );
}
