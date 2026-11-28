import type { ReactNode } from "react";
import type { ExerciseType } from "@/lib/types";
import { IconoArreglar, IconoOrdenar, IconoPredecir } from "@/components/ui/iconos";

type Tipo = {
  /** Shown on the exercise: what to do, in a few words. */
  label: string;
  /** Shown in the list, under the title. */
  short: string;
  /** Chip colours: dark text on a light tint, light text on a dark tint (AA in both modes). */
  chip: string;
  /** The stripe on top of the exercise panel. */
  franja: string;
  /** The big exercise number (large text: at least 3:1 in both modes). */
  numero: string;
  /** The blip of this kind of exercise on the radar drawings. */
  blip: string;
  Icon: (props: { className?: string }) => ReactNode;
};

/** Each kind of exercise has its own colour and icon, so the student sees at once what to do. */
export const TIPOS: Record<ExerciseType, Tipo> = {
  fix: {
    label: "Arregla el bug",
    short: "Arreglar",
    chip: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
    franja: "border-t-amber-500 dark:border-t-amber-400",
    numero: "text-amber-600 dark:text-amber-400",
    blip: "#f59e0b",
    Icon: IconoArreglar,
  },
  predict: {
    label: "Predice la salida",
    short: "Predecir",
    chip: "bg-violet-100 text-violet-900 dark:bg-violet-400/15 dark:text-violet-200",
    franja: "border-t-violet-500 dark:border-t-violet-400",
    numero: "text-violet-600 dark:text-violet-400",
    blip: "#8b5cf6",
    Icon: IconoPredecir,
  },
  parsons: {
    label: "Ordena las líneas",
    short: "Ordenar",
    chip: "bg-teal-100 text-teal-900 dark:bg-teal-400/15 dark:text-teal-200",
    franja: "border-t-teal-500 dark:border-t-teal-400",
    numero: "text-teal-600 dark:text-teal-400",
    blip: "#14b8a6",
    Icon: IconoOrdenar,
  },
};
