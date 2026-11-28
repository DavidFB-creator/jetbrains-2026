"""Comprueba lib/seed/attempts-dificiles.json (casos ambiguos y que no son ningún error típico).

Uso: python3 scripts/check-attempts-dificiles.py
Igual que check-attempts.py, ningún intento puede aprobar: en fix y parsons se ejecuta
con python3 y la salida no puede ser expectedOutput; en predict, la predicción tampoco.
En parsons la respuesta solo puede reordenar y sangrar las líneas. Cada intento acepta
uno o dos errores típicos, o solo "other". Sale con código 1 si algo falla.
"""

import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "lib" / "exercises" / "data"
FILE = ROOT / "lib" / "seed" / "attempts-dificiles.json"
KEYS = {"exerciseId", "answer", "studentMessage", "acceptedCategories", "note"}

exercises = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in DATA.glob("*.json") if p.name != "errores.json"}
categories = {e["id"] for e in json.loads((DATA / "errores.json").read_text(encoding="utf-8"))}
attempts = json.loads(FILE.read_text(encoding="utf-8"))
errors: list[str] = []


def run(src: str) -> str:
    # -X utf8: the «¡» of «¡Despegue!» stays intact on Windows too (#162); -I ignores PYTHONIOENCODING.
    r = subprocess.run([sys.executable, "-I", "-X", "utf8", "-c", src], capture_output=True, text=True, encoding="utf-8", timeout=5)
    return (r.stdout + r.stderr).replace("\r\n", "\n")


def lines(code: str) -> Counter[str]:
    return Counter(line.strip() for line in code.splitlines() if line.strip())


for i, at in enumerate(attempts):
    tag = f"intento {i} ({at.get('exerciseId')})"
    if set(at) != KEYS:
        errors.append(f"{tag}: claves {sorted(at)}")
        continue
    ex = exercises.get(at["exerciseId"])
    if ex is None:
        errors.append(f"{tag}: el ejercicio no existe")
        continue
    accepted = at["acceptedCategories"]
    if not (accepted == ["other"] or (1 <= len(accepted) <= 2 and set(accepted) <= categories)):
        errors.append(f"{tag}: acceptedCategories tiene que ser [\"other\"] o 1–2 errores típicos")
    if ex["type"] == "parsons" and lines(at["answer"]) != lines(ex["code"]):
        errors.append(f"{tag}: en parsons solo se pueden reordenar las líneas del ejercicio")
    output = at["answer"] if ex["type"] == "predict" else run(at["answer"])
    if output.rstrip() == ex["expectedOutput"].rstrip():
        errors.append(f"{tag}: no es un fallo, da la salida esperada")

kinds = Counter("other" if a["acceptedCategories"] == ["other"] else "ambiguo" for a in attempts)
if len(attempts) < 10:
    errors.append(f"hay {len(attempts)} intentos difíciles; hacen falta al menos 10")
if kinds["other"] == 0 or kinds["ambiguo"] == 0:
    errors.append("hacen falta casos ambiguos y casos other")

if errors:
    print("\n".join(f"✘ {e}" for e in errors))
    sys.exit(1)
print(f"✔ {len(attempts)} intentos difíciles correctos: {kinds['ambiguo']} ambiguos y {kinds['other']} other, ninguno aprueba")
