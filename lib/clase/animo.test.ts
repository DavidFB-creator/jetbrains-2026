import { describe, expect, it } from "vitest";
import { buildClassMood, MOOD_IDS, projectableMood, type MoodCheckin } from "./animo";

const now = new Date(2026, 10, 30, 12, 0);
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);
const students = [
  { id: "ana", name: "Ana" },
  { id: "bruno", name: "Bruno" },
  { id: "carla", name: "Carla" },
  { id: "dani", name: "Dani" },
];
let nextId = 1;
const checkin = (studentId: string, mood: MoodCheckin["mood"], ago: number, note: string | null = null): MoodCheckin => ({
  id: nextId++,
  studentId,
  mood,
  note,
  createdAt: minutesAgo(ago),
});

describe("buildClassMood", () => {
  it("cuenta personas (su última respuesta de las 2 últimas horas) y siempre trae las 6 opciones", () => {
    const mood = buildClassMood({
      students,
      now,
      checkins: [
        checkin("ana", "genial", 90),
        checkin("ana", "perdido", 10, "No entiendo el range"), // the latest one counts
        checkin("bruno", "bien", 5),
        checkin("carla", "cansado", 130), // more than 2 hours ago
        checkin("fantasma", "bien", 5), // not a student of the class
      ],
    });
    expect(Object.keys(mood.resumen)).toEqual([...MOOD_IDS]);
    expect(mood.resumen).toEqual({ genial: 0, bien: 1, normal: 0, perdido: 1, frustrado: 0, cansado: 0 });
    expect(mood.alumnos).toEqual([
      { id: "ana", name: "Ana", mood: "perdido", note: "No entiendo el range", createdAt: minutesAgo(10) },
      { id: "bruno", name: "Bruno", mood: "bien", note: null, createdAt: minutesAgo(5) },
    ]);
  });

  it("primero «Perdido» y «Frustrado» (a quién acercarse), y luego por nombre", () => {
    const mood = buildClassMood({
      students,
      now,
      checkins: [checkin("ana", "genial", 1), checkin("bruno", "frustrado", 1), checkin("carla", "perdido", 1), checkin("dani", "frustrado", 1)],
    });
    expect(mood.alumnos.map((a) => a.name)).toEqual(["Carla", "Bruno", "Dani", "Ana"]);
  });

  it("sin respuestas, todo a 0 y nadie en la lista", () => {
    const mood = buildClassMood({ students, now, checkins: [] });
    expect(Object.values(mood.resumen).every((n) => n === 0)).toBe(true);
    expect(mood.alumnos).toEqual([]);
  });
});

describe("projectableMood", () => {
  it("en modo proyector, solo el resumen: ni nombres, ni frases, ni quién ha dicho qué", () => {
    const mood = buildClassMood({ students, now, checkins: [checkin("ana", "perdido", 3, "Me he liado con el bucle")] });
    const projected = projectableMood(mood);
    expect(Object.keys(projected)).toEqual(["resumen"]);
    const text = JSON.stringify(projected);
    for (const leak of ["Ana", "ana", "bucle", "note"]) expect(text).not.toContain(leak);
    expect(projected.resumen.perdido).toBe(1);
  });
});
