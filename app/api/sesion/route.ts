import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import { matchStudentByName } from "@/lib/familia/acceso";
import { classStudents } from "@/lib/familia/servidor";
import { STUDENT_COOKIE } from "@/lib/session";
import { sesionBodySchema } from "./validacion";

const THIRTY_DAYS_IN_SECONDS = 60 * 60 * 24 * 30;

/**
 * A closed class (CLASE_CERRADA=1, the demo): nobody is created from the home page. The name
 * picks one of the class's students (the simulated one), the same matching as the families'
 * (#285): first name if it is unique, otherwise the full name.
 */
const claseCerrada = () => process.env.CLASE_CERRADA?.trim() === "1";

/** Creates a student and identifies them with the `studentId` cookie (there is no login). */
export async function POST(request: Request) {
  // The errors in the language of the `idioma` cookie (#265, #272).
  const t = tDe(idiomaDeCookies(request.headers.get("cookie")));
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: t("alumno.api.peticionInvalida") }, { status: 400 });
  }

  const parsed = sesionBodySchema(t).safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? t("alumno.api.peticionInvalida");
    return NextResponse.json({ error: message }, { status: 400 });
  }

  let student: { id: string };
  if (claseCerrada()) {
    const match = matchStudentByName(parsed.data.name, await classStudents());
    if (match.kind === "many") return NextResponse.json({ error: t("alumno.api.nombreRepetido") }, { status: 409 });
    if (match.kind !== "one") return NextResponse.json({ error: t("alumno.api.nombreNoExiste") }, { status: 404 });
    student = { id: match.student.id };
  } else {
    [student] = await db
      .insert(schema.students)
      .values({ name: parsed.data.name })
      .returning({ id: schema.students.id });
  }

  const response = NextResponse.json({ studentId: student.id });
  response.cookies.set(STUDENT_COOKIE, student.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: THIRTY_DAYS_IN_SECONDS,
  });
  return response;
}
