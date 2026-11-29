import type { Metadata } from "next";
import { BandejaTutorias } from "@/components/profesor/BandejaTutorias";
import { getT } from "@/lib/i18n/servidor";
import { MarcoTutorias } from "./marco";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.paginas.tutorias")} · ${t("comun.app")}` };
}

// The messages of office hours (#199), as a chat that fills the screen (#330). The timetable has
// its own page (./horario), with a link from here.
export default async function TutoriasPage() {
  const t = await getT();
  return (
    <MarcoTutorias
      alto
      migas={[{ texto: t("profesor.paginas.tutorias") }]}
      titulo={t("profesor.paginas.tutorias")}
      enlace={{ texto: t("profesor.tutorias.horario.titulo"), href: "/profesor/tutorias/horario" }}
    >
      <BandejaTutorias />
    </MarcoTutorias>
  );
}
