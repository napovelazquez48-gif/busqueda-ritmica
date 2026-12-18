(() => {
  "use strict";
  const J = window.JUEGO;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = id => document.getElementById(id);

  /* ---- PIN de entrada (barrera simple para que las chicas no entren) ---- */
  const abrir = () => { $("gate").hidden = true; $("contenido").hidden = false; };
  let ok = false; try { ok = sessionStorage.getItem("org-ok") === "1"; } catch (e) {}
  if (ok) abrir();
  $("gateForm").addEventListener("submit", ev => {
    ev.preventDefault();
    if ($("pin").value.trim() === String(J.pinOrganizadora)) {
      try { sessionStorage.setItem("org-ok", "1"); } catch (e) {}
      abrir();
    } else { $("pinError").textContent = "PIN incorrecto"; $("pin").value = ""; }
  });

  const base = $("base");
  /* Dirección que va dentro de los QR: la de contenido.js (urlJuego), la que se guardó en este navegador,
     o la de esta misma página. */
  let guardada = ""; try { guardada = localStorage.getItem("urlJuego") || ""; } catch (e) {}
  base.value = J.urlJuego || guardada || new URL("./", location.href).href;

  /* Deja la dirección lista para un QR: con https://, sin ?consulta, terminada en / o .html */
  function urlLimpia(txt) {
    let u = String(txt || "").trim().replace(/[?#].*$/, "");
    if (!u) return "";
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, "");
    if (!/\/$|\.html?$/i.test(u)) u += "/";
    return u;
  }
  /* ¿Sirve para que otra gente la abra con su celular? */
  function problemaUrl(u) {
    let x; try { x = new URL(u); } catch (e) { return "Esa dirección no es válida."; }
    if (!/^https?:$/.test(x.protocol)) return "La dirección tiene que empezar con https:// (ahora es de un archivo de tu compu, el celu no lo puede abrir).";
    if (/^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|\[::1\])/i.test(x.hostname) || !x.hostname.includes("."))
      return "Esa dirección es de TU compu (" + x.hostname + "), los celulares de las chicas no la pueden abrir. Pegá la dirección pública de la app (la de GitHub Pages).";
    return "";
  }

  function qrSvg(texto) {
    const q = qrcode(0, "M");
    q.addData(texto);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }

  /* ---- cartas del mezclador ---- */
  function pintarCartas() {
    const n = Math.max(4, Math.min(120, parseInt($("cuantas").value, 10) || 24));
    const porAnimal = Math.ceil(n / J.equipos.length);
    $("cuantasInfo").textContent = ` → ${porAnimal} cartas de cada animal (${porAnimal * J.equipos.length} en total)`;
    const html = [];
    J.equipos.forEach(e => {
      for (let i = 0; i < porAnimal; i++) {
        html.push(`<div class="carta" style="--c:${e.color};--k:${e.ink}">
          <div class="em">${e.animal}</div><b>${esc(e.animalNombre)}</b>
          <small>¡Sin hablar! Imitá a tu animal y encontrá a tu equipo</small></div>`);
      }
    });
    $("cartas").innerHTML = html.join("");
  }

  /* ---- QR ---- */
  function pintarQR() {
    const url = urlLimpia(base.value);
    const prob = url ? problemaUrl(url) : "Pegá arriba la dirección pública de la app.";
    $("urlAviso").style.color = prob ? "#d62839" : "#1f9d55";
    $("urlAviso").textContent = prob || "✅ Los QR van a abrir: " + url + "?qr=…";
    $("imprimirQR").disabled = !!prob;
    if (!prob) { try { localStorage.setItem("urlJuego", base.value.trim()); } catch (e) {} }
    $("qrs").innerHTML = prob ? "" : J.equipos.map((e, t) => {
      const tarjetas = J.lugares.map(l => {
        const code = J.codigo(e.id, l.id);
        return `<div class="qr" style="--c:${e.color};--k:${e.ink}">
          <div class="banda">${e.animal} Equipo ${esc(e.nombre)}</div>
          <div class="code">${qrSvg(url + "?qr=" + encodeURIComponent(code))}</div>
          <div class="txt">${esc(code)}</div>
          <div class="donde">Pegar en: ${esc(l.nombre)}</div>
        </div>`;
      }).join("");
      return `<div class="grupo-qr"><h2 class="no-print" style="color:${e.color === "#f5b700" ? "#b88700" : e.color}">${e.animal} Equipo ${esc(e.nombre)}</h2><div class="qrs">${tarjetas}</div></div>`;
    }).join("");
  }

  /* ---- recorrido ---- */
  function pintarRuta() {
    const n = J.lugares.length;
    let h = `<tr><th>Equipo</th>${Array.from({ length: n }, (_, i) => `<th>Etapa ${i + 1}</th>`).join("")}</tr>`;
    J.equipos.forEach(e => {
      h += `<tr><th class="c" style="background:${e.color};color:${e.ink}">${e.animal} ${esc(e.nombre)}</th>` +
        Array.from({ length: n }, (_, i) => `<td>${esc(J.lugarDe(e.id, i).nombre)}</td>`).join("") + "</tr>";
    });
    $("ruta").innerHTML = h;
  }

  function imprimir(clase) {
    document.body.classList.add(clase);
    const quitar = () => { document.body.classList.remove(clase); window.removeEventListener("afterprint", quitar); };
    window.addEventListener("afterprint", quitar);
    window.print();
  }

  $("cuantas").addEventListener("input", pintarCartas);
  base.addEventListener("input", pintarQR);
  $("imprimirCartas").addEventListener("click", () => imprimir("imprimir-cartas"));
  $("imprimirQR").addEventListener("click", () => imprimir("imprimir-qr"));

  pintarCartas(); pintarQR(); pintarRuta();
})();
