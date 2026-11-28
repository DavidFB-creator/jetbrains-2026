// The radar: the app's signature. «Radar de clase» is what the teacher sees
// of the class; here it shows up as drawings and as the Tutor's face.
// Always decorative (aria-hidden): the text around them says what matters.
import { useId } from "react";

type Blip = {
  /** Degrees, clockwise from the top. */
  angulo: number;
  /** 0 (centre) to 1 (edge). */
  distancia: number;
  color: string;
};

const RING_RADII = [92, 69, 46, 23];

function blipXY({ angulo, distancia }: Blip) {
  const radians = (angulo * Math.PI) / 180;
  return { x: 100 + Math.sin(radians) * distancia * 92, y: 100 - Math.cos(radians) * distancia * 92 };
}

/**
 * A large radar drawing with blips. The sweep turns into place once when it
 * appears, and then stays still: nothing keeps moving on the page (and with
 * reduced motion it does not turn at all).
 */
export function RadarIlustracion({ blips, className = "" }: { blips: Blip[]; className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 200 200" className={`text-sky-800/30 dark:text-sky-300/20 ${className}`}>
      <defs>
        <radialGradient id={`${id}-barrido`} cx="100" cy="100" r="92" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#38bdf8" stopOpacity="0" />
          <stop offset="1" stopColor="#38bdf8" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth="0.8">
        {RING_RADII.map((r) => (
          <circle key={r} cx="100" cy="100" r={r} />
        ))}
        <path d="M100 8v184M8 100h184" strokeDasharray="2 3" />
      </g>
      <g className="origin-center transition-transform duration-[1800ms] ease-out starting:-rotate-180 motion-reduce:transition-none">
        <path d="M100 100 L100 8 A92 92 0 0 1 175 47 Z" fill={`url(#${id}-barrido)`} />
        <path d="M100 100 L175 47" stroke="#38bdf8" strokeOpacity="0.7" strokeWidth="1" />
      </g>
      {blips.map((blip, index) => {
        const { x, y } = blipXY(blip);
        return (
          <g key={index}>
            <circle cx={x} cy={y} r="7" fill={blip.color} fillOpacity="0.18" />
            <circle cx={x} cy={y} r="3" fill={blip.color} />
          </g>
        );
      })}
      <circle cx="100" cy="100" r="3" fill="currentColor" />
    </svg>
  );
}

/**
 * The Tutor's face: a small radar on the brand navy. While the Tutor thinks,
 * the sweep goes round (only then, and not with reduced motion).
 */
export function RadarTutor({ pensando = false, className = "size-7" }: { pensando?: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="8" fill="#0a1f3d" />
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="6" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.6" />
      <g className={`origin-center ${pensando ? "motion-safe:animate-spin motion-safe:[animation-duration:1.6s]" : ""}`}>
        <path d="M16 16 L16 5.5 A10.5 10.5 0 0 1 26 12.8 Z" fill="#38bdf8" fillOpacity="0.85" />
      </g>
      <circle cx="16" cy="16" r="2.2" fill="#ffffff" />
    </svg>
  );
}
