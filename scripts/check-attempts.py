"""Comprueba lib/seed/attempts.json contra los ejercicios de lib/exercises/data.

Uso: python3 scripts/check-attempts.py
Cada intento tiene que ser de verdad un fallo: en fix y parsons se ejecuta la
respuesta con python3 y su salida no puede coincidir con expectedOutput; en
predict, la predicción no puede coincidir. En parsons, la respuesta solo puede
reordenar y sangrar las líneas del ejercicio. Sale con código 1 si algo falla.
"""

import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "lib" / "exercises" / "data"
ATTEMPTS = ROOT / "lib" / "seed" / "attempts.json"
MIN_PER_CATEGORY = 5

errors: list[str] = []
exercises = {
    p.stem: json.loads(p.read_text(encoding="utf-8")) for p in DATA.glob("*.json") if p.name != "errores.json"
}
categories = {e["id"] for e in json.loads((DATA / "errores.json").read_text(encoding="utf-8"))}
attempts = json.loads(ATTEMPTS.read_text(encoding="utf-8"))


def run(src: str) -> str:
    # -X utf8: the «¡» of «¡Despegue!» stays intact on Windows too (#162); -I ignores PYTHONIOENCODING.
    r = subprocess.run([sys.executable, "-I", "-X", "utf8", "-c", src], capture_output=True, text=True, encoding="utf-8", timeout=5)
    return (r.stdout + r.stderr).replace("\r\n", "\n")


def lines(code: str) -> Counter[str]:
    return Counter(line.strip() for line in code.splitlines() if line.strip())


for i, at in enumerate(attempts):
    tag = f"intento {i} ({at.get('exerciseId')})"
    if set(at) != {"exerciseId", "answer", "studentMessage", "expectedCategory"}:
        errors.append(f"{tag}: claves {sorted(at)}")
        continue
    ex = exercises.get(at["exerciseId"])
    if ex is None:
        errors.append(f"{tag}: el ejercicio no existe")
        continue
    if at["expectedCategory"] not in categories:
        errors.append(f"{tag}: categoría desconocida {at['expectedCategory']}")
    if not isinstance(at["studentMessage"], str) or not at["answer"].strip():
        errors.append(f"{tag}: answer vacío o studentMessage no es texto")
    if ex["type"] == "predict":
        output = at["answer"]
    else:
        if ex["type"] == "parsons" and lines(at["answer"]) != lines(ex["code"]):
            errors.append(f"{tag}: en parsons solo se pueden reordenar las líneas del ejercicio")
        output = run(at["answer"])
    if output.rstrip() == ex["expectedOutput"].rstrip():
        errors.append(f"{tag}: no es un fallo, da la salida esperada")

count = Counter(at.get("expectedCategory") for at in attempts)
for cat in sorted(categories):
    if count[cat] < MIN_PER_CATEGORY:
        errors.append(f"{cat}: {count[cat]} intentos, hacen falta al menos {MIN_PER_CATEGORY}")

if errors:
    print("\n".join(f"✘ {e}" for e in errors))
    sys.exit(1)
print(f"✔ {len(attempts)} intentos erróneos correctos: " + ", ".join(f"{c} {count[c]}" for c in sorted(categories)))
