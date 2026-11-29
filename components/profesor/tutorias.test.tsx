import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListaMensajes } from "./BandejaTutorias";
import { EnlaceTutoriasVista } from "./EnlaceTutorias";
import { FamiliaVista } from "./FamiliaAlumno";
import { HorarioEditor } from "./HorarioTutorias";
import {
  apiError,
  conversations,
  familySheetHtml,
  familyStatus,
  joinReply,
  nextSlotOn,
  replyTarget,
  senderLabel,
  slotProblems,
  unreadCount,
  type InboxMessage,
} from "./tutorias";
import { enIdioma } from "@/lib/i18n/pruebas";

/** Rendered in Spanish, the language these tests were written in (#273). */
const enEs = (node: Parameters<typeof enIdioma>[0]) => renderToStaticMarkup(enIdioma(node));

const noop = () => {};
const asyncNoop = async () => null;
const message = (over: Partial<InboxMessage> = {}): InboxMessage => ({
  id: 1,
  studentId: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e",
  studentName: "Lucía",
  from: "alumno",
  body: "¿Mañana hay examen?",
  createdAt: "2026-11-30T15:05:00.000Z",
  readAt: null,
  reply: null,
  repliedAt: null,
  replyReadAt: null,
  ...over,
});
const lista = (messages: InboxMessage[] | null, loadFailed = false, abierta: string | null = null) =>
  enEs(
    <ListaMensajes
      messages={messages}
      loadFailed={loadFailed}
      nameOf={(m) => m.studentName}
      onReply={asyncNoop}
      onRead={asyncNoop}
      abierta={abierta}
    />,
  );
const LUCIA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";

describe("bandeja de tutorías (#199)", () => {
  it("vacía: lo dice, con Kodee «Relaxing»", () => {
    const html = lista([]);
    expect(html).toContain("No hay mensajes.");
    expect(html).toContain('data-kodee="relajado"');
  });

  it("el mensaje se muestra como texto plano: nada de HTML ni enlaces activos, en la lista ni en la conversación", () => {
    const evil = message({ body: '<b>hola</b> <script>alert(1)</script> <a href="https://malo.example">pincha</a> https://malo.example' });
    for (const html of [lista([evil]), lista([evil], false, `${LUCIA} alumno`)]) {
      expect(html).toContain("&lt;b&gt;hola&lt;/b&gt;");
      expect(html).toContain("&lt;script&gt;");
      expect(html).not.toContain("<script>");
      expect(html).not.toMatch(/<a\s/);
      expect(html).not.toContain('href="https://malo.example"');
    }
  });

  it("la lista (#306): una fila por alumno o familia, con la inicial, lo último que se dijo y los no leídos", () => {
    const html = lista([
      message({ id: 1, body: "Primero", createdAt: "2026-11-30T15:00:00.000Z" }),
      message({ id: 2, body: "Segundo", createdAt: "2026-11-30T15:05:00.000Z" }),
      message({ id: 3, from: "familia", body: "Somos la familia", readAt: "x", reply: "<i>Sí</i>, el jueves.", repliedAt: "2026-11-30T15:12:00.000Z" }),
    ]);
    expect(html.match(/<li>/g)).toHaveLength(2);
    // The family wrote last (the reply at 15:12): first, with «Tú:» before the reply, escaped.
    expect(html.indexOf("La familia de Lucía")).toBeLessThan(html.indexOf("Segundo"));
    expect(html).toContain("Tú: </span>&lt;i&gt;Sí&lt;/i&gt;, el jueves.");
    expect(html).toContain("2 sin leer");
    expect(html).not.toContain("Primero");
    // Nothing open yet: the hint to choose one, and no box to write.
    expect(html).toContain("Elige una conversación para leerla y contestar.");
    expect(html).not.toContain("<textarea");
  });

  it("la conversación abierta (#306): burbujas de cada lado, «Volver» y la caja para contestar", () => {
    const html = lista(
      [message({ readAt: "x", reply: "Sí, el jueves.", repliedAt: "2026-11-30T15:12:00.000Z" }), message({ id: 2, body: "¡Gracias!", createdAt: "2026-11-30T15:20:00.000Z" })],
      false,
      `${LUCIA} alumno`,
    );
    expect(html).toContain('role="log"');
    expect(html).toContain("Lucía: </span>¿Mañana hay examen?");
    expect(html).toContain("Tú: </span>Sí, el jueves.");
    expect(html).toContain("Enviado");
    expect(html).toContain("Volver");
    expect(html).toContain("Respuesta para Lucía");
    expect(html).toContain("<textarea");
  });

  it("la respuesta va al último mensaje, detrás de la que ya tenía: nunca la borra", () => {
    const [conv] = conversations([message({ id: 1, reply: "Hola", repliedAt: "2026-11-30T15:06:00.000Z" }), message({ id: 7, createdAt: "2026-11-30T15:30:00.000Z" })]);
    expect(replyTarget(conv)).toEqual({ id: 7, base: null, room: 1000 });
    const [answered] = conversations([message({ id: 1, reply: "Hola", repliedAt: "2026-11-30T15:06:00.000Z" })]);
    expect(replyTarget(answered)).toEqual({ id: 1, base: "Hola", room: 994 });
    expect(joinReply("Hola", "  Y otra cosa ")).toBe("Hola\n\nY otra cosa");
    expect(joinReply(null, " Hola ")).toBe("Hola");
    // The list shows the last answer, not the first one.
    const [twice] = conversations([message({ id: 1, reply: joinReply("Hola", "Y otra cosa"), repliedAt: "2026-11-30T15:06:00.000Z" })]);
    expect(twice.last).toEqual({ text: "Y otra cosa", mine: true, at: "2026-11-30T15:06:00.000Z" });
  });

  it("si no carga, lo dice (y reintenta)", () => {
    expect(lista(null, true)).toContain("No se han podido cargar los mensajes. Lo vuelvo a intentar…");
    expect(lista([message()], true)).toContain("No hay conexión: ves los últimos mensajes que llegaron.");
  });

  it("quién escribe y cuántos sin leer", () => {
    expect(senderLabel({ from: "alumno" }, "Lucía")).toBe("Lucía");
    expect(senderLabel({ from: "familia" }, "Lucía")).toBe("La familia de Lucía");
    expect(unreadCount([message(), message({ readAt: "x" }), message()])).toBe(2);
  });
});

describe("enlace «Tutorías» de la cabecera (#199)", () => {
  it("con el número de no leídos, anunciado con aria-live", () => {
    const html = enEs(<EnlaceTutoriasVista unread={3} />);
    expect(html).toContain('href="/profesor/tutorias"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("3<span class=\"sr-only\"> mensajes sin leer</span>");
    expect(enEs(<EnlaceTutoriasVista unread={0} />)).not.toContain("sin leer");
  });
});

describe("horario de tutorías (#199)", () => {
  const editor = (props: Partial<Parameters<typeof HorarioEditor>[0]>) =>
    enEs(<HorarioEditor slots={[]} timeZone="Europe/Madrid" feedback={{ kind: "idle" }} onChange={noop} onSave={noop} {...props} />);

  it("el error de la API se muestra tal cual", () => {
    const html = editor({ slots: [{ weekday: 1, start: "16:00", end: "17:00" }], feedback: { kind: "error", message: "Hay tramos que se solapan." } });
    expect(html).toMatch(/role="alert"[^>]*>Hay tramos que se solapan\.</);
  });

  it("sin tramos lo dice, y dice la zona horaria del servidor", () => {
    const html = editor({});
    expect(html).toContain("Todavía no hay ningún tramo, así que nadie puede escribirte.");
    expect(html).toContain("Hora del servidor (Europe/Madrid)");
  });

  it("si no carga, lo dice", () => {
    expect(editor({ slots: null, loadFailed: true })).toContain("No se ha podido cargar el horario.");
  });

  it("los siete días, cada uno con sus tramos o «Sin tramos» (#330)", () => {
    const html = editor({ slots: [{ weekday: 3, start: "16:00", end: "17:00" }] });
    for (const dia of ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]) expect(html).toContain(dia);
    expect(html.match(/Sin tramos/g)).toHaveLength(6);
    expect(html).toContain('value="16:00"');
    expect(html).toContain(" el miércoles");
  });

  it("dos tramos que se solapan lo dicen al lado, y no se puede guardar hasta arreglarlo (#330)", () => {
    const html = editor({
      slots: [
        { weekday: 1, start: "16:00", end: "17:00" },
        { weekday: 1, start: "16:30", end: "18:00" },
      ],
    });
    expect(html.match(/Este tramo se solapa con otro del mismo día\./g)).toHaveLength(2);
    expect(html).toContain("Corrige los tramos marcados en rojo para poder guardar el horario.");
    expect(html).toContain('aria-invalid="true"');
    // Seguidos (uno acaba cuando empieza el otro) no se solapan; al revés, el tramo lo dice.
    expect(slotProblems([{ weekday: 1, start: "16:00", end: "17:00" }, { weekday: 1, start: "17:00", end: "18:00" }]).solape.size).toBe(0);
    expect(slotProblems([{ weekday: 2, start: "18:00", end: "17:00" }]).orden).toEqual(new Set([0]));
    expect(slotProblems([{ weekday: 1, start: "16:00", end: "17:00" }, { weekday: 2, start: "16:00", end: "17:00" }]).solape.size).toBe(0);
  });

  it("un tramo nuevo va detrás del último de ese día, de una hora; si no hay, de 16:00 a 17:00", () => {
    expect(nextSlotOn([], 3)).toEqual({ weekday: 3, start: "16:00", end: "17:00" });
    expect(nextSlotOn([{ weekday: 3, start: "16:00", end: "17:00" }, { weekday: 1, start: "10:00", end: "11:00" }], 3)).toEqual({
      weekday: 3,
      start: "17:00",
      end: "18:00",
    });
    expect(nextSlotOn([{ weekday: 5, start: "22:00", end: "23:30" }], 5)).toEqual({ weekday: 5, start: "23:30", end: "23:59" });
  });

  it("apiError: el texto de la API, o el de reserva si no hay", async () => {
    expect(await apiError(Response.json({ error: "Hay tramos que se solapan." }, { status: 400 }), "x")).toBe("Hay tramos que se solapan.");
    expect(await apiError(new Response("<html>502</html>", { status: 502 }), "No se ha podido guardar.")).toBe("No se ha podido guardar.");
  });
});

describe("familia en la ficha del alumno (#199)", () => {
  const vista = (props: Partial<Parameters<typeof FamiliaVista>[0]>) =>
    enEs(
      <FamiliaVista
        entry={undefined}
        loading={false}
        generated={null}
        confirming={false}
        busy={false}
        error={null}
        onGenerate={noop}
        onAskRevoke={noop}
        onCancelRevoke={noop}
        onRevoke={noop}
        onPrint={noop}
        {...props}
      />,
    );

  it("sin enlace, o con uno activo y desde cuándo", () => {
    expect(vista({})).toContain("Sin enlace");
    expect(vista({})).toContain("Generar enlace para la familia");
    const active = vista({ entry: { id: "x", name: "Lucía", hasActiveCode: true, createdAt: "2026-11-28T09:42:00.000Z" } });
    expect(active).toContain("Tiene un enlace activo desde");
    expect(active).toContain("Revocar");
    expect(familyStatus({ hasActiveCode: false, createdAt: null })).toBe("Sin enlace");
  });

  it("recién generado: el código, la dirección, el QR y el aviso de que solo se ve ahora", () => {
    const html = vista({ generated: { code: "ABCDE23456", url: "http://192.168.1.20:3000/familia/entrar?codigo=ABCDE23456" } });
    expect(html).toContain("Solo se ve ahora: dáselo a la familia.");
    expect(html).toContain("ABCDE23456");
    expect(html).toContain("http://192.168.1.20:3000/familia/entrar?codigo=ABCDE23456");
    expect(html).toContain("<svg");
    expect(html).toContain("Imprimir la hoja para la familia");
  });

  it("revocar pide confirmación, y los errores de la API se muestran", () => {
    expect(vista({ confirming: true, entry: { id: "x", name: "L", hasActiveCode: true, createdAt: null } })).toContain("Sí, revocar");
    expect(vista({ error: "Ese alumno no existe." })).toMatch(/role="alert"[^>]*>Ese alumno no existe\.</);
  });

  it("la hoja para imprimir escapa el nombre", () => {
    const html = familySheetHtml({ name: '<img src=x onerror="alert(1)">', code: "ABCDE23456", url: "http://x/familia/entrar?codigo=ABCDE23456", qr: "<svg></svg>" });
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(html).not.toContain("<img");
    expect(html).toContain("ABCDE23456");
  });

  it("el código nunca se guarda en el navegador: ni localStorage ni la URL del panel", () => {
    const source = readFileSync(path.join(process.cwd(), "components/profesor/FamiliaAlumno.tsx"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "") // the comments may say what it never does
      .replace(/^\s*\/\/.*$/gm, "");
    for (const forbidden of ["localStorage", "sessionStorage", "history.", "router.", "searchParams", "location.hash", "location.search"]) {
      expect(source, forbidden).not.toContain(forbidden);
    }
  });
});
