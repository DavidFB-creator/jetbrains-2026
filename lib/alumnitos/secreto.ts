// Who sees the secret capybara costume (#259): students whose first name is María. Only the first
// name, without capitals or accents: «María», «maria», «María José» and «MARÍA López» do; «Mariana»
// and «Ana María» don't. Nobody else gets any hint that it exists.

/** True if the first name of `nombre` is «María» (any case, with or without the accent). */
export function veSecreto(nombre: string | null | undefined): boolean {
  const primero = (nombre ?? "").trim().split(/\s+/)[0] ?? "";
  return primero.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase() === "maria";
}
