// Català (#265), el diccionari de referència: es.ts i en.ts han de tenir exactament les mateixes
// claus (ho comprova claves.test.ts). Normativa de l'IEC (DIEC2, GIEC, ortografia del 2016) i
// termes del TERMCAT. Glossari i guia: lib/i18n/README.md.
//
// Cada zona té el seu bloc: cadascú afegeix claus només al de la seva zona, i així no xoquem.

export const ca = {
  // ── comun: el que comparteixen totes les pantalles ───────────────────────────────────────────
  comun: {
    app: "Radar de clase",
    descripcion: "El docent veu els errors de tota la classe i l'alumne aprèn sense que li donin la solució.",
    volverInicio: "Torna a l'inici",
    cargando: "S'està carregant…",
    idioma: {
      grupo: "Idioma",
    },
    kodee: {
      credito: "Kodee, la mascota de Kotlin, és de JetBrains s.r.o. i té llicència",
    },
    chat: {
      placeholder: "Escriu aquí",
      teclas: "Retorn envia; Majúscules + Retorn fa un salt de línia.",
      enviar: "Envia",
      enviando: "S'està enviant…",
    },
  },

  // ── errores: els missatges d'error de l'API que comparteixen totes les rutes ────────────────
  errores: {
    faltaProfesor: "Cal el codi del docent. Entra a /profesor/entrar.",
    faltaFamilia: "Cal el codi de la família. Entra a /familia/entrar.",
    demasiadosIntentos: "Massa intents amb un codi incorrecte. Espera {segundos} s i torna-ho a provar.",
  },

  // ── aviso: les pàgines que només diuen que alguna cosa no ha anat bé ───────────────────────
  aviso: {
    noEncontrada: {
      meta: "Pàgina no trobada",
      titulo: "Aquesta pàgina no és al radar",
      texto: "Potser l'enllaç està mal escrit o la pàgina ja no existeix.",
    },
    error: {
      meta: "Alguna cosa ha fallat",
      codigo: "Error",
      titulo: "Alguna cosa ha fallat en carregar aquesta pantalla",
      texto: "Pot ser un tall momentani. Torna-ho a provar; si continua passant, torna a l'inici.",
      reintentar: "Torna-ho a provar",
    },
  },

  // ── portada ──────────────────────────────────────────────────────────────────────────────────
  portada: {
    clase: "Classe de Python",
    lema: "Practica amb programes de veritat. Mai no escrius des de zero: arregles, predius o ordenes codi.",
    tipos: {
      fix: { titulo: "Arregla l'error", texto: "Troba l'error i canvia el mínim perquè funcioni." },
      predict: { titulo: "Prediu la sortida", texto: "Llegeix el programa sense executar-lo i digues què mostrarà." },
      parsons: { titulo: "Ordena les línies", texto: "Posa les línies en ordre i amb el sagnat correcte." },
    },
    tutor: {
      titulo: "Un tutor al teu costat.",
      texto: "Si t'encalles, et guia amb preguntes i pistes. Mai no et dona la solució.",
    },
    quienEres: "Qui ets?",
    alumno: {
      titulo: "Sóc alumne o alumna",
      texto: "Practica Python amb un tutor",
      seguir: "Continua com a {nombre}",
      volver: "Torna als teus exercicis",
      otroNombre: "Entra amb un altre nom",
      mejorSigo: "Millor continuo com a {nombre}",
    },
    profe: {
      titulo: "Sóc docent",
      seguir: "Continua com a docent",
      texto: "Mira com va la classe",
    },
    familia: {
      titulo: "Sóc de la família",
      seguir: "Continua com a família de {nombre}",
      texto: "Mireu què ha après el vostre fill o filla",
    },
    entrar: {
      etiqueta: "Com et dius?",
      ejemplo: "Per exemple, Laura",
      boton: "Entra com a alumne",
      entrando: "S'està entrant…",
      vacio: "Escriu el teu nom per entrar.",
      sinConexion: "No hi ha connexió amb el servidor. Torna-ho a provar.",
      fallo: "No s'ha pogut entrar. Torna-ho a provar.",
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
} as const;
