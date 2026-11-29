import type { ReactNode } from "react";
import type { Clave } from "@/lib/i18n/tipos";
import type { ExerciseType } from "@/lib/types";
import { IconoArreglar, IconoOrdenar, IconoPredecir } from "@/components/ui/iconos";

type Tipo = {
  /** Shown on the exercise: what to do, in a few words. A key of lib/i18n (#272): t(tipo.label). */
  label: Clave;
  /** Shown in the list, under the title. A key of lib/i18n: t(tipo.short). */
  short: Clave;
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
    label: "alumno.tipos.fix.label",
    short: "alumno.tipos.fix.short",
    chip: "bg-amber-100 text-amber-900",
    franja: "border-t-amber-500",
    numero: "text-amber-600",
    blip: "#f59e0b",
    Icon: IconoArreglar,
  },
  predict: {
    label: "alumno.tipos.predict.label",
    short: "alumno.tipos.predict.short",
    chip: "bg-violet-100 text-violet-900",
    franja: "border-t-violet-500",
    numero: "text-violet-600",
    blip: "#8b5cf6",
    Icon: IconoPredecir,
  },
  parsons: {
    label: "alumno.tipos.parsons.label",
    short: "alumno.tipos.parsons.short",
    chip: "bg-teal-100 text-teal-900",
    franja: "border-t-teal-500",
    numero: "text-teal-600",
    blip: "#14b8a6",
    Icon: IconoOrdenar,
  },
};
