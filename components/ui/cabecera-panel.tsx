import type { ReactNode } from "react";

/**
 * Top of a side panel: its title (the `children`, a heading) and a one-line
 * description, with an icon tile on the right. The icon is decorative.
 */
export function CabeceraPanel({
  icono,
  tesela,
  descripcion,
  children,
}: {
  icono: ReactNode;
  /** Colours of the icon tile. */
  tesela: string;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        {children}
        <p className="text-base text-zinc-700 dark:text-zinc-300">{descripcion}</p>
      </div>
      <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg ${tesela}`}>
        {icono}
      </span>
    </div>
  );
}
