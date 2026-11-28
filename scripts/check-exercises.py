"""Comprueba los ejercicios de lib/exercises/data contra el contrato de agents/FLUJO.md.

Uso: python3 scripts/check-exercises.py
Sale con código 1 si algo falla.
"""

import json
import subprocess
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "lib" / "exercises" / "data"
MISCONCEPTIONS = {
    "range_includes_end",
    "range_starts_at_one",
    "off_by_one",
    "indentation_scope",
    "accumulator_reset",
    "assign_vs_compare",
}
TYPES = {"fix", "predict", "parsons"}
KEYS = {"id", "type", "title", "statement", "targetMisconception", "code", "expectedOutput", "hints"}

errors: list[str] = []


def fail(msg: str) -> None:
    errors.append(msg)


def run(src: str) -> str:
    # -X utf8: the «¡» of «¡Despegue!» stays intact on Windows too (#162); -I ignores PYTHONIOENCODING.
    r = subprocess.run([sys.executable, "-I", "-X", "utf8", "-c", src], capture_output=True, text=True, encoding="utf-8", timeout=5)
    return (r.stdout + r.stderr).replace("\r\n", "\n")


def norm(s: str) -> str:
    """Igual que «Comprobar»: ignora los espacios del final."""
    return s.rstrip()


# Errores típicos
errores = json.loads((DATA / "errores.json").read_text(encoding="utf-8"))
ids = [e.get("id") for e in errores]
if set(ids) != MISCONCEPTIONS or len(ids) != len(MISCONCEPTIONS):
    fail(f"errores.json: ids {ids} no coinciden con la lista cerrada")
for e in errores:
    if set(e) != {"id", "name", "description", "example"} or not all(isinstance(v, str) and v for v in e.values()):
        fail(f"errores.json: entrada mal formada {e.get('id')}")

# Ejercicios
exercises = []
for path in sorted(DATA.glob("*.json")):
    if path.name == "errores.json":
        continue
    ex = json.loads(path.read_text(encoding="utf-8"))
    exercises.append(ex)
    name = path.name
    expected_keys = KEYS | ({"solution"} if ex.get("type") == "fix" else set())
    if set(ex) != expected_keys:
        fail(f"{name}: claves {sorted(ex)} ≠ {sorted(expected_keys)}")
        continue
    if ex["id"] + ".json" != name:
        fail(f"{name}: el id no coincide con el nombre del archivo")
    if ex["type"] not in TYPES:
        fail(f"{name}: type desconocido {ex['type']}")
    if ex["targetMisconception"] not in MISCONCEPTIONS:
        fail(f"{name}: targetMisconception desconocido")
    if len(ex["hints"]) != 3 or not all(isinstance(h, str) and h for h in ex["hints"]):
        fail(f"{name}: hacen falta 3 pistas")

    reference = ex["solution"] if ex["type"] == "fix" else ex["code"]
    real = run(reference)
    if norm(real) != norm(ex["expectedOutput"]):
        fail(f"{name}: expectedOutput no es la salida real\n  real: {real!r}\n  json: {ex['expectedOutput']!r}")

    hints = " ".join(ex["hints"])
    if ex["type"] == "fix":
        if norm(run(ex["code"])) == norm(ex["expectedOutput"]):
            fail(f"{name}: el código con bug ya da la salida esperada")
        buggy = {l.strip() for l in ex["code"].splitlines()}
        for line in ex["solution"].splitlines():
            fixed = line.strip()
            if fixed and fixed not in buggy and fixed in hints:
                fail(f"{name}: una pista contiene la línea corregida «{fixed}»")
    if ex["type"] == "predict" and norm(ex["expectedOutput"]).replace("\n", " ") in hints.replace("\n", " "):
        fail(f"{name}: una pista contiene la salida esperada")

if not 6 <= len(exercises) <= 8:
    fail(f"hay {len(exercises)} ejercicios; tienen que ser entre 6 y 8")
if {e.get("type") for e in exercises} != TYPES:
    fail("faltan tipos de ejercicio")
if {e.get("targetMisconception") for e in exercises} != MISCONCEPTIONS:
    fail("no se cubren los 6 errores típicos")

if errors:
    print("\n".join(f"✘ {e}" for e in errors))
    sys.exit(1)
print(f"✔ {len(exercises)} ejercicios y {len(errores)} errores típicos correctos")
