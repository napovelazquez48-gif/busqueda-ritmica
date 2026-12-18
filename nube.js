/* nube.js · Conexión opcional con Supabase (fotos para revisar + ranking en vivo).
   Sin claves en contenido.js (`supabase`), NUBE.activa es false y la app juega sola, como siempre. */
(function () {
  "use strict";
  const J = window.JUEGO || {};
  const C = J.supabase || {};
  const activa = !!(C.url && C.anonKey);
  const base = String(C.url || "").replace(/\/+$/, "");

  async function req(ruta, o = {}) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), o.ms || 15000);
    const headers = Object.assign({ apikey: C.anonKey, Authorization: "Bearer " + (o.token || C.anonKey) }, o.headers || {});
    let body = o.body;
    if (o.json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(o.json); }
    try {
      const r = await fetch(base + ruta, { method: o.method || "GET", headers, body, signal: ctl.signal });
      const txt = await r.text();
      if (!r.ok) { const e = new Error("HTTP " + r.status + " " + txt.slice(0, 200)); e.status = r.status; throw e; }
      if (!txt) return null;
      try { return JSON.parse(txt); } catch (e) { return txt; }
    } finally { clearTimeout(t); }
  }

  function aBlob(dataUrl) {
    const [h, b] = dataUrl.split(",");
    const mime = (h.match(/:(.*?);/) || [])[1] || "image/jpeg";
    const bin = atob(b), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: mime });
  }

  /* ---------- Equipos (sin login) ---------- */
  const guardarPartida = p => req("/rest/v1/rpc/guardar_partida", {
    method: "POST",
    json: { p_id: p.id, p_color: p.color, p_nombre: p.nombre, p_etapa: p.etapa, p_puntos: p.puntos, p_bonus: p.bonus,
            p_puntos_foto: p.puntosFoto, p_inicio: p.inicio, p_fin: p.fin }
  });

  async function subirFoto(partidaId, etapa, dataUrl) {
    const path = partidaId + "/" + etapa + "-" + Date.now() + ".jpg";
    await req("/storage/v1/object/fotos/" + path, { method: "POST", body: aBlob(dataUrl), headers: { "Content-Type": "image/jpeg", "x-upsert": "false" }, ms: 45000 });
    await req("/rest/v1/rpc/registrar_foto", { method: "POST", json: { p_partida: partidaId, p_etapa: etapa, p_path: path } });
    return path;
  }

  const estadoFotos = partidaId => req("/rest/v1/rpc/estado_fotos", { method: "POST", json: { p_partida: partidaId } });

  /* ---------- Ranking (público) ---------- */
  const ranking = () => req("/rest/v1/ranking?select=*&order=total.desc,fin.asc.nullslast");

  /* ---------- Profes (con login) ---------- */
  const staff = {
    login: (email, password) => req("/auth/v1/token?grant_type=password", { method: "POST", json: { email, password } }),
    refrescar: refresh_token => req("/auth/v1/token?grant_type=refresh_token", { method: "POST", json: { refresh_token } }),
    fotos: token => req("/rest/v1/fotos?select=id,partida_id,etapa,path,estado,mult,creada,revisada,partidas(nombre,color)&order=creada.desc", { token }),
    async firmar(token, path) {
      const r = await req("/storage/v1/object/sign/fotos/" + path.split("/").map(encodeURIComponent).join("/"), { method: "POST", token, json: { expiresIn: 3600 } });
      const u = r && (r.signedURL || r.signedUrl);
      return /^https?:/.test(u) ? u : base + "/storage/v1" + u;
    },
    revisar: (token, id, estado, mult) => req("/rest/v1/fotos?id=eq." + encodeURIComponent(id), {
      method: "PATCH", token, json: { estado, mult: estado === "aprobada" ? (mult || 1) : 1, revisada: new Date().toISOString() }, headers: { Prefer: "return=minimal" } }),
    async borrarTodo(token) {
      const fotos = await staff.fotos(token);
      const paths = (fotos || []).map(f => f.path);
      for (let i = 0; i < paths.length; i += 50) {
        await req("/storage/v1/object/fotos", { method: "DELETE", token, json: { prefixes: paths.slice(i, i + 50) } });
      }
      await req("/rest/v1/partidas?id=not.is.null", { method: "DELETE", token, headers: { Prefer: "return=minimal" } });
      return paths.length;
    }
  };

  window.NUBE = { activa, guardarPartida, subirFoto, estadoFotos, ranking, staff };
})();
