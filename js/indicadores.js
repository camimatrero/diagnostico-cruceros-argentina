/* Indicadores: concentración por naviera (Índice de Herfindahl-Hirschman y participación
   de las 4 mayores) y embudo del turismo antártico. Usa d3 y los JSON de web/data. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const num = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
  const porc = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });
  const UNICO = "#006B7D", GRIS = "#9aa1ad";
  const C_IAATO = "#008da8", C_USH = "#d6006e";
  const DESCONOCIDO = /verificar|sin asignar|sin clasificar/i;

  function el(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v);
    }
    for (const h of hijos) if (h !== null && h !== undefined) e.append(h);
    return e;
  }
  const etiqueta = (tipo) => el("span", { class: `etiqueta ${tipo === "Real" ? "t-real" : "t-programado"}`, text: tipo });
  async function json(r) { const x = await fetch(`data/${r}`); if (!x.ok) throw new Error(`No se pudo leer ${r}`); return x.json(); }

  // ---------- Concentración ----------
  const BASES = [
    { id: "ushA", nombre: "Ushuaia, viajes antárticos", tipo: "Real", archivo: "ush_buques_infuetur.json",
      fuente: "Instituto Fueguino de Turismo",
      filtro: (r) => r["Segmento"] === "Antártico", temporada: (r) => r["Temporada"],
      linea: (r) => r["Línea normalizada (clasificación propia)"], grupo: (r) => r["Grupo para HHI (grupo si está verificado; si no, la línea)"],
      medidas: { pasajeros: ["Pasajeros", (r) => r["Pasajeros"]], viajes: ["Viajes", (r) => r["Viajes"]] } },
    { id: "ushT", nombre: "Ushuaia, todos los viajes", tipo: "Real", archivo: "ush_buques_infuetur.json",
      fuente: "Instituto Fueguino de Turismo",
      filtro: () => true, temporada: (r) => r["Temporada"],
      linea: (r) => r["Línea normalizada (clasificación propia)"], grupo: (r) => r["Grupo para HHI (grupo si está verificado; si no, la línea)"],
      medidas: { pasajeros: ["Pasajeros", (r) => r["Pasajeros"]], viajes: ["Viajes", (r) => r["Viajes"]] },
      nota: "2024-25: a la suma por buque le falta el detalle de 1 viaje internacional (2.048 pasajeros). El total publicado es 157.082 pasajeros; acá se calcula con 155.034. No se inventó el dato faltante." },
    { id: "ush", nombre: "Ushuaia, cronograma 2026-27", tipo: "Programado", archivo: "ush_cronograma_2627.json",
      fuente: "Instituto Fueguino de Turismo",
      filtro: () => true, temporada: () => "2026-27",
      linea: (r) => r["Línea (clasificación propia)"], grupo: (r) => r["Grupo"],
      medidas: { recaladas: ["Arribos programados", () => 1], plazas: ["Plazas (capacidad de los buques, no pasajeros)", (r) => r["Capacidad de pasajeros"]] } },
    { id: "ba", nombre: "Buenos Aires", tipo: "Programado", archivo: "ba_recaladas.json",
      fuente: "Administración General de Puertos y Agencia Nacional de Puertos y Navegación (ANPYN)",
      filtro: () => true, temporada: (r) => r["Temporada"],
      linea: (r) => r["Línea (clasificación propia)"], grupo: (r) => r["Grupo"],
      medidas: { recaladas: ["Recaladas programadas", () => 1] },
      nota: "Se mide solo por recaladas: el dato de pasajeros de esta fuente no es homogéneo." },
    { id: "mdn", nombre: "Puerto Madryn", tipo: "Real", archivo: "mdn_recaladas.json",
      fuente: "Administración Portuaria Puerto Madryn",
      filtro: (r) => r["Estado"] === "realizada", temporada: (r) => (r["Temporada"] || "").replace("/", "-"),
      linea: (r) => r["Línea (clasificación propia)"], grupo: (r) => r["Grupo"],
      medidas: { recaladas: ["Recaladas realizadas", () => 1], pasajeros: ["Pasajeros", (r) => r["Pasajeros"]] },
      nota: "La temporada 2025-26 no está publicada (Por verificar)." },
    { id: "iaato", nombre: "Antártida, todo el mundo", tipo: "Real", archivo: null,
      fuente: "Asociación Internacional de Operadores Turísticos Antárticos (IAATO)",
      filtro: () => true, temporada: () => "2023-24",
      linea: (r) => r["Operador / charterer (IAATO)"], grupo: null,
      medidas: { pasajeros: ["Pasajeros", (r) => r["Pasajeros"]], viajes: ["Viajes", (r) => r["Viajes"]] },
      nota: "Por operador, tal como lo publica la asociación: no agrupa por grupo empresario. Incluye solo los viajes marítimos tradicionales y de solo crucero." },
  ];

  const datos = {};

  function hhi(valores) {
    const total = d3.sum(valores.map((d) => d[1]));
    const cuotas = valores.map(([k, v]) => [k, total ? v / total : 0]).sort((x, y) => y[1] - x[1]);
    return {
      total, cuotas,
      indice: d3.sum(cuotas, (c) => (c[1] * 100) ** 2),
      cr4: d3.sum(cuotas.slice(0, 4), (c) => c[1]),
      n: cuotas.filter((c) => c[1] > 0).length,
    };
  }
  function nivelTexto(v) { return v > 2500 ? "alta" : v >= 1500 ? "moderada" : "baja"; }

  function calcular(base, temporada, medida, nivel) {
    const f = base.medidas[medida][1];
    const clave = nivel === "grupo" && base.grupo ? base.grupo : base.linea;
    const acc = new Map();
    for (const r of datos[base.id]) {
      if (base.temporada(r) !== temporada) continue;
      const v = f(r);
      if (typeof v !== "number") continue;
      const k = clave(r) || "Sin asignar";
      acc.set(k, (acc.get(k) || 0) + v);
    }
    return hhi([...acc]);
  }

  function temporadasDe(base) {
    return [...new Set(datos[base.id].map(base.temporada))].filter(Boolean).sort().reverse();
  }

  function iniciarConcentracion() {
    for (const b of BASES) $("c-base").append(el("option", { value: b.id, text: `${b.nombre} · ${b.tipo.toLowerCase()}` }));
    const alCambiarBase = () => {
      const b = BASES.find((x) => x.id === $("c-base").value);
      $("c-temp").replaceChildren(...temporadasDe(b).map((t) => el("option", { value: t, text: t })));
      $("c-medida").replaceChildren(...Object.entries(b.medidas).map(([k, m]) => el("option", { value: k, text: m[0] })));
      $("c-nivel").disabled = !b.grupo;
      if (!b.grupo) $("c-nivel").value = "linea";
      dibujarConcentracion();
    };
    $("c-base").addEventListener("change", alCambiarBase);
    for (const id of ["c-temp", "c-medida", "c-nivel"]) $(id).addEventListener("change", dibujarConcentracion);
    alCambiarBase();
    dibujarResumen();
  }

  function dibujarConcentracion() {
    const b = BASES.find((x) => x.id === $("c-base").value);
    const t = $("c-temp").value, m = $("c-medida").value, nivel = $("c-nivel").value;
    const r = calcular(b, t, m, nivel);
    const cont = $("c-res");
    cont.replaceChildren();
    cont.append(el("p", { class: "fuente-panel" }, etiqueta(b.tipo), " Fuente: ", b.fuente, ". Índices: elaboración propia."));
    const nombreNivel = nivel === "grupo" ? "grupos" : (b.id === "iaato" ? "operadores" : "líneas");
    const tiles = el("div", { class: "tiles" },
      tile("Índice de Herfindahl-Hirschman", num.format(r.indice), `Concentración ${nivelTexto(r.indice)}`),
      tile("Participación de las 4 mayores", porc.format(r.cr4), `del total de ${b.medidas[m][0].toLowerCase()}`),
      tile(`Cantidad de ${nombreNivel}`, num.format(r.n), `Total: ${num.format(r.total)} ${b.medidas[m][0].toLowerCase()}`));
    cont.append(tiles);
    const top = r.cuotas[0];
    cont.append(el("p", {}, `En ${t}, la mayor es ${top[0]}, con ${porc.format(top[1])}. Las cuatro mayores suman ${porc.format(r.cr4)}. ` +
      `El índice da ${num.format(r.indice)}: concentración ${nivelTexto(r.indice)}.`));
    const desconocidos = r.cuotas.filter((c) => DESCONOCIDO.test(c[0]) && c[1] > 0);
    if (desconocidos.length) {
      cont.append(el("p", { class: "aviso" }, `Las categorías sin empresa identificada (${desconocidos.map((c) => `${c[0]}: ${porc.format(c[1])}`).join("; ")}) se cuentan cada una como si fuera una sola empresa. Eso puede subir un poco el índice.`));
    }
    if (b.nota) cont.append(el("p", { class: "nota-panel", text: b.nota }));
    if (nivel === "linea" && b.grupo) cont.append(el("p", { class: "nota-panel", text: "Línea y grupo son una clasificación propia. Varias líneas pueden pertenecer al mismo grupo: medir por grupo suele dar más concentración." }));
    barrasCuotas(cont, r.cuotas);
  }

  function tile(titulo, valor, pie) {
    return el("div", { class: "tile" }, el("p", { class: "tile-t", text: titulo }), el("p", { class: "tile-v", text: valor }), el("p", { class: "tile-p", text: pie }));
  }

  function barrasCuotas(cont, cuotas) {
    const TOP = 10;
    let filas = cuotas.slice(0, TOP).map(([k, v]) => ({ k, v }));
    const resto = d3.sum(cuotas.slice(TOP), (c) => c[1]);
    if (resto > 0) filas.push({ k: `Resto (${cuotas.length - TOP})`, v: resto, resto: true });
    const caja = el("div", { class: "grafico" });
    cont.append(caja);
    const ancho = Math.max(320, caja.clientWidth || 800), fila = 26, mg = { t: 6, r: 60, b: 24, l: 240 };
    const alto = mg.t + mg.b + fila * filas.length;
    const x = d3.scaleLinear().domain([0, d3.max(filas, (f) => f.v)]).nice().range([mg.l, ancho - mg.r]);
    const y = d3.scaleBand().domain(filas.map((f) => f.k)).range([mg.t, alto - mg.b]).padding(0.22);
    const svg = d3.select(caja).append("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", "Participación de cada empresa. Los valores se leen al final de cada barra.");
    svg.append("g").attr("class", "grilla").selectAll("line").data(x.ticks(5)).join("line").attr("x1", x).attr("x2", x).attr("y1", mg.t).attr("y2", alto - mg.b);
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat((v) => porc.format(v))).call((g) => g.select(".domain").remove());
    const ey = svg.append("g").attr("class", "eje").attr("transform", `translate(${mg.l},0)`).call(d3.axisLeft(y).tickSizeOuter(0));
    ey.selectAll("text").each(function (t) { if (t.length > 34) d3.select(this).text(t.slice(0, 33) + "…").append("title").text(t); });
    svg.append("g").selectAll("rect").data(filas).join("rect").attr("x", mg.l).attr("y", (f) => y(f.k)).attr("height", y.bandwidth())
      .attr("width", (f) => Math.max(0, x(f.v) - mg.l)).attr("rx", 2).attr("fill", (f) => (f.resto || DESCONOCIDO.test(f.k) ? GRIS : UNICO))
      .append("title").text((f) => `${f.k}: ${porc.format(f.v)}`);
    svg.append("g").selectAll("text").data(filas).join("text").attr("class", "valor").attr("x", (f) => x(f.v) + 5).attr("y", (f) => y(f.k) + y.bandwidth() / 2).attr("dy", "0.35em").text((f) => porc.format(f.v));
    cont.append(el("p", { class: "nota-panel", text: "En gris: el resto de las empresas y las categorías sin empresa identificada." }));
  }

  function dibujarResumen() {
    const filas = [];
    for (const b of BASES) {
      const medida = b.medidas.pasajeros ? "pasajeros" : "recaladas";
      for (const t of temporadasDe(b).slice(0, b.id === "mdn" ? 3 : 4)) {
        const r = calcular(b, t, medida, "linea");
        filas.push({ k: `${b.nombre} · ${t}`, tipo: b.tipo, medida: b.medidas[medida][0], indice: r.indice, cr4: r.cr4 });
      }
    }
    barrasResumen($("c-resumen"), filas);
    $("c-resumen").append(el("p", { class: "nota-panel", text: "Madryn: últimas 3 temporadas publicadas. Buenos Aires: se mide por recaladas porque el dato de pasajeros no es homogéneo." }));
  }

  // Resumen como gráfico: una barra por puerto y temporada; el detalle aparece al pasar el mouse.
  function barrasResumen(cont, filas) {
    cont.replaceChildren();
    const caja = el("div", { class: "grafico" });
    cont.append(caja);
    const tip = el("div", { class: "tooltip", role: "presentation" });
    caja.append(tip);
    const ancho = Math.max(320, caja.clientWidth || 800), fila = 24, mg = { t: 18, r: 60, b: 24, l: 260 };
    const alto = mg.t + mg.b + fila * filas.length;
    const x = d3.scaleLinear().domain([0, Math.max(10000 * 0.6, d3.max(filas, (f) => f.indice))]).nice().range([mg.l, ancho - mg.r]);
    const y = d3.scaleBand().domain(filas.map((f) => f.k)).range([mg.t, alto - mg.b]).padding(0.2);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", "Índice de Herfindahl-Hirschman por puerto y temporada. Pasá el mouse sobre cada barra para ver el detalle.");
    svg.append("g").attr("class", "grilla").selectAll("line").data(x.ticks(5)).join("line").attr("x1", x).attr("x2", x).attr("y1", mg.t).attr("y2", alto - mg.b);
    for (const [v, n] of [[1500, "1.500 moderada"], [2500, "2.500 alta"]]) {
      svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", mg.t - 4).attr("y2", alto - mg.b).attr("stroke", "#1B1F33").attr("stroke-dasharray", "4 3");
      svg.append("text").attr("class", "valor").attr("x", x(v) + 3).attr("y", mg.t - 6).text(n);
    }
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat((v) => num.format(v))).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "eje").attr("transform", `translate(${mg.l},0)`).call(d3.axisLeft(y).tickSizeOuter(0));
    svg.append("g").selectAll("rect").data(filas).join("rect").attr("x", mg.l).attr("y", (f) => y(f.k)).attr("height", y.bandwidth())
      .attr("width", (f) => Math.max(0, x(f.indice) - mg.l)).attr("rx", 2).attr("fill", (f) => (f.tipo === "Real" ? UNICO : "#5CCBD6"))
      .on("mousemove", (ev, f) => {
        tip.innerHTML = `<strong>${f.k}</strong><br>Tipo de dato: ${f.tipo.toLowerCase()}<br>Medido según: ${f.medida.toLowerCase()}<br>Índice: ${num.format(f.indice)} (concentración ${nivelTexto(f.indice)})<br>4 mayores: ${porc.format(f.cr4)}`;
        const [px, py] = d3.pointer(ev, caja);
        tip.style.left = `${Math.min(px + 12, ancho - 260)}px`; tip.style.top = `${py + 12}px`; tip.style.opacity = 1;
      })
      .on("mouseleave", () => { tip.style.opacity = 0; });
    caja.prepend(svg.node());
    cont.append(el("ul", { class: "leyenda" },
      el("li", {}, el("span", { class: "muestra", style: `background:${UNICO}` }), "Dato real"),
      el("li", {}, el("span", { class: "muestra", style: "background:#5CCBD6" }), "Dato programado")));
  }

  // ---------- Embudo antártico ----------
  function dibujarEmbudo(emb, ushPasajeros2425) {
    $("e-fuentes").append(etiqueta("Real"), " Fuentes: Asociación Internacional de Operadores Turísticos Antárticos (IAATO) e Instituto Fueguino de Turismo.");
    const A = emb.bloques.A_2023_24.datos, B = emb.bloques.B_2025_26.datos;
    const pas = (fila, col) => fila[col];
    const temporadas = [
      { t: "2023-24", todo: pas(A[3], "IAATO · Pasajeros"), mar: pas(A[0], "IAATO · Pasajeros") + pas(A[1], "IAATO · Pasajeros"), ush: pas(A[3], "INFUETUR · Pasajeros") },
      { t: "2025-26", todo: pas(B[3], "IAATO · Pasajeros"), mar: pas(B[0], "IAATO · Pasajeros") + pas(B[1], "IAATO · Pasajeros"), ush: pas(B[3], "INFUETUR · Pasajeros") },
    ];
    const cont = $("e-embudo");
    cont.append(el("p", {}, "Cada barra es una parte de la anterior. Arriba, todo el turismo antártico del mundo; en el medio, solo los viajes por mar del tipo que sale de Ushuaia; abajo, los pasajeros que efectivamente pasaron por Ushuaia. Las dos fuentes cuentan distinto, por eso se aclara cada paso."));
    const grilla = el("div", { class: "tiles" });
    cont.append(grilla);
    for (const s of temporadas) {
      const pasos = [
        ["Todo el turismo antártico", s.todo, "Asociación Internacional de Operadores Turísticos Antárticos (IAATO): incluye vuelos, yates y otras rutas que no pasan por Ushuaia."],
        ["Viajes por mar (tradicional, expedición y solo crucero)", s.mar, "Misma asociación: solo los tipos de viaje que pueden salir de Ushuaia."],
        ["Pasaron por Ushuaia", s.ush, "Instituto Fueguino de Turismo: pasajeros de viajes antárticos."],
      ];
      const caja = el("div", { class: "embudo" }, el("h3", { class: "subtitulo", text: `Temporada ${s.t}` }));
      for (const [i, [n, v, nota]] of pasos.entries()) {
        const ancho = (v / s.todo) * 100;
        caja.append(el("div", { class: "paso" },
          el("div", { class: "paso-barra", style: `width:${ancho}%;background:${i === 2 ? C_USH : C_IAATO}` }),
          el("p", { class: "paso-t" }, el("strong", { text: `${num.format(v)} pasajeros` }), ` · ${n} (${porc.format(v / s.todo)})`),
          el("p", { class: "paso-n", text: nota })));
      }
      grilla.append(caja);
    }
    cont.append(el("p", { class: "aviso", text: "Ushuaia concentra cerca de 9 de cada 10 pasajeros que van a la Antártida. Las dos fuentes no son idénticas: la asociación aclara que un mismo buque puede contarse en más de una categoría y que sus cifras pueden cambiar." }));

    // Serie por temporada
    const C = emb.bloques.C_serie;
    const colUsh = C.columnas.find((c) => c.startsWith("Ushuaia (INFUETUR)"));
    const serie = C.datos.map((d) => ({ t: d["Temporada"], iaato: d["IAATO · Total pasajeros"], ush: d[colUsh] }));
    serie.push({ t: "2024-25", iaato: null, ush: ushPasajeros2425 });
    serie.push({ t: "2025-26", iaato: temporadas[1].todo, ush: temporadas[1].ush });
    columnas($("e-serie"), serie);
    $("e-serie").append(el("p", { class: "aviso", text: "* 2019-20: dos cifras que no coinciden. El dato registrado es 86.409 pasajeros en Ushuaia (más que el total mundial, 116%). Con 68.409 la parte sería 92%, más coherente con la serie. Se muestra la primera porque es la registrada; la diferencia queda por confirmar con el Instituto Fueguino de Turismo." }));
    $("e-serie").append(el("p", { class: "nota-panel", text: "No hay dato para 2020-21 (pandemia). 2024-25: no se cuenta con el total mundial para esa temporada (Por verificar); el dato de Ushuaia es del Instituto Fueguino de Turismo." }));
  }

  function columnas(cont, serie) {
    const leyenda = el("ul", { class: "leyenda" },
      el("li", {}, el("span", { class: "muestra", style: `background:${C_IAATO}` }), "Todo el turismo antártico (IAATO)"),
      el("li", {}, el("span", { class: "muestra", style: `background:${C_USH}` }), "Pasaron por Ushuaia (Instituto Fueguino de Turismo)"));
    cont.append(leyenda);
    const caja = el("div", { class: "grafico" });
    cont.append(caja);
    const ancho = Math.max(320, caja.clientWidth || 800), alto = 320, mg = { t: 12, r: 10, b: 30, l: 70 };
    const x0 = d3.scaleBand().domain(serie.map((s) => s.t)).range([mg.l, ancho - mg.r]).padding(0.2);
    const x1 = d3.scaleBand().domain(["iaato", "ush"]).range([0, x0.bandwidth()]).padding(0.08);
    const y = d3.scaleLinear().domain([0, d3.max(serie, (s) => Math.max(s.iaato || 0, s.ush))]).nice().range([alto - mg.b, mg.t]);
    const svg = d3.select(caja).append("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto)
      .attr("role", "img").attr("aria-label", "Pasajeros antárticos por temporada: total mundial y Ushuaia. Pasá el mouse sobre cada barra para ver el valor.");
    svg.append("g").attr("class", "grilla").selectAll("line").data(y.ticks(5)).join("line").attr("x1", mg.l).attr("x2", ancho - mg.r).attr("y1", y).attr("y2", y);
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - mg.b})`).call(d3.axisBottom(x0).tickSizeOuter(0));
    svg.append("g").attr("class", "eje").attr("transform", `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => num.format(v))).call((g) => g.select(".domain").remove());
    const g = svg.append("g").selectAll("g").data(serie).join("g").attr("transform", (s) => `translate(${x0(s.t)},0)`);
    g.selectAll("rect").data((s) => [["iaato", s.iaato, s], ["ush", s.ush, s]].filter((d) => d[1] != null)).join("rect")
      .attr("x", (d) => x1(d[0])).attr("width", x1.bandwidth()).attr("y", (d) => y(d[1])).attr("height", (d) => y(0) - y(d[1])).attr("rx", 2)
      .attr("fill", (d) => (d[0] === "iaato" ? C_IAATO : C_USH))
      .append("title").text((d) => `${d[2].t} · ${d[0] === "iaato" ? "Todo el turismo antártico" : "Ushuaia"}: ${num.format(d[1])} pasajeros${d[2].t === "2019-20" && d[0] === "ush" ? " (cifra en discusión, ver nota)" : ""}`);
  }

  async function iniciar() {
    const [emb, ushr, ush, ba, mdn] = await Promise.all(["iaato_embudo.json", "ush_buques_infuetur.json", "ush_cronograma_2627.json", "ba_recaladas.json", "mdn_recaladas.json"].map(json));
    const porArchivo = { "ush_buques_infuetur.json": ushr, "ush_cronograma_2627.json": ush, "ba_recaladas.json": ba, "mdn_recaladas.json": mdn };
    for (const b of BASES) {
      if (b.id === "iaato") {
        datos[b.id] = emb.bloques.D_operadores_2023_24.datos.filter((d) => typeof d["Viajes"] === "number" && d["Operador / charterer (IAATO)"] !== "TOTAL");
      } else {
        datos[b.id] = porArchivo[b.archivo].datos.filter(b.filtro);
      }
    }
    iniciarConcentracion();
    const ush2425 = d3.sum(ushr.datos.filter((r) => r["Temporada"] === "2024-25" && r["Segmento"] === "Antártico"), (r) => r["Pasajeros"]);
    dibujarEmbudo(emb, ush2425);
  }

  iniciar().catch((e) => { document.querySelector("main").prepend(el("p", { class: "por-verificar", text: `No se pudieron cargar los datos: ${e.message}` })); console.error(e); });
})();
