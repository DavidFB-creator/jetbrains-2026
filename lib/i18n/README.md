# Idiomas (#265)

La app está en **català, castellano e inglés**, con **catalán por defecto**. El idioma va en la cookie `idioma` (`ca`, `es` o `en`). Sin cookie, catalán, aunque el navegador diga otra cosa. El selector «CA · ES · EN» de las barras la cambia y la página se vuelve a pintar al momento, sin perder la sesión.

## Ficheros

| Fichero | Qué es |
|---|---|
| `ca.ts` | El diccionario de **referencia**: las claves salen de aquí |
| `es.ts`, `en.ts` | Las mismas claves, en castellano y en inglés (TypeScript avisa si falta o sobra una) |
| `idiomas.ts` | Los tres idiomas, el de por defecto, la cookie y `idiomaDeCookies()` (para el proxy) |
| `traducir.ts` | `t()`: busca la clave y pone los `{marcadores}` |
| `servidor.ts` | `getIdioma()`, `getT()` y `jsonErrorT()`, para el servidor |
| `cliente.tsx` | `<ProveedorIdioma>` (lo pone el layout raíz) y `useT()`, para el cliente |
| `claves.test.ts` | **Falla si a algún idioma le falta una clave**, si un texto está vacío o si los marcadores no coinciden |

## Añadir un texto

1. Ponlo en `ca.ts`, **en el bloque de tu zona** (`comun`, `portada`, `alumno`, `familia`, `profesor`, `ejercicios` o `errores`). Cada uno escribe solo en su bloque, así no chocamos.
2. Pon la misma clave en `es.ts` y en `en.ts`, en el mismo sitio.
3. Si lleva un valor, usa un marcador: `"Continua com a {nombre}"`, y el mismo `{nombre}` en los tres.

`npm test` (`claves.test.ts`) y `npm run typecheck` fallan si te dejas uno.

## Usarlo

**En un Server Component** (también en `generateMetadata`):

```tsx
import { getT } from "@/lib/i18n/servidor";

export default async function Pagina() {
  const t = await getT();
  return <h1>{t("portada.quienEres")}</h1>;
}
```

**En un Client Component:**

```tsx
"use client";
import { useT } from "@/lib/i18n/cliente";

export function Boton() {
  const t = useT();
  return <button>{t("comun.chat.enviar")}</button>;
}
```

**Con valores:** `t("portada.alumno.seguir", { nombre })`.

**El idioma en sí** (para la IA o los ejercicios): `const idioma = await getIdioma()` en el servidor, o `useIdioma().idioma` en el cliente.

`getT()` y `getIdioma()` leen la cookie, así que solo funcionan durante una petición. Las páginas ya están dentro del `<Suspense>` del layout raíz, que lee la cookie una vez (Cache Components); no hace falta nada más.

## Errores de la API

Los errores van como `{ error: "…" }`, en el idioma de la cookie:

```ts
import { jsonErrorT } from "@/lib/tutorias/peticion";

return jsonErrorT("errores.faltaFamilia", 401);
return jsonErrorT("errores.demasiadosIntentos", 429, { variables: { segundos }, headers: { "retry-after": String(segundos) } });
```

`jsonErrorT` es asíncrono (lee la cookie). `jsonError(texto, status)` sigue valiendo para los mensajes que aún no se han pasado a clave; pásalos a `jsonErrorT` cuando traduzcas tu zona. Fuera de una petición (los tests de las rutas) sale en castellano. Los validadores de `lib/` (Zod) pueden devolver una clave como mensaje: la ruta la pasa con `jsonErrorT(mensaje as Clave, 400)` y, si no es una clave, sale el texto tal cual. En el proxy, que no tiene `cookies()`, se usa `tDe(idiomaDeCookies(request.headers.get("cookie")))`.

## Norma de cada lengua

- **Català:** la normativa del IEC (DIEC2, GIEC), con l'ortografia del 2016 (sense els diacrítics que es van treure: *os*, *dona*, *pel*…). Termes d'informàtica del TERMCAT (Cercaterm).
- **Castellano:** RAE y ASALE (DLE, *Ortografía* de 2010: *solo* sin tilde, demostrativos sin tilde; *Diccionario panhispánico de dudas*). Siempre ¿ y ¡ de apertura.
- **English:** British English (Oxford): *colour*, *behaviour*, *practise* (verbo), *learnt*; fechas como «29 November»; comillas dobles en toda la app.
- **Tratamiento:** al alumno, de tú (*tu* / *tú* / *you*); a las familias, de vosotros (*vosaltres* / *vosotros* / *you*).
- Textos naturales, de aula; no traducidos palabra por palabra. No se traducen `docs/`, el README, los comentarios ni los nombres de la demo.

## Glosario

Siempre el mismo término para lo mismo, en toda la app.

| Català | Castellano | English |
|---|---|---|
| alumne, alumna | alumno, alumna | student |
| docent | docente | teacher |
| família | familia | family |
| exercici | ejercicio | exercise |
| programa | programa | program |
| codi | código | code |
| error (el del programa, el que s'arregla) | bug (en «Arregla el bug»), fallo | bug |
| error (d'idea, els errors de la classe) | error | mistake |
| sortida | salida | output |
| bucle | bucle | loop |
| sagnat | sangría | indentation |
| variable | variable | variable |
| pista | pista | hint |
| solució | solución | answer |
| comprovar | comprobar | check |
| tutor | tutor | tutor |
| aixecar la mà | levantar la mano | raise your hand |
| tutories | tutorías | office hours |
| pissarra | pizarra | whiteboard |
| mode projector | modo proyector | projector mode |
| alumnet | alumnito | buddy |
| repte | reto | challenge |
| Diagnosticador | Diagnosticador | Diagnostician |
| Analista | Analista | Analyst |
| escalfament | calentamiento | warm-up |
| encallat | atascado | stuck |
| fitxa (de l'alumne) | ficha (del alumno) | (student) file |
| mapa de la classe | mapa de la clase | class map |
| franja (de tutories) | tramo (de tutorías) | slot |
| enllaç (de la família) | enlace (de la familia) | link |
| àlies | alias | alias |
| diari de les famílies | diario de las familias | families' diary |
| BrainStorm | BrainStorm | BrainStorm (nombre propio, en `lib/marca.ts`: no se traduce) |
