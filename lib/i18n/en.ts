// English (#265): the same keys as ca.ts. British English, the one taught in Spanish schools
// (Oxford: colour, behaviour, practise as a verb; dates like «29 November»), with double quotes
// everywhere. Students are «you». Glossary and guide: lib/i18n/README.md.
import type { Diccionario } from "./tipos";

export const en: Diccionario = {
  // ── comun ────────────────────────────────────────────────────────────────────────────────────
  comun: {
    app: "Radar de clase",
    descripcion: "The teacher sees the whole class's mistakes, and students learn without being given the answer.",
    volverInicio: "Back to the home page",
    cargando: "Loading…",
    idioma: {
      grupo: "Language",
    },
    kodee: {
      credito: "Kodee, the Kotlin mascot, belongs to JetBrains s.r.o. and is licensed under",
    },
    chat: {
      placeholder: "Type here",
      teclas: "Enter sends; Shift + Enter starts a new line.",
      enviar: "Send",
      enviando: "Sending…",
    },
  },

  // ── errores ──────────────────────────────────────────────────────────────────────────────────
  errores: {
    faltaProfesor: "The teacher code is needed. Go to /profesor/entrar.",
    faltaFamilia: "The family code is needed. Go to /familia/entrar.",
    demasiadosIntentos: "Too many tries with a wrong code. Wait {segundos} s and try again.",
  },

  // ── aviso ────────────────────────────────────────────────────────────────────────────────────
  aviso: {
    noEncontrada: {
      meta: "Page not found",
      titulo: "This page isn't on the radar",
      texto: "The link may be mistyped, or the page may no longer exist.",
    },
    error: {
      meta: "Something went wrong",
      codigo: "Error",
      titulo: "Something went wrong while loading this screen",
      texto: "It may be a brief glitch. Try again; if it keeps happening, go back to the home page.",
      reintentar: "Try again",
    },
  },

  // ── portada ──────────────────────────────────────────────────────────────────────────────────
  portada: {
    clase: "Python class",
    lema: "Practise with real programs. You never write from scratch: you fix, predict or put code in order.",
    tipos: {
      fix: { titulo: "Fix the bug", texto: "Find the bug and change as little as possible to make it work." },
      predict: { titulo: "Predict the output", texto: "Read the program without running it and say what it will print." },
      parsons: { titulo: "Put the lines in order", texto: "Put the lines in the right order, with the right indentation." },
    },
    tutor: {
      titulo: "A tutor by your side.",
      texto: "If you get stuck, it guides you with questions and hints. It never gives you the answer.",
    },
    quienEres: "Who are you?",
    alumno: {
      titulo: "I'm a student",
      texto: "Practise Python with a tutor",
      seguir: "Carry on as {nombre}",
      volver: "Back to your exercises",
      otroNombre: "Use a different name",
      mejorSigo: "Actually, carry on as {nombre}",
    },
    profe: {
      titulo: "I'm the teacher",
      seguir: "Carry on as the teacher",
      texto: "See how the class is doing",
    },
    familia: {
      titulo: "I'm family",
      seguir: "Carry on as {nombre}'s family",
      texto: "See what your child has learnt",
    },
    entrar: {
      etiqueta: "What's your name?",
      ejemplo: "For example, Laura",
      boton: "Go in as a student",
      entrando: "Going in…",
      vacio: "Type your name to go in.",
      sinConexion: "Can't reach the server. Please try again.",
      fallo: "Couldn't go in. Please try again.",
    },
  },

  // ── alumno (#272, Jan) ───────────────────────────────────────────────────────────────────────
  alumno: {},

  // ── familia (#272, Jan) ──────────────────────────────────────────────────────────────────────
  familia: {},

  // ── profesor (#273, Alvaro) ──────────────────────────────────────────────────────────────────
  profesor: {},

  // ── ejercicios (#273, Alvaro) ────────────────────────────────────────────────────────────────
  ejercicios: {},
};
