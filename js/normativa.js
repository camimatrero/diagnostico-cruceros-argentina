/* Sección Normativa: el viaje del crucero en 6 pasos, con filtros. Sin librerías. */
(function () {
  "use strict";
  const AGP = "Administración General de Puertos (AGP)";
  const ANPYN = "Agencia Nacional de Puertos y Navegación (ANPYN)";

  const AVISOS = [
    { titulo: "Cabotaje", texto: "Un proyecto abriría el cabotaje a buques extranjeros. Tiene media sanción del Senado (20/11/2026) y dictamen en Diputados (2/12/2026). Todavía no es ley.",
      fuentes: [["Ver fuente (prensa)", "https://dataportuaria.com/es/argentina/hidrovia/ley-cabotaje-media-sancion-senado-decreto-ley-1944"]] },
    { titulo: "Puerto de Ushuaia", texto: "Intervenido por la Nación desde enero de 2026. En noviembre la medida se prorrogó, sujeta a un plan de obras.",
      organismo: ANPYN, fuentes: [["Resolución 4/2026", "https://www.argentina.gob.ar/normativa/nacional/norma-422506/texto"], ["Resolución 69/2026", "https://www.boletinoficial.gob.ar/detalleAviso/primera/350548/20261119"]] },
    { titulo: "Practicaje", texto: "La reforma del Decreto 690/2026 está suspendida por el Decreto 716/2026. Mientras tanto rige el reglamento de 1991.",
      fuentes: [["Ver fuente oficial", "https://www.argentina.gob.ar/normativa/nacional/norma-428614/texto"]] },
    { titulo: "Defensa de la Soberanía Nacional (“Ley Malvinas”)", texto: "Media sanción de Diputados el 16/12/2026. Falta el Senado. Su efecto sobre los cruceros: Por verificar.",
      fuentes: [["Ver fuente (prensa)", "https://www.parlamentario.com/2026/12/16/diputados-aprobo-la-ley-malvinas-en-medio-de-fuertes-cruces-por-sus-alcances/"]] },
  ];

  const PASOS = [
    { id: "navega", nombre: "Navega", icono: "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" },
    { id: "puerto", nombre: "Entra al puerto", icono: "M12 3a2 2 0 110 4 2 2 0 010-4zm0 4v14M7 11h10M4 15c1 4 4 6 8 6s7-2 8-6" },
    { id: "pasajeros", nombre: "Bajan los pasajeros", icono: "M9 7a2 2 0 110-4 2 2 0 010 4zm6 0a2 2 0 110-4 2 2 0 010 4zM6 21v-7l-1-4h8l-1 4v7M14 10h5l-1 4v7" },
    { id: "abastece", nombre: "Se abastece", icono: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8" },
    { id: "sigue", nombre: "Sigue a otro puerto argentino", icono: "M3 12h15M13 6l6 6-6 6" },
    { id: "malvinas", nombre: "Malvinas o Antártida", icono: "M12 2v20M3 7l18 10M21 7L3 17M9 3l3 3 3-3M9 21l3-3 3 3" },
  ];
  const NOTA_PASO = { sigue: "Que un crucero internacional haga escala en dos puertos argentinos no significa por sí solo que haga cabotaje. Depende del itinerario, del contrato y de dónde embarcan y desembarcan los pasajeros. Por verificar en cada caso." };

  // [paso, nombre, resumen, a quién afecta, estado, nota del estado, jurisdicción, tema, link]
  const N = [
    ["navega", "Ley 20.094, de Navegación", "Norma general sobre buques, transporte de pasajeros y entrada y salida de puertos.", "Buques y navieras.", "Vigente con cambios", "", "Nación", "Navegación", "https://www.argentina.gob.ar/normativa/nacional/norma-43550/actualizacion"],
    ["navega", "Decreto 37/2025: Régimen de la Navegación Marítima, Fluvial y Lacustre (REGINAVE)", "Régimen de seguridad de la navegación; lo aplica la Prefectura Naval Argentina.", "Buques.", "Vigente", "", "Nación", "Seguridad", "https://www.argentina.gob.ar/normativa/nacional/norma-408480/texto"],
    ["navega", "Convenio Internacional para la Seguridad de la Vida Humana en el Mar (SOLAS), Ley 22.079", "Seguridad de la vida humana en el mar.", "Buques internacionales.", "Vigente", "", "Internacional", "Seguridad", "https://www.argentina.gob.ar/normativa/nacional/norma-91662/texto"],
    ["navega", "Convenio Internacional para Prevenir la Contaminación por los Buques (MARPOL), Ley 24.089", "Prevención de la contaminación por buques.", "Buques y puertos.", "Vigente", "", "Internacional", "Ambiente", "https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/488/norma.htm"],
    ["navega", "Decreto 2694/1991, practicaje y pilotaje", "Reglamento de los pilotos (prácticos) que guían a los buques.", "Buques y prácticos.", "Vigente", "Mientras dure la suspensión del Decreto 690/2026.", "Nación", "Navegación", "https://www.argentina.gob.ar/normativa/nacional/norma-16701"],

    ["puerto", "Ley 24.093, de Actividades Portuarias", "Habilitación, clasificación y administración de puertos.", "Puertos.", "Vigente con cambios", "", "Nación", "Puertos", "https://www.argentina.gob.ar/normativa/nacional/ley-24093-492/actualizacion"],
    ["puerto", "Decreto 769/1993", "Reglamenta la Ley 24.093.", "Puertos.", "Vigente", "", "Nación", "Puertos", "https://www.argentina.gob.ar/normativa/nacional/norma-12738/actualizacion"],
    ["puerto", "Decreto 3/2025", `Crea la ${ANPYN}, autoridad de aplicación de la Ley 24.093.`, "Puertos y operadores.", "Vigente", "", "Nación", "Puertos", "https://www.argentina.gob.ar/normativa/nacional/norma-408164/texto"],
    ["puerto", `Resolución de la ${AGP} 81/2023`, "Reglamento de cruceros del Puerto Buenos Aires: solicitud hasta 4 años antes, cupo diario, penalidades y declaración de pasajeros.", "Navieras y agencias.", "Por verificar", `No registra modificaciones en el portal oficial, pero la dictó un organismo hoy en liquidación. Falta confirmar con la ${ANPYN}.`, "Nación", "Puertos", "https://www.argentina.gob.ar/normativa/nacional/norma-386709/texto"],
    ["puerto", `Resolución de la ${AGP} 76/2019`, "Reglamento general de ingreso de buques al Puerto Buenos Aires.", "Buques.", "Por verificar", "Tiene modificaciones y la dictó un organismo hoy en liquidación.", "Nación", "Puertos", "https://www.argentina.gob.ar/normativa/nacional/norma-324302/actualizacion"],
    ["puerto", "Ley provincial 11.206", "Ratifica el traspaso de puertos de la Nación a la Provincia.", "Puertos bonaerenses.", "Vigente con cambios", "", "Provincia de Buenos Aires", "Puertos", "https://normas.gba.gob.ar/documentos/xpzZEt3V.html"],
    ["puerto", "Ley provincial 11.414", "Crea los Consorcios de Bahía Blanca y Quequén y permite extender ese modelo a otros puertos.", "Puertos bonaerenses.", "Vigente con cambios", "", "Provincia de Buenos Aires", "Puertos", "https://normas.gba.gob.ar/documentos/B3zPPcjx.html"],
    ["puerto", "Código Internacional para la Protección de los Buques y de las Instalaciones Portuarias (PBIP), Ley 26.108", "Protección de buques e instalaciones portuarias; lo aplica la Prefectura Naval Argentina.", "Puertos y buques.", "Vigente", "", "Internacional", "Seguridad", "https://www.argentina.gob.ar/normativa/nacional/norma-117549/texto"],
    ["puerto", `Resolución de la ${AGP} 42/2024`, "Descuento de peaje de la Vía Navegable Troncal para cruceros que iban a Buenos Aires, temporada 2024-2025.", "Navieras.", "Antecedente", "No se encontró una renovación.", "Nación", "Puertos", "https://www.argentina.gob.ar/normativa/nacional/norma-401852/texto"],

    ["pasajeros", "Disposición de la Dirección Nacional de Migraciones (DNM) 784/2024", "En itinerarios con varios puertos argentinos, la tasa migratoria se paga una sola vez por pasajero, en el primer egreso.", "Pasajeros y navieras.", "Vigente", "", "Nación", "Migraciones", "https://www.argentina.gob.ar/normativa/nacional/norma-405881/texto"],
    ["pasajeros", "Decreto 584/2024", "Fija las tasas por servicios migratorios.", "Pasajeros y operadores.", "Vigente", "", "Nación", "Migraciones", "https://www.argentina.gob.ar/normativa/nacional/norma-401218/texto"],
    ["pasajeros", "Convenio para Facilitar el Tráfico Marítimo Internacional (FAL), Ley 22.050", "Facilita los trámites del tráfico marítimo internacional.", "Buques y autoridades.", "Vigente", "", "Internacional", "Migraciones", "https://www.argentina.gob.ar/normativa/nacional/ley-22050-216281/texto"],

    ["abastece", "Resolución General de la Agencia de Recaudación y Control Aduanero (ARCA) 5797/2025", "Carga de provisiones, combustible y suministros.", "Buques y proveedores.", "Vigente", "", "Nación", "Aduana", "https://www.boletinoficial.gob.ar/detalleAviso/primera/336273/20251216"],
    ["abastece", "Resolución General de la Administración Federal de Ingresos Públicos (AFIP) 4317/2018", "Declaración de provisiones y efectos de la tripulación al llegar un crucero.", "Cruceros y buques de carga.", "Por verificar", "", "Nación", "Aduana", "https://www.boletinoficial.gob.ar/detalleAviso/primera/193542/20181010"],

    ["sigue", "Decreto-Ley 19.492/1944, ratificado por Ley 12.980", "Reserva el cabotaje a buques argentinos, con excepciones.", "Cruceros extranjeros.", "Vigente", "Puede cambiar.", "Nación", "Cabotaje", "https://www.argentina.gob.ar/normativa/nacional/norma-205303/actualizacion"],
    ["sigue", "Ley 27.419", "Desarrollo de la marina mercante nacional.", "Armadores.", "Vigente", "", "Nación", "Cabotaje", "https://www.argentina.gob.ar/normativa/nacional/norma-305213/actualizacion"],
    ["sigue", "Decreto 628/2025", "Restituyó las normas que había cambiado el Decreto 340/2025, rechazado por el Congreso.", "Armadores.", "Vigente", "", "Nación", "Cabotaje", "https://www.argentina.gob.ar/normativa/nacional/norma-417101/texto"],
    ["sigue", `Resolución de la ${ANPYN} 41/2025`, "Procedimiento para pedir excepciones al cabotaje.", "Buques extranjeros.", "Vigente", "", "Nación", "Cabotaje", "https://www.boletinoficial.gob.ar/detalleAviso/primera/330993/20250909"],

    ["malvinas", "Decreto 256/2010", "Exige autorización previa a buques que viajen entre puertos del continente argentino y las Islas Malvinas, Georgias del Sur y Sandwich del Sur, o que crucen aguas argentinas hacia ellas.", "Todos los buques.", "Vigente con cambios", "", "Nación", "Malvinas y Antártida", "https://www.argentina.gob.ar/normativa/nacional/norma-164297/texto"],
    ["malvinas", "Protocolo de Madrid, Ley 24.216", "Protección ambiental antártica; alcanza al turismo y pide evaluación de impacto ambiental.", "Operadores antárticos.", "Vigente", "", "Internacional", "Malvinas y Antártida", "https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/614/norma.htm"],
  ].map((r) => ({ paso: r[0], nombre: r[1], resumen: r[2], afecta: r[3], estado: r[4], notaEstado: r[5], jur: r[6], tema: r[7], link: r[8] }));

  const JURS = ["Todas", "Nación", "Provincia de Buenos Aires", "Internacional"];
  const TEMAS = ["Todos", "Navegación", "Puertos", "Cabotaje", "Seguridad", "Migraciones", "Aduana", "Ambiente", "Malvinas y Antártida"];
  const CLASE = { "Vigente": "e-vigente", "Vigente con cambios": "e-cambios", "Suspendida": "e-suspendida", "Antecedente": "e-antecedente", "Por verificar": "e-verificar" };

  const $ = (id) => document.getElementById(id);
  function el(tag, attrs, ...hijos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k === "text") n.textContent = v; else n.setAttribute(k, v); }
    for (const h of hijos) if (h != null) n.append(h);
    return n;
  }
  const SVGNS = "http://www.w3.org/2000/svg";
  function icono(d) {
    const s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "icono");
    const p = document.createElementNS(SVGNS, "path"); p.setAttribute("d", d); s.append(p); return s;
  }
  const enlace = (texto, url) => el("a", { href: url, target: "_blank", rel: "noopener noreferrer", class: "boton-fuente" }, texto, el("span", { class: "solo-lectores", text: " (se abre en otra pestaña)" }));

  // Avisos "En movimiento"
  $("avisos").replaceChildren(...AVISOS.map((a) => el("article", { class: "aviso-mov" },
    el("h3", { text: a.titulo }), el("p", { text: a.texto }), a.organismo ? el("p", { class: "nota-estado", text: `Resoluciones de la ${a.organismo}.` }) : null,
    el("div", { class: "fuentes-aviso" }, ...a.fuentes.map(([t, u]) => enlace(t, u))))));

  // Pasos y filtros
  let paso = PASOS[0].id;
  const botones = PASOS.map((p, i) => {
    const b = el("button", { type: "button", class: "paso", "aria-pressed": "false", "data-paso": p.id },
      icono(p.icono), el("span", { class: "paso-num", text: `Paso ${i + 1}` }), el("span", { class: "paso-nom", text: p.nombre }));
    b.addEventListener("click", () => { paso = p.id; $("f-jur").value = "Todas"; $("f-tema").value = "Todos"; dibujar(); });
    return b;
  });
  $("pasos").replaceChildren(...botones);
  // Flechas del teclado para moverse entre pasos
  $("pasos").addEventListener("keydown", (e) => {
    const i = botones.indexOf(document.activeElement); if (i < 0) return;
    const mov = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (mov) { e.preventDefault(); botones[(i + mov + botones.length) % botones.length].focus(); }
  });
  for (const [id, ops] of [["f-jur", JURS], ["f-tema", TEMAS]]) {
    $(id).replaceChildren(...ops.map((o) => el("option", { value: o, text: o })));
    $(id).addEventListener("change", dibujar);
  }
  $("limpiar").addEventListener("click", () => { $("f-jur").value = "Todas"; $("f-tema").value = "Todos"; dibujar(); });

  function tarjeta(n) {
    return el("article", { class: "tarjeta-norma" },
      el("h4", { text: n.nombre }),
      el("p", { class: "estado-fila" }, el("span", { class: `estado ${CLASE[n.estado]}`, text: n.estado }), el("span", { class: "jur", text: n.jur }), el("span", { class: "tema", text: n.tema })),
      n.notaEstado ? el("p", { class: "nota-estado", text: n.notaEstado }) : null,
      el("p", { text: n.resumen }),
      el("p", {}, el("strong", { text: "A quién afecta: " }), n.afecta),
      enlace("Ver fuente oficial", n.link));
  }

  function dibujar() {
    const jur = $("f-jur").value, tema = $("f-tema").value;
    const filtrando = jur !== "Todas" || tema !== "Todos";
    $("limpiar").disabled = !filtrando;
    for (const b of botones) b.setAttribute("aria-pressed", String(!filtrando && b.dataset.paso === paso));
    const pasa = (n) => (jur === "Todas" || n.jur === jur) && (tema === "Todos" || n.tema === tema);
    const lista = filtrando ? PASOS : PASOS.filter((p) => p.id === paso);
    const bloques = []; let total = 0;
    for (const p of lista) {
      const ns = N.filter((n) => n.paso === p.id && pasa(n));
      if (!ns.length) continue;
      total += ns.length;
      const i = PASOS.indexOf(p) + 1;
      bloques.push(el("section", { class: "bloque-paso", "aria-label": `Paso ${i}: ${p.nombre}` },
        el("h3", { class: "subtitulo", text: `Paso ${i}. ${p.nombre}` }),
        el("div", { class: "grilla-normas" }, ...ns.map(tarjeta)),
        NOTA_PASO[p.id] ? el("p", { class: "aviso", text: NOTA_PASO[p.id] }) : null));
    }
    $("tarjetas").replaceChildren(...(bloques.length ? bloques : [el("p", { class: "vacio", text: "No hay normas con esos filtros." })]));
    $("conteo").textContent = filtrando ? `${total} ${total === 1 ? "norma" : "normas"} con los filtros elegidos, en todos los pasos.` : `${total} ${total === 1 ? "norma" : "normas"} en este paso.`;
  }
  dibujar();
})();
