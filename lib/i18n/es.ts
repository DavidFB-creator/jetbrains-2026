// Castellano (#265): las mismas claves que ca.ts. Norma de la RAE y la ASALE (DLE, Ortografía de
// 2010: «solo» y los demostrativos sin tilde; ¿ y ¡ siempre). Al alumno, de tú; a las familias, de
// vosotros. Glosario y guía: lib/i18n/README.md.
import type { Diccionario } from "./tipos";

export const es: Diccionario = {
  // ── comun ────────────────────────────────────────────────────────────────────────────────────
  comun: {
    app: "Radar de clase",
    descripcion: "El profesor ve los errores de toda la clase y el alumno aprende sin que le den la solución.",
    volverInicio: "Volver al inicio",
    cargando: "Cargando…",
    idioma: {
      grupo: "Idioma",
    },
    kodee: {
      credito: "Kodee, la mascota de Kotlin, es de JetBrains s.r.o. y tiene licencia",
    },
    chat: {
      placeholder: "Escribe aquí",
      teclas: "Enter envía; Mayús + Enter, salto de línea.",
      enviar: "Enviar",
      enviando: "Enviando…",
    },
  },

  // ── errores ──────────────────────────────────────────────────────────────────────────────────
  errores: {
    faltaProfesor: "Hace falta el código de profesor. Entra en /profesor/entrar.",
    faltaFamilia: "Hace falta el código de la familia. Entra en /familia/entrar.",
    demasiadosIntentos: "Demasiados intentos con un código incorrecto. Espera {segundos} s y vuelve a probar.",
  },

  // ── aviso ────────────────────────────────────────────────────────────────────────────────────
  aviso: {
    noEncontrada: {
      meta: "Página no encontrada",
      titulo: "Esta página no está en el radar",
      texto: "Puede que el enlace esté mal escrito o que la página ya no exista.",
    },
    error: {
      meta: "Algo ha fallado",
      codigo: "Error",
      titulo: "Algo ha fallado al cargar esta pantalla",
      texto: "Puede ser un corte momentáneo. Prueba otra vez; si sigue pasando, vuelve al inicio.",
      reintentar: "Probar otra vez",
    },
  },

  // ── portada ──────────────────────────────────────────────────────────────────────────────────
  portada: {
    clase: "Clase de Python",
    lema: "Practica con programas de verdad. Nunca escribes desde cero: arreglas, predices u ordenas código.",
    tipos: {
      fix: { titulo: "Arregla el bug", texto: "Encuentra el fallo y cambia lo mínimo para que funcione." },
      predict: { titulo: "Predice la salida", texto: "Lee el programa sin ejecutarlo y di qué imprimirá." },
      parsons: { titulo: "Ordena las líneas", texto: "Pon las líneas en orden y con la sangría correcta." },
    },
    tutor: {
      titulo: "Un tutor a tu lado.",
      texto: "Si te atascas, te guía con preguntas y pistas. Nunca te da la solución.",
    },
    quienEres: "¿Quién eres?",
    alumno: {
      titulo: "Soy alumno o alumna",
      texto: "Practica Python con un tutor",
      seguir: "Seguir como {nombre}",
      volver: "Vuelve a tus ejercicios",
      otroNombre: "Entrar con otro nombre",
      mejorSigo: "Mejor sigo como {nombre}",
    },
    profe: {
      titulo: "Soy profe",
      seguir: "Seguir como profe",
      texto: "Mira cómo va la clase",
    },
    familia: {
      titulo: "Soy familia",
      seguir: "Seguir como la familia de {nombre}",
      texto: "Mirad lo que ha aprendido vuestro hijo o hija",
    },
    entrar: {
      etiqueta: "¿Cómo te llamas?",
      ejemplo: "Por ejemplo, Laura",
      boton: "Entrar como alumno",
      entrando: "Entrando…",
      vacio: "Escribe tu nombre para entrar.",
      sinConexion: "No hay conexión con el servidor. Inténtalo otra vez.",
      fallo: "No se ha podido entrar. Inténtalo otra vez.",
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
