import { z } from "zod";
import { NAME_MAX_LENGTH } from "./limites";

/** Body of POST /api/sesion. The name is trimmed and inner spaces are collapsed. */
export const sesionBodySchema = z.object({
  name: z
    .string({ error: "Escribe tu nombre para entrar." })
    .transform((name) => name.trim().replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(1, "Escribe tu nombre para entrar.")
        .max(NAME_MAX_LENGTH, `El nombre puede tener como mucho ${NAME_MAX_LENGTH} caracteres.`),
    ),
});
