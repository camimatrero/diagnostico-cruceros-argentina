/* Rutas e itinerarios: puerto anterior y siguiente de las recaladas en Buenos Aires, y
   el itinerario conocido de un buque juntando Buenos Aires, Madryn y Ushuaia.
   Usa d3 y los JSON de web/data. Las posiciones de los puertos son referenciales. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const num = new Intl.NumberFormat("es-AR");
  const porc = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });
  const TURQ = "#006B7D", FUC = "#D6006E", GRIS = "#6b7385";

  // Puertos tal como figuran (normalizados) en los listados. [longitud, latitud, nombre para mostrar, aclaración]
  const PUERTOS = {
    "BUENOS AIRES": [-58.37, -34.60, "Buenos Aires"],
    "MONTEVIDEO": [-56.21, -34.91, "Montevideo"],
    "PUNTA DEL ESTE": [-54.95, -34.96, "Punta del Este"],
    "RIO DE JANEIRO": [-43.18, -22.90, "Río de Janeiro"],
    "SANTOS": [-46.33, -23.96, "Santos"],
    "PUERTO MADRYN": [-65.04, -42.77, "Puerto Madryn"],
    "USHUAIA": [-68.30, -54.81, "Ushuaia"],
    "ISLAS MALVINAS": [-57.86, -51.69, "Islas Malvinas", "La fuente no precisa el puerto: se ubica en Puerto Argentino como referencia."],
    "PUERTO ARGENTINO (sin precisar)": [-57.86, -51.69, "Puerto Argentino", "La fuente no lo precisa."],
    "PARANAGUA (en la fuente: PANAGUA)": [-48.51, -25.52, "Paranaguá", "En la fuente figura como PANAGUA."],
    "PUNTA ARENAS": [-70.91, -53.16, "Punta Arenas"],
    "ILHA GRANDE": [-44.23, -23.14, "Ilha Grande"],
    "FLORIANOPOLIS": [-48.55, -27.60, "Florianópolis"],
    "ITAJAI": [-48.66, -26.91, "Itajaí"],
    "ILHEUS": [-39.05, -14.79, "Ilhéus"],
    "ILHABELA": [-45.36, -23.78, "Ilhabela"],
    "ANGRA DO REIS": [-44.32, -23.01, "Angra dos Reis"],
  };
  // Fuera del área del mapa: se listan aparte.
  const FUERA = { "ITAQUI": "Itaquí", "LAS PALMAS": "Las Palmas de Gran Canaria", "PRAIA": "Praia", "MINDELO": "Mindelo",
    "NUUK": "Nuuk", "NANTES": "Nantes", "PUERTO LISBOA (por verificar)": "Lisboa (puerto por verificar)", "ICELAND": "Islandia (la fuente no precisa el puerto)" };

  const FUENTES = {
    ba: "Administración General de Puertos y Agencia Nacional de Puertos y Navegación (ANPYN)",
    mdn: "Administración Portuaria Puerto Madryn",
    ush: "Instituto Fueguino de Turismo",
  };

  let sud, ba, mdn, ush, itin;

  function el(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v);
    }
    for (const h of hijos) if (h !== null && h !== undefined) e.append(h);
    return e;
  }
  const fecha = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("-") : "—");
  // País de cada puerto. Si es un territorio dependiente, se aclara su estatus y la metrópoli.
  const MALV = "Territorio perteneciente a Argentina, bajo dominio y usurpación colonial británica (ver la página Malvinas)";
  const PAIS = {
    "BUENOS AIRES": "Argentina", "PUERTO MADRYN": "Argentina", "USHUAIA": "Argentina",
    "ISLAS MALVINAS": MALV, "PUERTO ARGENTINO (sin precisar)": MALV,
    "MONTEVIDEO": "Uruguay", "PUNTA DEL ESTE": "Uruguay",
    "RIO DE JANEIRO": "Brasil", "SANTOS": "Brasil", "PARANAGUA (en la fuente: PANAGUA)": "Brasil", "ILHA GRANDE": "Brasil", "FLORIANOPOLIS": "Brasil",
    "ITAJAI": "Brasil", "ILHEUS": "Brasil", "ILHABELA": "Brasil", "ANGRA DO REIS": "Brasil", "ITAQUI": "Brasil",
    "PUNTA ARENAS": "Chile",
    "LAS PALMAS": "España: Islas Canarias, comunidad autónoma que es parte del territorio español (no es una colonia)",
    "PRAIA": "Cabo Verde (país independiente desde 1975; antes, colonia de Portugal)",
    "MINDELO": "Cabo Verde (país independiente desde 1975; antes, colonia de Portugal)",
    "NUUK": "Groenlandia: territorio autónomo del Reino de Dinamarca (la metrópoli es Dinamarca)",
    "NANTES": "Francia", "PUERTO LISBOA (por verificar)": "Portugal", "ICELAND": "Islandia (país independiente)",
  };
  const PAIS_CORTO = { "ISLAS MALVINAS": "territorio perteneciente a Argentina, bajo dominio y usurpación colonial británica", "PUERTO ARGENTINO (sin precisar)": "Islas Malvinas, territorio perteneciente a Argentina, bajo dominio y usurpación colonial británica",
    "LAS PALMAS": "España, Islas Canarias", "NUUK": "Groenlandia, territorio autónomo de Dinamarca" };
  const nombreSolo = (p) => (PUERTOS[p] ? PUERTOS[p][2] : FUERA[p] || p);
  // Nombre con el país entre paréntesis (versión corta); la aclaración completa va en los tooltips.
  const nombre = (p) => { const pa = PAIS_CORTO[p] || PAIS[p]; return p === "BUENOS AIRES" ? "Buenos Aires" : pa && p !== "ICELAND" ? `${nombreSolo(p)} (${pa})` : nombreSolo(p); };
  const opcion = (sel, v, t) => sel.append(el("option", { value: v, text: t }));

  // ---------- mapa base ----------
  function mapaBase(cont, alto) {
    cont.replaceChildren();
    const ancho = Math.max(300, cont.clientWidth || 600);
    const proj = d3.geoMercator().fitExtent([[8, 8], [ancho - 8, alto - 8]], { type: "MultiPoint", coordinates: [[-74, -56.5], [-37, -13]] });
    const camino = d3.geoPath(proj);
    const svg = d3.select(cont).append("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto).attr("class", "svg-mapa");
    svg.append("g").selectAll("path").data(sud.features).join("path").attr("d", camino).attr("class", "tierra");
    const tip = el("div", { class: "tooltip", role: "presentation" });
    cont.append(tip);
    const mostrar = (ev, html) => {
      tip.innerHTML = html; tip.style.opacity = 1;
      const [x, y] = d3.pointer(ev, cont);
      tip.style.left = `${Math.min(x + 12, ancho - 250)}px`; tip.style.top = `${y + 12}px`;
    };
    const ocultar = () => { tip.style.opacity = 0; };
    return { svg, proj, ancho, alto, mostrar, ocultar };
  }
  function curva(p, q, sentido = 1) {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
    const off = Math.min(50, l * 0.2) * sentido;
    return `M${p[0]},${p[1]} Q${mx - (dy / l) * off},${my + (dx / l) * off} ${q[0]},${q[1]}`;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- 1. Rutas ----------
  function iniciarRutas() {
    const temps = [...new Set(ba.map((r) => r["Temporada"]))].sort();
    opcion($("r-temp"), "", "Todas (2023-24 a 2026-27)");
    temps.forEach((t) => opcion($("r-temp"), t, t));
    const llenar = (sel, col) => {
      const c = d3.rollup(ba, (v) => v.length, (r) => r[col]);
      opcion(sel, "", "Todos");
      [...c].sort((x, y) => y[1] - x[1]).forEach(([k, n]) => opcion(sel, k, `${k} (${n})`));
    };
    llenar($("r-grupo"), "Grupo"); llenar($("r-linea"), "Línea (clasificación propia)");
    for (const id of ["r-sentido", "r-temp", "r-grupo", "r-linea"]) $(id).addEventListener("change", dibujarRutas);
    dibujarRutas();
    $("r-paises").replaceChildren(el("p", { class: "nota-panel", text: "Cada puerto lleva su país entre paréntesis; al pasar el mouse se ve la aclaración completa cuando es un territorio dependiente. Ningún otro puerto de la lista es una colonia o un territorio dependiente. “Las Palmas” se interpreta como Las Palmas de Gran Canaria, el puerto de cruceros de ese nombre; la fuente no lo precisa." }));
  }

  function dibujarRutas() {
    const sentido = $("r-sentido").value, t = $("r-temp").value, g = $("r-grupo").value, l = $("r-linea").value;
    const filas = ba.filter((r) => (!t || r["Temporada"] === t) && (!g || r["Grupo"] === g) && (!l || r["Línea (clasificación propia)"] === l));
    const col = sentido === "llegan" ? "Procedencia (normalizada)" : "Destino (normalizado)";
    const color = sentido === "llegan" ? TURQ : FUC;
    const cuenta = d3.rollup(filas, (v) => ({ n: v.length, lineas: d3.rollup(v, (w) => w.length, (r) => r["Línea (clasificación propia)"]) }), (r) => r[col]);
    const total = filas.length;
    const m = mapaBase($("r-mapa"), 560);
    const pBA = m.proj(PUERTOS["BUENOS AIRES"]);
    const w = d3.scaleSqrt().domain([0, d3.max([...cuenta.values()], (c) => c.n) || 1]).range([1.5, 16]);
    const enMapa = [...cuenta].filter(([p]) => PUERTOS[p]).sort((x, y) => y[1].n - x[1].n);
    const tipHtml = (p, c) => {
      const top = [...c.lineas].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, n]) => `${esc(k)}: ${n}`).join("<br>");
      return `<strong>${esc(nombre(p))}</strong><br>${num.format(c.n)} de ${num.format(total)} recaladas (${porc.format(c.n / total)})<br>${sentido === "llegan" ? "Puerto anterior a Buenos Aires" : "Puerto siguiente a Buenos Aires"}<br><br>Principales líneas:<br>${top}${PAIS[p] && PAIS[p] !== (PAIS_CORTO[p] || PAIS[p]) ? `<br><br>${esc(PAIS[p])}` : ""}${PUERTOS[p][3] ? `<br><br>${esc(PUERTOS[p][3])}` : ""}`;
    };
    m.svg.append("g").selectAll("path").data(enMapa.filter(([p]) => p !== "BUENOS AIRES")).join("path")
      .attr("d", ([p]) => { const q = m.proj(PUERTOS[p]); return sentido === "llegan" ? curva(q, pBA) : curva(pBA, q); })
      .attr("fill", "none").attr("stroke", color).attr("stroke-opacity", 0.75).attr("stroke-linecap", "round").attr("stroke-width", ([, c]) => w(c.n))
      .on("mousemove", (ev, [p, c]) => m.mostrar(ev, tipHtml(p, c))).on("mouseleave", m.ocultar);
    const g2 = m.svg.append("g").selectAll("g").data(enMapa).join("g").attr("transform", ([p]) => `translate(${m.proj(PUERTOS[p])})`)
      .on("mousemove", (ev, [p, c]) => m.mostrar(ev, tipHtml(p, c))).on("mouseleave", m.ocultar);
    g2.append("circle").attr("r", ([, c]) => 3 + w(c.n) / 2).attr("fill", color).attr("stroke", "#fff").attr("stroke-width", 2);
    g2.filter(([, c]) => c.n / total >= 0.02).append("text").attr("class", "lbl-mapa").attr("x", 10).attr("y", ([p]) => (p === "MONTEVIDEO" ? 18 : p === "SANTOS" ? 14 : 4)).text(([p, c]) => `${nombreSolo(p)} · ${c.n}`);
    const b = m.svg.append("g").attr("transform", `translate(${pBA})`);
    b.append("circle").attr("r", 7).attr("fill", "#1B1F33").attr("stroke", "#fff").attr("stroke-width", 2.5);
    b.append("text").attr("class", "lbl-mapa fuerte").attr("x", -10).attr("y", 18).attr("text-anchor", "end").text("Buenos Aires");

    // Lado: lista completa
    const lado = $("r-lado");
    lado.replaceChildren(el("p", { class: "conteo", text: `${num.format(total)} recaladas programadas` }));
    barras(lado, [...cuenta].sort((x, y) => y[1].n - x[1].n).map(([p, c]) => ({
      k: nombreSolo(p), v: c.n, color: PUERTOS[p] ? color : GRIS,
      tip: `<strong>${esc(nombre(p))}</strong><br>${num.format(c.n)} de ${num.format(total)} recaladas (${porc.format(c.n / total)})${PUERTOS[p] ? "" : "<br>Fuera del mapa"}${PAIS[p] && PAIS[p] !== (PAIS_CORTO[p] || PAIS[p]) ? `<br><br>${esc(PAIS[p])}` : ""}`,
    })), 150);
    lado.append(el("p", { class: "nota-panel", text: "En gris: puertos fuera del área del mapa." }));
    lado.append(el("p", { class: "nota-panel", text: "Grosor de la línea: cantidad de recaladas. Los puertos de Uruguay y Brasil se ubican en su ciudad; Malvinas se ubica en Puerto Argentino como referencia porque la fuente no precisa el puerto." }));
    const ushOtros = filas.filter((r) => r[col] === "USHUAIA" && /Otros/.test(r[sentido === "llegan" ? "Región procedencia" : "Región destino"])).length;
    if (ushOtros) lado.append(el("p", { class: "aviso", text: `${ushOtros} recalada con puerto “USHUAIA” figura clasificada en la región “Otros (extra-regional)”. Acá se ubica en Ushuaia por el nombre del puerto; esa clasificación queda por revisar.` }));

    // Pares completos
    const pares = d3.rollup(filas, (v) => v.length, (r) => `${nombre(r["Procedencia (normalizada)"])} → Buenos Aires → ${nombre(r["Destino (normalizado)"])}`);
    const top = [...pares].sort((x, y) => y[1] - x[1]).slice(0, 15);
    $("r-pares").replaceChildren();
    barras($("r-pares"), top.map(([k, n]) => ({ k, v: n, color, tip: `<strong>${esc(k)}</strong><br>${num.format(n)} recaladas (${porc.format(n / total)} del total)` })), 300);
    $("r-pares").append(el("p", { class: "nota-panel", text: `Se muestran los 15 recorridos más frecuentes de ${pares.size}. Ida y vuelta a Montevideo es el circuito corto del Río de la Plata.` }));
  }

  // ---------- 2. Itinerario de un buque ----------
  const temporadaDeFecha = (iso) => { const y = +iso.slice(0, 4), mth = +iso.slice(5, 7); const ini = mth >= 7 ? y : y - 1; return `${ini}-${String(ini + 1).slice(2)}`; };

  function eventos(buque) {
    const ev = [];
    const itinPor = new Map(itin.map((r) => [`${r["Temporada BA"]}|${r["Nº fila BA"]}|${r["Rol del puerto patagónico en el itinerario"]}`, r]));
    for (const r of ba.filter((x) => x["Buque (normalizado)"] === buque)) {
      const cruces = ["procedencia", "destino"].map((rol) => itinPor.get(`${r["Temporada"]}|${r["Nº (fuente)"]}|${rol}`)).filter(Boolean);
      ev.push({ fecha: r["Fecha entrada"], hasta: r["Fecha salida"], puerto: "BUENOS AIRES", base: "ba", tipo: "Programado",
        prev: r["Procedencia (normalizada)"], next: r["Destino (normalizado)"], temporada: r["Temporada"],
        detalle: `Llega desde ${nombre(r["Procedencia (normalizada)"])}; sigue a ${nombre(r["Destino (normalizado)"])}.`, cruces });
    }
    for (const r of mdn.filter((x) => x["Buque (normalizado)"] === buque)) {
      ev.push({ fecha: r["Fecha"], puerto: "PUERTO MADRYN", base: "mdn", tipo: "Real", temporada: (r["Temporada"] || "").replace("/", "-"),
        detalle: r["Estado"] === "realizada" ? "Recalada realizada." : `Estado en la fuente: ${r["Estado"].replace(/_/g, " ")}.`, estado: r["Estado"] });
    }
    for (const r of ush.filter((x) => x["Buque (normalizado)"] === buque)) {
      ev.push({ fecha: r["Arribo"], hasta: r["Partida"], puerto: "USHUAIA", base: "ush", tipo: "Programado", temporada: "2026-27",
        detalle: `Arribo programado (${(r["Tipo de viaje"] || "").toLowerCase()}), ${r["Horas en puerto"]} horas en puerto.` });
    }
    return ev.filter((e) => e.fecha).sort((x, y) => d3.ascending(x.fecha, y.fecha));
  }

  function iniciarItinerario() {
    const bases = new Map(), escalas = new Map();
    const sumar = (b, k) => { if (!b) return; const s = bases.get(b) || new Set(); s.add(k); bases.set(b, s); escalas.set(b, (escalas.get(b) || 0) + 1); };
    ba.forEach((r) => sumar(r["Buque (normalizado)"], "Buenos Aires"));
    mdn.filter((r) => +String(r["Temporada"]).slice(0, 4) >= 2023).forEach((r) => sumar(r["Buque (normalizado)"], "Madryn"));
    ush.forEach((r) => sumar(r["Buque (normalizado)"], "Ushuaia"));
    const enBA = [...bases].filter(([, s]) => s.has("Buenos Aires")).sort((x, y) => y[1].size - x[1].size || escalas.get(y[0]) - escalas.get(x[0]) || x[0].localeCompare(y[0]));
    for (const [b, s] of enBA) opcion($("i-buque"), b, `${b} (${[...s].join(", ")}; ${escalas.get(b)} ${escalas.get(b) === 1 ? "escala" : "escalas"} desde 2023-24)`);
    $("i-buque").addEventListener("change", () => { llenarTemporadas(); dibujarItinerario(); });
    $("i-temp").addEventListener("change", dibujarItinerario);
    const q = new URLSearchParams(location.search).get("buque");
    if (q && enBA.some(([b]) => b === q)) $("i-buque").value = q;
    llenarTemporadas(); dibujarItinerario();
  }

  function llenarTemporadas() {
    const ev = eventos($("i-buque").value);
    const temps = [...new Set(ev.filter((e) => e.base === "ba").map((e) => e.temporada))].sort();
    $("i-temp").replaceChildren();
    temps.forEach((t) => opcion($("i-temp"), t, t));
    // Por defecto, la temporada con más bases distintas.
    const mejor = temps.map((t) => [t, new Set(ev.filter((e) => temporadaDeFecha(e.fecha) === t).map((e) => e.base)).size]).sort((x, y) => y[1] - x[1])[0];
    if (mejor) $("i-temp").value = mejor[0];
  }

  function dibujarItinerario() {
    const buque = $("i-buque").value, t = $("i-temp").value;
    const u = new URL(location.href); u.searchParams.set("buque", buque); history.replaceState(null, "", u);
    const ev = eventos(buque).filter((e) => temporadaDeFecha(e.fecha) === t);
    const m = mapaBase($("i-mapa"), 520);
    const P = (p) => (PUERTOS[p] ? m.proj(PUERTOS[p]) : null);
    const capa = m.svg.append("g");
    // Secuencia por fecha entre las escalas registradas (gris punteado).
    const enSecuencia = ev.filter((e) => !e.estado || e.estado === "realizada"); // sin canceladas
    for (let i = 1; i < enSecuencia.length; i++) {
      const p = P(enSecuencia[i - 1].puerto), q = P(enSecuencia[i].puerto);
      if (p && q && enSecuencia[i - 1].puerto !== enSecuencia[i].puerto) capa.append("path").attr("d", curva(p, q, 0.6)).attr("fill", "none").attr("stroke", GRIS).attr("stroke-width", 1.5).attr("stroke-dasharray", "2 4");
    }
    // Puerto anterior y siguiente de Buenos Aires (programado).
    for (const e of ev.filter((x) => x.base === "ba")) {
      const b = P("BUENOS AIRES");
      for (const [p, dir] of [[e.prev, "llega"], [e.next, "sigue"]]) {
        const q = P(p); if (!q || p === "BUENOS AIRES") continue;
        capa.append("path").attr("d", dir === "llega" ? curva(q, b) : curva(b, q)).attr("fill", "none")
          .attr("stroke", dir === "llega" ? TURQ : FUC).attr("stroke-width", 2.5).attr("stroke-opacity", 0.8).attr("stroke-dasharray", "8 5")
          .on("mousemove", (evt) => m.mostrar(evt, `<strong>${dir === "llega" ? `${esc(nombre(p))} → Buenos Aires` : `Buenos Aires → ${esc(nombre(p))}`}</strong><br>Dato programado de Buenos Aires, ${fecha(e.fecha)}`)).on("mouseleave", m.ocultar);
      }
    }
    // Puntos de las escalas registradas.
    const porPuerto = d3.group(ev, (e) => e.puerto);
    for (const [p, lista] of porPuerto) {
      const q = P(p); if (!q) continue;
      const gg = m.svg.append("g").attr("transform", `translate(${q})`)
        .on("mousemove", (evt) => m.mostrar(evt, `<strong>${esc(nombre(p))}</strong><br>${lista.map((e) => `${fecha(e.fecha)} · ${e.tipo.toLowerCase()}`).join("<br>")}`)).on("mouseleave", m.ocultar);
      gg.append("circle").attr("r", 8).attr("fill", lista[0].tipo === "Real" ? TURQ : "#fff").attr("stroke", lista[0].tipo === "Real" ? "#fff" : FUC).attr("stroke-width", 3);
      gg.append("text").attr("class", "lbl-mapa fuerte").attr("x", 12).attr("y", 4).text(`${nombreSolo(p)} (${lista.length})`);
    }
    // Puertos anterior/siguiente que no son escalas registradas.
    const otros = new Set(ev.filter((e) => e.base === "ba").flatMap((e) => [e.prev, e.next]).filter((p) => p && !porPuerto.has(p)));
    for (const p of otros) {
      const q = P(p); if (!q) continue;
      const gg = m.svg.append("g").attr("transform", `translate(${q})`);
      gg.append("circle").attr("r", 4).attr("fill", GRIS);
      gg.append("text").attr("class", "lbl-mapa").attr("x", 8).attr("y", 16).text(nombreSolo(p));
    }

    const lado = $("i-lado");
    lado.replaceChildren(
      el("ul", { class: "leyenda leyenda-col" },
        el("li", {}, el("span", { class: "muestra", style: `background:${TURQ}` }), "Llega a Buenos Aires desde (programado)"),
        el("li", {}, el("span", { class: "muestra", style: `background:${FUC}` }), "Sigue desde Buenos Aires a (programado)"),
        el("li", {}, el("span", { class: "muestra", style: `background:${GRIS}` }), "Orden por fecha entre escalas registradas: no es una ruta confirmada"),
        el("li", {}, el("span", { class: "muestra borde", style: `border-color:${FUC}` }), "Punto con borde: escala programada"),
        el("li", {}, el("span", { class: "muestra", style: `background:${TURQ}` }), "Punto lleno: escala real (Madryn)")));
    const faltan = [];
    if (t > "2024-25") faltan.push("Madryn no tiene datos publicados después de 2024-25");
    if (t !== "2026-27") faltan.push("Ushuaia solo tiene detalle por buque y fecha para 2026-27");
    if (faltan.length) lado.append(el("p", { class: "aviso", text: `En ${t}: ${faltan.join("; ")}. Si el buque pasó por allí, no aparece.` }));
    const fuera = [...new Set(ev.filter((e) => e.base === "ba").flatMap((e) => [e.prev, e.next]).filter((p) => p && !PUERTOS[p]))];
    if (fuera.length) lado.append(el("p", { class: "nota-panel", text: `Fuera del mapa: ${fuera.map(nombre).join(", ")}.` }));

    // Línea de tiempo: un punto por escala; el detalle aparece al pasar el mouse.
    const cont = $("i-tabla");
    cont.replaceChildren(el("h3", { class: "subtitulo", text: `${buque}, temporada ${t}: ${ev.length} ${ev.length === 1 ? "escala registrada" : "escalas registradas"}` }));
    lineaDeTiempo(cont, ev);
    cont.append(el("p", { class: "nota-panel", text: "Pasá el mouse sobre cada punto para ver la fecha, lo que dice la fuente y el cruce con otra base. El cruce con otra base es elaboración propia: busca el mismo buque en Madryn o Ushuaia en fechas cercanas. Confirma que estuvo en ambos puertos, no que sea el mismo viaje." }));
  }

  function lineaDeTiempo(cont, ev) {
    if (!ev.length) return;
    const caja = el("div", { class: "grafico" });
    cont.append(caja);
    const tip = el("div", { class: "tooltip", role: "presentation" });
    caja.append(tip);
    const puertos = [...new Set(ev.map((e) => e.puerto))];
    const ancho = Math.max(320, caja.clientWidth || 800), fila = 40, mg = { t: 10, r: 20, b: 30, l: 130 };
    const alto = mg.t + mg.b + fila * puertos.length;
    const f = (iso) => new Date(iso.slice(0, 10) + "T12:00:00");
    const ext = d3.extent(ev.flatMap((e) => [f(e.fecha), f(e.hasta || e.fecha)]));
    const x = d3.scaleTime().domain([d3.timeDay.offset(ext[0], -3), d3.timeDay.offset(ext[1], 3)]).range([mg.l, ancho - mg.r]);
    const y = d3.scaleBand().domain(puertos).range([mg.t, alto - mg.b]).padding(0.3);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", "Escalas del buque ordenadas por fecha. Pasá el mouse sobre cada punto para ver el detalle.");
    const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    svg.append("g").attr("class", "grilla").selectAll("line").data(x.ticks(6)).join("line").attr("x1", x).attr("x2", x).attr("y1", mg.t).attr("y2", alto - mg.b);
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - mg.b})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat((d) => `${d.getDate()} ${meses[d.getMonth()]}`)).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "eje").attr("transform", `translate(${mg.l},0)`).call(d3.axisLeft(y).tickFormat(nombreSolo).tickSizeOuter(0));
    svg.append("g").selectAll("circle").data(ev).join("circle")
      .attr("cx", (e) => x(f(e.fecha))).attr("cy", (e) => y(e.puerto) + y.bandwidth() / 2).attr("r", 7)
      .attr("fill", (e) => (e.tipo === "Real" ? TURQ : "#fff")).attr("stroke", (e) => (e.tipo === "Real" ? "#fff" : FUC)).attr("stroke-width", 2.5)
      .on("mousemove", (evt, e) => {
        const cr = e.cruces && e.cruces.length ? e.cruces.map((c) => `${esc(c["Puerto patagónico"])}: ${esc(c["Estado"])}${c["Fecha en la base de contraste"] ? ` (${fecha(c["Fecha en la base de contraste"])})` : ""}`).join("<br>") : "";
        tip.innerHTML = `<strong>${esc(nombre(e.puerto))}</strong><br>${fecha(e.fecha)}${e.hasta && e.hasta.slice(0, 10) !== e.fecha.slice(0, 10) ? ` al ${fecha(e.hasta)}` : ""} · ${e.tipo.toLowerCase()}<br>${esc(e.detalle)}${cr ? `<br><br>Cruce con otra base:<br>${cr}` : ""}<br><br>Fuente: ${esc(FUENTES[e.base])}`;
        const [px, py] = d3.pointer(evt, caja);
        tip.style.left = `${Math.min(px + 12, ancho - 280)}px`; tip.style.top = `${py + 12}px`; tip.style.opacity = 1;
      })
      .on("mouseleave", () => { tip.style.opacity = 0; });
    caja.prepend(svg.node());
  }

  // Barras horizontales simples con tooltip (sin tablas).
  function barras(cont, filas, margenIzq) {
    if (!filas.length) return;
    const caja = el("div", { class: "grafico" });
    cont.append(caja);
    const tip = el("div", { class: "tooltip", role: "presentation" });
    caja.append(tip);
    const ancho = Math.max(260, caja.clientWidth || 400);
    // Si algún nombre no entra a la izquierda, el nombre va entero arriba de su barra (nunca se corta).
    const arriba = filas.some((f) => f.k.length > Math.floor((margenIzq - 8) / 6.3));
    const mg = arriba ? { t: 4, r: 50, b: 4, l: 6 } : { t: 4, r: 40, b: 4, l: margenIzq };
    // En pantallas angostas, el nombre se parte en varias líneas, entero.
    const porLinea = Math.max(20, Math.floor((ancho - 12) / 6.6));
    const partir = (t) => { const out = []; let lin = ""; for (const p of t.split(" ")) { if (lin && (lin + " " + p).length > porLinea) { out.push(lin); lin = p; } else lin = lin ? lin + " " + p : p; } if (lin) out.push(lin); return out; };
    const lineas = filas.map((f) => (arriba ? partir(f.k) : [f.k]));
    const altoFila = lineas.map((l) => (arriba ? 14 * l.length + 26 : 22));
    const inicio = altoFila.map((h, i) => mg.t + d3.sum(altoFila.slice(0, i)));
    const alto = mg.t + mg.b + d3.sum(altoFila);
    const x = d3.scaleLinear().domain([0, d3.max(filas, (f) => f.v) || 1]).range([mg.l, ancho - mg.r]);
    const yb = d3.scaleBand().domain(filas.map((f, i) => i)).range([mg.t, alto - mg.b]).padding(0.2);
    const y = arriba ? Object.assign((i) => inicio[i] + 14 * lineas[i].length + 2, { bandwidth: () => 16 }) : yb;
    const svg = d3.create("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", "Gráfico de barras. Pasá el mouse sobre cada barra para ver el detalle.");
    if (arriba) {
      svg.append("g").selectAll("text").data(filas).join("text").attr("class", "lbl-eje").attr("x", mg.l).attr("y", (f, i) => inicio[i] + 11)
        .each(function (f, i) { d3.select(this).selectAll("tspan").data(lineas[i]).join("tspan").attr("x", mg.l).attr("dy", (l, j) => (j ? 14 : 0)).text((l) => l); });
    } else {
      svg.append("g").selectAll("text").data(filas).join("text").attr("class", "lbl-eje").attr("x", mg.l - 6).attr("y", (f, i) => y(i) + y.bandwidth() / 2)
        .attr("dy", "0.35em").attr("text-anchor", "end").text((f) => f.k);
    }
    svg.append("g").selectAll("rect").data(filas).join("rect").attr("x", mg.l).attr("y", (f, i) => y(i)).attr("height", y.bandwidth())
      .attr("width", (f) => Math.max(1, x(f.v) - mg.l)).attr("rx", 2).attr("fill", (f) => f.color)
      .on("mousemove", (ev, f) => {
        tip.innerHTML = f.tip;
        const [px, py] = d3.pointer(ev, caja);
        tip.style.left = `${Math.min(px + 12, ancho - 250)}px`; tip.style.top = `${py + 12}px`; tip.style.opacity = 1;
      })
      .on("mouseleave", () => { tip.style.opacity = 0; });
    svg.append("g").selectAll("text.valor").data(filas).join("text").attr("class", "valor").attr("x", (f) => x(f.v) + 4).attr("y", (f, i) => y(i) + y.bandwidth() / 2).attr("dy", "0.35em").text((f) => num.format(f.v));
    caja.prepend(svg.node());
  }

  async function iniciar() {
    const leer = async (r) => { const x = await fetch(r); if (!x.ok) throw new Error(`No se pudo leer ${r}`); return x.json(); };
    const [s, b, m, u, it] = await Promise.all(["mapas/sudam.json", "data/ba_recaladas.json", "data/mdn_recaladas.json", "data/ush_cronograma_2627.json", "data/itinerarios.json"].map(leer));
    sud = s; ba = b.datos; mdn = m.datos; ush = u.datos; itin = it.datos;
    iniciarRutas();
    iniciarItinerario();
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { dibujarRutas(); dibujarItinerario(); }, 200); });
  }
  iniciar().catch((e) => { document.querySelector("main").prepend(el("p", { class: "por-verificar", text: `No se pudieron cargar los datos: ${e.message}` })); console.error(e); });
})();
