"use client";

import { forwardRef, type ButtonHTMLAttributes, type MouseEvent } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
  /** Not available right now (busy, or nothing to save). */
  inactive?: boolean;
};

/**
 * A button that can be unavailable without losing keyboard focus (#134).
 * A real `disabled` button drops the focus to <body> when it gets disabled while
 * focused (for example while a request is in flight), so a keyboard user has to
 * start again from the top. This one uses aria-disabled and ignores clicks instead.
 */
export const Boton = forwardRef<HTMLButtonElement, Props>(function Boton({ inactive = false, onClick, ...rest }, ref) {
  return (
    <button
      ref={ref}
      {...rest}
      aria-disabled={inactive || undefined}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        if (inactive) {
          e.preventDefault(); // also stops a submit
          return;
        }
        onClick?.(e);
      }}
    />
  );
});
