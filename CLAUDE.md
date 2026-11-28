# Radar de clase

Proyecto para el reto JetBrains «No code / Low code» de la HackEPS 2026. El plan completo está en @PLAN.md: léelo antes de cualquier tarea.

## Qué es

Web con dos pantallas para una clase de programación:
- **Alumno:** arregla, predice u ordena código (nunca escribe desde cero) y recibe pistas de un tutor de IA.
- **Profesor:** ve los errores de toda la clase agrupados y elige entre las opciones que le propone la IA.

## Stack

- `client/`: React + Vite + TypeScript + Tailwind.
- `server/`: Node + Express + TypeScript, SQLite y el SDK oficial de OpenAI.
- El código Python del alumno se ejecuta en el navegador con Pyodide.
- Todo en TypeScript con `strict` activado. Nada de JavaScript suelto.

## Reglas pedagógicas (obligatorias en todo el código y en todos los prompts)

1. **El Tutor nunca da la solución ni el código corregido.** Solo preguntas y pistas graduales, de más general a más concreta.
2. **El alumno nunca escribe código desde cero.** Los ejercicios son de arreglar, predecir u ordenar.
3. **La IA no decide por el profesor.** Propone 2 o 3 opciones; el profesor elige o edita.
4. Los diagnósticos usan una lista cerrada de errores típicos (ver PLAN.md, sección 7) y siempre devuelven JSON validado.

## Reglas técnicas

- La clave de OpenAI va en `server/.env` (`OPENAI_API_KEY`), nunca en el repositorio ni en el cliente. Crea `.env.example` sin la clave y asegúrate de que `.env` está en `.gitignore`.
- La clave de OpenAI es **solo para la IA del producto**. No la uses para generar código.
- Todas las llamadas a OpenAI se hacen desde `server/`, nunca desde el navegador.
- Respuestas de la IA que alimentan la interfaz o la base de datos: JSON con esquema, validado antes de usarlo.
- Los textos de la interfaz, en castellano.

## Forma de trabajar

- Trabaja **por fases** (PLAN.md, sección 9). Al acabar cada fase tiene que haber algo que funcione y se pueda enseñar.
- Antes de un cambio grande, explica el plan y espera el visto bueno.
- Commits pequeños y frecuentes: forman parte de la evaluación.
- Mensajes de commit **en inglés y de una sola línea corta** (por ejemplo `Add teacher dashboard`, `Fix hint ladder`). Sin cuerpo largo.
- **Nunca** añadas `Co-Authored-By` ni ninguna atribución a Claude o a la IA en commits ni en PR.
- No añadas funcionalidades fuera del plan sin preguntar.
