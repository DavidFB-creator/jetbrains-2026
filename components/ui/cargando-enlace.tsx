"use client";

import { useLinkStatus } from "next/link";
import { RadarTutor } from "./radar";

/**
 * Inside a <Link>: a small radar that sweeps while that link's page loads, so
 * the student sees at once that the click did something.
 */
export function CargandoEnlace() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <RadarTutor pensando className="size-4" />;
}
