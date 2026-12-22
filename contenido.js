/* =====================================================================
   CONTENIDO DEL JUEGO  ·  Búsqueda del tesoro (Rítmica · Club Ciudad)
   ---------------------------------------------------------------------
   Este es el único archivo que hay que editar para cambiar el juego.
   Todo lo marcado con [EJEMPLO] es de relleno: reemplazarlo por datos
   reales del club (entrenadoras, viajes, galas, torneos, fotos).

   REGLA IMPORTANTE: tiene que haber la misma cantidad de `etapas`
   que de `lugares` (cada etapa termina en un QR escondido en un lugar).
   ===================================================================== */
/* ---- atajos para escribir las consignas (no tocar) ---- */
const op = (categoria, texto, opciones, correcta, extra) => {
  const i = opciones.indexOf(correcta);
  if (i < 0) throw new Error("La respuesta correcta no está en las opciones: " + texto);
  return Object.assign({ tipo: "opcion", categoria, texto, opciones, correcta: i }, extra || {});
};
const foto = (categoria, texto) => ({ tipo: "foto", categoria, texto });

/* Consignas iguales para todos los equipos */
const GRUPOS = { tipo: "texto", categoria: "🎀 Gimnasia",
  texto: "¿Cuántos y cuáles son los grupos de dificultades corporales de la gimnasia rítmica? Escriban cuántos son y cuáles.",
  requiere: [["3", "tres"], ["giro"], ["salto"], ["equilibrio"]], mostrar: "Son 3: giros, saltos y equilibrios" };
/* `multi`: multiplicadores que las profes pueden dar al aprobar la foto (botones extra en su panel) */
const FOTO_EQUILIBRIO = Object.assign(foto("📸 Foto",
  "¡Foto! Tienen que mandar una foto de TODAS haciendo un equilibrio de gimnasia. (Si salen todas en la foto vale doble. Si cada una hace un equilibrio diferente, vale triple.)"),
  { multi: [{ x: 2, texto: "Salen todas" }, { x: 3, texto: "Todas, equilibrios distintos" }] });
const FOTO_RANDOM = Object.assign(foto("📸 Desafío",
  "DESAFÍO: ¡Sáquense 3 fotos con 3 personas random, una foto con cada una! (Si una es un bebé, vale doble.)"),
  { fotos: 3, multi: [{ x: 2, texto: "Hay un bebé" }] });
const FOTO_CHIQUITA = foto("📸 Desafío",
  "DESAFÍO: ¡Manden una foto de la más chiquita del grupo haciendo una cara loca!");
const FOTO_ESQUEMA = foto("📸 Desafío",
  "DESAFÍO: Representen con SOLO UNA foto un esquema de este año (puede ser por la idea guía, la música, algo característico de algún esquema). Tengan en cuenta: ¡tiene que ser MUY claro para que las profes lo adivinemos! Si no, no suman puntos. (Por ejemplo: si alguna tuviera un esquema de Michael Jackson, una pose característica de él.)");
const FOTO_FIGURA = foto("📸 Desafío",
  "DESAFÍO: ¡Hagan entre todas una FIGURA (por ejemplo: un número, una letra, una pirámide) y sáquenle una foto! La creatividad suma puntos.");
const GALA = [
  op("✨ Gala 2024", "¿Cuál fue la temática de la gala 2024?", ["Shrek", "Los elementos", "Peter Pan", "Hércules"], "Peter Pan"),
  op("✨ Gala 2024", "¿Quién era Peter Pan?", ["Ksuya", "Sonia", "Guille C.", "Gzenya"], "Sonia"),
  op("✨ Gala 2024", "¿Y quién fue Campanita?", ["Cande", "Guille C.", "Fiore", "Agus R."], "Guille C."),
  op("✨ Gala 2024", "¿Cuál fue el regalo?", ["Toalla", "Cuadernos", "Bolsas para punteras", "Vinchas de skincare"], "Vinchas de skincare")
];
const APARATOS = ["Mazas", "Soga", "Aro", "Cinta"];
/* Fotos de las mallas (van sueltas, junto a index.html): malla-<equipo>.jpg = el pedacito para adivinar,
   malla-<equipo>-completa.jpg = la foto entera que se muestra al terminar la consigna. */
const malla = (equipo, opciones, correcta) =>
  op("👗 ¿De quién es esta malla?", "¿De quién es esta malla? Miren bien este pedacito 🔍", opciones, correcta,
     { imagen: "malla-" + equipo + ".jpg", imagenCompleta: "malla-" + equipo + "-completa.jpg" });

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
    { id: "L1", nombre: "Isla",              pista: "¡Donde se hacen los fogones en los campamentos!" },
    { id: "L2", nombre: "Monti",             pista: "El lugar en el que más les gusta entrenar!!! (Sobre todo al trío open). ¡Ojo con las arañas!!!!" },
    { id: "L3", nombre: "Vestuario Norte",   pista: "Nos vamos a la pile oh oh oh oh oh. ¡Cámbiense primero!!!!" },
    { id: "L4", nombre: "Perro",             pista: "Punto de encuentro muni. Capaz se cruzan algún profe en las escaleras 🐶" },
    { id: "L5", nombre: "Paleta",            pista: "Hace poco se hizo un mundial en el club, ¿de qué deporte?" },
    { id: "L6", nombre: "Gim 4",             pista: "¡Cierren los lockers!!!! ¡Guarden los aros!!! ¡Estiren los pies!!!!" },
    { id: "L7", nombre: "Kiosco",            pista: "No trajeron agua, se quedaron sin, no merendaron, SIIII, ¡PUEDEN IR A COMPRAR!!!!" },
    { id: "L8", nombre: "Playón de básquet", pista: "El deporte que nos saca el gimnasio los miércoles, no solo tienen cancha adentro." }
  ],

  /* Etapas: cada equipo tiene las suyas. Cada ETAPA termina en un QR escondido en un lugar
     (8 etapas = 8 lugares) y puede tener varias consignas seguidas (por eso son listas dentro de listas).
     Atajos:
       op(categoria, texto, [opciones], "la correcta")   → pregunta de opción múltiple
       foto(categoria, texto)                            → tienen que sacar una foto (la aprueban las profes)
     También existen tipo "texto" ({texto, respuestas:[…]} o {texto, requiere:[[a,b],[c]]}) y tipo "reto"
     ({texto, segundos?}). Opcional: imagen ("fotos/archivo.jpg"). */
  etapasPorEquipo: {
    rojo: [
      [ op("🎀 Aparatos", "¿Cuál es el aparato favorito de Quimy?", APARATOS, "Aro"), FOTO_RANDOM ],
      [ malla("rojo", ["GUILLE C.", "GUILLE T.", "ANA", "GLORIA DE MADAGASCAR", "MORE"], "GUILLE C.") ],
      [ GRUPOS ],
      [ FOTO_EQUILIBRIO ],
      [ op("👧 De chicas", "¿Cuál era la actividad favorita de Cande cuando era chica?",
           ["Jugar al fútbol en la playa", "Jugar water polo con ballenas", "Hacer gimnasia rítmica", "Remar con lobos marinos"], "Remar con lobos marinos"),
        FOTO_CHIQUITA ],
      GALA,
      [ op("🎂 Los inicios", "¿A qué edad empezó gimnasia Azu?", ["4", "8", "12", "5"], "8"),
        op("🎂 Los inicios", "¿Y en dónde?", ["River", "GEVP", "Ciudad", "Sport Club"], "Ciudad"),
        FOTO_ESQUEMA ],
      [ FOTO_FIGURA ]
    ],
    azul: [
      [ op("🎀 Aparatos", "¿Cuál es el aparato favorito de Cande?", ["Aro", "Soga", "Pelota", "Cinta"], "Pelota"), FOTO_RANDOM ],
      [ malla("azul", ["MICA", "CUARTETO AC2", "MORE", "ANA", "MORIA", "CASAN"], "ANA") ],
      [ GRUPOS ],
      [ FOTO_EQUILIBRIO ],
      [ op("👧 De chicas", "¿Cuál era la actividad favorita de Azu cuando era chica?",
           ["Jugar al vóley con Catriel (papá)", "Escuchar Anuel", "Ir a la pile del club", "Hacer gimnasia rítmica"], "Ir a la pile del club"),
        op("🎀 Aparatos", "¿Cuál es el aparato favorito de Quimy?", APARATOS, "Aro"),
        FOTO_CHIQUITA ],
      GALA,
      [ op("🎂 Los inicios", "¿A qué edad empezó gimnasia Quimy?", ["4", "8", "10", "5"], "10"),
        op("🎂 Los inicios", "¿Y en dónde?", ["River", "GEVP", "Ciudad", "El Delta"], "River"),
        FOTO_ESQUEMA ],
      [ FOTO_FIGURA ]
    ],
    verde: [
      [ op("🎀 Aparatos", "¿Cuál es el aparato favorito de Azu?", ["Mazas", "Pelota", "Aro", "Cinta"], "Aro"), FOTO_RANDOM ],
      [ malla("verde", ["ANA", "MICA", "CANDE", "TRÍO AC4", "HÉRCULES"], "TRÍO AC4") ],
      [ GRUPOS ],
      [ FOTO_EQUILIBRIO ],
      [ op("👧 De chicas", "¿Cuál era la actividad favorita de Quimy cuando era chica?",
           ["Hacer gimnasia rítmica", "Mirar la tele", "Andar en kayak en el delta", "Jugar al fútbol"], "Andar en kayak en el delta"),
        FOTO_CHIQUITA ],
      GALA,
      [ op("🎂 Los inicios", "¿A qué edad empezó gimnasia Cande?", ["5", "9", "3", "7"], "5"),
        op("🎂 Los inicios", "¿Y en dónde?", ["En la playa", "Ferro", "Madryn", "Ciudad"], "Madryn"),
        FOTO_ESQUEMA ],
      [ FOTO_FIGURA ]
    ],
    amarillo: [
      [ op("🎀 Aparatos", "¿Cuál es el aparato favorito de Azu?", ["Mazas", "Pelota", "Aro", "Soga"], "Aro"), FOTO_RANDOM ],
      [ malla("amarillo", ["CANDE", "JUANA Y CAYE", "TRÍO OPEN", "GUILLE T.", "EL BURRO DE SHREK"], "JUANA Y CAYE") ],
      [ GRUPOS ],
      [ FOTO_EQUILIBRIO ],
      [ op("👧 De chicas", "¿Cuál era la actividad favorita de Cande cuando era chica?",
           ["Jugar al fútbol en la playa", "Remar con lobos marinos", "Jugar water polo con ballenas", "Hacer gimnasia rítmica"], "Remar con lobos marinos"),
        op("🎀 Aparatos", "¿Cuál es el aparato favorito de Quimy?", APARATOS, "Aro"),
        FOTO_CHIQUITA ],
      GALA,
      [ op("🎂 Los inicios", "¿A qué edad empezó gimnasia Cande?", ["5", "9", "3", "7"], "5"),
        op("🎂 Los inicios", "¿Y en dónde?", ["CAEP", "GEVP", "Madryn", "Ciudad"], "Madryn"),
        FOTO_ESQUEMA ],
      [ FOTO_FIGURA ]
    ]
  },

  /* Chistes de la pantalla de carga que aparece antes de cada pista (se pueden cambiar, sacar o agregar). */
  segundosCarga: 5,
  chistes: [
    "Esperando que cargue la app, y que estiren los pies 🦶",
    "Cargando… la cinta se está desenredando, ténganos paciencia",
    "Cargando… más lento que una profe diciendo \"cinco minutitos más\"",
    "¿Cuál es el aparato más cariñoso? La cinta, porque siempre te envuelve.",
    "Cargando… el aro está dando vueltas buscando la señal",
    "Cargando… la pelota se fue a buscar la próxima pista, ya vuelve",
    "Un segundito: la página está haciendo banco antes de empezar",
    "Esperando que las entrenadoras terminen de armarse el mate 🧉",
    "Esperando que se saquen las zapatillas para entrar a la alfombra",
    "Cargando… las gimnastas ya están en posición, solo falta escuchar el \"pip\" de la música 🎶"
  ],



  /* Cuando el juego ya terminó: al abrir la app (o escanear un QR) se muestra solo la pantalla de cierre.
     Para volver a jugar, poner juegoTerminado: false. */
  juegoTerminado: true,
  instagram: "https://www.instagram.com/ciudadritmica?cnvx=bmI3bGNiNXpuMWsw",
  cierre: {
    titulo: "¡Este fue el juego de fin de año de Rítmica! 🎉",
    texto: "Gracias por escanear. Si te gustaría participar la próxima vez, seguinos en Instagram y te esperamos en el club.",
    boton: "📷 Ir a nuestro Instagram"
  },

  mensajeFinal: "¡Corran a mostrarle este resultado a la profe!",

  /* Supabase (opcional): fotos que las profes aprueban + ranking en vivo.
     Si se deja vacío, el juego funciona igual pero sin revisión ni ranking.
     Pegar acá la Project URL y la anon key (la "publishable"). NUNCA la service_role. */
  supabase: { url: "https://owvnthoyzoharnaznjlq.supabase.co", anonKey: "sb_publishable_xqgPQSQ7KkWRxt74CkIP6w_Z0TIdE20" },

  /* Con Supabase activo, muestra a todas el botón "Ver el ranking" (ranking.html). false = lo ocultan. */
  mostrarRanking: true,

  /* Dirección pública donde está publicada la app (la que va dentro de los QR), por ejemplo
     "https://tuusuario.github.io/busqueda-ritmica/". Si se deja vacía, la página de organizadoras
     usa la dirección desde la que se abre (tiene que ser la pública, no la de tu compu). */
  urlJuego: "https://napovelazquez48-gif.github.io/busqueda-ritmica/index.html",

  /* PIN para entrar a la página de organizadoras (organizadora.html). CAMBIARLO por uno propio.
     Es una barrera simple para que las chicas no entren; no es seguridad fuerte. */
  pinOrganizadora: "1105"
};

/* ----- ayudas (no tocar) ----- */
(function (J) {
  J.equipo = id => J.equipos.find(e => e.id === id);
  /* Lista plana de consignas de un equipo; cada una sabe a qué etapa (`grupo`) pertenece
     y si al terminarla hay que ir a buscar un QR (`qr`, sólo la última de cada etapa). */
  const cache = {};
  J.etapasDe = function (equipoId) {
    if (!cache[equipoId]) {
      cache[equipoId] = (J.etapasPorEquipo[equipoId] || []).flatMap((g, gi) =>
        g.map((u, i) => Object.assign({}, u, { grupo: gi, pos: i + 1, de: g.length, qr: i === g.length - 1 })));
    }
    return cache[equipoId];
  };
  /* Cada equipo arranca por un lugar distinto para no amontonarse (rojo: Isla, azul: Vestuario Norte,
     verde: Paleta, amarillo: Kiosco) y sigue en el orden de `lugares`. `etapaIdx` = número de etapa (0..7). */
  J.lugarDe = function (equipoId, etapaIdx) {
    const t = Math.max(0, J.equipos.findIndex(e => e.id === equipoId));
    const n = J.lugares.length;
    const salto = Math.floor(n / J.equipos.length) || 1;
    return J.lugares[(etapaIdx + t * salto) % n];
  };
  /* "Etapa 3 de 8" a partir del índice de consigna que guarda la nube */
  J.etapaNum = (equipoId, idx) => { const u = J.etapasDe(equipoId)[idx]; return u ? u.grupo + 1 : J.lugares.length; };
  J.codigo = (equipoId, lugarId) => (equipoId + "-" + lugarId).toUpperCase();
  J.equipos.forEach(e => {
    const g = (J.etapasPorEquipo[e.id] || []).length;
    if (g !== J.lugares.length) console.warn("[Juego] el equipo", e.id, "tiene", g, "etapas y hay", J.lugares.length, "lugares");
  });
})(window.JUEGO);
