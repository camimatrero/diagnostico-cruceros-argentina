/* Malvinas: datos argentinos (Buenos Aires, programados) y cifras de la
   administración británica de las islas (no reconocida por Argentina), siempre con su etiqueta.
   Usa d3 y los JSON de web/data. No suma bases distintas. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const num = new Intl.NumberFormat("es-AR");
  const dec = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dec1 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const porc = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });
  const TURQ = "#006B7D", FUC = "#D6006E", GRIS = "#9aa1ad";
  const ETQ_BRIT = "Fuente de la administración británica de las islas, no reconocida por Argentina";

  let ext, ba, buques, navieras, mdn, ushr, ushc, sud;

  function el(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v);
    }
    for (const h of hijos) if (h !== null && h !== undefined) e.append(h);
    return e;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fecha = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("-") : "—");
  const etq = (clase, texto) => el("span", { class: `etiqueta ${clase}`, text: texto });
  // Solo el nombre del organismo, sin documento ni página.
  const fuenteExt = (clave) => (ext.fuentes[clave] ? ext.fuentes[clave].nombre : "Por verificar");
  const esMalv = (r) => /Malvinas/.test(r["Región procedencia"] || "") || /Malvinas/.test(r["Región destino"] || "");

  // Barras horizontales agrupadas (varias temporadas por categoría), con tooltip. Sin tablas.
  function agrupadas(cont, cats, series, valor, { formato = num.format, unidad = "", notaTip = () => "" } = {}) {
    const COL = ["#008da8", "#d6006e", "#e8a000", "#6a4ce2"];
    const caja = el("div", { class: "grafico" });
    cont.append(el("ul", { class: "leyenda" }, ...series.map((s, i) => el("li", {}, el("span", { class: "muestra", style: `background:${COL[i % 4]}` }), s))), caja);
    const ancho = Math.max(320, caja.clientWidth || cont.clientWidth || 700);
    const barra = 12, m = { t: 6, r: 70, b: 6, l: 160 };
    const y0 = d3.scaleBand().domain(cats).range([m.t, m.t + cats.length * (series.length * (barra + 2) + 14)]).paddingInner(0.15);
    const alto = y0.range()[1] + m.b;
    const y1 = d3.scaleBand().domain(series).range([0, y0.bandwidth()]).padding(0.1);
    const max = d3.max(cats.flatMap((c) => series.map((s) => valor(c, s) || 0))) || 1;
    const x = d3.scaleLinear().domain([0, max]).range([m.l, ancho - m.r]);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", "Gráfico de barras. Pasá el mouse sobre cada barra para ver el valor.");
    svg.append("g").selectAll("text").data(cats).join("text").attr("class", "valor").attr("x", m.l - 8).attr("y", (c) => y0(c) + y0.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text((c) => c);
    const t = tip(caja);
    const datos = cats.flatMap((c) => series.map((s, i) => ({ c, s, i, v: valor(c, s) })));
    svg.append("g").selectAll("rect").data(datos.filter((d) => d.v != null)).join("rect")
      .attr("x", m.l).attr("y", (d) => y0(d.c) + y1(d.s)).attr("height", y1.bandwidth()).attr("width", (d) => Math.max(1, x(d.v) - m.l)).attr("rx", 2)
      .attr("fill", (d) => COL[d.i % 4])
      .on("mousemove", (ev, d) => t.mostrar(ev, `<strong>${esc(d.c)}</strong><br>${esc(d.s)}: ${formato(d.v)}${unidad ? ` ${unidad}` : ""}${notaTip(d.c, d.s) ? `<br>${esc(notaTip(d.c, d.s))}` : ""}`, ancho))
      .on("mouseleave", t.ocultar);
    svg.append("g").selectAll("text").data(datos.filter((d) => d.v == null)).join("text").attr("class", "lbl-eje").attr("x", m.l + 4).attr("y", (d) => y0(d.c) + y1(d.s) + y1.bandwidth() / 2).attr("dy", "0.35em")
      .text((d) => `${d.s}: ${notaTip(d.c, d.s) || "sin dato"}`);
    caja.prepend(svg.node());
  }

  // Línea de tiempo con un punto por hecho; el detalle va en el tooltip.
  function puntos(cont, datos, { filas: filasY, fechaDe, filaDe, html, color }) {
    const caja = el("div", { class: "grafico" });
    cont.append(caja);
    const ancho = Math.max(320, caja.clientWidth || cont.clientWidth || 700), fila = 44, m = { t: 10, r: 20, b: 30, l: 90 };
    const alto = m.t + m.b + fila * filasY.length;
    const f = (iso) => new Date(iso.slice(0, 10) + "T12:00:00");
    const x = d3.scaleTime().domain(d3.extent(datos, (d) => f(fechaDe(d)))).nice().range([m.l, ancho - m.r]);
    const y = d3.scaleBand().domain(filasY).range([m.t, alto - m.b]).padding(0.3);
    const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    const svg = d3.create("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", "Cada punto es una recalada. Pasá el mouse para ver el detalle.");
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat((d) => `${meses[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`)).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "eje").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickSizeOuter(0));
    const t = tip(caja);
    svg.append("g").selectAll("circle").data(datos).join("circle").attr("cx", (d) => x(f(fechaDe(d)))).attr("cy", (d) => y(filaDe(d)) + y.bandwidth() / 2).attr("r", 8)
      .attr("fill", color).attr("stroke", "#fff").attr("stroke-width", 2)
      .on("mousemove", (ev, d) => t.mostrar(ev, html(d), ancho)).on("mouseleave", t.ocultar);
    caja.prepend(svg.node());
  }

  function tip(cont) {
    const t = el("div", { class: "tooltip", role: "presentation" });
    cont.append(t);
    return {
      mostrar(ev, html, ancho) {
        t.innerHTML = html; t.style.opacity = 1;
        const [x, y] = d3.pointer(ev, cont);
        t.style.left = `${Math.min(x + 12, ancho - 260)}px`; t.style.top = `${y + 12}px`;
      },
      ocultar() { t.style.opacity = 0; },
    };
  }

  // Barras verticales de una sola serie, con tooltip y etiquetas selectivas.
  function columnas(cont, datos, { alto = 300, formato = num.format, nombreValor = "Pasajeros", rotulos = [], notaPorDato = {}, html = false } = {}) {
    cont.replaceChildren();
    const ancho = Math.max(320, cont.clientWidth || 700);
    const m = { t: 18, r: 10, b: 56, l: 64 };
    const x = d3.scaleBand().domain(datos.map((d) => d[0])).range([m.l, ancho - m.r]).padding(0.18);
    const y = d3.scaleLinear().domain([0, d3.max(datos, (d) => d[1]) * 1.08]).nice().range([alto - m.b, m.t]);
    const svg = d3.select(cont).append("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", `${nombreValor} por temporada`);
    svg.append("g").attr("class", "grilla").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(ancho - m.l - m.r)).tickFormat("")).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "eje").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => num.format(v)));
    const cada = Math.ceil(datos.length / Math.max(4, Math.floor((ancho - m.l) / 46)));
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - m.b})`)
      .call(d3.axisBottom(x).tickValues(datos.map((d) => d[0]).filter((_, i) => i % cada === 0 || i === datos.length - 1)))
      .selectAll("text").attr("transform", "rotate(-40)").attr("text-anchor", "end").attr("dx", "-4").attr("dy", "6");
    const t = tip(cont);
    const r = Math.min(4, x.bandwidth() / 2);
    svg.append("g").selectAll("path").data(datos).join("path")
      .attr("fill", TURQ)
      .attr("d", (d) => {
        const x0 = x(d[0]), w = x.bandwidth(), y0 = y(0), y1 = y(d[1]), h = y0 - y1;
        if (h <= 0) return "";
        const rr = Math.min(r, h);
        return `M${x0},${y0}V${y1 + rr}Q${x0},${y1} ${x0 + rr},${y1}H${x0 + w - rr}Q${x0 + w},${y1} ${x0 + w},${y1 + rr}V${y0}Z`;
      });
    svg.append("g").selectAll("rect").data(datos).join("rect")
      .attr("x", (d) => x(d[0]) - x.step() * x.paddingInner() / 2).attr("width", x.step()).attr("y", m.t).attr("height", alto - m.b - m.t).attr("fill", "transparent")
      .on("mousemove", (ev, d) => t.mostrar(ev, `<strong>${esc(d[0])}</strong><br>${esc(nombreValor)}: ${formato(d[1])}${notaPorDato[d[0]] ? `<br>${html ? notaPorDato[d[0]] : esc(notaPorDato[d[0]])}` : ""}`, ancho))
      .on("mouseleave", t.ocultar);
    svg.append("g").selectAll("text").data(datos.filter((d) => rotulos.includes(d[0]))).join("text")
      .attr("class", "valor").attr("text-anchor", "middle").attr("x", (d) => x(d[0]) + x.bandwidth() / 2).attr("y", (d) => y(d[1]) - 5).text((d) => formato(d[1]));
  }

  // Barras horizontales (nacionalidades), con una categoría resaltada.
  function barrasH(cont, datos, { resaltar, formato = num.format, unidad = "pasajeros" } = {}) {
    cont.replaceChildren();
    const ancho = Math.max(320, cont.clientWidth || 700);
    const fila = 26, m = { t: 6, r: 70, b: 6, l: 120 };
    const alto = m.t + m.b + fila * datos.length;
    const x = d3.scaleLinear().domain([0, d3.max(datos, (d) => d[1])]).range([m.l, ancho - m.r]);
    const y = d3.scaleBand().domain(datos.map((d) => d[0])).range([m.t, alto - m.b]).padding(0.25);
    const svg = d3.select(cont).append("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto).attr("role", "img").attr("aria-label", "Nacionalidad de los pasajeros");
    svg.append("g").selectAll("text").data(datos).join("text").attr("class", "valor").attr("x", m.l - 8).attr("y", (d) => y(d[0]) + y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
      .attr("font-weight", (d) => (d[0] === resaltar ? 700 : 400)).text((d) => d[0]);
    svg.append("g").selectAll("path").data(datos).join("path")
      .attr("fill", (d) => (d[0] === resaltar ? FUC : d[0] === "Otros" ? GRIS : TURQ))
      .attr("d", (d) => {
        const x0 = x(0), x1 = x(d[1]), y0 = y(d[0]), h = y.bandwidth(), rr = Math.min(4, x1 - x0);
        return `M${x0},${y0}H${x1 - rr}Q${x1},${y0} ${x1},${y0 + rr}V${y0 + h - rr}Q${x1},${y0 + h} ${x1 - rr},${y0 + h}H${x0}Z`;
      });
    svg.append("g").selectAll("text").data(datos).join("text").attr("class", "valor").attr("x", (d) => x(d[1]) + 6).attr("y", (d) => y(d[0]) + y.bandwidth() / 2).attr("dy", "0.35em")
      .text((d) => formato(d[1]));
    void unidad;
  }

  // ---------- Tiles ----------
  function tiles() {
    const serie = ext.malvinas_pasajeros_serie.datos;
    const ult = serie[serie.length - 1], ant = serie[serie.length - 2];
    const nac = ext.malvinas_nacionalidad.temporadas[0];
    const pos = nac.datos.filter((d) => d[0] !== "Otros").findIndex((d) => d[0] === "Argentina") + 1;
    const baM = ba.filter(esMalv);
    const geo = ext.georgias.serie.datos[ext.georgias.serie.datos.length - 1];
    const lista = [
      ["Pasajeros que llegaron a las islas, " + ult[0], num.format(ult[1]), `${porc.format(ult[1] / ant[1] - 1)} frente a ${ant[0]}. Real · fuente británica.`],
      ["Llegadas de buques informadas, 2025-26", num.format(ext.malvinas_buques_y_expedicion.datos[2].llegadas_buques), "La fuente no aclara si son todas o solo las de expedición: Por verificar. Real · fuente británica."],
      ["Puesto de Argentina por nacionalidad, " + nac.temporada, `${pos}.º`, `${num.format(nac.datos.find((d) => d[0] === "Argentina")[1])} pasajeros. Real · fuente británica.`],
      ["Recaladas en Buenos Aires ligadas a las islas", num.format(baM.length), "Temporadas 2023-24 a 2026-27. Programado (Administración General de Puertos)."],
      ["Pasajeros en las Islas Georgias del Sur, " + geo[0], num.format(geo[2]), "Solo buques de expedición. Real · fuente británica."],
    ];
    $("m-tiles").replaceChildren(...lista.map(([t, v, p]) => el("div", { class: "tile" }, el("p", { class: "tile-t", text: t }), el("p", { class: "tile-v", text: v }), el("p", { class: "tile-p", text: p }))));
  }

  // ---------- Serie de pasajeros ----------
  function serie() {
    const s = ext.malvinas_pasajeros_serie;
    $("f-serie").replaceChildren(`Fuente: ${fuenteExt(s.fuente)}. ${ETQ_BRIT}. ${s.definicion}`);
    columnas($("g-serie"), s.datos, { rotulos: ["2008-09", "2019-20", "2023-24", "2025-26"], notaPorDato: { "2020-21": "La fuente informa 0: temporada sin cruceros.", "2025-26": "La fuente informa que se cancelaron 18 buques programados (unos 9.000 pasajeros menos)." } });
    $("tb-serie").replaceChildren(el("p", { class: "nota-panel", text: `${s.control} Son visitantes de día: bajan del buque y vuelven a dormir a bordo.` }));
  }

  // ---------- Comparación ----------
  function comparacion() {
    const s = new Map(ext.malvinas_pasajeros_serie.datos);
    const geo = new Map(ext.georgias.serie.datos.map((d) => [d[0], d[2]]));
    const ushSuma = d3.rollup(ushr, (v) => d3.sum(v, (r) => r["Pasajeros"] || 0), (r) => r["Temporada"]);
    const mdnSuma = d3.rollup(mdn.filter((r) => r["Estado"] === "realizada"), (v) => d3.sum(v, (r) => r["Pasajeros"] || 0), (r) => (r["Temporada"] || "").replace("/", "-"));
    const baPar = d3.rollup(ba.filter((r) => r["Pasajeros (calculado)"]), (v) => [d3.sum(v, (r) => r["Pasajeros (calculado)"]), v.length], (r) => r["Temporada"]);
    const baTot = d3.rollup(ba, (v) => v.length, (r) => r["Temporada"]);
    const T = ["2024-25", "2025-26"];
    const filas = [
      { lugar: "Islas Malvinas", tipo: "Real · fuente británica", cuenta: "Llegadas de pasajeros de cruceros", fuente: "Falkland Islands Tourist Board",
        v: { "2024-25": [s.get("2024-25")], "2025-26": [s.get("2025-26")] } },
      { lugar: "Islas Georgias del Sur", tipo: "Real · fuente británica", cuenta: "Pasajeros de buques de expedición", fuente: "Government of South Georgia & the South Sandwich Islands",
        v: { "2024-25": [geo.get("2024-25")], "2025-26": [null, "Por verificar: no hay dato publicado para esta temporada."] } },
      { lugar: "Ushuaia", tipo: "Real", cuenta: "Pasajeros (todos los segmentos)", fuente: "Instituto Fueguino de Turismo",
        v: { "2024-25": [157082, `Total publicado. La suma por buque da ${num.format(ushSuma.get("2024-25"))} porque falta el detalle de un viaje.`],
          "2025-26": [ushSuma.get("2025-26"), "Suma por buque. Referencia no oficial: la Cruise Lines International Association (CLIA, asociación privada del sector) informa 218.655, con otra forma de contar."] } },
      { lugar: "Puerto Madryn", tipo: "Real", cuenta: "Pasajeros de recaladas realizadas", fuente: "Administración Portuaria Puerto Madryn",
        v: { "2024-25": [mdnSuma.get("2024-25")], "2025-26": [45236, "Sin dato oficial publicado. Es la referencia no oficial de la Cruise Lines International Association (CLIA).", true] } },
      { lugar: "Buenos Aires", tipo: "Programado", cuenta: "Pasajeros (dato no homogéneo)", fuente: "Administración General de Puertos y Agencia Nacional de Puertos y Navegación (ANPYN)",
        v: { "2024-25": [baPar.get("2024-25")[0], `NO es el total: suma parcial de ${baPar.get("2024-25")[1]} de ${baTot.get("2024-25")} recaladas programadas con dato.`, true],
          "2025-26": [227553, "La fuente de 2025-26 no trae pasajeros. Es la referencia no oficial de la Cruise Lines International Association (CLIA).", true] } },
    ];
    const cont = $("tb-comp"); cont.replaceChildren();
    const porLugar = new Map(filas.map((f) => [f.lugar, f]));
    agrupadas(cont, filas.map((f) => f.lugar), T, (c, t) => porLugar.get(c).v[t][0], {
      unidad: "pasajeros",
      notaTip: (c, t) => { const f = porLugar.get(c), d = f.v[t]; return d[0] == null ? d[1] : `${f.cuenta}. ${f.tipo}.${d[1] ? ` ${d[1]}` : ""}${d[2] ? " (cifra marcada: no oficial o no homogénea)" : ""} Fuente: ${f.fuente}.`; },
    });
    cont.append(el("p", { class: "nota-panel", text: "Pasá el mouse sobre cada barra para ver qué cuenta cada fuente y sus advertencias. Las cifras de Buenos Aires y la de Puerto Madryn 2025-26 no son oficiales ni homogéneas: se muestran solo como referencia." }),
      el("p", { class: "nota-panel", text: "Las islas reciben sobre todo cruceros en tránsito: buena parte sale o termina en Ushuaia, Buenos Aires, Montevideo o Punta Arenas, pero ninguna fuente dice cuántos. Por eso no se calcula qué parte de los pasajeros de Ushuaia o de Buenos Aires pasa por las islas." }));
  }

  // ---------- Nacionalidad ----------
  function nacionalidad() {
    const temps = ext.malvinas_nacionalidad.temporadas;
    temps.forEach((t, i) => $("nac-temp").append(el("option", { value: String(i), text: t.temporada })));
    const dibujar = () => {
      const t = temps[+$("nac-temp").value];
      const pct = t.unidad === "porcentaje";
      const sinOtros = t.datos.filter((d) => d[0] !== "Otros");
      const pos = sinOtros.findIndex((d) => d[0] === "Argentina") + 1;
      const arg = t.datos.find((d) => d[0] === "Argentina");
      $("nac-arg").replaceChildren(el("strong", { text: `Argentina: puesto ${pos}.º de ${sinOtros.length}` }),
        ` en ${t.temporada}, con ${pct ? `el ${arg[1]}% de los pasajeros` : `${num.format(arg[1])} pasajeros`}. `,
        "En fucsia en el gráfico.", ...(t.nota ? [el("span", { class: "por-verificar", text: ` ${t.nota}` })] : []));
      barrasH($("g-nac"), t.datos, { resaltar: "Argentina", formato: pct ? (v) => `${v}%` : num.format });
      $("f-nac").replaceChildren(`Fuente: ${fuenteExt(t.fuente)}. ${ETQ_BRIT}. La fuente publica las 10 primeras nacionalidades y agrupa el resto en “Otros”.`);
    };
    $("nac-temp").addEventListener("change", dibujar);
    dibujar();
    return dibujar;
  }

  // ---------- Buques, expedición, gasto ----------
  function buquesYGasto() {
    const b = ext.malvinas_buques_y_expedicion;
    const s = new Map(ext.malvinas_pasajeros_serie.datos);
    const nota = {};
    for (const d of b.datos) nota[d.temporada] = `${d.temporada === "2025-26" ? "La fuente no aclara si son todas las llegadas o solo las de expedición: Por verificar. " : ""}Buques que visitaron lugares fuera de Puerto Argentino: ${num.format(d.buques_fuera_de_puerto_argentino)} (${porc.format(d.buques_fuera_de_puerto_argentino / d.llegadas_buques)}). Pasajeros en buques de expedición: ${num.format(d.pasajeros_expedicion)} (${dec1.format(d.parte_expedicion)}% de ${num.format(s.get(d.temporada))}).${d.nota ? ` ${d.nota.replace("El informe dice", "La fuente informa")}` : ""}`;
    $("tb-buq").replaceChildren();
    const gb = el("div", { class: "grafico" }); $("tb-buq").append(gb);
    columnas(gb, b.datos.map((d) => [d.temporada, d.llegadas_buques]), { alto: 240, nombreValor: "Llegadas de buques", rotulos: b.datos.map((d) => d.temporada), notaPorDato: nota });
    $("tb-buq").append(el("p", { class: "fuente-panel", text: `Fuente: Falkland Islands Tourist Board. ${ETQ_BRIT}.` }),
      el("p", { class: "nota-panel", text: "Los buques de expedición (menos de 500 pasajeros) son la mayoría de las llegadas, pero llevan solo el 25% de los pasajeros en 2025-26: el resto llega en cruceros grandes. Pasá el mouse sobre cada barra para ver el detalle." }),
      el("p", { class: "nota-panel" }, "2025-26: la fuente informa 129 llegadas de buques en la temporada y no aclara si son todas o solo las de expedición: ", el("span", { class: "por-verificar", text: "Por verificar" }), "."));
    const g = ext.malvinas_gasto;
    const pp = new Map(g.por_pasajero.filas.map((f) => [f[0], f.slice(1)]));
    $("tb-gasto").replaceChildren();
    agrupadas($("tb-gasto"), [...pp.keys()], g.por_pasajero.columnas, (c, t) => pp.get(c)[g.por_pasajero.columnas.indexOf(t)], { formato: dec.format, unidad: "libras esterlinas por pasajero" });
    $("tb-gasto").append(el("p", { class: "fuente-panel", text: `Fuente: ${fuenteExt(g.fuente)}. ${ETQ_BRIT}. Encuesta a pasajeros de cruceros; en libras esterlinas, sin convertir a pesos ni a dólares.` }));
    columnas($("g-gasto"), g.total_temporada.datos, { alto: 260, nombreValor: "Gasto total (libras esterlinas)", rotulos: ["2023-24", "2025-26"], notaPorDato: { "2020-21": "La fuente informa 0: temporada sin cruceros." } });
    $("g-gasto").append(el("p", { class: "fuente-panel", text: `Fuente: ${fuenteExt(g.total_temporada.fuente)}. ${ETQ_BRIT}. Es una estimación de la fuente (gasto medio por pasajero por cantidad de pasajeros).` }));
    const e = ext.malvinas_encuesta, im = e.importancia_en_el_itinerario;
    const ip = new Map(im.filas.map((f) => [f[0], f.slice(1)]));
    $("tb-imp").replaceChildren();
    agrupadas($("tb-imp"), [...ip.keys()], im.columnas, (c, t) => ip.get(c)[im.columnas.indexOf(t)], { formato: (v) => `${dec1.format(v)}%`, unidad: "de las respuestas" });
    $("tb-imp").append(el("p", { class: "fuente-panel", text: `Fuente: ${fuenteExt(e.fuente)}. ${ETQ_BRIT}. En 2025-26, el ${dec1.format(e.primera_visita_2025_26)}% visitaba las islas por primera vez y pasó en promedio ${dec1.format(e.horas_en_tierra_2025_26.todos)} horas en tierra.` }));
  }

  // ---------- Buenos Aires: mapa y gráficos ----------
  const PUERTOS = {
    "BUENOS AIRES": [-58.37, -34.60, "Buenos Aires"], "MONTEVIDEO": [-56.21, -34.91, "Montevideo"], "PUNTA DEL ESTE": [-54.95, -34.96, "Punta del Este"],
    "RIO DE JANEIRO": [-43.18, -22.90, "Río de Janeiro"], "PUERTO MADRYN": [-65.04, -42.77, "Puerto Madryn"], "USHUAIA": [-68.30, -54.81, "Ushuaia"],
    "ISLAS MALVINAS": [-57.86, -51.69, "Islas Malvinas"], "PUERTO ARGENTINO (sin precisar)": [-57.86, -51.69, "Puerto Argentino"],
  };
  const nombre = (p) => (PUERTOS[p] ? PUERTOS[p][2] : p);

  function buenosAires() {
    const filas = ba.filter(esMalv).sort((x, y) => d3.ascending(x["Fecha entrada"], y["Fecha entrada"]));
    const porTemp = d3.rollup(filas, (v) => v.length, (r) => r["Temporada"]);
    const totTemp = d3.rollup(ba, (v) => v.length, (r) => r["Temporada"]);
    // Mapa
    const cont = $("ba-mapa"); cont.replaceChildren();
    const ancho = Math.max(300, cont.clientWidth || 600), alto = 520;
    const proj = d3.geoMercator().fitExtent([[10, 10], [ancho - 10, alto - 10]], { type: "MultiPoint", coordinates: [[-70, -55.5], [-42.5, -22.5]] });
    const svg = d3.select(cont).append("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto).attr("class", "svg-mapa").attr("role", "img").attr("aria-label", "Mapa de los recorridos entre Buenos Aires y las Islas Malvinas");
    svg.append("g").selectAll("path").data(sud.features).join("path").attr("d", d3.geoPath(proj)).attr("class", "tierra");
    const t = tip(cont);
    const pares = d3.rollup(filas, (v) => v, (r) => `${r["Procedencia (normalizada)"]}|${r["Destino (normalizado)"]}`);
    const curva = (p, q, s) => { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, o = Math.min(60, l * 0.25) * s; return `M${p[0]},${p[1]} Q${mx - (dy / l) * o},${my + (dx / l) * o} ${q[0]},${q[1]}`; };
    const pBA = proj(PUERTOS["BUENOS AIRES"].slice(0, 2));
    const tramos = [];
    for (const [k, v] of pares) {
      const [o, d] = k.split("|");
      tramos.push({ de: o, a: "BUENOS AIRES", v, color: /MALVINAS|PUERTO ARGENTINO/.test(o) ? FUC : TURQ });
      tramos.push({ de: "BUENOS AIRES", a: d, v, color: /MALVINAS|PUERTO ARGENTINO/.test(d) ? FUC : TURQ });
    }
    const tTxt = (d) => `<strong>${esc(nombre(d.de))} → ${esc(nombre(d.a))}</strong><br>${d.v.length} recalada${d.v.length > 1 ? "s" : ""}: ${d.v.map((r) => esc(`${r["Buque (normalizado)"]} (${fecha(r["Fecha entrada"])})`)).join(", ")}`;
    svg.append("g").selectAll("path").data(tramos.filter((d) => PUERTOS[d.de] && PUERTOS[d.a])).join("path")
      .attr("d", (d) => { const p = proj(PUERTOS[d.de].slice(0, 2)), q = proj(PUERTOS[d.a].slice(0, 2)); return curva(p, q, d.de === "BUENOS AIRES" ? 1 : -1); })
      .attr("fill", "none").attr("stroke", (d) => d.color).attr("stroke-width", (d) => 1.5 + d.v.length * 1.2).attr("stroke-opacity", 0.8).attr("stroke-linecap", "round")
      .on("mousemove", (ev, d) => t.mostrar(ev, tTxt(d), ancho)).on("mouseleave", t.ocultar);
    const usados = new Set(tramos.flatMap((d) => [d.de, d.a]).filter((p) => PUERTOS[p] && p !== "PUERTO ARGENTINO (sin precisar)"));
    const g = svg.append("g").selectAll("g").data([...usados]).join("g").attr("transform", (p) => `translate(${proj(PUERTOS[p].slice(0, 2))})`);
    g.append("circle").attr("r", (p) => (p === "BUENOS AIRES" ? 7 : 5)).attr("fill", (p) => (p === "BUENOS AIRES" ? "#1B1F33" : /MALVINAS/.test(p) ? FUC : TURQ)).attr("stroke", "#fff").attr("stroke-width", 2);
    g.append("text").attr("class", "lbl-mapa fuerte").attr("x", (p) => (p === "BUENOS AIRES" ? -10 : 9)).attr("y", (p) => (p === "MONTEVIDEO" ? 16 : p === "BUENOS AIRES" ? -8 : 4)).attr("text-anchor", (p) => (p === "BUENOS AIRES" ? "end" : "start")).text(nombre);
    void pBA;
    // Lado
    const lado = $("ba-lado");
    lado.replaceChildren(el("p", { class: "conteo", text: `${filas.length} recaladas programadas en Buenos Aires ligadas a las islas` }));
    const gl = el("div", { class: "grafico" }); lado.append(gl);
    const tks = [...totTemp.keys()].sort();
    columnas(gl, tks.map((k) => [k, porTemp.get(k) || 0]), { alto: 200, nombreValor: "Recaladas ligadas a las islas", rotulos: tks,
      notaPorDato: Object.fromEntries(tks.map((k) => [k, `De ${num.format(totTemp.get(k))} recaladas programadas en la temporada (${porc.format((porTemp.get(k) || 0) / totTemp.get(k))}).`])) });
    lado.append(el("ul", { class: "leyenda leyenda-col" },
      el("li", {}, el("span", { class: "muestra", style: `background:${FUC}` }), "Tramo desde o hacia las islas"),
      el("li", {}, el("span", { class: "muestra", style: `background:${TURQ}` }), "Otro tramo del mismo viaje")));
    lado.append(el("p", { class: "nota-panel", text: "Grosor: cantidad de recaladas. La fuente dice “Islas Malvinas” sin precisar el puerto (una vez dice “Puerto Argentino”): se ubica en Puerto Argentino como referencia. Solo se conoce el puerto anterior y el siguiente a Buenos Aires." }));
    // Una por una, como puntos en el tiempo
    $("tb-ba").replaceChildren();
    puntos($("tb-ba"), filas, {
      filas: [...new Set(filas.map((r) => r["Temporada"]))].sort(), fechaDe: (r) => r["Fecha entrada"], filaDe: (r) => r["Temporada"], color: FUC,
      html: (r) => { const pax = r["Pasajeros (calculado)"];
        return `<strong>${esc(r["Buque (normalizado)"])}</strong><br>Llega a Buenos Aires: ${fecha(r["Fecha entrada"])}<br>${esc(nombre(r["Procedencia (normalizada)"]))} → Buenos Aires → ${esc(nombre(r["Destino (normalizado)"]))}<br>Línea: ${esc(r["Línea (clasificación propia)"])}<br>Pasajeros: ${pax ? `${num.format(pax)} (cálculo no homogéneo)` : "sin dato en la fuente"}<br>Programado`; },
    });
    $("tb-ba").append(el("p", { class: "nota-panel", text: "Cada punto es una recalada; pasá el mouse para ver el buque, el recorrido y los pasajeros. Pasajeros: cálculo propio (último campo informado menos la tripulación) sobre recaladas programadas. En algunos casos ese campo es la capacidad del buque, así que no es un dato oficial de pasajeros. No se suman." }));
  }

  // ---------- Quién va ----------
  function quien() {
    const filas = ba.filter(esMalv);
    const porBuque = d3.group(filas, (r) => r["Buque (normalizado)"]);
    const nav = new Map(navieras.map((r) => [r["Línea / operador (clasificación propia)"], r]));
    const bq = new Map(buques.map((r) => [r["Buque"], r]));
    const ushPor = d3.group(ushr, (r) => r["Buque"].toUpperCase());
    const cronPor = d3.rollup(ushc, (v) => v.length, (r) => r["Buque (normalizado)"]);
    const mdnPor = d3.rollup(mdn.filter((r) => r["Estado"] === "realizada" && +String(r["Temporada"]).slice(0, 4) >= 2022), (v) => v.length, (r) => r["Buque (normalizado)"]);
    const tf = [...porBuque].sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0])).map(([b, v]) => {
      const linea = v[0]["Línea (clasificación propia)"], n = nav.get(linea) || {}, info = bq.get(b) || {};
      const ush = (ushPor.get(b) || []).slice().sort((x, y) => d3.ascending(x["Temporada"], y["Temporada"]) || d3.ascending(x["Segmento"], y["Segmento"])).map((r) => `${r["Temporada"]}: ${r["Viajes"]} ${r["Segmento"] === "Antártico" ? "antárticos" : "internacional"}`).join("; ");
      const html = [`<strong>${esc(b)}</strong>`,
        `Recaladas en Buenos Aires ligadas a las islas: ${v.length} (${[...new Set(v.map((r) => r["Temporada"]))].join(", ")})`,
        `Línea: ${esc(linea)} · Grupo: ${esc(v[0]["Grupo"])}`,
        `Origen del capital: ${esc(n["Categoría comparable de origen del capital"] || "Por verificar")} (${esc(n["Estado de verificación"] || "Por verificar")})`,
        `Bandera: ${esc(info["Bandera (última registrada en Madryn)"] || "Por verificar")}`,
        `Puerto Madryn: ${mdnPor.get(b) ? `${mdnPor.get(b)} recalada${mdnPor.get(b) > 1 ? "s" : ""} real${mdnPor.get(b) > 1 ? "es" : ""} (2022-23 a 2024-25)` : "no figura (2022-23 a 2024-25)"}`,
        `Ushuaia: ${ush ? `viajes reales ${esc(ush)}` : "sin viajes en 2024-25 ni 2025-26"}; ${cronPor.get(b) ? `programado 2026-27: ${cronPor.get(b)} arribos` : "sin arribos programados en 2026-27"}`].join("<br>");
      return { buque: b, n: v.length, html };
    });
    const grupos = d3.rollup(filas, (v) => v.length, (r) => r["Grupo"]);
    const [gMax, nMax] = [...grupos].sort((x, y) => y[1] - x[1])[0];
    const cont = $("tb-quien");
    cont.replaceChildren(
      el("p", { class: "nota-panel" }, el("strong", { text: `${gMax}: ${nMax} de ${filas.length} recaladas` }), ` ligadas a las islas (${porc.format(nMax / filas.length)}). Son pocas recaladas: no alcanza para medir concentración con el Índice de Herfindahl-Hirschman.`));
    const gq = el("div", { class: "grafico" }); cont.append(gq);
    barrasH(gq, tf.map((f) => [f.buque, f.n]), {});
    const t = tip(gq);
    d3.select(gq).selectAll("path").on("mousemove", (ev, d) => t.mostrar(ev, tf.find((f) => f.buque === d[0]).html, gq.clientWidth || 700)).on("mouseleave", t.ocultar);
    cont.append(el("p", { class: "nota-panel", text: "Recaladas en Buenos Aires ligadas a las islas, por buque. Pasá el mouse sobre cada barra para ver línea, grupo, origen del capital, bandera y qué hizo en Puerto Madryn y Ushuaia." }),
      el("p", { class: "nota-panel" }, "Según los listados programados, en 2024-25 el Norwegian Star llegó 4 veces a Buenos Aires desde las Islas Malvinas. Los datos reales confirman sus escalas previas en Puerto Madryn, pero no el paso por las islas (elaboración propia, cruzando el dato programado de Buenos Aires con el dato real de Madryn). En Ushuaia, la fuente no dice si los viajes antárticos pasan por las islas: ", el("span", { class: "por-verificar", text: "Por verificar" }), "."),
      el("p", { class: "fuente-panel", text: "Fuentes: Administración General de Puertos y Agencia Nacional de Puertos y Navegación (ANPYN), Administración Portuaria Puerto Madryn, Instituto Fueguino de Turismo y elaboración propia (origen del capital). Bandera: la última registrada en Madryn." }));
  }

  // ---------- Georgias ----------
  function georgias() {
    const g = ext.georgias;
    const col = g.serie.columnas;
    $("f-geo").replaceChildren(`Fuente: ${fuenteExt(g.fuente)}. ${ETQ_BRIT}. ${g.definicion}`);
    const nota = Object.fromEntries(g.serie.datos.map((d) => [d[0], col.slice(1).filter((c) => c !== "Pasajeros").map((c) => `${c}: ${num.format(d[col.indexOf(c)])}`).join("<br>")]));
    nota["2020-21"] = "La fuente informa 0: temporada sin cruceros.";
    columnas($("g-geo"), g.serie.datos.map((d) => [d[0], d[2]]), { alto: 260, rotulos: ["2019-20", "2024-25"], notaPorDato: nota, html: true });
    const cont = $("tb-geo");
    cont.replaceChildren(el("p", { class: "aviso", text: g.diferencia }), el("h3", { class: "subtitulo", text: "Pasajeros por tamaño del buque, 2024-25" }));
    const cat = new Map(g.categorias_2024_25.map((d) => [d[0], d]));
    agrupadas(cont, [...cat.keys()], ["Pasajeros 2024-25"], (c) => cat.get(c)[2], { unidad: "pasajeros", notaTip: (c) => `Visitas de buques: ${num.format(cat.get(c)[1])}.` });
    cont.append(el("h3", { class: "subtitulo", text: "Las 5 primeras nacionalidades" }));
    const nt = g.nacionalidad_top5, nm = new Map(nt.datos.map((d) => [d[0], d.slice(1)]));
    const temps = nt.columnas.slice(1);
    agrupadas(cont, [...nm.keys()], temps, (c, t) => nm.get(c)[temps.indexOf(t)], { unidad: "pasajeros", notaTip: (c, t) => (nm.get(c)[temps.indexOf(t)] == null ? "no estaba entre las 5 primeras" : "") });
    cont.append(el("p", { class: "nota-panel", text: `${nt.nota} ${g.ushuaia}` }));
  }

  async function iniciar() {
    const leer = async (r) => { const x = await fetch(r); if (!x.ok) throw new Error(`No se pudo leer ${r}`); return x.json(); };
    const r = await Promise.all(["data/malvinas_externas.json", "data/ba_recaladas.json", "data/buques.json", "data/navieras.json", "data/mdn_recaladas.json",
      "data/ush_buques_infuetur.json", "data/ush_cronograma_2627.json", "mapas/sudam.json"].map(leer));
    [ext, ba, buques, navieras, mdn, ushr, ushc, sud] = [r[0], r[1].datos, r[2].datos, r[3].datos, r[4].datos, r[5].datos, r[6].datos, r[7]];
    tiles(); serie(); comparacion(); const nac = nacionalidad(); buquesYGasto(); buenosAires(); quien(); georgias();
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { serie(); nac(); buquesYGasto(); buenosAires(); georgias(); }, 200); });
  }
  iniciar().catch((e) => { document.querySelector("main").prepend(el("p", { class: "por-verificar", text: `No se pudieron cargar los datos: ${e.message}` })); console.error(e); });
})();
