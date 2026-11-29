import "server-only";
import { connection } from "next/server";
import { aparienciaDesde, type Apariencia } from "@/lib/alumnitos/apariencia";
import { aparienciasDeLaClase } from "@/lib/alumnitos/servidor";
import { getMisconceptions } from "@/lib/exercises";
import { getClassMap, loadGroupData } from "./datos";
import { activeDiagnoses } from "./grupos";
import { buildWorkGroups, DEFAULT_WORK_GROUP_SIZE, type WorkGroup } from "./grupos-trabajo";
import { idiomaContenido } from "@/lib/i18n/servidor";
import { tDe } from "@/lib/i18n/traducir";

export type WorkGroupWithLooks = Omit<WorkGroup, "members"> & {
  members: { id: string; name: string; appearance: Apariencia }[];
};

/**
 * The work groups of the class right now (#217), each member with their alumnito (#214).
 * Groups of `size` (#305). The same `seed`, size and data give the same groups; «Rehacer» asks with another seed.
 * Callers with a try/catch must await connection() before it.
 */
export async function getWorkGroups(seed: number, size: number = DEFAULT_WORK_GROUP_SIZE): Promise<WorkGroupWithLooks[]> {
  const idioma = await idiomaContenido();
  await connection();
  const [map, { diagnoses, passedAttempts }, misconceptions, looks] = await Promise.all([
    getClassMap(),
    loadGroupData(),
    getMisconceptions(idioma),
    aparienciasDeLaClase(),
  ]);
  const solved = new Set(map.cells.filter((c) => c.state === "solved").map((c) => `${c.studentId} ${c.exerciseId}`));
  const groups = buildWorkGroups({
    students: map.students,
    exercises: map.exercises,
    active: activeDiagnoses(diagnoses, passedAttempts),
    solved,
    misconceptions,
    seed,
    size,
    t: tDe(idioma),
  });
  return groups.map((g) => ({
    ...g,
    // A student who came in between the queries gets their default alumnito.
    members: g.members.map((m) => ({ ...m, appearance: looks.get(m.id) ?? aparienciaDesde(m.id) })),
  }));
}
