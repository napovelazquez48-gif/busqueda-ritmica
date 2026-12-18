/* Búsqueda del tesoro · Rítmica Club Ciudad
   App del equipo (un celular por equipo). Todo se guarda en el propio celular. */
(() => {
  "use strict";
  const J = window.JUEGO;
  const KEY = "busqueda-ritmica-estado-v2";
  const $app = document.getElementById("app");
  const $toast = document.getElementById("toast");

  /* ---------------- utilidades ---------------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  const NG = J.lugares.length;   // cantidad de etapas (una por lugar)
  const NUBE = window.NUBE || { activa: false };

  /* ---------------- estado (se guarda en el celu) ---------------- */
  const vacio = () => ({
    v: 2, paso: "inicio",            // inicio | registro | reglas | juego | fin
    equipoId: null, nombre: "", integrantes: [],   // {n, cat ("escuela"|"federada"), enc (lleva el celu)}
    etapa: 0, fase: "reto",          // reto | pista
    intentos: 0, descartadas: [],
    resultados: [],                  // por etapa: {p, i (intentos usados), ok, salto, foto}
    partidaId: null,                 // identifica al equipo en la nube
    fotoMult: {},                    // por etapa: 1, 2 o 3 (lo da la profe al aprobar)
    fotoEstado: {},                  // por etapa: local | sin_enviar | pendiente | aprobada | rechazada
    inicio: null, fin: null
  });
  function cargar() {
    try { const r = localStorage.getItem(KEY); if (r) { const o = JSON.parse(r); if (o && o.v === 2) { o.fotoEstado = o.fotoEstado || {}; o.fotoMult = o.fotoMult || {}; return o; } } } catch (e) {}
    return vacio();
  }
  let S = cargar();
  function guardar() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* Estado que no hace falta guardar */
  const ui = {
    draft: { equipoId: null, nombre: "", miembros: [], nuevo: "", rol: "escuela", error: "" },
    malMsg: "", qrHuerfano: null, instalar: null, reto: null, timer: null, fotos: {}, multi: {}, confirmReset: false, audio: null
  };

  /* ---------------- fotos (IndexedDB) ---------------- */
  const idb = (() => {
    let dbp;
    const abrir = () => dbp || (dbp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open("busqueda-ritmica-fotos", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("f");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    }));
    return {
      async put(k, v) { const db = await abrir(); return new Promise((res, rej) => { const t = db.transaction("f", "readwrite"); t.objectStore("f").put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); },
      async borrar(k) { const db = await abrir(); return new Promise(res => { const t = db.transaction("f", "readwrite"); t.objectStore("f").delete(k); t.oncomplete = res; t.onerror = res; }); },
      async todas() { const db = await abrir(); return new Promise((res, rej) => { const out = {}; const c = db.transaction("f").objectStore("f").openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); }; c.onerror = () => rej(c.error); }); },
      async vaciar() { const db = await abrir(); return new Promise((res, rej) => { const t = db.transaction("f", "readwrite"); t.objectStore("f").clear(); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
    };
  })();

  /* Junta varias fotos (data URLs) en una sola imagen, una al lado de la otra */
  function collage(urls) {
    return Promise.all(urls.map(u => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = u; }))).then(ims => {
      const w = 480, h = 640, c = document.createElement("canvas");
      c.width = w * ims.length; c.height = h;
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      ims.forEach((im, i) => {
        const k = Math.min(w / im.width, h / im.height), dw = im.width * k, dh = im.height * k;
        g.drawImage(im, i * w + (w - dw) / 2, (h - dh) / 2, dw, dh);
      });
      return c.toDataURL("image/jpeg", 0.72);
    });
  }
  function reducir(file, max = 900) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement("canvas");
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL("image/jpeg", 0.72));
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); };
      im.src = url;
    });
  }

  /* ---------------- avisos, sonido, voz ---------------- */
  let toastT;
  function aviso(msg, tipo) {
    $toast.textContent = msg; $toast.className = "ver " + (tipo || "");
    clearTimeout(toastT); toastT = setTimeout(() => { $toast.className = ""; }, 4200);
  }
  function beep(f = 660, d = 0.2) {
    try {
      const a = ui.audio || (ui.audio = new (window.AudioContext || window.webkitAudioContext)());
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.value = f; g.gain.value = 0.15; o.connect(g); g.connect(a.destination);
      o.start(); o.stop(a.currentTime + d);
    } catch (e) {}
  }
  function leerEnVoz(txt) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(txt); u.lang = "es-AR"; u.rate = 0.95;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------------- lógica del juego ---------------- */
  const unidades = () => J.etapasDe(S.equipoId);
  const NU = () => unidades().length;      // consignas del equipo
  const etapaActual = () => unidades()[S.etapa];
  /* Con la nube activa, una foto suma sólo cuando la profe la aprueba. */
  const cuentaFoto = i => !NUBE.activa || S.fotoEstado[i] === "aprobada";
  const sumaPuntos = () => S.resultados.reduce((a, r, i) => a + (r ? (r.foto ? (cuentaFoto(i) ? r.p * (NUBE.activa ? (S.fotoMult[i] || 1) : 1) : 0) : r.p) : 0), 0);
  const puntosSinFotos = () => S.resultados.reduce((a, r) => a + (r && !r.foto ? r.p : 0), 0);
  const fotosEn = est => S.resultados.reduce((a, r, i) => a + (r && r.foto && est.includes(S.fotoEstado[i]) ? 1 : 0), 0);
  function uuid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    const b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  /* ---------------- nube (opcional) ---------------- */
  let syncBusy = false, syncOtra = false;
  async function sync() {
    if (!NUBE.activa || !S.partidaId || !S.inicio) return;
    if (syncBusy) { syncOtra = true; return; }
    syncBusy = true;
    const antes = ui.nube; let cambio = false;
    try {
      const f = S.paso === "fin" ? calcularFinal() : { bonus: 0 };
      await NUBE.guardarPartida({
        id: S.partidaId, color: S.equipoId, nombre: S.nombre,
        etapa: S.paso === "fin" ? NU() : S.etapa, puntos: puntosSinFotos(), bonus: f.bonus, puntosFoto: J.puntos.foto,
        inicio: new Date(S.inicio).toISOString(), fin: S.fin ? new Date(S.fin).toISOString() : null
      });
      for (const k of Object.keys(S.fotoEstado)) {
        if (S.fotoEstado[k] === "sin_enviar" && ui.fotos[k]) {
          await NUBE.subirFoto(S.partidaId, +k, ui.fotos[k]);
          S.fotoEstado[k] = "pendiente"; cambio = true; guardar();
        }
      }
      const est = await NUBE.estadoFotos(S.partidaId);
      (est || []).forEach(e => {
        const cur = S.fotoEstado[e.etapa], m = e.estado === "aprobada" ? (e.mult || 1) : 1;
        if (cur && cur !== "sin_enviar" && (cur !== e.estado || (S.fotoMult[e.etapa] || 1) !== m)) { S.fotoEstado[e.etapa] = e.estado; S.fotoMult[e.etapa] = m; cambio = true; }
      });
      ui.nube = "ok";
      if (cambio) guardar();
    } catch (e) { ui.nube = "error"; }
    finally {
      syncBusy = false;
      if (cambio && S.paso === "fin") render();
      else if (cambio || antes !== ui.nube) pintarPuntos();
      if (syncOtra) { syncOtra = false; setTimeout(sync, 400); }
    }
  }

  function cerrarEtapa(p, intentos, ok, extra) {
    S.resultados[S.etapa] = Object.assign({ p, i: intentos, ok }, extra || {});
    ui.malMsg = ""; guardar();
  }
  function responder(ok) {
    if (ok) {
      const p = S.intentos === 0 ? (etapaActual().tipo === "reto" ? J.puntos.reto : J.puntos.primerIntento) : J.puntos.segundoIntento;
      cerrarEtapa(p, S.intentos + 1, true);
    } else {
      S.intentos++;
      if (S.intentos >= 2) cerrarEtapa(0, 2, false);
      else { ui.malMsg = etapaActual().tipo === "reto" ? "No salió esta vez. ¡Tienen un intento más, a probar de nuevo!" : "Uy, esa no era. ¡Tienen un intento más!"; }
    }
    ui.reto = null; guardar(); render(); sync();
  }
  function avanzar() {
    if (S.etapa + 1 >= NU()) { S.fin = Date.now(); S.paso = "fin"; }
    else { S.etapa++; S.fase = etapaActual().pos === 1 ? "pista" : "reto"; S.intentos = 0; S.descartadas = []; }   // antes de cada etapa: pista del lugar
    ui.malMsg = ""; ui.reto = null; guardar(); render(); sync();
    window.scrollTo(0, 0);
  }

  /* QR: llega como ?qr=ROJO-L3 (cámara del celu) o tipeado a mano */
  function procesarQR(raw) {
    const code = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!code) { aviso("Escriban el código que dice abajo del QR", "error"); return; }
    if (S.paso !== "juego") {
      if (S.paso === "inicio") { ui.qrHuerfano = code; render(); }
      else aviso("Primero terminen de armar el equipo y toquen «¡Empezar!» 🙂", "error");
      return;
    }
    const color = code.split("-")[0];
    const eq = J.equipos.find(x => x.id.toUpperCase() === color);
    if (!eq) { aviso("Ese código no es de este juego 🤔", "error"); return; }
    if (eq.id !== S.equipoId) { aviso(`Ese QR es del equipo ${eq.nombre} ${eq.animal}. ¡Busquen el de su color!`, "error"); return; }
    const grupo = etapaActual().grupo;
    const esperado = J.codigo(S.equipoId, J.lugarDe(S.equipoId, grupo).id);
    for (let i = 0; i < grupo; i++) {
      if (J.codigo(S.equipoId, J.lugarDe(S.equipoId, i).id) === code) { aviso("Ese QR ya lo escanearon ✅ Vayan por el que sigue.", "error"); return; }
    }
    if (S.fase !== "pista") {
      aviso(code === esperado ? "Ese QR ya lo escanearon ✅ Ahora resuelvan la consigna." : "Todavía no es momento de ese QR.", "error"); return;
    }
    if (code !== esperado) { aviso("Ese QR no es el que sigue. Relean la pista 🔎", "error"); return; }
    beep(880, 0.25);
    S.fase = "reto"; S.intentos = 0; S.descartadas = []; ui.malMsg = ""; ui.reto = null;
    guardar(); render(); window.scrollTo(0, 0);
    aviso(grupo + 1 >= NG ? "¡Último lugar! ✅ Última consigna" : "¡QR correcto! ✅ Nueva consigna", "ok");
  }

  function iniciarReto(seg) {
    clearInterval(ui.timer);
    ui.reto = { estado: "cuenta", n: 3 }; beep(500, 0.12); render();
    ui.timer = setInterval(() => {
      const r = ui.reto; if (!r) { clearInterval(ui.timer); return; }
      r.n--;
      if (r.estado === "cuenta") {
        if (r.n <= 0) { r.estado = "tiempo"; r.n = seg; beep(900, 0.3); } else beep(500, 0.12);
      } else if (r.estado === "tiempo" && r.n <= 0) {
        r.estado = "listo"; clearInterval(ui.timer); beep(900, 0.6);
      }
      render();
    }, 1000);
  }

  function reiniciarTodo() {
    clearInterval(ui.timer);
    S = vacio(); guardar(); ui.fotos = {}; ui.reto = null; ui.malMsg = ""; ui.confirmReset = false;
    ui.draft = { equipoId: null, nombre: "", miembros: [], nuevo: "", rol: "escuela", error: "" };
    idb.vaciar().catch(() => {});
    render();
  }

  /* ---------------- vistas ---------------- */
  function vistaInicio() {
    if (ui.qrHuerfano) return vistaQrHuerfano();
    return `
    <div class="hero">
      <div class="logo-badge"><img src="logo.png" alt="Ciudad Rítmica"></div>
      <h1>¡Bienvenidas!</h1>
      <p style="font-weight:800;margin:0">${esc(J.titulo)}</p>
      <p class="muted">${esc(J.subtitulo)}</p>
    </div>
    <div class="card stack">
      <h2>¿Cómo se juega?</h2>
      <ul class="reglas">
        <li><span class="em">🐾</span><span>Se arman los equipos con el juego de los animales.</span></li>
        <li><span class="em">📍</span><span>La app les dice adónde ir a buscar el <b>QR de su color</b>.</span></li>
        <li><span class="em">❓</span><span>Al escanearlo, les da una consigna: pregunta, foto o reto. Al resolverla, les dice el próximo lugar.</span></li>
        <li><span class="em">⭐</span><span>Suman puntos, y si llegan rápido, ¡puntos extra!</span></li>
      </ul>
      <p class="muted" style="margin:0"><small>👭 Todo el equipo se mueve junto. <b>Un solo celular por equipo.</b></small></p>
    </div>
    <div class="card" style="margin-top:14px">
      <h2>📲 Tené la app en tu celu</h2>
      <p class="muted" style="margin:0 0 10px"><small>Solo la persona que lleva el celular del equipo. Es opcional, pero queda como una app más.</small></p>
      ${ui.instalar ? `<button class="btn team" data-a="instalar" style="margin-bottom:10px">⬇️ Instalar la app</button>` : ""}
      <details class="instr">
        <summary>🤖 Android (Chrome)</summary>
        <ol><li>Tocá los <b>tres puntitos ⋮</b> de arriba a la derecha.</li><li>Elegí <b>«Instalar app»</b> o <b>«Agregar a la pantalla principal»</b>.</li><li>Confirmá y abrila desde el ícono nuevo.</li></ol>
      </details>
      <details class="instr">
        <summary>🍎 iPhone (Safari)</summary>
        <ol><li>Tocá el botón <b>Compartir</b> (el cuadrado con la flecha ↑).</li><li>Deslizá y elegí <b>«Agregar a inicio»</b>.</li><li>Tocá <b>Agregar</b> y abrila desde el ícono nuevo.</li></ol>
      </details>
      <p class="muted" style="margin:10px 0 0"><small>Si al escanear un QR se abre el navegador en vez de la app, no pasa nada: te mostramos el código para que lo escribas en la app.</small></p>
    </div>
    <div style="margin-top:16px"><button class="btn" data-a="irRegistro">Armar el equipo 🐾</button>${verRanking()}</div>
    <div class="pie"><a href="organizadora.html">Soy organizadora</a></div>`;
  }

  function vistaQrHuerfano() {
    return `
    <div class="hero"><div class="big">📷</div><h1>¡Escaneaste un QR!</h1></div>
    <div class="card stack">
      <p>Esta ventana todavía no tiene un equipo en juego. <b>Abrí la app de tu equipo</b> (la que ya empezaron) y escribí este código en «Probar código»:</p>
      <div class="cuenta" style="font-size:2.4rem;color:var(--brand);letter-spacing:.06em">${esc(ui.qrHuerfano)}</div>
      <button class="btn ghost" data-a="cerrarHuerfano">Empezar un equipo en esta ventana</button>
    </div>`;
  }

  function vistaRegistro() {
    const d = ui.draft;
    const eqSel = d.equipoId ? J.equipo(d.equipoId) : null;
    return `
    <div class="hero" style="padding-top:18px"><div class="big">🐾</div><h1>Armemos el equipo</h1></div>
    <div class="card">
      <label class="campo" style="margin-top:0">1 · ¿Qué animal les tocó?</label>
      <div class="animales">
        ${J.equipos.map(e => `
          <button class="animal-btn" data-a="animal" data-id="${e.id}" style="--c:${e.color};--ink2:${e.ink}" aria-pressed="${d.equipoId === e.id}">
            <span class="em">${e.animal}</span>${esc(e.animalNombre)}<br><small style="color:inherit;opacity:.85">equipo ${esc(e.nombre)}</small>
          </button>`).join("")}
      </div>

      <label class="campo" for="inNombre">2 · Nombre del equipo</label>
      <input id="inNombre" type="text" maxlength="30" autocomplete="off" data-in="nombre"
             placeholder="Ej: ${esc(eqSel ? eqSel.sugerido : "Los Zorros")}" value="${esc(d.nombre)}">

      <label class="campo" for="inNuevo">3 · ¿Quiénes son? Agreguen una por una</label>
      <input id="inNuevo" type="text" maxlength="24" autocomplete="off" data-in="nuevo" data-enter="agregar"
             placeholder="Nombre" value="${esc(d.nuevo)}">
      <div class="seg" style="margin:10px 0" role="group" aria-label="Escuela o federada">
        <button data-a="rol" data-v="escuela" aria-pressed="${d.rol === "escuela"}">Escuela</button>
        <button data-a="rol" data-v="federada" aria-pressed="${d.rol === "federada"}">Federada</button>
      </div>
      <button class="btn ghost" data-a="agregar">+ Agregar</button>
      <ul class="miembros" id="lista">${listaMiembros()}</ul>
      <p class="muted" style="margin:6px 0 0"><small>Toquen 📱 en quien lleva el celular todo el juego (una sola).</small></p>
      <p class="aviso-error" id="regError">${esc(d.error)}</p>
    </div>
    <div style="margin-top:16px"><button class="btn team" data-a="listo">Listo, ¡vamos! →</button></div>`;
  }
  function listaMiembros() {
    const m = ui.draft.miembros;
    if (!m.length) return `<li><span class="muted">Todavía no agregaron a nadie.</span></li>`;
    return m.map((x, i) => `
      <li>
        <span class="n">${esc(x.n)}</span>
        <span class="rol">${x.cat === "federada" ? "federada" : "escuela"}</span>
        <button class="enc" data-a="enc" data-i="${i}" aria-pressed="${!!x.enc}" aria-label="Lleva el celular">📱</button>
        <button data-a="quitar" data-i="${i}" aria-label="Quitar a ${esc(x.n)}">✕</button>
      </li>`).join("");
  }

  function vistaReglas() {
    const eq = J.equipo(S.equipoId);
    const enc = S.integrantes.find(x => x.enc);
    return `
    <div class="hero" style="padding-top:18px"><div class="big">${eq.animal}</div><h1>${esc(S.nombre)}</h1>
      <p class="muted">equipo ${esc(eq.nombre)} · ${S.integrantes.length} integrantes</p></div>
    <div class="card team-edge">
      <h2>Antes de empezar</h2>
      <ul class="reglas">
        <li><span class="em">👭</span><span><b>Siempre todas juntas.</b> Nadie se separa del equipo en todo el juego.</span></li>
        <li><span class="em">📱</span><span><b>${enc ? esc(enc.n) : "Una de ustedes"}</b> lleva el celular y toca las respuestas, pero deciden entre todas.</span></li>
        <li><span class="em">✌️</span><span>Cada consigna tiene <b>2 intentos</b>: ${J.puntos.primerIntento} puntos si sale al primero, ${J.puntos.segundoIntento} si sale al segundo.</span></li>
        <li><span class="em">🔍</span><span>Primero la app les dice <b>dónde buscar el QR de su color</b>. Escanéenlo con la cámara del celu: ahí aparece la consigna.</span></li>
        <li><span class="em">⏱️</span><span>El reloj corre desde que toquen «¡Empezar!». Si llegan rápido, suman <b>puntos extra</b>.</span></li>
      </ul>
    </div>
    <div style="margin-top:16px"><button class="btn team" data-a="empezar">¡Empezar! ⏱️</button></div>`;
  }

  function cabecera() {
    const eq = J.equipo(S.equipoId);
    const u = etapaActual(), g = u.grupo;
    const pasos = Array.from({ length: NG }, (_, i) => `<i class="${i < g || (i === g && S.fase === "pista") ? "hecho" : i === g ? "actual" : ""}"></i>`).join("");
    return `
    <header class="top">
      <span class="animal">${eq.animal}</span>
      <div class="tn"><b>${esc(S.nombre)}</b><small>Etapa ${g + 1} de ${NG}${u.de > 1 ? ` · consigna ${u.pos}/${u.de}` : ""}</small></div>
      <div class="reloj" id="reloj">${fmt(Date.now() - S.inicio)}</div>
    </header>
    <div class="pasos" aria-hidden="true">${pasos}</div>
    <div class="puntos" id="puntosRow">${filaPuntos()}</div>`;
  }

  const verRanking = () => (NUBE.activa && J.mostrarRanking !== false)
    ? `<a class="btn ghost" href="ranking.html" target="_blank" rel="noopener" style="margin-top:12px">🏆 Ver el ranking</a>` : "";

  function filaPuntos() {
    const pend = NUBE.activa ? fotosEn(["sin_enviar", "pendiente"]) : 0;
    const nube = !NUBE.activa ? "" : ui.nube === "error" ? "📴 sin conexión, se manda solo" : ui.nube === "ok" ? "☁️" : "";
    return `<span>Puntos${pend ? ` · ⏳ ${pend} foto${pend > 1 ? "s" : ""} en revisión` : ""}</span><span><small>${nube}</small> <b>⭐ ${sumaPuntos()}</b></span>`;
  }
  function pintarPuntos() { const el = document.getElementById("puntosRow"); if (el) el.innerHTML = filaPuntos(); }

  function respuestaCorrecta(e) {
    if (e.tipo === "opcion") return e.opciones[e.correcta];
    if (e.tipo === "texto") return e.mostrar || (e.respuestas && e.respuestas[0]) || "";
    return "";
  }

  function vistaJuego() {
    const e = etapaActual();
    const res = S.resultados[S.etapa];
    let cuerpo;
    if (S.fase === "pista") cuerpo = vistaPista();
    else if (res) cuerpo = vistaResultado(e, res);
    else cuerpo = vistaConsigna(e);
    return cabecera() + cuerpo + `
      <div style="margin-top:14px">${verRanking()}</div>
      <div class="pie"><button class="link" data-a="reiniciar">${ui.confirmReset ? "¿Seguro? Se borra todo. Tocá de nuevo" : "Empezar de nuevo (borra todo)"}</button></div>`;
  }

  function puntosIntentos() {
    return `<div class="intentos" aria-label="Intentos">Intentos: ${[0, 1].map(i => `<i class="${i < S.intentos ? "uso" : ""}"></i>`).join("")}<span>${S.intentos === 0 ? "2 disponibles" : "1 disponible"}</span></div>`;
  }

  function vistaConsigna(e) {
    const cab = `
      <span class="chip">${esc(e.categoria || "Consigna")}</span>${e.ejemplo ? '<span class="chip ejemplo">EJEMPLO</span>' : ""}
      ${"speechSynthesis" in window ? `<button class="btn small ghost leer" data-a="leer" aria-label="Leer en voz alta">🔊</button>` : ""}
      <p class="consigna">${esc(e.texto)}</p>
      ${e.imagen ? `<img class="consigna-img" src="${esc(e.imagen)}" alt="" onerror="this.outerHTML='<p class=&quot;muted&quot;>(Todavía falta cargar la foto de esta consigna)</p>'">` : ""}`;
    const mal = ui.malMsg ? `<div class="mal-msg">${esc(ui.malMsg)}</div>` : "";
    let inter = "";
    if (e.tipo === "opcion") {
      inter = puntosIntentos() + mal + `<div class="opciones">${e.opciones.map((o, i) =>
        `<button class="op" data-a="opcion" data-i="${i}" ${S.descartadas.includes(i) ? "disabled" : ""}>${esc(o)}</button>`).join("")}</div>`;
    } else if (e.tipo === "texto") {
      inter = puntosIntentos() + mal + `
        <input id="inRespuesta" type="text" autocomplete="off" autocapitalize="none" placeholder="Escriban la respuesta" data-enter="enviarTexto">
        <div style="margin-top:12px"><button class="btn team" data-a="enviarTexto">Responder</button></div>`;
    } else if (e.tipo === "foto") {
      const f = ui.fotos[S.etapa], n = e.fotos || 1, tomadas = ui.multi[S.etapa] || [];
      const input = `<input id="fotoInput" type="file" accept="image/*" capture="environment" hidden>`;
      const saltar = `<div style="text-align:center;margin-top:12px"><button class="btn small ghost" data-a="fotoSaltar">No podemos sacar foto (0 puntos)</button></div>`;
      if (f) {
        inter = input + `<img class="foto-prev" src="${f}" alt="${n > 1 ? "Fotos sacadas" : "Foto sacada"}">
           <div class="row"><button class="btn ghost" data-a="${n > 1 ? "fotoRepetir" : "foto"}">🔄 Repetir${n > 1 ? " todas" : ""}</button><button class="btn ok" data-a="fotoOk">✅ Listo</button></div>`;
      } else if (n > 1) {
        inter = input + `<div class="fotos-multi">${Array.from({ length: n }, (_, i) =>
          tomadas[i] ? `<img src="${tomadas[i]}" alt="Foto ${i + 1}">` : `<span class="${i === tomadas.length ? "sig" : ""}">${i + 1}</span>`).join("")}</div>
          <button class="btn team" data-a="foto">📷 Sacar foto ${tomadas.length + 1} de ${n}</button>` +
          (tomadas.length ? `<div style="text-align:center;margin-top:12px"><button class="btn small ghost" data-a="fotoRepetir">Empezar de nuevo</button></div>` : "") + saltar;
      } else {
        inter = input + `<button class="btn team" data-a="foto">📷 Sacar foto</button>` + saltar;
      }
    } else if (e.tipo === "reto") {
      const r = ui.reto;
      if (e.segundos && !r) {
        inter = puntosIntentos() + mal + `<p class="muted">Cuando estén todas listas, toquen el botón. Hay cuenta regresiva.</p><button class="btn team" data-a="cuenta">¡Estamos listas! ⏱️ ${e.segundos} segundos</button>`;
      } else if (e.segundos && r && r.estado !== "listo") {
        inter = `<div class="cuenta ${r.estado === "tiempo" ? "ya" : ""}">${r.estado === "cuenta" ? r.n : r.n}</div>
                 <p style="text-align:center;font-weight:800">${r.estado === "cuenta" ? "¡Prepárense!" : "¡Aguanten así!"}</p>`;
      } else {
        inter = (e.segundos ? `<div class="cuenta ya">✔</div>` : puntosIntentos() + mal) +
          `<p style="text-align:center;font-weight:800">¿Lo lograron todas?</p>
           <div class="row"><button class="btn bad" data-a="retoNo">No</button><button class="btn ok" data-a="retoSi">¡Sí!</button></div>`;
      }
    }
    return `<div class="card team-edge">${cab}${inter}</div>`;
  }

  function vistaResultado(e, r) {
    let emoji = "🎯", titulo = "¡A la primera!", extra = "";
    if (r.salto) { emoji = "⏭️"; titulo = "Seguimos sin foto"; }
    else if (e.tipo === "foto") { emoji = "📸"; titulo = "¡Qué linda foto!"; }
    else if (r.ok && r.i === 1 && e.tipo === "reto") { emoji = "💪"; titulo = "¡Reto cumplido!"; }
    else if (r.ok && r.i === 1) { emoji = "🎯"; titulo = "¡A la primera!"; }
    else if (r.ok) { emoji = "👏"; titulo = "¡Lo lograron en el segundo intento!"; }
    else {
      emoji = "💪"; titulo = "Esta vez no salió";
      const c = respuestaCorrecta(e);
      if (c) extra = `<p>La respuesta era: <b>${esc(c)}</b></p>`;
    }
    return `
    <div class="card team-edge resultado">
      <div class="big">${emoji}</div>
      <h2>${titulo}</h2>
      <div class="pts">${r.foto && NUBE.activa ? `⏳ +${r.p} cuando la profe apruebe la foto` : `+${r.p} puntos`}</div>
      ${extra}
      ${e.imagenCompleta ? `<img class="consigna-img" src="${esc(e.imagenCompleta)}" alt="Foto completa" onerror="this.remove()">` : ""}
      <button class="btn team" data-a="seguir">${!unidades()[S.etapa + 1] ? "¡Terminar! 🏁" : unidades()[S.etapa + 1].pos === 1 ? "Ver el próximo lugar →" : "Siguiente consigna →"}</button>
    </div>`;
  }

  function vistaPista() {
    const eq = J.equipo(S.equipoId);
    const lug = J.lugarDe(S.equipoId, etapaActual().grupo);
    const enc = S.integrantes.find(x => x.enc);
    return `
    <div class="card pista team-edge">
      <div class="qr-aviso"><span class="em">📍</span><span>${etapaActual().grupo === 0 ? "¡Arrancamos! " : etapaActual().grupo + 1 >= NG ? "¡El último QR! " : ""}Busquen el QR <u>${esc(eq.nombre.toLowerCase())}</u> ${eq.animal}</span></div>
      <p class="lugar">${esc(lug.pista)}</p>
      <p class="muted">Cuando lo encuentren, escanéenlo con la cámara del celular.</p>
      <div class="manual">
        <label class="campo" for="codigoManual" style="margin-top:0">¿No se abre? Escriban el código que está abajo del QR</label>
        <input id="codigoManual" type="text" autocomplete="off" autocapitalize="characters" placeholder="Código del QR" data-enter="codigo">
        <div style="margin-top:10px"><button class="btn ghost" data-a="codigo">Probar código</button></div>
      </div>
    </div>
    <p class="juntas">👭 Todo el equipo, siempre juntas${enc ? ` · 📱 ${esc(enc.n)}` : ""}</p>`;
  }

  function calcularFinal() {
    const base = sumaPuntos();
    const ms = (S.fin || Date.now()) - S.inicio;
    const b = J.bonusTiempo;
    const bonus = Math.round(b.max * Math.max(0, 1 - (ms / 60000) / b.minutosParaCero));
    const primero = S.resultados.filter(r => r && r.ok && r.i === 1 && !r.salto).length;
    const segundo = S.resultados.filter(r => r && r.ok && r.i === 2).length;
    const fotosPend = NUBE.activa ? fotosEn(["sin_enviar", "pendiente"]) : 0;
    const fotosRech = NUBE.activa ? fotosEn(["rechazada"]) : 0;
    return { base, ms, bonus, total: base + bonus, primero, segundo, fotosPend, fotosRech };
  }

  function vistaFin() {
    const eq = J.equipo(S.equipoId), f = calcularFinal();
    const fotos = unidades().map((e, i) => ({ e, i })).filter(x => x.e.tipo === "foto" && ui.fotos[x.i] && S.resultados[x.i] && S.resultados[x.i].ok);
    return `
    <div class="hero" style="padding-top:22px">
      <div class="logo-badge chico"><img src="logo.png" alt="Ciudad Rítmica"></div>
      <h1>¡Llegaron! 🎉</h1>
      <p><b>${eq.animal} ${esc(S.nombre)}</b></p>
    </div>
    <div class="card team-edge">
      <div class="muted" style="text-align:center;font-weight:800">PUNTAJE TOTAL</div>
      <div class="total">${f.total}</div>
      <table class="desglose">
        <tr><td>Consignas (${f.primero} a la primera, ${f.segundo} a la segunda)</td><td>${f.base}</td></tr>
        ${f.fotosPend ? `<tr><td class="muted">⏳ ${f.fotosPend} foto${f.fotosPend > 1 ? "s" : ""} esperando a la profe (+${f.fotosPend * J.puntos.foto})</td><td class="muted">…</td></tr>` : ""}
        ${f.fotosRech ? `<tr><td class="muted">${f.fotosRech} foto${f.fotosRech > 1 ? "s" : ""} no aprobada${f.fotosRech > 1 ? "s" : ""}</td><td>0</td></tr>` : ""}
        <tr><td>Bonus por tiempo (${fmt(f.ms)})</td><td>+${f.bonus}</td></tr>
        <tr class="t"><td><b>Total</b></td><td>${f.total}</td></tr>
      </table>
      ${f.fotosPend ? `<p class="muted" style="text-align:center;margin:12px 0 0"><small>Esta pantalla se actualiza sola cuando la profe revisa las fotos.</small></p>` : ""}
      <p style="text-align:center;margin:16px 0 0;font-weight:800">${esc(J.mensajeFinal)}</p>
    </div>
    ${fotos.length ? `<div class="card" style="margin-top:14px"><h2>📸 Fotos del equipo</h2><div class="galeria">${fotos.map(x => `<img src="${ui.fotos[x.i]}" alt="Foto del equipo">`).join("")}</div></div>` : ""}
    <div style="margin-top:14px">${verRanking()}</div>
    <div class="pie"><button class="link" data-a="reiniciar">${ui.confirmReset ? "¿Seguro? Se borra todo. Tocá de nuevo" : "Empezar de nuevo (borra todo)"}</button></div>`;
  }

  /* ---------------- render ---------------- */
  function render() {
    const root = document.documentElement.style;
    const eq = S.equipoId ? J.equipo(S.equipoId) : (S.paso === "registro" && ui.draft.equipoId ? J.equipo(ui.draft.equipoId) : null);
    root.setProperty("--team", eq ? eq.color : "#1b245d");
    root.setProperty("--team-ink", eq ? eq.ink : "#ffffff");
    const vistas = { inicio: vistaInicio, registro: vistaRegistro, reglas: vistaReglas, juego: vistaJuego, fin: vistaFin };
    $app.innerHTML = (vistas[S.paso] || vistaInicio)();
  }

  /* ---------------- eventos ---------------- */
  const acciones = {
    irRegistro() { S.paso = "registro"; guardar(); render(); },
    cerrarHuerfano() { ui.qrHuerfano = null; render(); },
    async instalar() {
      const ev = ui.instalar; if (!ev) return;
      ev.prompt(); try { await ev.userChoice; } catch (e) {}
      ui.instalar = null; render();
    },

    animal(b) {
      const d = ui.draft, prev = d.equipoId ? J.equipo(d.equipoId) : null;
      d.equipoId = b.dataset.id;
      const eq = J.equipo(d.equipoId);
      if (!d.nombre.trim() || (prev && d.nombre === prev.sugerido)) d.nombre = eq.sugerido;
      document.querySelectorAll('[data-a="animal"]').forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      const inp = document.getElementById("inNombre"); if (inp) inp.value = d.nombre;
      document.documentElement.style.setProperty("--team", eq.color);
      document.documentElement.style.setProperty("--team-ink", eq.ink);
    },
    rol(b) {
      ui.draft.rol = b.dataset.v;
      document.querySelectorAll('[data-a="rol"]').forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    },
    agregar() {
      const d = ui.draft, n = d.nuevo.trim();
      if (!n) return;
      d.miembros.push({ n, cat: d.rol, enc: false });
      d.nuevo = ""; d.error = "";
      const inp = document.getElementById("inNuevo"); if (inp) { inp.value = ""; inp.focus(); }
      document.getElementById("lista").innerHTML = listaMiembros();
      document.getElementById("regError").textContent = "";
    },
    quitar(b) { ui.draft.miembros.splice(+b.dataset.i, 1); document.getElementById("lista").innerHTML = listaMiembros(); },
    enc(b) {
      const m = ui.draft.miembros, i = +b.dataset.i, ya = m[i].enc;
      m.forEach(x => { x.enc = false; }); m[i].enc = !ya;
      document.getElementById("lista").innerHTML = listaMiembros();
    },
    listo() {
      const d = ui.draft, err = document.getElementById("regError");
      const fallo = !d.equipoId ? "Elijan el animal que les tocó 🐾"
        : !d.nombre.trim() ? "Falta el nombre del equipo"
        : !d.miembros.length ? "Agreguen al menos una integrante"
        : !d.miembros.some(x => x.enc) ? "Toquen 📱 en quien lleva el celular" : "";
      if (fallo) { d.error = fallo; err.textContent = fallo; return; }
      S.equipoId = d.equipoId; S.nombre = d.nombre.trim();
      S.integrantes = d.miembros.map(x => ({ n: x.n, cat: x.cat, enc: !!x.enc }));
      S.paso = "reglas"; guardar(); render(); window.scrollTo(0, 0);
    },
    empezar() { S.paso = "juego"; S.partidaId = uuid(); S.fotoEstado = {}; S.fotoMult = {}; S.inicio = Date.now(); S.etapa = 0; S.fase = "pista"; S.intentos = 0; S.descartadas = []; S.resultados = []; guardar(); render(); window.scrollTo(0, 0); sync(); },

    opcion(b) {
      if (S.resultados[S.etapa]) return;
      const i = +b.dataset.i;
      if (i === etapaActual().correcta) responder(true);
      else { S.descartadas.push(i); responder(false); }
    },
    enviarTexto() {
      if (S.resultados[S.etapa]) return;
      const inp = document.getElementById("inRespuesta"), v = norm(inp ? inp.value : "");
      if (!v) { aviso("Escriban una respuesta primero ✍️", "error"); return; }
      const e = etapaActual();
      const ok = e.requiere
        ? e.requiere.every(alts => alts.some(a => v.includes(norm(a))))
        : e.respuestas.some(r => { const a = norm(r); return v === a || (" " + v + " ").includes(" " + a + " "); });
      responder(ok);
    },
    cuenta() { iniciarReto(etapaActual().segundos); },
    retoSi() { responder(true); },
    retoNo() { responder(false); },
    foto() { const i = document.getElementById("fotoInput"); if (i) { i.value = ""; i.click(); } },
    fotoRepetir() { delete ui.multi[S.etapa]; delete ui.fotos[S.etapa]; idb.borrar(S.etapa).catch(() => {}); render(); },
    fotoOk() { cerrarEtapa(J.puntos.foto, 1, true, { foto: true }); S.fotoEstado[S.etapa] = NUBE.activa ? "sin_enviar" : "local"; guardar(); render(); sync(); },
    fotoSaltar() { cerrarEtapa(0, 1, false, { salto: true }); render(); sync(); },
    seguir() { avanzar(); },
    leer() {
      const e = etapaActual();
      leerEnVoz(e.texto + (e.opciones ? ". Opciones: " + e.opciones.join(". ") : ""));
    },
    codigo() { const i = document.getElementById("codigoManual"); procesarQR(i ? i.value : ""); },
    reiniciar() {
      if (!ui.confirmReset) { ui.confirmReset = true; render(); setTimeout(() => { if (ui.confirmReset) { ui.confirmReset = false; render(); } }, 4000); }
      else reiniciarTodo();
    }
  };

  $app.addEventListener("click", ev => {
    const b = ev.target.closest("[data-a]");
    if (b && acciones[b.dataset.a]) acciones[b.dataset.a](b, ev);
  });
  $app.addEventListener("input", ev => {
    const t = ev.target;
    if (t.dataset.in === "nombre") ui.draft.nombre = t.value;
    if (t.dataset.in === "nuevo") ui.draft.nuevo = t.value;
  });
  $app.addEventListener("keydown", ev => {
    if (ev.key === "Enter" && ev.target.dataset && ev.target.dataset.enter) { ev.preventDefault(); acciones[ev.target.dataset.enter](ev.target); }
  });
  $app.addEventListener("change", async ev => {
    const t = ev.target;
    if (t.id !== "fotoInput" || !t.files || !t.files[0]) return;
    try {
      const url = await reducir(t.files[0]), n = etapaActual().fotos || 1;
      if (n > 1) {
        const arr = ui.multi[S.etapa] = (ui.multi[S.etapa] || []).concat(url);
        if (arr.length < n) { render(); return; }
        const junta = await collage(arr);
        ui.fotos[S.etapa] = junta; render();
        try { await idb.put(S.etapa, junta); } catch (e) {}
        return;
      }
      ui.fotos[S.etapa] = url; render();
      try { await idb.put(S.etapa, url); } catch (e) {}
    } catch (e) { aviso("No pude leer esa foto. Probá de nuevo 📷", "error"); }
  });

  window.addEventListener("beforeinstallprompt", ev => { ev.preventDefault(); ui.instalar = ev; if (S.paso === "inicio") render(); });
  window.addEventListener("appinstalled", () => { ui.instalar = null; });

  /* Si el QR se abrió en otra pestaña, ésta se actualiza sola */
  window.addEventListener("storage", ev => { if (ev.key === KEY) { S = cargar(); render(); } });

  window.addEventListener("online", sync);
  setInterval(() => { if (NUBE.activa && (S.paso === "juego" || S.paso === "fin")) sync(); }, 12000);

  setInterval(() => {
    const r = document.getElementById("reloj");
    if (r && S.paso === "juego" && S.inicio) r.textContent = fmt(Date.now() - S.inicio);
  }, 1000);

  /* ---------------- arranque ---------------- */
  if ((S.paso === "juego" || S.paso === "fin") && !J.equipo(S.equipoId)) S = vacio();
  render();
  idb.todas().then(f => { ui.fotos = f || {}; if ((S.paso === "juego" || S.paso === "fin") && !ui.reto) render(); }).catch(() => {});

  const qr = new URLSearchParams(location.search).get("qr");
  if (qr) {
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    procesarQR(qr);
  }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  /* para pruebas */
  window.__juego = { get S() { return S; }, procesarQR, sync };
})();
