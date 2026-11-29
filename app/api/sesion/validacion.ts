import { z } from "zod";
import type { T } from "@/lib/i18n/tipos";
import { NAME_MAX_LENGTH } from "./limites";

/** Body of POST /api/sesion, with its errors in `t`'s language (#272). The name is trimmed and inner spaces are collapsed. */
export const sesionBodySchema = (t: T) =>
  z.object({
    name: z
      .string({ error: t("alumno.api.nombreVacio") })
      .transform((name) => name.trim().replace(/\s+/g, " "))
      .pipe(
        z
          .string()
          .min(1, t("alumno.api.nombreVacio"))
          .max(NAME_MAX_LENGTH, t("alumno.api.nombreLargo", { max: NAME_MAX_LENGTH })),
      ),
  });
