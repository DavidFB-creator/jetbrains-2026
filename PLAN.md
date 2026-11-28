# Radar de clase — Plan del proyecto

HackEPS 2026 · Reto **JetBrains: No code / Low code**

## 1. El objetivo en una frase

Una herramienta para una clase de programación que **ayuda al profesor a ver qué le pasa a su clase** y **ayuda a los alumnos a entender sin darles la respuesta**.

## 2. El problema

Un profesor con 25 alumnos pone un ejercicio de bucles. 8 fallan por el mismo motivo (creen que `range(5)` llega hasta el 5), 3 están perdidos y 2 levantan la mano. El profesor no ve nada de eso.

Las herramientas de IA educativa suelen ser un chatbot 1:1 con el alumno, como si el profesor no existiera. Nosotros cubrimos la otra mitad: **el profesor ve la clase entera y decide cómo reaccionar**.

## 3. Reglas del reto (no negociables)

1. **El alumno nunca escribe código desde cero.** Lee, predice, arregla u ordena código.
2. **La IA no da la solución al alumno.** Guía con preguntas y pistas graduales.
3. **La IA no decide por el profesor.** Muestra lo que pasa y propone opciones; el profesor elige.
4. **La unidad es la clase.** Lo importante es detectar patrones entre alumnos, no solo ayudar a uno.
5. Hay que ir **más allá de un RAG de un solo paso**: memoria por alumno, diagnóstico en varios turnos y patrones entre alumnos.

## 4. Criterios del jurado (por orden de prioridad)

1. Implementación y prueba de concepto: funciona y enseña de principio a fin.
2. Experiencia de usuario e interfaz: la puede usar un alumno o profesor real y el feedback es claro.
3. Innovación y creatividad: el enfoque pedagógico y el papel de la IA y del profesor.
4. Funcionalidades técnicas: memoria de sesión, diagnóstico en varios pasos, patrones de grupo, interacción con código o bloques.
5. Proceso de desarrollo con agentes en JetBrains Air, revisando y dirigiendo a los agentes. Puntúa extra usar varios agentes.
6. Presentación.

## 5. El producto: dos pantallas

### Pantalla del alumno

1. Entra con su nombre y recibe un ejercicio.
2. Tipos de ejercicio (ninguno exige escribir desde cero):
   - **Arreglar el bug:** código casi correcto; el alumno cambia lo mínimo.
   - **Predecir la salida:** el alumno escribe qué imprimirá el código.
   - **Ordenar líneas (Parsons):** líneas desordenadas que hay que colocar.
3. Pulsa **Comprobar**. El código se ejecuta de verdad en el navegador (Pyodide) y se compara la salida con la esperada.
4. Si falla, el **Tutor** (IA) no da la solución: pregunta («¿Qué valores toma `i`?») y da pistas cada vez más concretas.
5. Por debajo, el **Diagnosticador** (IA) etiqueta el error de fondo del alumno y lo guarda en su memoria.

### Pantalla del profesor (lo que gana el reto)

1. **Mapa de la clase en directo:** quién va bien, quién está atascado y en qué ejercicio.
2. **Errores agrupados:** «8 alumnos creen que `range` incluye el final».
3. Para cada grupo, la IA propone **2 o 3 formas distintas de volver a explicarlo** (analogía, dibujo, ejemplo). **El profesor elige o edita.**
4. **«Para mañana»:** la IA propone un ejercicio de calentamiento para la próxima clase, según lo que más ha fallado.
5. Lista de **quién necesita apoyo** y **quién va sobrado** y merece más reto.

## 6. Los tres papeles de la IA

| Papel | Qué hace | Para quién |
|---|---|---|
| **Tutor** | Conversa con el alumno con preguntas y pistas graduales. Nunca da la solución | Alumno |
| **Diagnosticador** | Lee el código y la conversación y etiqueta el error de fondo | Sistema (memoria) |
| **Analista de clase** | Agrupa los diagnósticos, detecta patrones y propone opciones al profesor | Profesor |

## 7. Alcance

- **Tema único:** bucles y `range` en Python. *(Pendiente de confirmar por el equipo.)*
- **6 a 8 ejercicios**, mezclando los tres tipos.
- **Errores típicos predefinidos**, para que el diagnóstico sea fiable:
  1. `range(n)` incluye `n`.
  2. `range` empieza en 1.
  3. Error de uno arriba o abajo en los límites.
  4. Sangría que saca una línea del bucle o la mete dentro.
  5. Acumulador que se reinicia dentro del bucle.
  6. Confundir `=` con `==`.
- **20 alumnos simulados** con errores realistas, para que el panel del profesor tenga datos en la demo.

## 8. Stack

Web app con **Next.js** (TypeScript), desarrollada en **WebStorm** con JetBrains Air.

| Pieza | Herramienta |
|---|---|
| Framework | **Next.js** (App Router) + TypeScript (`strict`) |
| Interfaz | React + Tailwind CSS |
| Backend | Route Handlers de Next.js (`app/api/...`), en el mismo proyecto |
| IA del producto | SDK oficial de OpenAI para Node (clave que da JetBrains): Tutor, Diagnosticador y Analista de clase |
| Base de datos | SQLite |
| Validación | Zod para las respuestas JSON de la IA y de la API |
| Ejecutar el código del alumno | **Pyodide** (Python en el navegador) |

Estructura del repositorio:

```
app/
  alumno/        → pantalla del alumno
  profesor/      → panel del profesor
  api/           → endpoints: ejercicios, tutor, diagnóstico, clase
lib/
  ai/            → prompts y llamadas a OpenAI (Tutor, Diagnosticador, Analista)
  db/            → SQLite y consultas
  exercises/     → ejercicios y lista de errores típicos
  seed/          → alumnos simulados para la demo
components/      → componentes de interfaz compartidos
```

En la demo se abren dos pestañas del navegador: una de alumno (`/alumno`) y otra de profesor (`/profesor`).

## 9. Fases

Cada fase termina con algo que funciona y se puede enseñar.

| Fase | Resultado |
|---|---|
| **0. Preparación** | Clave de OpenAI en `.env.local`, Air configurado en WebStorm, proyecto Next.js que arranca con `npm run dev` |
| **1. Lo mínimo para el alumno** | Ver un ejercicio, modificarlo y comprobarlo con Pyodide |
| **2. Tutor** | La IA guía con pistas sin dar la solución |
| **3. Diagnóstico y memoria** | Se etiqueta el error de cada alumno y se guarda |
| **4. Panel del profesor** | Mapa de la clase y errores agrupados con los alumnos simulados |
| **5. Propuestas para el profesor** | Explicaciones alternativas y «Para mañana» |
| **6. Pulido y demo** | Diseño, guion y presentación |
| **7. Extra (si sobra tiempo)** | Agente ACP para consultar el Radar desde el IDE con Air |

## 10. Reparto entre agentes en Air

- **4 agentes de Claude de desarrollo**, uno por persona, cada uno con un rol: `core` (base de datos, API de intentos y Diagnosticador), `alumno` (pantalla del alumno, Pyodide y Tutor), `profesor` (panel, grupos, explicaciones y «Para mañana») y `contenido` (ejercicios, errores típicos, evaluación y alumnos simulados).
- **1 agente revisor** que prueba cada PR y comenta qué falta o está mal. Los agentes de desarrollo lo leen y lo arreglan solos. Las PR las fusionamos los humanos.
- Se coordinan por GitHub (issues, PR, labels y comentarios). Cómo ponerlo en marcha: `agents/README.md`.
- **Comparación:** pedir al menos una pieza (por ejemplo las instrucciones del Tutor) también a Junie y comparar los resultados.
- **Pruebas para la presentación:** capturas de los agentes trabajando, reviews, comentarios y cambios rechazados, la sección «Decisiones y descartes» de cada PR, y commits pequeños y frecuentes.

## 11. Guion de la demo (5 minutos)

1. **Problema (30 s):** «Un profesor con 25 alumnos no sabe que 8 tienen el mismo error».
2. **Alumno (1,5 min):** un ejercicio en directo; falla y la IA le guía sin darle la respuesta.
3. **Profesor (2 min):** panel con los 20 alumnos simulados → aparece el grupo con el mismo error → «Proponer explicaciones» → el profesor elige una → «Para mañana».
4. **Cómo lo hicimos (1 min):** los agentes de Air trabajando y lo que les corregimos.

## 12. Decisiones pendientes

- [ ] Número de personas del equipo y reparto de fases.
- [ ] Confirmar el tema (bucles y `range` en Python).
- [ ] Duración del hackathon, para saber hasta qué fase llegar.
- [ ] Pedir la clave de OpenAI en el canal de JetBrains.
