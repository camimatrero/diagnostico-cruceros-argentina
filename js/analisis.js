/* Muestra el texto de análisis de la página (escrito a mano en analisis/*.md).
   Uso: <section id="analisis" data-pagina="cruces" data-base="data/"></section> */
(function () {
  "use strict";
  const caja = document.getElementById("analisis");
  if (!caja) return;
  const base = caja.dataset.base || "data/";
  fetch(`${base}analisis.json`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((todo) => {
      const a = todo[caja.dataset.pagina];
      if (!a) return;
      const det = document.createElement("details");
      det.className = "analisis";
      det.open = true;
      const sum = document.createElement("summary");
      sum.textContent = "Análisis: qué muestra, qué dice y qué no dice";
      det.append(sum);
      const grilla = document.createElement("div");
      grilla.className = "analisis-grilla";
      for (const s of a.secciones) {
        const div = document.createElement("div");
        div.className = "analisis-parte";
        const h = document.createElement("h3");
        h.textContent = s.titulo;
        div.append(h);
        // El HTML sale de archivos del propio repositorio (analisis/*.md), convertidos por el script.
        const cuerpo = document.createElement("div");
        cuerpo.innerHTML = s.html;
        div.append(cuerpo);
        grilla.append(div);
      }
      det.append(grilla);
      caja.replaceChildren(det);
    })
    .catch((e) => console.error("No se pudo cargar el análisis", e));
})();
