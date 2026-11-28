import { renderSVG } from "uqr";

/** The QR as SVG markup: only squares, no text from outside, so it is safe to inject. */
export function qrSvg(url: string): string {
  return renderSVG(url, { border: 2, pixelSize: 8, whiteColor: "#ffffff", blackColor: "#000000" });
}

/** The QR, drawn in the browser (#117; reused for the family link, #199). */
export function Qr({ url, className = "w-64" }: { url: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={`Código QR de ${url}`}
      className={`${className} shrink-0 rounded-lg bg-white ring-1 ring-zinc-300 [&>svg]:h-auto [&>svg]:w-full dark:ring-white/10`}
      dangerouslySetInnerHTML={{ __html: qrSvg(url) }}
    />
  );
}
