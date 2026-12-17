/* =====================================================================
   Gerador de Guia de Aprendizagem e Plano de Ensino
   Tudo acontece no navegador: nada é enviado e nada fica salvo.
   ===================================================================== */
const $ = (s) => document.querySelector(s);
const SEGS = { "Anos Finais": ["6º Ano", "7º Ano", "8º Ano", "9º Ano"], "Ensino Médio": ["1ª Série", "2ª Série", "3ª Série"] };
// turmas A a F de cada ano/série; outras podem ser digitadas no campo ao lado
const TURMAS = Object.fromEntries(Object.values(SEGS).flat().map((ano) => [ano, "ABCDEF".split("").map((l) => `${ano[0]}º${l}`)]));
// Datas do 3º e 4º bimestres de 2026 na rede estadual de SP. As demais ficam para o professor preencher.
const DATAS_PADRAO = { 2026: { 3: ["2026-07-22", "2026-10-02"], 4: ["2026-10-05", "2026-12-18"] } };
const DEF_EST = "Metodologias ativas (gamificação e sala de aula invertida)\nAtividades: escritas e pesquisas (com e sem apoio de tecnologias)\nExercícios do Material Digital/livro do estudante, vestibulares e Provas Paulistas anteriores; resolução de problemas individual e coletivamente.";
const DEF_DIF = "ESTRATÉGIAS DIFERENCIADAS PARA ALUNOS ELEGÍVEIS DA EDUCAÇÃO ESPECIAL (QUANDO HOUVER):\n\nCom o auxílio da professora de ensino colaborativo, criar atividades diferenciadas respeitando a integralidade do estudante nos âmbitos (intelectual, social, cultural, emocional e físico).";

function novoEstado() {
  const bims = {};
  for (const b of [1, 2, 3, 4]) {
    const d = (DATAS_PADRAO[2026] || {})[b] || ["", ""];
    bims[b] = { on: true, ini: d[0], fim: d[1], porSem: "", carga: "", sig: "", rows: [], obj: "" };
  }
  return {
    v: 1, prof: "", seg: "Ensino Médio", ano: "3ª Série", comp: "Matemática", turmas: [], turmasOutras: "",
    anoLetivo: 2026, logoData: null, bims,
    rede: "SECRETARIA DA EDUCAÇÃO DO ESTADO DE SÃO PAULO", diretoria: "", escola: "", endereco: "",
    just: { comp: "", txt: "" },
    socio: [], temas: [], est: DEF_EST, dif: DEF_DIF,
    ativ: ["Tarefa SP", "Khan Academy", "Trabalhos em Grupo"], ativOutras: "",
    crit: DATA.crit.slice(), critOutras: "", obs: "",
    refEdit: false, refProf: "", refAlu: ""
  };
}
let S = novoEstado();

/* ---------- dados ---------- */
const chave = (b) => `${S.seg}|${S.ano}|${S.comp}|${b}`;
const aulasDe = (b) => (DATA.keys[chave(b)] || { a: [] }).a;
function justPadrao(comp) {
  return DATA.just[comp] || `O componente de ${comp} contribui para a formação integral dos estudantes, ampliando seus conhecimentos, sua autonomia e sua capacidade de compreender e transformar a realidade, em consonância com o Currículo Paulista e com as Aprendizagens Essenciais previstas no Currículo Priorizado.`;
}
function refsPadrao() {
  const c = S.comp, seg = S.seg, ano = S.ano;
  return {
    prof: `REFERÊNCIA BIBLIOGRÁFICA PARA PROFESSOR:\nSÃO PAULO (Estado). Secretaria da Educação. Currículo Paulista. São Paulo: SEDUC-SP.\nSÃO PAULO (Estado). Secretaria da Educação. Guia do Currículo Priorizado ${S.anoLetivo}: Aprendizagens Essenciais e Escopo-Sequência – ${c} – ${seg}. São Paulo: SEDUC-SP, ${S.anoLetivo}.\nMaterial Digital SEDUC-SP – ${c} – ${ano}.\nSecretaria da Educação do Estado de São Paulo: https://www.educacao.sp.gov.br/\nRepositório CMSP: https://repositorio.educacao.sp.gov.br/Inicio/MidiasCMSP`,
    alu: `REFERÊNCIA BIBLIOGRÁFICA PARA ALUNOS:\nMaterial Digital SEDUC-SP – ${c} – ${ano}.\nLivro didático (PNLD) adotado pela escola.\nRepositório CMSP: https://repositorio.educacao.sp.gov.br/Inicio/MidiasCMSP`
  };
}

/* ---------- calendário ---------- */
const pad = (n) => String(n).padStart(2, "0");
const dm = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
function semanas(ini, fim) {
  if (!ini || !fim) return [];
  let d = new Date(ini + "T12:00:00"), f = new Date(fim + "T12:00:00");
  if (isNaN(d) || isNaN(f) || f < d) return [];
  const out = [];
  while (d <= f && out.length < 30) {
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    if (d > f) break;
    const sex = new Date(d); sex.setDate(d.getDate() + (5 - d.getDay()));
    const fimSem = sex > f ? f : sex;
    out.push(dm(d) === dm(fimSem) ? dm(d) : `${dm(d)} a ${dm(fimSem)}`);
    d = new Date(sex); d.setDate(sex.getDate() + 3);
  }
  return out;
}

function sigDe(b) { const B = S.bims[b]; return [chave(b), B.ini, B.fim, B.porSem].join("¦"); }
function infoBim(b) {
  const B = S.bims[b], aulas = aulasDe(b), sem = semanas(B.ini, B.fim);
  const nSem = sem.length || 10;
  const porSemAuto = aulas.length ? Math.max(1, Math.ceil(aulas.length / nSem)) : 0; // máximo por semana na divisão automática
  const k = +B.porSem > 0 ? +B.porSem : porSemAuto;
  const carga = aulas.reduce((s, a) => s + (a[2] || 1), 0);
  return { aulas, sem, nSem, porSemAuto, k, carga };
}
function gerarBim(b) {
  const B = S.bims[b], I = infoBim(b);
  const rows = [];
  // tamanhos de cada semana: fixo se o professor escolheu; senão, distribui por igual entre as semanas
  const n = I.aulas.length, tam = [];
  if (+B.porSem > 0) for (let r = n; r > 0; r -= I.k) tam.push(Math.min(I.k, r));
  else if (n) {
    const base = Math.floor(n / I.nSem), extra = n % I.nSem;
    for (let i = 0; i < I.nSem; i++) { const t = base + (i < extra ? 1 : 0); if (t) tam.push(t); }
  }
  let pos = 0;
  tam.forEach((t, i) => {
    const ch = I.aulas.slice(pos, pos + t); pos += t;
    const habs = [];
    for (const a of ch) { const h = DATA.habs[a[1]]; if (h && habs[habs.length - 1] !== h) habs.push(h); }
    rows.push({ c: ch.map((a) => a[0]).join("\n"), h: habs.join("\n"), d: I.sem[i] || (I.sem.length ? "" : `Semana ${i + 1}`) });
  });
  for (let i = rows.length; i < I.sem.length; i++) rows.push({ c: "", h: "", d: I.sem[i] });
  B.rows = rows;
  B.obj = (DATA.keys[chave(b)] || {}).o || "";
  B.sig = sigDe(b);
}
function sincronizar() {
  for (const b of [1, 2, 3, 4]) if (S.bims[b].sig !== sigDe(b)) gerarBim(b);
  if (S.just.comp !== S.comp) S.just = { comp: S.comp, txt: justPadrao(S.comp) };
  if (!S.refEdit) { const r = refsPadrao(); S.refProf = r.prof; S.refAlu = r.alu; }
}

/* ---------- textos do cabeçalho ---------- */
function listaPt(arr) { return arr.length <= 1 ? (arr[0] || "") : arr.slice(0, -1).join(", ") + " e " + arr[arr.length - 1]; }
function turmasTxt() {
  const t = [...S.turmas, ...S.turmasOutras.split(",").map((x) => x.trim()).filter(Boolean)];
  return listaPt(t);
}
function compTurma() {
  const seg = S.seg === "Ensino Médio" ? "E.M." : "E.F.";
  const t = turmasTxt();
  return `${S.comp.toUpperCase()} / ${t || S.ano} – ${seg}`;
}
const itens = (sel, outras) => [...sel, ...String(outras || "").split(";").map((x) => x.trim()).filter(Boolean)];

/* ---------- especificação do documento (usada na tela e no Excel) ----------
   Cada linha: { g: grupo de borda, cells: [{ r: 'A:B' | 'C' | ..., v, st, bind }] }  */
function especificar(b, tipo) {
  const B = S.bims[b], I = infoBim(b);
  const rows = [];
  let g = 0;
  const L = (cells, extra = {}) => rows.push({ g, cells, ...extra });
  const sec = (t) => { g++; L([{ r: "A:E", v: t, st: "sec" }]); g++; };
  const lista = (arr, min) => { const n = Math.max(min, arr.length); for (let i = 0; i < n; i++) L([{ r: "A", v: i + 1, st: "num" }, { r: "B:E", v: arr[i] || "", st: "item" }]); };
  const plano = tipo === "plano";
  if (cabLinhas().length || S.logoData) L([{ r: "A:E", v: cabLinhas().join("\n"), st: "logo" }], { logo: true });
  g++;
  const carga = +B.carga > 0 ? +B.carga : I.carga;
  L([{ r: "A:E", v: plano ? `PLANO DE ENSINO - ${S.anoLetivo}${carga ? ` (CARGA HORÁRIA PREVISTA NO BIMESTRE - ${carga} H/AULA)` : ""}` : `GUIA DE APRENDIZAGEM - ${S.anoLetivo}`, st: "tit" }]);
  g++;
  L([{ r: "A:B", v: "PROFESSOR(A)", st: "lbl" }, { r: "C", v: "COMPONENTE CURRICULAR / TURMA", st: "lbl" }, { r: "D:E", v: "BIMESTRE", st: "lbl" }]);
  L([{ r: "A:B", v: S.prof.toUpperCase(), st: "val" }, { r: "C", v: compTurma(), st: "val" }, { r: "D:E", v: `${b}º`, st: "val" }]);
  if (plano) {
    sec("JUSTIFICATIVA");
    L([{ r: "A:E", v: S.just.txt, st: "txt", bind: "just" }]);
    sec("OBJETIVO GERAL");
    L([{ r: "A:E", v: B.obj, st: "txt", bind: `obj:${b}` }]);
  }
  g++;
  L([{ r: "A:B", v: "CONTEÚDO", st: "th" }, { r: "C", v: "HABILIDADE", st: "th" }, { r: "D:E", v: plano ? "CRONOGRAMA" : "AULA", st: "th" }]);
  g++;
  if (!B.rows.length) {
    const msg = !S.comp ? "Selecione o componente curricular." :
      "Não há aulas no Guia do Currículo Priorizado para esta combinação de segmento, ano/série, componente e bimestre. Escreva aqui o conteúdo ou use o botão para inserir linhas.";
    L([{ r: "A:B", v: msg, st: "cel" }, { r: "C", v: "", st: "cel" }, { r: "D:E", v: "", st: "d" }], { vazio: b });
  }
  B.rows.forEach((w, i) => L([
    { r: "A:B", v: w.c, st: "cel", bind: `row:${b}:${i}:c` },
    { r: "C", v: w.h, st: "cel", bind: `row:${b}:${i}:h` },
    { r: "D:E", v: w.d, st: "d", bind: `row:${b}:${i}:d` }
  ], { sem: [b, i] }));
  if (plano) {
    sec("COMPETÊNCIAS SOCIOEMOCIONAIS"); lista(S.socio, 3);
    sec("TEMAS TRANSVERSAIS"); lista(S.temas, 3);
  }
  sec("ESTRATÉGIAS DIDÁTICAS");
  L([{ r: "A:E", v: S.est, st: "item tl", bind: "est" }]); g++;
  L([{ r: "A:E", v: S.dif, st: "item tl", bind: "dif" }]);
  sec("ATIVIDADES COMPLEMENTARES"); lista(itens(S.ativ, S.ativOutras), plano ? 6 : 4);
  sec("CRITÉRIOS DE AVALIAÇÃO"); lista(itens(S.crit, S.critOutras), plano ? 7 : 4);
  g++;
  L([{ r: "A:E", v: (plano ? "OBS.: " : "OUTROS: ") + S.obs, st: "item tl obs" }]);
  sec("REFERÊNCIAS BIBLIOGRÁFICAS");
  L([{ r: "A:B", v: S.refProf, st: "txt tl", bind: "refProf" }, { r: "C:E", v: S.refAlu, st: "txt tl", bind: "refAlu" }]);
  return { nome: plano ? `PLANO DE ENSINO ${b}º BIM` : `GUIA APREND ${b}ºB`, cor: plano ? "2F5597" : "FFC000", rows };
}

/* ---------- tela ---------- */
const escH = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SPAN = { "A": 1, "B": 1, "C": 1, "D": 1, "E": 1, "A:B": 2, "D:E": 2, "B:E": 4, "C:E": 3, "A:E": 5 };
function cabLinhas() { return [S.rede, S.diretoria, S.escola, S.endereco].map((x) => String(x || "").trim()).filter(Boolean); }
function cabHtml() {
  const ls = cabLinhas().map((x, i) => `<div class="${i === 0 ? "l0" : "l1"}">${escH(x)}</div>`).join("");
  return `<div class="cab">${S.logoData ? `<img src="${S.logoData}" alt="Logo">` : ""}<div class="ct">${ls}</div>${S.logoData ? '<div style="width:60px"></div>' : ""}</div>`;
}
function htmlDoc(spec) {
  let h = '<table class="doc"><colgroup><col style="width:36.7%"><col style="width:1.5%"><col style="width:47.8%"><col style="width:1.3%"><col style="width:12.7%"></colgroup>';
  for (const row of spec.rows) {
    h += row.sem ? '<tr class="sem">' : "<tr>";
    row.cells.forEach((c, ci) => {
      const cls = c.st.split(" ").map((x) => ({ sec: "sec", tit: "tit", lbl: "lbl", val: "val", th: "sec", txt: "txt", num: "num", d: "d", tl: "tl" }[x] || "")).join(" ").trim();
      const inner = c.st === "logo" ? cabHtml() : escH(c.v);
      const ed = c.bind ? ` contenteditable="true" spellcheck="true" data-bind="${c.bind}"` : "";
      let ops = "";
      if (ci === row.cells.length - 1) {
        if (row.sem) ops = `<span class="ops"><button data-op="add" data-b="${row.sem[0]}" data-i="${row.sem[1]}" title="Inserir linha abaixo">＋</button><button data-op="del" data-b="${row.sem[0]}" data-i="${row.sem[1]}" title="Apagar linha">✕</button></span>`;
        if (row.vazio) ops = `<span class="ops"><button data-op="add" data-b="${row.vazio}" data-i="-1" title="Inserir linha">＋</button></span>`;
      }
      const td = `<td colspan="${SPAN[c.r]}" class="${c.st === "logo" ? "logo" : cls}"${ed}>${inner}</td>`;
      h += ops ? `<td colspan="${SPAN[c.r]}" class="${cls} temops"><div${ed}>${inner}</div>${ops}</td>` : td;
    });
    h += "</tr>";
  }
  return h + "</table>";
}
function bimsAtivos() { return [1, 2, 3, 4].filter((b) => S.bims[b].on); }
function render() {
  sincronizar();
  const wy = window.scrollY;
  let docs = "", nav = "";
  const ativos = bimsAtivos();
  ativos.forEach((b, k) => {
    for (const tipo of ["plano", "guia"]) {
      const spec = especificar(b, tipo);
      const id = `d${b}${tipo}`;
      nav += `<a href="#${id}">${tipo === "plano" ? "Plano" : "Guia"} ${b}º bim</a>`;
      const ultimo = k === ativos.length - 1 && tipo === "guia";
      docs += `<div class="folha${ultimo ? "" : " quebra"}" id="${id}">${htmlDoc(spec)}</div>`;
    }
  });
  $("#docs").innerHTML = docs || '<p class="dica">Marque ao menos um bimestre.</p>';
  $("#nav").innerHTML = nav;
  window.scrollTo(0, wy);
  renderBimBoxes(false);
}

/* edição direta no documento */
$("#docs").addEventListener("input", (e) => {
  const el = e.target.closest("[data-bind]"); if (!el) return;
  const v = el.innerText.replace(/\n$/, "");
  const p = el.dataset.bind.split(":");
  if (p[0] === "row") S.bims[p[1]].rows[p[2]][p[3]] = v;
  else if (p[0] === "obj") S.bims[p[1]].obj = v;
  else if (p[0] === "just") S.just.txt = v;
  else if (p[0] === "obs") { S.obs = v.replace(/^(OBS\.:|OUTROS:)\s?/, ""); $("#iObs").value = S.obs; }
  else if (p[0] === "refProf" || p[0] === "refAlu") { S[p[0]] = v; S.refEdit = true; $("#iRefProf").value = S.refProf; $("#iRefAlu").value = S.refAlu; }
  else { S[p[0]] = v; const m = { est: "#iEst", dif: "#iDif" }[p[0]]; if (m) $(m).value = v; }
  // o mesmo texto aparece no Plano e no Guia: atualiza as outras cópias
  document.querySelectorAll(`[data-bind="${el.dataset.bind}"]`).forEach((x) => { if (x !== el) x.innerText = el.innerText; });
});
$("#docs").addEventListener("click", (e) => {
  const bt = e.target.closest("button[data-op]"); if (!bt) return;
  const B = S.bims[bt.dataset.b], i = +bt.dataset.i;
  if (bt.dataset.op === "add") B.rows.splice(i + 1, 0, { c: "", h: "", d: "" });
  else if (confirmarApagar(B.rows[i])) B.rows.splice(i, 1);
  render();
});
function confirmarApagar(r) { return !(r.c || r.h) || window.confirm("Apagar esta linha?"); }

/* ---------- formulário ---------- */
function opts(sel, arr, val) { sel.innerHTML = arr.map((x) => `<option${x === val ? " selected" : ""}>${escH(x)}</option>`).join(""); }
function chips(box, arr, marcados, name) {
  box.innerHTML = arr.map((x, i) => `<label><input type="checkbox" data-l="${name}" value="${escH(x)}"${marcados.includes(x) ? " checked" : ""}>${escH(x)}</label>`).join("");
}
function preencherForm() {
  $("#iProf").value = S.prof;
  opts($("#iSeg"), Object.keys(SEGS), S.seg);
  if (!SEGS[S.seg].includes(S.ano)) S.ano = SEGS[S.seg][0];
  opts($("#iAno"), SEGS[S.seg], S.ano);
  const comps = DATA.comps[`${S.seg}|${S.ano}`] || [];
  if (!comps.includes(S.comp)) S.comp = comps[0] || "";
  opts($("#iComp"), comps, S.comp);
  const ts = TURMAS[S.ano] || [];
  S.turmas = S.turmas.filter((t) => ts.includes(t));
  chips($("#iTurmas"), ts, S.turmas, "turmas");
  $("#iTurmasOutras").value = S.turmasOutras;
  $("#iAnoLetivo").value = S.anoLetivo;
  $("#iRede").value = S.rede; $("#iDiretoria").value = S.diretoria; $("#iEscola").value = S.escola; $("#iEndereco").value = S.endereco;
  chips($("#iSocio"), DATA.socio, S.socio, "socio");
  chips($("#iTemas"), DATA.temas, S.temas, "temas");
  chips($("#iAtiv"), DATA.ativ, S.ativ, "ativ");
  chips($("#iCrit"), DATA.crit, S.crit, "crit");
  $("#iAtivOutras").value = S.ativOutras; $("#iCritOutras").value = S.critOutras;
  $("#iEst").value = S.est; $("#iDif").value = S.dif; $("#iObs").value = S.obs;
  sincronizar();
  $("#iRefProf").value = S.refProf; $("#iRefAlu").value = S.refAlu;
  renderBimBoxes(true);
}
function renderBimBoxes(force) {
  const box = $("#iBims");
  if (force || !box.children.length) {
    box.innerHTML = [1, 2, 3, 4].map((b) => `<div class="bimbox" data-b="${b}">
      <div class="t"><label><input type="checkbox" data-k="on"${S.bims[b].on ? " checked" : ""}> ${b}º bimestre</label><small data-info></small></div>
      <div class="lin"><div><label>Início</label><input type="date" data-k="ini" value="${S.bims[b].ini}"></div><div><label>Fim</label><input type="date" data-k="fim" value="${S.bims[b].fim}"></div></div>
      <div class="lin"><div><label>Aulas do escopo por semana</label><input type="number" min="1" max="20" data-k="porSem" value="${S.bims[b].porSem}"></div><div><label>Carga horária (h/aula)</label><input type="number" min="1" max="400" data-k="carga" value="${S.bims[b].carga}"></div></div>
    </div>`).join("");
  }
  for (const b of [1, 2, 3, 4]) {
    const I = infoBim(b), el = box.querySelector(`[data-b="${b}"]`);
    el.querySelector("[data-info]").textContent = I.aulas.length ? `${I.aulas.length} aulas · ${I.sem.length || "?"} semanas` : "sem aulas no guia";
    el.querySelector('[data-k="porSem"]').placeholder = I.porSemAuto ? `automático: até ${I.porSemAuto}` : "";
    el.querySelector('[data-k="carga"]').placeholder = I.carga ? `automático: ${I.carga}` : "";
  }
}
$("#iBims").addEventListener("change", (e) => {
  const k = e.target.dataset.k, b = e.target.closest("[data-b]").dataset.b;
  if (!k) return;
  S.bims[b][k] = k === "on" ? e.target.checked : e.target.value;
  render();
});
$("#form").addEventListener("change", (e) => {
  const t = e.target;
  if (t.closest("#iBims")) return;
  if (t.dataset.l) {
    S[t.dataset.l] = [...document.querySelectorAll(`input[data-l="${t.dataset.l}"]:checked`)].map((x) => x.value);
  } else if (t.id === "iSeg") { S.seg = t.value; preencherForm(); }
  else if (t.id === "iAno") { S.ano = t.value; preencherForm(); }
  else if (t.id === "iComp") { S.comp = t.value; }
  else if (t.id === "iAnoLetivo") { S.anoLetivo = +t.value || S.anoLetivo; }
  else if (t.id === "iLogo") { lerLogo(t.files[0]); return; }
  else if (t.id === "fAbrir") return;
  render();
});
$("#form").addEventListener("input", (e) => {
  const map = { iRede: "rede", iDiretoria: "diretoria", iEscola: "escola", iEndereco: "endereco", iProf: "prof", iTurmasOutras: "turmasOutras", iEst: "est", iDif: "dif", iObs: "obs", iAtivOutras: "ativOutras", iCritOutras: "critOutras", iRefProf: "refProf", iRefAlu: "refAlu" };
  const k = map[e.target.id]; if (!k) return;
  S[k] = e.target.value;
  if (k === "refProf" || k === "refAlu") S.refEdit = true;
  clearTimeout(window._t); window._t = setTimeout(render, 250);
});
$("#bRefPadrao").onclick = () => { S.refEdit = false; sincronizar(); $("#iRefProf").value = S.refProf; $("#iRefAlu").value = S.refAlu; render(); };
$("#bLogo").onclick = () => $("#iLogo").click();
$("#bLogoTirar").onclick = () => { S.logoData = null; render(); };
function lerLogo(f) {
  if (!f) return;
  const r = new FileReader();
  r.onload = () => { S.logoData = r.result; $("#iLogo").value = ""; render(); };
  r.readAsDataURL(f);
}

/* ---------- Excel ---------- */
const LARG = { A: 47.86, B: 2, C: 62.29, D: 1.71, E: 16.57 };
const ESTILO = {
  tit: { f: "bk", sz: 12, b: 1, al: "c" }, lbl: { f: "bk", sz: 9, b: 1, fill: "hdr", al: "c" }, val: { f: "bk", sz: 10, b: 1, al: "c" },
  sec: { f: "bk", sz: 11, b: 1, fill: "yel", al: "c" }, th: { f: "bk", sz: 11, b: 1, fill: "yel", al: "c" },
  txt: { f: "ar", sz: 9, al: "j" }, logo: { f: "bk", sz: 11, b: 1, fill: "hdr", al: "c" }, cel: { f: "ar", sz: 9, al: "l" }, d: { f: "ar", sz: 9, al: "c" },
  num: { f: "bk", sz: 10, al: "c" }, item: { f: "bk", sz: 10, al: "l" }
};
function larguraDe(r) { const [a, b] = r.split(":"); const cs = "ABCDE"; let w = 0; for (let i = cs.indexOf(a); i <= cs.indexOf(b || a); i++) w += LARG[cs[i]]; return w; }
function alturaDe(c) {
  const base = c.st.split(" ")[0], E = ESTILO[base] || {};
  const sz = E.sz || 10, porUnid = E.f === "ar" ? 1.25 * 9 / sz : 1.05 * 10 / sz;
  const cpl = Math.max(4, Math.floor(larguraDe(c.r) * porUnid * (E.b ? 0.9 : 1)));
  const linhas = String(c.v ?? "").split("\n").reduce((s, p) => s + Math.max(1, Math.ceil(p.length / cpl)), 0);
  return linhas * (sz * 1.32) + 5;
}
function planilhaDe(spec) {
  const ws = new Planilha(spec.nome, spec.cor);
  let r = 0; const grupos = {};
  for (const row of spec.rows) {
    r++;
    let h = 15;
    for (const c of row.cells) {
      const [a, b] = c.r.split(":");
      const rng = b ? `${a}${r}:${b}${r}` : `${a}${r}`;
      const base = c.st.split(" ")[0];
      const st = Object.assign({}, ESTILO[base] || {});
      if (c.st.includes("tl")) st.al = "tl";
      ws.put(rng, c.v, st);
      h = Math.max(h, alturaDe(c));
    }
    if (row.logo) h = Math.max(S.logoData ? 74.25 : 20, String(row.cells[0].v).split("\n").length * 15 + 8);
    if (row.cells[0].st === "val") h = Math.max(h, 26);
    if (row.cells[0].st.includes("obs")) h = Math.max(h, 45);
    ws.h(r, Math.min(409, Math.round(h * 4) / 4));
    (grupos[row.g] ||= [r, r])[1] = r;
  }
  for (const g in grupos) ws.box(`A${grupos[g][0]}:E${grupos[g][1]}`);
  return ws;
}
async function bytesLogo() {
  const src = S.logoData; if (!src) return null;
  const m = /^data:image\/(png|jpe?g);base64,(.*)$/.exec(src); if (!m) return null;
  const bin = atob(m[2]); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const img = new Image(); img.src = src; await img.decode().catch(() => {});
  return { bytes: u, ext: m[1] === "png" ? "png" : "jpeg", w: img.naturalWidth, h: img.naturalHeight };
}
function nomeArq(ext) {
  const limpa = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "_").replace(/^_|_$/g, "");
  return `GUIA_E_PLANO_${limpa(S.comp)}_${limpa(turmasTxt() || S.ano)}_${S.anoLetivo}.${ext}`.toUpperCase().replace(/\.(XLSX|JSON)$/, (x) => x.toLowerCase());
}
function baixar(blob, nome) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
async function gerarArquivoXlsx() {
  sincronizar();
  const abas = [];
  for (const b of bimsAtivos()) { abas.push(planilhaDe(especificar(b, "plano"))); abas.push(planilhaDe(especificar(b, "guia"))); }
  const lg = await bytesLogo();
  let logo;
  if (lg && lg.w && lg.h) {
    // logo no canto esquerdo da faixa do cabeçalho, até 2,4 cm de altura e 6 cm de largura
    const maxW = 2160000, maxH = 860000, esc = Math.min(maxW / lg.w, maxH / lg.h);
    logo = { colOff: 76200, rowOff: 57150, cx: Math.round(lg.w * esc), cy: Math.round(lg.h * esc) };
  }
  return gerarXlsx(abas, lg, { larguras: LARG, logo });
}
$("#bXlsx").onclick = async () => {
  if (!bimsAtivos().length) return alert("Marque ao menos um bimestre.");
  baixar(await gerarArquivoXlsx(), nomeArq("xlsx"));
};
$("#bPrint").onclick = () => window.print();
$("#bSalvar").onclick = () => baixar(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }), nomeArq("json"));
$("#bAbrir").onclick = () => $("#fAbrir").click();
$("#fAbrir").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!d || !d.bims) throw new Error("arquivo sem dados do gerador");
    const base = novoEstado();
    S = Object.assign(base, d, { bims: Object.assign(base.bims, d.bims) });
    preencherForm(); render();
  } catch (err) { alert("Não consegui abrir este arquivo: " + err.message); }
  e.target.value = "";
};

preencherForm();
render();
