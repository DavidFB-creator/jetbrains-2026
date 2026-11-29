// Kodee, the Kotlin mascot (#197), from the official files of JetBrains (kotlin_mascot_2.zip,
// https://kotlinlang.org/docs/kotlin-brand-assets.html#kotlin-mascot), copied to public/kodee/
// unchanged: no redrawing, no recoloring, no cropping (the PNGs as lossless WebP, with the same
// pixels). Three exceptions, below: «Drawing», the home page's cards (reframed) and the six of
// «¿Cómo te ha ido?» (rescaled). It only keeps someone company: no points, badges or comparisons.
// Decorative: the text next to it already says what is going on.

/** Each pose and its official file. `quieto`: a still image for «reduce motion» (the animated GIFs). */
const POSES = {
  saludo: { src: "/kodee/saludo.svg" }, // Greeting
  caminando: { src: "/kodee/caminando.gif", quieto: "/kodee/perdido.webp" }, // Walking (still: Lost)
  asustado: { src: "/kodee/asustado.webp" }, // Shocked
  "triste-1": { src: "/kodee/triste-1.webp" }, // Sad
  "triste-2": { src: "/kodee/triste-2.webp" }, // Sad (broken-hearted)
  patinando: { src: "/kodee/patinando.svg" }, // Ice skates (winter)
  enfadado: { src: "/kodee/enfadado.webp" }, // Angry
  contento: { src: "/kodee/contento.webp" }, // Happy (pleased)
  alegre: { src: "/kodee/alegre.webp" }, // Joyful (excited)
  "saltando-1": { src: "/kodee/saltando-1.svg" }, // Jumping
  "saltando-2": { src: "/kodee/saltando-2.svg" }, // the zip has one jumping: waving
  bailando: { src: "/kodee/bailando.gif", quieto: "/kodee/contento.webp" }, // Dancing (happy GIF)
  sentado: { src: "/kodee/sentado.svg" }, // Sitting
  "corriendo-1": { src: "/kodee/corriendo-1.gif", quieto: "/kodee/sentado.svg" }, // Running (loading GIF)
  "corriendo-2": { src: "/kodee/corriendo-2.gif", quieto: "/kodee/sentado.svg" }, // Running (floating GIF)
  sosteniendo: { src: "/kodee/sosteniendo.webp" }, // Holding (welcoming)
  relajado: { src: "/kodee/relajado.svg" }, // Relaxing
  mono: { src: "/kodee/mono.svg" }, // Cute (naughty)
  "enamorado-1": { src: "/kodee/enamorado-1.svg" }, // In love
  "enamorado-2": { src: "/kodee/enamorado-2.webp" }, // In love (loving)
  corazon: { src: "/kodee/corazon.svg" }, // Heart (sharing)
  // «¿Cómo te ha ido?» (#244): six official poses of the zip on one scale. Each one is scaled so
  // that Kodee's black face has the same size, centred, with its feet on the same line, on a
  // transparent 256 × 256 canvas, as lossless WebP. The drawings and colours are untouched.
  "animo-genial": { src: "/kodee/animo-genial.webp" }, // Electrified (emoji)
  "animo-bien": { src: "/kodee/animo-bien.webp" }, // Welcoming (emoji)
  "animo-normal": { src: "/kodee/animo-normal.webp" }, // Kodee standing (regular, 156 px and more)
  "animo-perdido": { src: "/kodee/animo-perdido.webp" }, // Lost (emoji)
  "animo-frustrado": { src: "/kodee/animo-frustrado.webp" }, // Angry (emoji)
  "animo-cansado": { src: "/kodee/animo-cansado.webp" }, // Relaxing (states sheet)
  // Drawing (#212): not in the zip. Adapted from the emotions sheet of JetBrains' post «The Kotlin
  // Mascot Returns»: cropped and without the black background, colours untouched (see the README).
  // 276 × 258 px, bigger than any size here, so it is never shown enlarged.
  dibujando: { src: "/kodee/dibujando.webp" },
  // The three role cards of the home page (#243): Jumping, Greeting and Sharing, the 800 × 800 SVGs
  // of the zip (Digital/SVG), drawn at the same scale. Only the viewBox changes: the same 704-unit
  // square for the three, centred on each figure and with their feet on the same line, so they look
  // the same size and sit the same way in their cards. The drawing is untouched.
  "tarjeta-alumno": { src: "/kodee/tarjeta-alumno.svg" }, // Jumping
  "tarjeta-profe": { src: "/kodee/tarjeta-profe.svg" }, // Greeting
  "tarjeta-familia": { src: "/kodee/tarjeta-familia.svg" }, // Sharing
} as const satisfies Record<string, { src: string; quieto?: string }>;

export type KodeePose = keyof typeof POSES;
export const KODEE_POSES = Object.keys(POSES) as KodeePose[];

/** sm for the teacher's panel (it must not cover the projected content), lg for whole pages. */
const SIZES = { sm: 64, md: 96, lg: 160 } as const;
/** The official GIFs are 128 px: never shown bigger, so they don't blur. */
const GIF_MAX = 128;

export function kodeeImage(pose: KodeePose): { src: string; quieto?: string } {
  return POSES[pose];
}

export function Kodee({ pose, size = "md", className = "" }: { pose: KodeePose; size?: keyof typeof SIZES; className?: string }) {
  const { src, quieto } = kodeeImage(pose);
  const px = src.endsWith(".gif") ? Math.min(SIZES[size], GIF_MAX) : SIZES[size];
  // A plain <img>: <picture> needs it for the «reduce motion» source, and the files are tiny and static.
  // object-contain: «Drawing» is not square, and it keeps its proportions in the square box.
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={src} alt="" width={px} height={px} decoding="async" className="block object-contain" />;
  return (
    // On dark backgrounds, a light backdrop: Kodee's face is black and the guidelines ask not to
    // place it where it is hard to see. The image itself is never changed.
    <span aria-hidden="true" data-kodee={pose} className={`inline-flex shrink-0 rounded-2xl dark:bg-zinc-100 dark:p-1 ${className}`}>
      {quieto ? (
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={quieto} />
          {img}
        </picture>
      ) : (
        img
      )}
    </span>
  );
}
