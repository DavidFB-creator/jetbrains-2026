"use client";

import { useLinkStatus } from "next/link";

/**
 * Inside a <Link>: a small spinner while that link's page loads, so
 * the student sees at once that the click did something.
 */
export function CargandoEnlace() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <Girando className="size-4" />;
}

/** A plain spinning ring (no logo). Still with «reduce motion». */
export function Girando({ className = "size-4" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-zinc-300 border-t-sky-700 motion-reduce:animate-none ${className}`}
    />
  );
}
