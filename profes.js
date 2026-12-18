(() => {
  "use strict";
  const J = window.JUEGO, N = window.NUBE;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const colorDe = id => { const e = J.equipos.find(x => x.id === id); return e ? e.color : "#999"; };
  const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };

  if (!N.activa) { $("noconf").hidden = false; $("login").hidden = true; return; }

  let ses = null; try { ses = JSON.parse(sessionStorage.getItem("profes-ses") || "null"); } catch (e) {}
  let tab = "pendiente", fotos = [], rank = [], timer = null, ocupado = false, confirmarBorrar = false;
  const urls = {};

  function guardarSes(r) {
    ses = { token: r.access_token, refresh: r.refresh_token, exp: Date.now() + ((r.expires_in || 3600) * 1000) - 60000 };
    try { sessionStorage.setItem("profes-ses", JSON.stringify(ses)); } catch (e) {}
  }
  async function token() {
    if (!ses) throw new Error("sin sesion");
    if (Date.now() > ses.exp) guardarSes(await N.staff.refrescar(ses.refresh));
    return ses.token;
  }
  function mostrarPanel(ver) { $("login").hidden = ver; $("panel").hidden = !ver; }

  async function cargar() {
    if (!ses || ocupado) return;
    try {
      const t = await token();
      [fotos, rank] = await Promise.all([N.staff.fotos(t), N.ranking()]);
      fotos = fotos || []; rank = rank || [];
      pintar();
    } catch (e) {
      if (e.status === 401 || e.message === "sin sesion") { salir(); $("loginErr").textContent = "La sesión venció. Entrá de nuevo."; }
    }
  }

  async function urlDe(f) {
    if (urls[f.path]) return urls[f.path];
    urls[f.path] = await N.staff.firmar(await token(), f.path);
    return urls[f.path];
  }

  function tarjetaFoto(f) {
    const eq = f.partidas || {};
    const e = J.etapasDe(eq.color)[f.etapa] || {};
    return `<div class="card foto" data-id="${esc(f.id)}">
      <div class="quien"><span class="dot" style="background:${esc(colorDe(eq.color))}"></span>${esc(eq.nombre || "Equipo")}
        <span class="estado ${esc(f.estado)}" style="margin-left:auto">${esc(f.estado)}${f.estado === "aprobada" && f.mult > 1 ? " ×" + f.mult : ""}</span></div>
      <div class="muted">${esc(e.categoria || "Foto")} · etapa ${e.grupo != null ? e.grupo + 1 : "?"}</div>
      <p style="margin:6px 0 0"><b>Consigna:</b> ${esc(e.texto || "")}</p>
      <img data-path="${esc(f.path)}" alt="Foto del equipo" ${urls[f.path] ? `src="${esc(urls[f.path])}"` : ""}>
      <div class="row">
        <button class="bad" data-a="rechazada" data-id="${esc(f.id)}" ${f.estado === "rechazada" ? "disabled" : ""}>❌ No cumplido</button>
        <button class="ok" data-a="aprobada" data-m="1" data-id="${esc(f.id)}" ${f.estado === "aprobada" && (f.mult || 1) === 1 ? "disabled" : ""}>✅ Cumplido</button>
      </div>
      ${(e.multi || []).length ? `<div class="row">${e.multi.map(m =>
        `<button class="ok" data-a="aprobada" data-m="${m.x}" data-id="${esc(f.id)}" ${f.estado === "aprobada" && f.mult === m.x ? "disabled" : ""}>⭐ ${m.x === 2 ? "Doble" : "Triple"} (×${m.x}): ${esc(m.texto)}</button>`).join("")}</div>` : ""}
    </div>`;
  }

  function pintar() {
    const pend = fotos.filter(f => f.estado === "pendiente");
    $("nPend").textContent = pend.length ? "(" + pend.length + ")" : "";
    document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
    let h = "";
    if (tab === "ranking") {
      h = `<div class="card tabla"><table><tr><th>#</th><th>Equipo</th><th class="n">Etapa</th><th class="n">Puntos</th></tr>` +
        (rank.length ? rank.map((r, i) => `<tr><td>${i + 1}</td><td><span class="dot" style="background:${esc(colorDe(r.color))}"></span> ${esc(r.nombre)}${r.fotos_pend ? ` <small class="muted">⏳${r.fotos_pend}</small>` : ""}</td>
          <td class="n">${r.fin ? "🏁" : J.etapaNum(r.color, r.etapa) + "/" + J.lugares.length}</td><td class="n"><b>${r.total}</b></td></tr>`).join("") : `<tr><td colspan="4" class="muted">Todavía no hay equipos jugando.</td></tr>`) +
        `</table><p class="muted" style="margin:8px 0 0"><small>El bonus por tiempo se suma cuando el equipo termina.</small></p></div>
        <p class="muted" style="margin:14px 0 6px"><small>Para empezar de cero (por ejemplo después de las pruebas). Borra los equipos del ranking <b>y sus fotos</b>.</small></p>
        <button class="ghost" id="borrarRank">${confirmarBorrar ? "¿Seguro? Se borra el ranking y las fotos. Tocá de nuevo" : "🗑️ Borrar ranking"}</button>`;
    } else {
      const lista = tab === "pendiente" ? pend.slice().reverse() : fotos.filter(f => f.estado !== "pendiente");
      h = lista.length ? lista.map(tarjetaFoto).join("")
        : `<div class="card tabla muted">${tab === "pendiente" ? "No hay fotos para revisar. Se actualiza sola cada pocos segundos." : "Todavía no revisaste fotos."}
           <br><small>Si sabés que subieron fotos y no aparecen, revisá que este usuario esté en la tabla <code>staff</code> (ver supabase.sql).</small></div>`;
    }
    $("lista").innerHTML = h;
    $("lista").querySelectorAll("img[data-path]").forEach(async img => {
      if (img.getAttribute("src")) return;
      const f = fotos.find(x => x.path === img.dataset.path);
      try { img.src = await urlDe(f); } catch (e) { img.alt = "No se pudo cargar la foto"; }
    });
    $("borrar").textContent = confirmarBorrar ? "¿Seguro? Se borra TODO. Tocá de nuevo" : "🗑️ Borrar todo";
    const br = $("borrarRank"); if (br) br.textContent = confirmarBorrar ? "¿Seguro? Se borra el ranking y las fotos. Tocá de nuevo" : "🗑️ Borrar ranking";
  }

  async function revisar(id, estado, mult) {
    ocupado = true;
    try { await N.staff.revisar(await token(), id, estado, mult); const f = fotos.find(x => x.id === id); if (f) { f.estado = estado; f.mult = estado === "aprobada" ? (mult || 1) : 1; } }
    catch (e) { alert("No se pudo guardar: " + e.message); }
    ocupado = false; pintar(); cargar();
  }

  function salir() {
    ses = null; try { sessionStorage.removeItem("profes-ses"); } catch (e) {}
    clearInterval(timer); mostrarPanel(false);
  }
  function iniciar() { mostrarPanel(true); cargar(); clearInterval(timer); timer = setInterval(cargar, 8000); }

  $("login").addEventListener("submit", async ev => {
    ev.preventDefault(); $("loginErr").textContent = "";
    try { guardarSes(await N.staff.login($("email").value.trim(), $("clave").value)); $("clave").value = ""; iniciar(); }
    catch (e) { $("loginErr").textContent = e.status === 400 ? "Email o contraseña incorrectos." : "No pude conectar: " + e.message; }
  });
  document.addEventListener("click", ev => {
    const t = ev.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; pintar(); return; }
    const a = ev.target.closest("[data-a]"); if (a) revisar(a.dataset.id, a.dataset.a, +a.dataset.m || 1);
  });
  $("salir").addEventListener("click", salir);
  const borrarClick = async () => {
    if (!confirmarBorrar) { confirmarBorrar = true; pintar(); setTimeout(() => { confirmarBorrar = false; pintar(); }, 5000); return; }
    confirmarBorrar = false; ocupado = true;
    try { const n = await N.staff.borrarTodo(await token()); alert("Listo: se borraron " + n + " fotos y todos los equipos. El ranking quedó vacío."); }
    catch (e) { alert("No se pudo borrar: " + e.message); }
    ocupado = false; cargar();
  };
  $("borrar").addEventListener("click", borrarClick);
  document.addEventListener("click", ev => { if (ev.target.closest("#borrarRank")) borrarClick(); });

  if (ses) iniciar();
})();
