/* =====================================================================
   CONTENIDO DEL JUEGO  ·  Búsqueda del tesoro (Rítmica · Club Ciudad)
   ---------------------------------------------------------------------
   Este es el único archivo que hay que editar para cambiar el juego.
   Todo lo marcado con [EJEMPLO] es de relleno: reemplazarlo por datos
   reales del club (entrenadoras, viajes, galas, torneos, fotos).

   REGLA IMPORTANTE: tiene que haber la misma cantidad de `etapas`
   que de `lugares` (cada etapa termina en un QR escondido en un lugar).
   ===================================================================== */
window.JUEGO = {
  titulo: "Búsqueda del tesoro",
  subtitulo: "Rítmica · Club Ciudad",

  /* Los equipos salen del juego mezclador (imitar un animal sin hablar).
     Cada animal tiene su color; los QR de cada equipo son de ese color. */
  equipos: [
    { id: "rojo",     nombre: "Rojo",     animal: "🦊", animalNombre: "Zorro",    sugerido: "Los Zorros",  color: "#e63946", ink: "#ffffff" },
    { id: "azul",     nombre: "Azul",     animal: "🐘", animalNombre: "Elefante", sugerido: "Los Elefantes", color: "#1d6fe0", ink: "#ffffff" },
    { id: "verde",    nombre: "Verde",    animal: "🐸", animalNombre: "Rana",     sugerido: "Las Ranas",   color: "#1f9d55", ink: "#ffffff" },
    { id: "amarillo", nombre: "Amarillo", animal: "🦁", animalNombre: "León",     sugerido: "Los Leones",  color: "#f5b700", ink: "#2b1d3a" }
  ],

  /* Puntaje */
  puntos: {
    primerIntento: 10,   // respuesta correcta al primer intento
    segundoIntento: 5,   // respuesta correcta al segundo intento
    foto: 10,            // foto sacada
    reto: 10             // reto físico cumplido (primer intento); segundo intento = segundoIntento
  },
  /* Bonus por tiempo: se suma al final. Si tardan `minutosParaCero` o más, el bonus es 0. */
  bonusTiempo: { max: 50, minutosParaCero: 60 },

  /* Lugares del club donde se esconden los QR (en cada lugar va un QR de cada color).
     `pista` es lo que ve el equipo en la app para saber adónde ir. */
  lugares: [
    { id: "L1", nombre: "Entrada / recepción",  pista: "Ahí donde todas pasan primero antes de empezar el día. ¡Buscá cerca de la puerta!" },
    { id: "L2", nombre: "Gimnasio principal",   pista: "Es el lugar donde brillan los aparatos y se escuchan las músicas. Fijate cerca de los espejos." },
    { id: "L3", nombre: "Vestuarios",           pista: "Acá se cambian las mallas antes de salir a competir. Buscá donde cuelgan los bolsos." },
    { id: "L4", nombre: "Patio",                pista: "Se respira aire libre y a veces se hace entrada en calor. Miren cerca de los bancos." },
    { id: "L5", nombre: "Pared de trofeos",     pista: "Donde brillan las copas y medallas de todas las gimnastas. ¡Busquen entre los premios!" },
    { id: "L6", nombre: "Buffet / cantina",     pista: "Después del esfuerzo, acá se recupera energía. Miren por el mostrador." },
    { id: "L7", nombre: "Escaleras",            pista: "Se suben y se bajan, y a veces se cuentan los escalones. Miren con atención en los costados." },
    { id: "L8", nombre: "Punto de encuentro",   pista: "El último QR está donde empezó todo el juego, con la profe esperándolas. ¡Corran!" }
  ],

  /* Etapas: se resuelven en este orden. Tipos:
       opcion → pregunta de opción múltiple      { texto, opciones:[...], correcta:<índice desde 0> }
       texto  → respuesta escrita                { texto, respuestas:["cinta","la cinta"] }
       foto   → tienen que sacar una foto        { texto }
       reto   → desafío físico                   { texto, segundos? }  (con `segundos` aparece un cronómetro)
     Opcional en todas: categoria (texto corto), imagen ("fotos/gala2024.jpg"), ejemplo:true (muestra la etiqueta EJEMPLO). */
  etapas: [
    { tipo: "opcion", categoria: "🎀 Gimnasia",
      texto: "¿Cuántos aparatos distintos hay en la gimnasia rítmica?",
      opciones: ["3", "4", "5", "6"], correcta: 2 },

    { tipo: "foto", categoria: "📸 Foto del año",
      texto: "¡Foto de equipo! Hagan todas juntas una figura con los brazos (como una flor o una ola) y sáquense una foto." },

    { tipo: "opcion", categoria: "👩‍🏫 Las profes", ejemplo: true,
      texto: "[EJEMPLO] ¿Cuál de las profes siempre llega con mate? (Reemplazar por una pregunta real del club)",
      opciones: ["Profe 1", "Profe 2", "Profe 3", "Todas"], correcta: 3 },

    { tipo: "reto", categoria: "⏱️ Reto",
      texto: "Todas juntas, en equilibrio sobre una pierna. ¡Que no se baje nadie hasta que termine el tiempo!",
      segundos: 10 },

    { tipo: "opcion", categoria: "✈️ Viajes", ejemplo: true,
      texto: "[EJEMPLO] ¿A qué ciudad viajó el club para el último torneo? (Reemplazar por una pregunta real)",
      opciones: ["Ciudad A", "Ciudad B", "Ciudad C", "Ciudad D"], correcta: 0 },

    { tipo: "opcion", categoria: "✨ Galas anteriores", ejemplo: true,
      texto: "[EJEMPLO] ¿Cuál fue la temática de la gala del año pasado? (Se puede agregar una foto con `imagen`)",
      opciones: ["Tema 1", "Tema 2", "Tema 3", "Tema 4"], correcta: 1 },

    { tipo: "texto", categoria: "🏆 Torneos",
      texto: "Tiene un palito y una tira de tela larguísima que vuela mientras bailan. ¿Qué aparato es?",
      respuestas: ["cinta", "la cinta"] },

    { tipo: "reto", categoria: "🎭 Mímica",
      texto: "Una de ustedes hace un elemento de gimnasia SIN hablar y las demás tienen que adivinar cuál es. ¡Después, todas lo repiten juntas!" }
  ],

  mensajeFinal: "¡Corran a mostrarle este resultado a la profe!",

  /* Supabase (opcional): fotos que las profes aprueban + ranking en vivo.
     Si se deja vacío, el juego funciona igual pero sin revisión ni ranking.
     Pegar acá la Project URL y la anon key (la "publishable"). NUNCA la service_role. */
  supabase: { url: "https://owvnthoyzoharnaznjlq.supabase.co", anonKey: "sb_publishable_xqgPQSQ7KkWRxt74CkIP6w_Z0TIdE20" },

  /* Con Supabase activo, muestra a todas el botón "Ver el ranking" (ranking.html). false = lo ocultan. */
  mostrarRanking: true,

  /* PIN para entrar a la página de organizadoras (organizadora.html). CAMBIARLO por uno propio.
     Es una barrera simple para que las chicas no entren; no es seguridad fuerte. */
  pinOrganizadora: "7391"
};

/* ----- ayudas (no tocar) ----- */
(function (J) {
  J.equipo = id => J.equipos.find(e => e.id === id);
  /* Cada equipo arranca por un lugar distinto para no amontonarse. */
  J.lugarDe = function (equipoId, etapaIdx) {
    const t = Math.max(0, J.equipos.findIndex(e => e.id === equipoId));
    const n = J.lugares.length;
    const salto = Math.floor(n / J.equipos.length) || 1;
    return J.lugares[(etapaIdx + t * salto) % n];
  };
  J.codigo = (equipoId, lugarId) => (equipoId + "-" + lugarId).toUpperCase();
  if (J.etapas.length !== J.lugares.length) {
    console.warn("[Juego] etapas y lugares deberían ser la misma cantidad:", J.etapas.length, J.lugares.length);
  }
})(window.JUEGO);
