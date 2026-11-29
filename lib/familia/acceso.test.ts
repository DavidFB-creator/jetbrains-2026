import { describe, expect, it } from "vitest";
import {
  FAMILY_CODE_ALPHABET,
  FAMILY_SESSION_MS,
  familyToken,
  familyTokenMatches,
  generateFamilyCode,
  hashFamilyCode,
  matchStudentByName,
  normalizeFamilyCode,
  parseFamilyToken,
} from "./acceso";

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const BRUNO = "11111111-2222-4333-8444-555555555555";

describe("código de familia (#198)", () => {
  it("10 caracteres de un alfabeto sin 0/O, 1/I ni L, y cada vez uno distinto", () => {
    expect(FAMILY_CODE_ALPHABET).not.toMatch(/[01OIL]/);
    const codes = Array.from({ length: 200 }, generateFamilyCode);
    for (const code of codes) expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("acepta el código en minúsculas, con espacios o guiones; si no puede ser un código, null", () => {
    expect(normalizeFamilyCode(" abcde-fghjk ")).toBe("ABCDEFGHJK");
    expect(normalizeFamilyCode("ABCDE FGHJK")).toBe("ABCDEFGHJK");
    expect(normalizeFamilyCode("ABCDEFGHJ")).toBeNull(); // 9
    expect(normalizeFamilyCode("ABCDEFGHJ0")).toBeNull(); // 0 is not in the alphabet
    expect(normalizeFamilyCode("ABCDEFGHJI")).toBeNull();
  });

  it("solo se guarda el hash: no contiene el código y es siempre el mismo para el mismo código", () => {
    const code = generateFamilyCode();
    expect(hashFamilyCode(code)).not.toContain(code);
    expect(hashFamilyCode(code)).toBe(hashFamilyCode(code));
    expect(hashFamilyCode(code)).not.toBe(hashFamilyCode(generateFamilyCode()));
  });
});

describe("cookie familia (#198)", () => {
  const now = Date.UTC(2026, 10, 28, 12);
  const access = { id: 3, studentId: ANA, codeHash: hashFamilyCode("ABCDEFGHJK"), revokedAt: null };

  it("lleva el alumno dentro, dura 30 días y la firma solo vale para su fila", () => {
    const parsed = parseFamilyToken(familyToken(access, now), now);
    expect(parsed).toMatchObject({ accessId: 3, studentId: ANA, expires: now + FAMILY_SESSION_MS });
    expect(familyTokenMatches(parsed!, access)).toBe(true);
    expect(parseFamilyToken(familyToken(access, now), now + FAMILY_SESSION_MS)).toBeNull(); // caducada
  });

  it("cambiar el alumno de la cookie la invalida: no se puede pasar a ver a otro", () => {
    const [id, , expires, signature] = familyToken(access, now).split(".");
    const forged = parseFamilyToken([id, BRUNO, expires, signature].join("."), now)!;
    expect(familyTokenMatches(forged, { ...access, studentId: BRUNO })).toBe(false);
    expect(familyTokenMatches(forged, access)).toBe(false);
  });

  it("con el código revocado, o con otro código del mismo alumno, la cookie ya no vale", () => {
    const parsed = parseFamilyToken(familyToken(access, now), now)!;
    expect(familyTokenMatches(parsed, { ...access, revokedAt: new Date(now) })).toBe(false);
    expect(familyTokenMatches(parsed, { ...access, codeHash: hashFamilyCode("ZZZZZZZZZZ") })).toBe(false);
  });

  it("lo que no tiene forma de cookie ni se mira", () => {
    for (const bad of [undefined, "", "a.b.c", `x.${ANA}.${now + 1000}.${"a".repeat(43)}`, `3.no-uuid.${now + 1000}.${"a".repeat(43)}`]) {
      expect(parseFamilyToken(bad, now)).toBeNull();
    }
  });
});

describe("entrar por nombre en MODO_DEMO (#285)", () => {
  const clase = [
    { id: "1", name: "Hugo Medina" },
    { id: "2", name: "Óscar Vega" },
    { id: "3", name: "Marta Soler" },
    { id: "4", name: "Marta Solé Ruiz" },
    { id: "5", name: "Ana" },
    { id: "6", name: "Ana Belén Ríos" },
  ];
  const id = (input: string) => {
    const m = matchStudentByName(input, clase);
    return m.kind === "one" ? m.student.id : m.kind;
  };

  it("el nombre de pila basta si solo hay uno, sin tildes ni mayúsculas y con espacios de más", () => {
    expect(id("Hugo")).toBe("1");
    expect(id("  oscar ")).toBe("2");
    expect(id("hugo   medina")).toBe("1");
  });

  it("si el nombre de pila es de varios, hay que escribirlo entero; el nombre exacto gana", () => {
    expect(id("Marta")).toBe("many");
    expect(id("marta soler")).toBe("3");
    expect(id("Ana")).toBe("5");
  });

  it("lo que no es el principio de un nombre, o está vacío, no vale", () => {
    expect(id("Hug")).toBe("none");
    expect(id("Medina")).toBe("none");
    expect(id("")).toBe("none");
  });
});
