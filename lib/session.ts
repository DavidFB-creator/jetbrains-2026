import "server-only";
import { cookies } from "next/headers";

/** There is no login: the student is identified by this cookie (set by POST /api/sesion). */
export const STUDENT_COOKIE = "studentId";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The current student's id from the `studentId` cookie, or `null` if it is missing or malformed. */
export async function getStudentId(): Promise<string | null> {
  const value = (await cookies()).get(STUDENT_COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}
