(function () {
  const L = window.LISTAS;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const opts = (arr) => arr.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("");
  const OPS = ["AND", "OR", "NOT"];
  const sel = (id, arr, label) => `<select id="${id}" aria-label="${label}">${opts(arr)}</select>`;
  // Botones segmentados No | Si (como en la imagen)
  const seg = (id, arr, label) =>
    `<div class="seg" id="${id}" role="group" aria-label="${label}" data-value="${arr[0]}">` +
    arr.map((o, i) => `<button type="button" data-v="${o}" aria-pressed="${i === 0}">${o}</button>`).join("") +
    `</div>`;
  const dash = '<span class="dash">—</span>';
  const blank = '<span class="blank"></span>';

  // Listas de los desplegables: solo se puede elegir lo que esté aquí (ver listas.js)
  const dl = { materia: L.materias, nivel: L.niveles, tipo: L.tipos, formato: L.formatos, idioma: L.idiomas, pais: L.paises, fuente: L.fuentes };
  const pick = (k) => `<select id="${k}" class="main"><option value="">— Cualquiera —</option>${opts(dl[k])}</select>`;
  const ICON = { materia: "📚", nivel: "🎓", tipo: "📄", formato: "🗂️", idioma: "🗣️", pais: "🌎", fuente: "🏛️" };

  function render() {
    // 1 · Palabras clave
    let h = `<div class="hd">Campo</div><div class="hd">Valor</div><div class="hd">Unir con la anterior</div><div class="hd">¿Frase exacta?</div>`;
    for (let i = 0; i < 4; i++) {
      h += `<label for="kw${i}">Palabra clave ${i + 1}</label>
        <input id="kw${i}" class="main" type="text" placeholder="${i === 0 ? "Ej.: ecuaciones cuadráticas" : "Opcional"}">
        ${i === 0 ? dash : sel("kwop" + i, OPS, `Unir palabra ${i + 1} con la anterior`)}
        ${sel("kwex" + i, ["No", "Si"], `Palabra ${i + 1} como frase exacta`)}`;
    }
    $("kw").innerHTML = h;

    // 2 · Filtros
    // Los filtros siempre se unen con AND (implícito): no hace falta elegirlo.
    let g = `<div class="hd">Filtro</div><div class="hd">Valor</div><div class="hd">¿Solo en el título?</div>`;
    [["materia", "Materia"], ["nivel", "Nivel educativo"], ["tipo", "Tipo de documento"]].forEach(([k, n]) => {
      g += `<label for="${k}">${n}</label>${pick(k)}` + sel(k + "T", ["No", "Si"], `${n}: solo en el título`);
    });
    [["formato", "Formato de archivo"], ["idioma", "Idioma"], ["pais", "País"], ["fuente", "Fuente"]].forEach(([k, n]) => {
      g += `<label for="${k}">${n}</label>${pick(k)}${dash}`;
    });
    $("flt").innerHTML = g;

    // Autor y años en una fila (como en la primera versión)
    $("extra").innerHTML =
      `<div class="field"><label for="autor">✒️ Autor</label><input id="autor" type="text" placeholder="Nombre exacto"></div>
       <div class="field"><label for="desde">📅 Año desde</label><input id="desde" type="number" min="1900" step="1" placeholder="Ej.: 2018"></div>
       <div class="field"><label for="hasta">📅 Año hasta</label><input id="hasta" type="number" min="1900" step="1" placeholder="Ej.: 2025"></div>`;
  }

  const v = (id) => { const el = $(id); return el.classList.contains("seg") ? el.dataset.value : el.value; };
  const yr = (id) => { const n = parseInt(v(id), 10); return n >= 1900 ? String(n) : ""; };
  const setSeg = (el, val) => {
    el.dataset.value = val;
    el.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === val)));
  };

  let last = { google: "", consulta: "" };

  function update() {
    const state = {
      kw: [0, 1, 2, 3].map((i) => ({ v: v("kw" + i), op: i ? v("kwop" + i) : "", exact: v("kwex" + i) })),
      materia: { v: v("materia"), op: "AND", title: v("materiaT") },
      nivel: { v: v("nivel"), op: "AND", title: v("nivelT") },
      tipo: { v: v("tipo"), op: "AND", title: v("tipoT") },
      formato: v("formato"), idioma: v("idioma"), pais: v("pais"), fuente: v("fuente"),
      autor: { v: v("autor"), op: "AND" },
      desde: yr("desde"), hasta: yr("hasta"),
    };
    const r = Search.build(state);
    last = r;

    const out = $("query");
    out.textContent = r.consulta || "Llena al menos una casilla para generar la búsqueda.";
    out.classList.toggle("empty", !r.consulta);

    const ac = $("academico");
    ac.textContent = r.academico || "Aparecerá cuando escribas palabras clave, materia o autor.";
    ac.classList.toggle("empty", !r.academico);

    const w = $("warn");
    w.classList.remove("good", "idle");
    if (r.avisos) w.textContent = r.avisos;
    else if (r.consulta) { w.textContent = "Consulta construida correctamente. No se detectaron errores."; w.classList.add("good"); }
    else { w.textContent = "Aún no hay nada que revisar."; w.classList.add("idle"); }

    [["go-google", r.google], ["go-scholar", r.scholar]].forEach(([id, url]) => {
      const a = $(id);
      if (url) { a.href = url; a.classList.remove("off"); } else { a.removeAttribute("href"); a.classList.add("off"); }
    });
    $("copy").disabled = !r.consulta;
    $("buscar").disabled = !r.google;
  }

  // Guardar / cargar (solo en este navegador)
  const KEY = "buscador-avanzado-guardado";
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } },
    set(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch { return false; } },
  };
  const controls = () => document.querySelectorAll("#form input, #form select, #form .seg");
  const showSaved = () => { $("saved").hidden = !store.get(); };

  function flash(btn, txt, orig) { btn.textContent = txt; setTimeout(() => (btn.textContent = orig), 1500); }

  render();

  document.addEventListener("input", update);
  document.addEventListener("change", update);
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".seg button");
    if (b) { setSeg(b.parentElement, b.dataset.v); update(); }
  });

  $("buscar").addEventListener("click", () => { if (last.google) window.open(last.google, "_blank", "noopener"); });
  $("reset").addEventListener("click", () => { render(); update(); });
  $("save").addEventListener("click", () => {
    const data = {};
    controls().forEach((el) => { data[el.id] = el.classList.contains("seg") ? el.dataset.value : el.value; });
    flash($("save"), store.set(data) ? "¡Guardada!" : "No se pudo guardar", "Guardar búsqueda");
    showSaved();
  });
  $("load").addEventListener("click", () => {
    const data = store.get(); if (!data) return;
    controls().forEach((el) => {
      if (!(el.id in data)) return;
      if (el.classList.contains("seg")) setSeg(el, data[el.id]); else el.value = data[el.id];
    });
    update();
  });
  $("copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("query").textContent); flash($("copy"), "¡Copiado!", "📋 Copiar"); }
    catch {
      const r = document.createRange(); r.selectNodeContents($("query"));
      getSelection().removeAllRanges(); getSelection().addRange(r);
      flash($("copy"), "Selecciona y copia", "📋 Copiar");
    }
  });

  showSaved();
  update();
})();
