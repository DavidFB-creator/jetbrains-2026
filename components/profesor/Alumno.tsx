"use client";

import type { ReactNode } from "react";
import { Alumnito } from "@/components/ui/alumnito";
import { Kodee, type KodeePose } from "@/components/ui/kodee";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import { useProjectorMode } from "./modo-proyector";

/** Each student's alumnito by id, from GET /api/clase/mapa (#214). */
export type AparienciaDe = (studentId: string) => Apariencia | undefined;

/**
 * A name with the student's alumnito before it (#258), in every list of the panel as in the map.
 * Never when projecting: each student chose theirs, so on the big screen it would say who is who
 * even with the names hidden (#217).
 */
export function ConAlumnito({ apariencia, children }: { apariencia?: Apariencia; children: ReactNode }) {
  const projector = useProjectorMode();
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1.5">
      {!projector && apariencia && <Alumnito apariencia={apariencia} size="sm" />}
      {children}
    </span>
  );
}

/**
 * An empty list (#258): an official Kodee and a short sentence, like the empty states of the student
 * and family screens. Still poses only: nothing moves on the projector.
 */
export function Vacio({ pose, children }: { pose: KodeePose; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Kodee pose={pose} size="sm" className="[&_img]:size-12" />
      <p className="text-lg text-zinc-700 dark:text-zinc-300">{children}</p>
    </div>
  );
}
