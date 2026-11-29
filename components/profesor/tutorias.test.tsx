import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListaMensajes } from "./BandejaTutorias";
import { EnlaceTutoriasVista } from "./EnlaceTutorias";
import { FamiliaVista } from "./FamiliaAlumno";
import { HorarioEditor } from "./HorarioTutorias";
import { apiError, familySheetHtml, familyStatus, nextSlot, senderLabel, unreadCount, type InboxMessage } from "./tutorias";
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
  ...over,
});
const lista = (messages: InboxMessage[] | null, loadFailed = false) =>
  enEs(
    <ListaMensajes messages={messages} loadFailed={loadFailed} nameOf={(m) => m.studentName} onReply={asyncNoop} onRead={asyncNoop} />,
  );

describe("bandeja de tutorías (#199)", () => {
  it("vacía: lo dice, con Kodee «Relaxing»", () => {
    const html = lista([]);
    expect(html).toContain("No hay mensajes.");
    expect(html).toContain('data-kodee="relajado"');
  });

  it("el mensaje se muestra como texto plano: nada de HTML ni enlaces activos", () => {
    const html = lista([message({ body: '<b>hola</b> <script>alert(1)</script> <a href="https://malo.example">pincha</a> https://malo.example' })]);
    expect(html).toContain("&lt;b&gt;hola&lt;/b&gt;");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toMatch(/<a\s/);
    expect(html).not.toContain('href="https://malo.example"');
  });

  it("dice quién escribe, la hora y si está sin leer; la respuesta del profe también en texto plano", () => {
    const html = lista([message({ from: "familia", readAt: "2026-11-30T15:10:00.000Z", reply: "<i>Sí</i>, el jueves.", repliedAt: "2026-11-30T15:12:00.000Z" })]);
    expect(html).toContain("La familia de Lucía");
    expect(html).toContain("&lt;i&gt;Sí&lt;/i&gt;, el jueves.");
    expect(html).not.toContain("Sin leer");
    expect(html).not.toContain("Marcar como leído");
    expect(lista([message()])).toContain("Marcar como leído");
  });

  it("si no carga, lo dice (y reintenta)", () => {
    expect(lista(null, true)).toContain("No se pueden cargar los mensajes. Reintentando…");
    expect(lista([message()], true)).toContain("Sin conexión: mostrando los últimos mensajes recibidos.");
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
    expect(html).toContain("Todavía no hay ningún tramo: nadie puede escribirte.");
    expect(html).toContain("Hora del servidor (Europe/Madrid)");
  });

  it("si no carga, lo dice", () => {
    expect(editor({ slots: null, loadFailed: true })).toContain("No se ha podido cargar el horario.");
  });

  it("un tramo nuevo va al día siguiente del último, a la misma hora", () => {
    expect(nextSlot([])).toEqual({ weekday: 1, start: "16:00", end: "17:00" });
    expect(nextSlot([{ weekday: 7, start: "10:00", end: "11:00" }])).toEqual({ weekday: 1, start: "10:00", end: "11:00" });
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
    expect(active).toContain("Tiene enlace activo desde");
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
