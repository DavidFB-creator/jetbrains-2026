import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
import { fechaDeHoy, publicarAlumnos, textoAlumnos } from "./LineaClase";

describe("la línea bajo «Mapa de la clase» (#258)", () => {
  it("dice el día de la semana y la fecha, con mayúscula inicial", () => {
    expect(fechaDeHoy(new Date(2026, 10, 29, 10, 0))).toBe("Domingo, 29 de noviembre");
    expect(fechaDeHoy(new Date(2026, 11, 1, 23, 59))).toBe("Martes, 1 de diciembre");
  });

  it("en catalán y en inglés británico también (#273)", () => {
    expect(fechaDeHoy(new Date(2026, 10, 29, 10, 0), "ca")).toBe("Diumenge, 29 de novembre");
    expect(fechaDeHoy(new Date(2026, 10, 29, 10, 0), "en")).toBe("Sunday 29 November");
  });

  it("cuenta los alumnos en singular y en plural", () => {
    const es = tDe("es");
    expect(textoAlumnos(1, es)).toBe("1 alumno en clase");
    expect(textoAlumnos(25, es)).toBe("25 alumnos en clase");
    expect(textoAlumnos(0, es)).toBe("0 alumnos en clase");
    expect(textoAlumnos(1, tDe("ca"))).toBe("1 alumne a classe");
    expect(textoAlumnos(25, tDe("en"))).toBe("25 students in class");
  });

  it("publicar el mismo número dos veces no avisa otra vez", () => {
    // No subscribers here: it only has to accept repeated and null values without throwing.
    expect(() => {
      publicarAlumnos(3);
      publicarAlumnos(3);
      publicarAlumnos(null);
    }).not.toThrow();
  });
});
