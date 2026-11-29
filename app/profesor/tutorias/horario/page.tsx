import type { Metadata } from "next";
import { HorarioTutorias } from "@/components/profesor/HorarioTutorias";
import { getT } from "@/lib/i18n/servidor";
import { MarcoTutorias } from "../marco";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.tutorias.horario.titulo")} - ${t("comun.app")}` };
}

// The office hours timetable (#199), on its own page (#330): not on the same screen as the chat.
export default async function HorarioTutoriasPage() {
  const t = await getT();
  return (
    <MarcoTutorias
      migas={[{ texto: t("profesor.paginas.tutorias"), href: "/profesor/tutorias" }, { texto: t("profesor.tutorias.horario.titulo") }]}
      titulo={t("profesor.tutorias.horario.titulo")}
      enlace={{ texto: t("profesor.tutorias.volverMensajes"), href: "/profesor/tutorias" }}
    >
      <HorarioTutorias />
    </MarcoTutorias>
  );
}
