// Applies the theme the student chose, before the page paints, so it never
// flashes in the other one. It runs while the HTML is parsed: the element it
// marks is the <main> that contains it (data-tema-raiz).

/** localStorage key of the chosen theme ("light" or "dark"). Without it, the system theme is used. */
export const CLAVE_TEMA = "radar-tema";

const SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(CLAVE_TEMA)});if(t==="light"||t==="dark")document.currentScript.parentElement.setAttribute("data-theme",t)}catch(e){}`;

/** First child of the page's <main data-tema-raiz>. */
export function ScriptTema() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
