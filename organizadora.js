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
  base.value = new URL("index.html", location.href).href;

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
    const url = base.value.trim().replace(/\?.*$/, "");
    $("qrs").innerHTML = J.equipos.map((e, t) => {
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
    const n = J.etapas.length;
    let h = `<tr><th>Equipo</th>${J.etapas.map((_, i) => `<th>Etapa ${i + 1}</th>`).join("")}</tr>`;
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
