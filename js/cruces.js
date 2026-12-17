/* Cruces y gráficos: el usuario elige medida y dimensiones, y ve un gráfico
   por puerto. Los puertos no se suman entre sí porque sus datos son de distinto tipo
   (programado o real). Usa d3 (copiado en web/lib) y los JSON de web/data. */
(function () {
  "use strict";

  const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
  const porc = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });
  const $ = (id) => document.getElementById(id);

  // Paleta validada (contraste y daltonismo): 4 colores con nombre + gris para "Otras".
  const COLORES = ["#008da8", "#d6006e", "#e8a000", "#6a4ce2"];
  const GRIS = "#9aa1ad";
  const UNICO = "#006B7D";
  const MAX_SERIES = 4;

  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  // Orden de temporada: de julio a junio.
  const ORDEN_MES = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];

  // ---- Bases: cada puerto con su tipo de dato y su fuente ----
  const BASES = [
    {
      id: "ba", archivo: "ba_recaladas.json", nombre: "Buenos Aires", tipo: "Programado",
      fuente: "Administración General de Puertos y Agencia Nacional de Puertos y Navegación (ANPYN)",
      notas: ["Recaladas programadas, no arribos confirmados."],
      filtro: () => true,
      fila: (r) => ({
        Temporada: r["Temporada"], Mes: r["Mes de entrada"], Línea: r["Línea (clasificación propia)"],
        Grupo: r["Grupo"], Buque: r["Buque (normalizado)"], "Tipo de ruta": r["Tipo de ruta"],
        "Procedencia (región)": r["Región procedencia"], "Destino (región)": r["Región destino"],
        recaladas: 1, viajes: undefined, pasajeros: r["Pasajeros (calculado)"], plazas: undefined,
        tripulantes: r["Tripulación declarada"], arqueo: r["Arqueo GT/TRN"],
      }),
    },
    {
      id: "mdn", archivo: "mdn_recaladas.json", nombre: "Puerto Madryn", tipo: "Real",
      fuente: "Administración Portuaria Puerto Madryn",
      notas: ["Solo recaladas realizadas (se excluyen las canceladas y las anunciadas no realizadas).",
        "Temporadas 2003-04 a 2024-25. La temporada 2025-26 no está publicada: Por verificar."],
      filtro: (r) => r["Estado"] === "realizada",
      fila: (r) => ({
        Temporada: (r["Temporada"] || "").replace("/", "-"), Mes: r["Mes"], Línea: r["Línea (clasificación propia)"],
        Grupo: r["Grupo"], Buque: r["Buque (normalizado)"], Bandera: r["Bandera (normalizada)"],
        recaladas: 1, viajes: undefined, pasajeros: r["Pasajeros"], plazas: undefined,
        tripulantes: r["Tripulantes"], arqueo: r["Arqueo (TRN, fuente)"],
      }),
    },
    {
      id: "ush", archivo: "ush_cronograma_2627.json", nombre: "Ushuaia", tipo: "Programado",
      fuente: "Instituto Fueguino de Turismo",
      notas: ["Arribos programados de la temporada 2026-27, no confirmados."],
      filtro: () => true,
      fila: (r) => ({
        Temporada: "2026-27", Mes: r["Mes de arribo"], Línea: r["Línea (clasificación propia)"],
        Grupo: r["Grupo"], Buque: r["Buque (normalizado)"], "Tipo de viaje": r["Tipo de viaje"],
        recaladas: 1, viajes: undefined, pasajeros: undefined, plazas: r["Capacidad de pasajeros"],
        tripulantes: undefined, arqueo: undefined,
      }),
    },
    {
      id: "ushr", archivo: "ush_buques_infuetur.json", nombre: "Ushuaia (temporadas cumplidas)", tipo: "Real",
      fuente: "Instituto Fueguino de Turismo",
      notas: ["Datos reales publicados después de cada temporada.",
        "Esta fuente cuenta viajes, no recaladas: un buque puede iniciar o terminar varios viajes en Ushuaia.",
        "2024-25: la suma por buque da 155.034 pasajeros, 564 viajes y 93.534 tripulantes, pero el total publicado es 157.082 pasajeros, 565 viajes y 94.169 tripulantes. Falta el detalle de 1 viaje internacional (2.048 pasajeros); no se inventó."],
      filtro: () => true,
      fila: (r) => ({
        Temporada: r["Temporada"], Línea: r["Línea normalizada (clasificación propia)"], Grupo: r["Grupo (desde hoja Navieras)"],
        Buque: r["Buque"], "Tipo de viaje": r["Segmento"],
        recaladas: undefined, viajes: r["Viajes"], pasajeros: r["Pasajeros"], plazas: undefined,
        tripulantes: r["Tripulantes"], arqueo: undefined,
      }),
    },
  ];

  // ---- Medidas: qué se puede sumar en cada base, y por qué no cuando no se puede ----
  const MEDIDAS = {
    recaladas: {
      nombre: "Recaladas (arribos de buques)", unidad: "recaladas",
      aviso: "Una recalada es un arribo de un buque a un puerto. No es lo mismo que un viaje: un buque puede iniciar o terminar varios viajes en el mismo puerto.",
      no: { ushr: "Esta fuente no informa recaladas sino viajes. Elegí “Viajes” para ver el dato de Ushuaia." },
    },
    viajes: {
      nombre: "Viajes (Ushuaia, temporadas cumplidas)", unidad: "viajes",
      aviso: "Un viaje es un recorrido completo que empieza o termina en Ushuaia. No es lo mismo que una recalada. Solo lo informa el Instituto Fueguino de Turismo.",
      no: { ba: "Esta fuente informa recaladas, no viajes (elegí “Recaladas”).", mdn: "Esta fuente informa recaladas, no viajes (elegí “Recaladas”).", ush: "El cronograma informa arribos, no viajes (elegí “Recaladas”)." },
    },
    pasajeros: {
      nombre: "Pasajeros", unidad: "pasajeros",
      aviso: "Pasajeros a bordo informados por la fuente. No son tripulantes ni “cruceristas únicos”.",
      no: {
        ush: "El cronograma no informa pasajeros. El dato disponible es la capacidad de los buques: elegí “Plazas de pasajeros” (no son pasajeros reales). Los pasajeros reales de Ushuaia están en el cuadro “Ushuaia (temporadas cumplidas)”.",
      },
      cuidado: {
        ba: "Dato NO homogéneo: usalo con cuidado. Es un cálculo propio (último campo informado menos la tripulación) sobre recaladas PROGRAMADAS. En algunos listados ese campo es la capacidad del buque y no los pasajeros, así que no sirve como total oficial de la temporada. Referencia no oficial: la Cruise Lines International Association (CLIA, asociación privada del sector) informa 227.553 pasajeros en Buenos Aires en 2025-26.",
        mdn: "Para 2025-26 no hay dato oficial publicado. Referencia no oficial: la Cruise Lines International Association (CLIA, asociación privada del sector) informa 45.236 pasajeros en Madryn en 2025-26.",
        ushr: "Referencia no oficial: la Cruise Lines International Association (CLIA, asociación privada del sector) informa 218.655 pasajeros en Ushuaia en 2025-26, con otra forma de contar.",
      },
    },
    plazas: {
      nombre: "Plazas de pasajeros (capacidad de los buques)", unidad: "plazas",
      aviso: "Capacidad máxima de los buques que llegan, no pasajeros reales. Sirve para ver el tamaño de la oferta programada.",
      no: { ba: "No disponible en esta base.", mdn: "No disponible en esta base: Madryn informa pasajeros reales (elegí “Pasajeros”).", ushr: "No disponible: esta fuente informa pasajeros reales (elegí “Pasajeros”)." },
    },
    tripulantes: {
      nombre: "Tripulantes", unidad: "tripulantes",
      aviso: "Tripulación de los buques. En Buenos Aires es la tripulación declarada en el listado (programado); en Madryn y en Ushuaia (temporadas cumplidas), la registrada (real).",
      no: { ush: "No disponible: el cronograma de Ushuaia no trae tripulantes." },
      cuidado: {
        ba: "Proporción: 1 tripulante cada 3 a 4,5 pasajeros (recaladas con ambos datos). Es lo habitual en los cruceros masivos grandes, que son los que predominan en Buenos Aires.",
        mdn: "Proporción: 1 tripulante cada 2 pasajeros (recaladas realizadas 2022-23 a 2024-25). Es más alta que en Buenos Aires; una causa probable es que la tripulación es fija aunque el buque viaje a medio llenar (por verificar). Madryn 2021-22 da 2 tripulantes por pasajero, pero son solo 4 recaladas de la temporada de pandemia (689 pasajeros y 1.343 tripulantes): no sirve para comparar.",
        ushr: "Proporción: 1 tripulante cada 1,6 pasajeros (1 cada 1,4 en los buques de expedición antárticos). No parece un error: llegan sobre todo buques chicos de expedición y de lujo, con guías y más servicio por pasajero (por ejemplo, el Silver Cloud llevó 173 pasajeros y 232 tripulantes en 2024-25). Por verificar: la fuente no aclara si cuenta a los guías y conferencistas como tripulantes.",
      },
    },
    arqueo: {
      nombre: "Arqueo (tamaño de los buques, suma)", unidad: "de arqueo",
      aviso: "El arqueo mide el volumen interno del buque. Buenos Aires mezcla arqueo bruto y arqueo neto según el listado; Madryn informa arqueo neto (tonelaje de registro neto). Por eso no son comparables entre puertos.",
      no: { ush: "No disponible: el cronograma de Ushuaia no trae arqueo.", ushr: "No disponible: esta fuente no trae arqueo." },
    },
  };

  const DIMENSIONES = ["Temporada", "Mes", "Línea", "Grupo", "Buque", "Tipo de ruta", "Tipo de viaje",
    "Procedencia (región)", "Destino (región)", "Bandera"];
  const TEMPORALES = new Set(["Temporada", "Mes"]);
  const AYUDA_DIM = { "Línea": "Línea (marca de la naviera)", "Grupo": "Grupo (empresa controlante)" };

  const estado = { filas: {}, };

  function opcion(sel, valor, texto) { const o = document.createElement("option"); o.value = valor; o.textContent = texto; sel.append(o); }

  async function iniciar() {
    await Promise.all(BASES.map(async (b) => {
      const r = await fetch(`data/${b.archivo}`);
      if (!r.ok) throw new Error(`No se pudo leer ${b.archivo}`);
      const j = await r.json();
      estado.filas[b.id] = j.datos.filter(b.filtro).map(b.fila);
    }));

    for (const [k, m] of Object.entries(MEDIDAS)) opcion($("medida"), k, m.nombre);
    for (const d of DIMENSIONES) opcion($("dim1"), d, AYUDA_DIM[d] || d);
    opcion($("dim2"), "", "Ninguna");
    for (const d of DIMENSIONES) opcion($("dim2"), d, AYUDA_DIM[d] || d);
    $("dim1").value = "Temporada"; $("dim2").value = "";

    const temporadas = new Set();
    for (const b of BASES) for (const f of estado.filas[b.id]) temporadas.add(f.Temporada);
    opcion($("temporada"), "", "Todas");
    for (const t of [...temporadas].sort().reverse()) opcion($("temporada"), t, t);

    for (const b of BASES) {
      const l = document.createElement("label");
      const c = document.createElement("input");
      c.type = "checkbox"; c.value = b.id; c.checked = true;
      l.append(c, ` ${b.nombre} (${b.tipo.toLowerCase()})`);
      $("bases").append(l);
    }

    // Estado inicial desde el link (para compartir un cruce).
    const q = new URLSearchParams(location.search);
    for (const k of ["medida", "dim1", "dim2", "temporada", "tope"]) {
      if (q.has(k) && [...$(k).options].some((o) => o.value === q.get(k))) $(k).value = q.get(k);
    }
    if (q.has("puertos")) {
      const p = q.get("puertos").split(",");
      for (const c of $("bases").querySelectorAll("input")) c.checked = p.includes(c.value);
    }

    for (const id of ["medida", "dim1", "dim2", "temporada", "tope"]) $(id).addEventListener("change", dibujar);
    $("bases").addEventListener("change", dibujar);
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(dibujar, 200); });
    dibujar();
  }

  function etiquetaValor(dim, v) {
    if (v === null || v === undefined || v === "") return "(sin dato)";
    if (dim === "Mes") { const m = +String(v).slice(5, 7); return MESES[m - 1] || v; }
    return String(v);
  }
  function claveOrden(dim, v) {
    if (dim === "Mes") return ORDEN_MES.indexOf(+String(v).slice(5, 7));
    return v;
  }

  function agregar(filas, medida, dim1, dim2, tope) {
    let sinDato = 0;
    const tot1 = new Map(), tot2 = new Map(), celdas = new Map();
    const orden1 = new Map();
    const vistas = new Set();
    for (const f of filas) {
      vistas.add(etiquetaValor(dim1, f[dim1]));
      const v = f[medida];
      if (v === null || v === undefined || typeof v !== "number") { sinDato++; continue; }
      const a = etiquetaValor(dim1, f[dim1]);
      const s = dim2 ? etiquetaValor(dim2, f[dim2]) : "Total";
      if (!orden1.has(a)) orden1.set(a, claveOrden(dim1, f[dim1]));
      tot1.set(a, (tot1.get(a) || 0) + v);
      tot2.set(s, (tot2.get(s) || 0) + v);
      const k = a + "\u0000" + s;
      celdas.set(k, (celdas.get(k) || 0) + v);
    }
    // Categorías del eje: temporales en su orden; el resto de mayor a menor, con "Otras".
    let cats;
    const OTRAS = "Otras";
    let mapa1 = (a) => a;
    if (TEMPORALES.has(dim1)) {
      cats = [...tot1.keys()].sort((x, y) => d3.ascending(orden1.get(x), orden1.get(y)));
    } else {
      cats = [...tot1.keys()].sort((x, y) => tot1.get(y) - tot1.get(x));
      if (tope && cats.length > tope + 1) {
        const quedan = new Set(cats.slice(0, tope));
        cats = [...cats.slice(0, tope), OTRAS];
        mapa1 = (a) => (quedan.has(a) ? a : OTRAS);
      }
    }
    // Series: hasta 4 con color propio, el resto en "Otras".
    let series = [...tot2.keys()].sort((x, y) => tot2.get(y) - tot2.get(x));
    let mapa2 = (s) => s;
    if (dim2 && TEMPORALES.has(dim2)) {
      // Tiempo en colores: en orden cronológico; si hay muchos, los 4 más recientes y "Anteriores".
      const clave = (s) => (dim2 === "Mes" ? ORDEN_MES.indexOf(MESES.indexOf(s) + 1) : s);
      series.sort((x, y) => d3.ascending(clave(x), clave(y)));
      if (series.length > MAX_SERIES + 1) {
        const quedan = new Set(series.slice(-MAX_SERIES));
        series = ["Anteriores", ...series.slice(-MAX_SERIES)];
        mapa2 = (s) => (quedan.has(s) ? s : "Anteriores");
      }
    } else if (series.length > MAX_SERIES + 1) {
      const quedan = new Set(series.slice(0, MAX_SERIES));
      series = [...series.slice(0, MAX_SERIES), "Otras"];
      mapa2 = (s) => (quedan.has(s) ? s : "Otras");
    }
    const tabla = new Map(cats.map((c) => [c, Object.fromEntries(series.map((s) => [s, 0]))]));
    for (const [k, v] of celdas) {
      const [a, s] = k.split("\u0000");
      tabla.get(mapa1(a))[mapa2(s)] += v;
    }
    const total = d3.sum([...tot1.values()]);
    const sinMedida = [...vistas].filter((c) => !tot1.has(c));
    return { cats, series, tabla, total, sinDato, sinMedida };
  }

  function dibujar() {
    const medida = $("medida").value, dim1 = $("dim1").value, dim2 = $("dim2").value === dim1 ? "" : $("dim2").value;
    const temporada = $("temporada").value, tope = +$("tope").value;
    const elegidas = [...$("bases").querySelectorAll("input:checked")].map((c) => c.value);
    const m = MEDIDAS[medida];
    $("aviso-medida").textContent = m.aviso;

    const u = new URL(location.href);
    u.search = new URLSearchParams({ medida, dim1, dim2, temporada, tope: String(tope), puertos: elegidas.join(",") }).toString();
    history.replaceState(null, "", u);

    const cont = $("paneles");
    cont.replaceChildren();
    if (!elegidas.length) { cont.append(p("Elegí al menos un puerto.", "no-disponible")); return; }

    for (const b of BASES.filter((x) => elegidas.includes(x.id))) {
      const panel = document.createElement("section");
      panel.className = "panel";
      const h = document.createElement("h2");
      const etiqueta = document.createElement("span");
      etiqueta.className = `etiqueta ${b.tipo === "Real" ? "t-real" : "t-programado"}`;
      etiqueta.textContent = b.tipo;
      h.append(`${b.nombre}: ${m.nombre.toLowerCase()} por ${dim1.toLowerCase()}${dim2 ? ` y ${dim2.toLowerCase()}` : ""}`, etiqueta);
      panel.append(h);
      const fuente = document.createElement("p");
      fuente.className = "fuente-panel";
      fuente.append(`Fuente: ${b.fuente}. Tipo de dato: ${b.tipo.toLowerCase()}.`);
      panel.append(fuente);
      cont.append(panel);

      if (m.no[b.id]) { panel.append(p(m.no[b.id], "no-disponible")); continue; }
      let filas = estado.filas[b.id];
      if (temporada) filas = filas.filter((f) => f.Temporada === temporada);
      if (!filas.length) { panel.append(p(`Sin datos para la temporada ${temporada} en esta base.`, "no-disponible")); continue; }
      const faltaDim = [dim1, dim2].filter((d) => d && filas.every((f) => f[d] === undefined));
      if (faltaDim.length) { panel.append(p(`Esta base no trae “${faltaDim.join("” ni “")}”. Elegí otra forma de agrupar.`, "no-disponible")); continue; }

      const res = agregar(filas, medida, dim1, dim2, tope);
      if (m.cuidado && m.cuidado[b.id]) panel.append(p(m.cuidado[b.id], "aviso"));
      panel.append(p(`Total: ${numero.format(res.total)} ${m.unidad}.`, "nota-panel"));
      for (const n of b.notas) panel.append(p(n, "nota-panel"));
      if (res.sinDato) panel.append(p(`${numero.format(res.sinDato)} filas de la fuente no tienen este dato y no se sumaron.`, "nota-panel"));
      if (res.sinMedida.length && res.sinMedida.length <= 12) panel.append(p(`Sin dato de esta medida en: ${res.sinMedida.join(", ")}. No es cero: la fuente no lo informa.`, "nota-panel"));
      if (dim1 === "Línea" || dim1 === "Grupo" || dim2 === "Línea" || dim2 === "Grupo") {
        panel.append(p("Línea y grupo son una clasificación propia. “Sin clasificar” y “Por verificar” son vacíos reales de información.", "nota-panel"));
      }
      grafico(panel, res, dim1, dim2, m);
    }
  }

  function p(texto, clase) { const e = document.createElement("p"); e.className = clase || ""; e.textContent = texto; return e; }

  function colorDe(series) {
    if (series.length === 1) return () => UNICO;
    let i = 0; const asig = new Map();
    for (const s of series) asig.set(s, s === "Otras" || s === "Anteriores" ? GRIS : COLORES[i++]);
    return (s) => asig.get(s);
  }

  function grafico(panel, res, dim1, dim2, m) {
    const caja = document.createElement("div");
    caja.className = "grafico";
    const color = colorDe(res.series);
    if (dim2) {
      const ul = document.createElement("ul"); ul.className = "leyenda"; ul.setAttribute("aria-label", "Referencias de color");
      for (const s of res.series) {
        const li = document.createElement("li");
        const sw = document.createElement("span"); sw.className = "muestra"; sw.style.background = color(s);
        li.append(sw, s); ul.append(li);
      }
      panel.append(ul);
    }
    panel.append(caja);
    const ancho = Math.max(320, caja.clientWidth || 800);
    const tip = document.createElement("div"); tip.className = "tooltip"; tip.setAttribute("role", "presentation");
    caja.append(tip);

    const filas = res.cats.map((c) => ({ cat: c, ...res.tabla.get(c), total: d3.sum(res.series, (s) => res.tabla.get(c)[s]) }));
    const pila = d3.stack().keys(res.series)(filas);
    const vertical = TEMPORALES.has(dim1);

    const mostrar = (ev, d, s) => {
      const v = d.data[s];
      const partes = [`<strong>${esc(d.data.cat)}</strong>`];
      if (dim2) partes.push(`${esc(s)}: ${numero.format(v)} ${m.unidad} (${porc.format(d.data.total ? v / d.data.total : 0)})`);
      partes.push(`Total: ${numero.format(d.data.total)} ${m.unidad}`);
      tip.innerHTML = partes.join("<br>");
      const [x, y] = d3.pointer(ev, caja);
      tip.style.left = `${Math.min(x + 12, ancho - 240)}px`; tip.style.top = `${y + 12}px`; tip.style.opacity = 1;
    };
    const ocultar = () => { tip.style.opacity = 0; };

    let svg;
    if (vertical) {
      const mg = { t: 22, r: 12, b: 34, l: 64 }, alto = 320;
      svg = d3.create("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto);
      const x = d3.scaleBand().domain(res.cats).range([mg.l, ancho - mg.r]).padding(0.25);
      const y = d3.scaleLinear().domain([0, d3.max(filas, (f) => f.total) || 1]).nice().range([alto - mg.b, mg.t]);
      svg.append("g").attr("class", "grilla").selectAll("line").data(y.ticks(5)).join("line")
        .attr("x1", mg.l).attr("x2", ancho - mg.r).attr("y1", y).attr("y2", y);
      const ticks = x.domain().filter((_, i) => res.cats.length <= 14 || i % Math.ceil(res.cats.length / 12) === 0);
      svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - mg.b})`).call(d3.axisBottom(x).tickValues(ticks).tickSizeOuter(0));
      svg.append("g").attr("class", "eje").attr("transform", `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => numero.format(v))).call((g) => g.select(".domain").remove());
      svg.append("g").selectAll("g").data(pila).join("g").attr("fill", (s) => color(s.key))
        .each(function (serie) {
          d3.select(this).selectAll("rect").data(serie).join("rect")
            .attr("x", (d) => x(d.data.cat)).attr("width", x.bandwidth())
            .attr("y", (d) => y(d[1])).attr("height", (d) => Math.max(0, y(d[0]) - y(d[1])))
            .attr("rx", 2).attr("stroke", "#fff").attr("stroke-width", res.series.length > 1 ? 1 : 0)
            .on("mousemove", (ev, d) => mostrar(ev, d, serie.key)).on("mouseleave", ocultar);
        });
      if (res.cats.length <= 16) {
        svg.append("g").selectAll("text").data(filas).join("text").attr("class", "valor")
          .attr("x", (f) => x(f.cat) + x.bandwidth() / 2).attr("y", (f) => y(f.total) - 5).attr("text-anchor", "middle")
          .text((f) => (f.total ? numero.format(f.total) : ""));
      }
    } else {
      const largoEtiq = Math.min(230, 7 * d3.max(res.cats, (c) => c.length) + 10);
      const mg = { t: 8, r: 70, b: 26, l: largoEtiq }, fila = 26;
      const alto = mg.t + mg.b + fila * res.cats.length;
      svg = d3.create("svg").attr("viewBox", `0 0 ${ancho} ${alto}`).attr("width", ancho).attr("height", alto);
      const y = d3.scaleBand().domain(res.cats).range([mg.t, alto - mg.b]).padding(0.22);
      const x = d3.scaleLinear().domain([0, d3.max(filas, (f) => f.total) || 1]).nice().range([mg.l, ancho - mg.r]);
      svg.append("g").attr("class", "grilla").selectAll("line").data(x.ticks(5)).join("line")
        .attr("y1", mg.t).attr("y2", alto - mg.b).attr("x1", x).attr("x2", x);
      svg.append("g").attr("class", "eje").attr("transform", `translate(0,${alto - mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat((v) => numero.format(v))).call((g) => g.select(".domain").remove());
      const ejeY = svg.append("g").attr("class", "eje").attr("transform", `translate(${mg.l},0)`).call(d3.axisLeft(y).tickSizeOuter(0));
      ejeY.selectAll("text").each(function (t) {
        const max = Math.floor((largoEtiq - 14) / 6.5);
        if (t.length > max) { d3.select(this).text(t.slice(0, max - 1) + "…").append("title").text(t); }
      });
      svg.append("g").selectAll("g").data(pila).join("g").attr("fill", (s) => color(s.key))
        .each(function (serie) {
          d3.select(this).selectAll("rect").data(serie).join("rect")
            .attr("y", (d) => y(d.data.cat)).attr("height", y.bandwidth())
            .attr("x", (d) => x(d[0])).attr("width", (d) => Math.max(0, x(d[1]) - x(d[0])))
            .attr("rx", 2).attr("stroke", "#fff").attr("stroke-width", res.series.length > 1 ? 1 : 0)
            .on("mousemove", (ev, d) => mostrar(ev, d, serie.key)).on("mouseleave", ocultar);
        });
      svg.append("g").selectAll("text").data(filas).join("text").attr("class", "valor")
        .attr("x", (f) => x(f.total) + 5).attr("y", (f) => y(f.cat) + y.bandwidth() / 2).attr("dy", "0.35em")
        .text((f) => numero.format(f.total));
    }
    svg.attr("role", "img").attr("aria-label", `Gráfico de ${m.nombre.toLowerCase()} por ${dim1.toLowerCase()}. Pasá el mouse sobre cada barra para ver el valor.`);
    caja.prepend(svg.node());
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  iniciar().catch((e) => { $("paneles").replaceChildren(p(`No se pudieron cargar los datos: ${e.message}`, "por-verificar")); console.error(e); });
})();
