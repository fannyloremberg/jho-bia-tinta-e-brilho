/* Agenda interna — Jho & Bia · Tinta e Brilho.
   Fala com o Google Apps Script (planilha). Sem URL em js/config.js = modo demonstração. */
(function () {
  "use strict";
  if (/(?:^|[?&])embutida=1(?:&|$)/.test(location.search)) document.body.classList.add("embutida");
  var C = window.CONFIG || {};
  var URL = String(C.AGENDA_WEB_APP_URL || "").trim();
  var DEMO = !URL;
  var LS_DEMO = "jb-agenda-demo";
  var LS_BLOQ_DEMO = "jb-bloqueios-demo";
  var LS_DONO = "jb-dono";          // este aparelho é do Jho ou da Bia (mostra o botão Agenda no site)
  var K_NOME = "jb-agenda-nome", K_TOKEN = "jb-agenda-token";
  var PROFS = ["Jho", "Bia"];
  var SERVICOS = ["Tatuagem", "Tatuagem: Preto e cinza", "Tatuagem: Fine line", "Tatuagem: Rosto / retrato", "Tatuagem: Flores", "Tatuagem: Anime", "Tatuagem: Lettering (escrita)", "Tatuagem: Blackwork", "Piercing", "Piercing: Orelha: lóbulo", "Piercing: Orelha: helix", "Piercing: Constelação na orelha", "Piercing: Nariz", "Piercing: Umbigo"];

  var sessao = { nome: "", token: "" };
  var vista = "semana", filtro = "todos";
  var ancora = hojeZero();
  var itens = [], pendentes = [];
  var pendenteConf = null;
  var suporta = DEMO;      // true quando o Apps Script já é a versão 13 (bloqueios e duração)
  var bloqueios = [];
  var cacheItens = [];
  var cacheDe = "";
  var bloqOk = false;
  var cargaId = 0;
  var ocupadas = 0;
  var durMexida = false;
  var DURACOES = [15, 30, 45, 60, 90, 120, 150, 180, 210, 240, 300, 360, 480];
  var $ = function (id) { return document.getElementById(id); };

  $("lista-servicos").innerHTML = SERVICOS.map(function (s) { return "<option value=\"" + s + "\">"; }).join("");

  function hojeZero() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function isoLocal(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parseISO(v) { var p = String(v || "").split("-"); if (p.length !== 3) return null; var d = new Date(+p[0], +p[1] - 1, +p[2]); return isNaN(d) ? null : d; }
  function addDias(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function inicioSemana(d) { var x = new Date(d.getTime()); var dia = x.getDay(); x.setDate(x.getDate() - (dia === 0 ? 6 : dia - 1)); x.setHours(0, 0, 0, 0); return x; }
  function fmtDia(v) { var d = typeof v === "string" ? parseISO(v) : v; if (!d) return v; var s = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); }
  function fmtHora(v) { if (!v) return ""; var p = String(v).split(":"); return p[0] + "h" + (p[1] && p[1] !== "00" ? p[1] : ""); }
  function quando(it) { var p = it.periodo || "", h = fmtHora(it.horario); if (p && h) return p + " · " + h; return p || h || "Horário a combinar"; }
  function fmtDur(min) {
    min = Number(min) || 0;
    if (!min) return "";
    var h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + " min";
    return h + " h" + (m ? " " + String(m).padStart(2, "0") : "");
  }
  function minutos(h) { var m = /^(\d{1,2}):(\d{2})/.exec(String(h || "")); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function fmtMin(m) { if (m >= 1440) return "24h"; var h = Math.floor(m / 60), mm = m % 60; return h + "h" + (mm ? String(mm).padStart(2, "0") : ""); }
  function hhmm(m) { m = Math.min(m, 1439); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function fmtDiaCurto(v) { var d = parseISO(v); return d ? d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }) : v; }
  /* Duração sugerida (mesma regra do Apps Script v13). */
  function duracaoPadrao(servico, obs) {
    servico = String(servico || ""); obs = String(obs || "");
    if (/piercing/i.test(servico)) {
      var m = /\((\d)(\+| ou mais)?\s*furo/i.exec(servico);
      return 30 + ((m ? +m[1] : 1) - 1) * 15;
    }
    var t = /Tamanho:\s*([^.]+)\./i.exec(obs), tam = t ? t[1].toLowerCase() : "";
    if (/at[eé] 5/.test(tam)) return 60;
    if (/^5/.test(tam)) return 120;
    if (/^10/.test(tam)) return 180;
    if (/^15/.test(tam)) return 240;
    if (/maior/.test(tam)) return 300;
    return 120;
  }
  function duracaoDe(it) { return Number(it && it.duracao) || duracaoPadrao(it && it.servico, it && it.obs); }
  function preencherDur(sel, valor) {
    var lista = DURACOES.slice(); valor = Number(valor) || 60;
    if (lista.indexOf(valor) < 0) { lista.push(valor); lista.sort(function (a, b) { return a - b; }); }
    sel.innerHTML = lista.map(function (v) { return "<option value=\"" + v + "\">" + fmtDur(v) + "</option>"; }).join("");
    sel.value = String(valor);
  }
  function normalizarTel(s) {
    var d = String(s || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.indexOf("55") === 0 && (d.length === 12 || d.length === 13)) return d;
    if (d.length === 10 || d.length === 11) return "55" + d;
    return "";
  }
  function telefoneDe(it) {
    if (!it) return "";
    if (it.telefone) { var n0 = normalizarTel(it.telefone); if (n0) return n0; }
    var obs = String(it.obs || "");
    var m = obs.match(/^\s*WhatsApp:\s*(.+)$/im);
    if (m) { var n1 = normalizarTel(m[1]); if (n1) return n1; }
    var loose = (obs + " " + (it.cliente || "")).match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)(?:9\s*)?\d{4}[-\s]?\d{4}/);
    if (loose) return normalizarTel(loose[0]);
    return "";
  }
  function obsSemTel(obs) {
    return String(obs || "").replace(/^\s*WhatsApp:\s*.+\s*$/gim, "").replace(/^\s+|\s+$/g, "");
  }
  function obsComTel(obs, tel) {
    var base = obsSemTel(obs), n = normalizarTel(tel);
    if (!n) return base;
    var linha = "WhatsApp: " + n;
    return linha + (base ? "\n" + base : "");
  }
  function quandoConfirmado(it) {
    var d = parseISO(it.data);
    var dias = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
    var nomeDia = d ? dias[d.getDay()] : "";
    var dm = d ? String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") : "";
    var h = it.horario ? String(it.horario).slice(0, 5) : "";
    if (nomeDia && dm && h) return nomeDia + ", " + dm + " às " + h;
    if (nomeDia && dm && it.periodo) return nomeDia + ", " + dm + " de " + String(it.periodo).toLowerCase();
    if (nomeDia && dm) return nomeDia + ", " + dm;
    return dm || "o dia combinado";
  }
  function artistaDe(it) {
    var p = it && it.profissional;
    if (p === "Bia" || p === "Jho") return p;
    var s = String((it && it.servico) || "").toLowerCase();
    if (s.indexOf("piercing") >= 0) return "Bia";
    return "Jho";
  }
  function msgWhatsCliente(it) {
    var quem = artistaDe(it);
    var artigo = quem === "Bia" ? "a Bia" : "o Jho";
    var nome = String(it.cliente || "").replace(/\s*\(exemplo\)\s*/i, "").trim() || "oi";
    return "Oi, " + nome + "! 💜 Aqui é " + artigo + " do Jho & Bia Tinta e Brilho. Seu horário de " + (it.servico || "atendimento") + " tá confirmado para " + quandoConfirmado(it) + ". Qualquer coisa é só chamar aqui! ✨";
  }
  function urlWhatsCliente(it) {
    var n = telefoneDe(it);
    if (!n) return "";
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(msgWhatsCliente(it));
  }
  function abrirWhatsApp(it) {
    var url = urlWhatsCliente(it);
    if (!url) return;
    var w = null;
    try { w = window.open(url, "_blank"); } catch (err) { w = null; }
    if (!w) {
      try { (window.top || window).open(url, "_blank"); } catch (err2) {
        try { (window.top || window).location.href = url; } catch (err3) { location.href = url; }
      }
    }
    if (it.status === "aguardando") confirmarPeloWhats(it);
  }
  function confirmarPeloWhats(it) {
    if (!it || it.status !== "aguardando") return;
    if (DEMO) {
      var y = null;
      salvarDemo(lerDemo().map(function (x) { if (String(x.id) === String(it.id)) { x.status = "confirmado"; y = x; } return x; }));
      if (y) upsertItem(y); else carregar(); return;
    }
    var pc = { acao: "confirmar", id: it.id, data: it.data || "", horario: it.horario || "", periodo: it.periodo || "" };
    if (suporta && it.horario) pc.duracao = duracaoDe(it);
    apiAuth(pc).then(function (res) {
      if (res && res.ok) upsertItem(res.item || it);
    }).catch(function () {});
  }

  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function uid() { return "ag-demo-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- guardar sessão ---------- */
  function guardar(lembrar) {
    var st = lembrar ? localStorage : sessionStorage;
    try {
      st.setItem(K_NOME, sessao.nome); st.setItem(K_TOKEN, sessao.token);
      localStorage.setItem(LS_DONO, sessao.nome); // o botão Agenda passa a aparecer no site
    } catch (e) {}
  }
  function lerSessao() {
    try {
      var n = localStorage.getItem(K_NOME) || sessionStorage.getItem(K_NOME) || "";
      var t = localStorage.getItem(K_TOKEN) || sessionStorage.getItem(K_TOKEN) || "";
      if (PROFS.indexOf(n) >= 0 && t) return { nome: n, token: t };
    } catch (e) {}
    return null;
  }
  function limparSessao() {
    try { [localStorage, sessionStorage].forEach(function (s) { s.removeItem(K_NOME); s.removeItem(K_TOKEN); }); } catch (e) {}
  }

  /* ---------- aviso ---------- */
  function mostrarAviso(html) { var a = $("agenda-aviso"); a.hidden = !html; a.innerHTML = html || ""; }
  function avisoDemo() {
    mostrarAviso(DEMO ? "<strong>Modo demonstração.</strong> A agenda ainda não está ligada à planilha do Google. Os horários são exemplos e ficam só neste aparelho. Senha de exemplo: <kbd>demo</kbd>. O passo a passo está em <code>GUIA-AGENDA.txt</code>." : "");
  }

  /* ---------- demonstração ---------- */
  function seedDemo() {
    var fech = C.DIAS_FECHADOS || [0, 1];
    var dias = [], d = hojeZero();
    while (dias.length < 3) { d = addDias(d, 1); if (fech.indexOf(d.getDay()) < 0) dias.push(isoLocal(d)); }
    return [
      { id: "ex-1", data: dias[0], horario: "10:00", periodo: "Manhã", cliente: "Lucas (exemplo)", servico: "Tatuagem: Fine line", profissional: "Jho", status: "confirmado", obs: "Exemplo de horário confirmado." },
      { id: "ex-2", data: dias[0], horario: "15:00", periodo: "Tarde", cliente: "Marina (exemplo)", servico: "Piercing: Orelha: helix", profissional: "Bia", status: "confirmado", obs: "WhatsApp: 11 99999-0000" },
      { id: "ex-3", data: dias[1], horario: "", periodo: "Tarde", cliente: "Rafa (exemplo)", servico: "Tatuagem: Antebraço", profissional: "Jho", status: "aguardando", obs: "Pelo site (Ryu). Local: Antebraço. Tamanho: 10–15 cm. Cor: Preto e cinza. Ideia: personagem de anime. Referência pelo WhatsApp." },
      { id: "ex-4", data: dias[2], horario: "", periodo: "Manhã", cliente: "Carol (exemplo)", servico: "Piercing: Nariz – narina (1 furo)", profissional: "Bia", status: "aguardando", obs: "Pelo site (Ryu). Local: Nariz – narina. Furos: 1 furo." }
    ];
  }
  function lerDemo() {
    try { var raw = localStorage.getItem(LS_DEMO); if (raw) { var a = JSON.parse(raw); if (Array.isArray(a)) return a; } } catch (e) {}
    var s = seedDemo(); salvarDemo(s); return s;
  }
  function salvarDemo(a) { try { localStorage.setItem(LS_DEMO, JSON.stringify(a)); } catch (e) {} }
  function lerBloqDemo() { try { var a = JSON.parse(localStorage.getItem(LS_BLOQ_DEMO) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function salvarBloqDemo(a) { try { localStorage.setItem(LS_BLOQ_DEMO, JSON.stringify(a)); } catch (e) {} }

  /* ---------- API ---------- */
  function api(payload) {
    return fetch(URL, { method: "POST", mode: "cors", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) })
      .then(function (r) { return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { return { ok: false, erro: "Não foi possível conversar com a agenda. Confira a publicação do Apps Script." }; } });
  }
  function apiAuth(payload) {
    payload.token = sessao.token;
    return api(payload).then(function (res) {
      if (res && res.codigo === "nao_autorizado") { sair(); erroEntrar(res.erro || "Sessão expirada. Entre de novo, por favor."); }
      return res;
    });
  }
  /* Uma função para ler itens no modo demo ou real */
  function listar(de, ate) {
    if (DEMO) {
      return Promise.resolve({ ok: true, itens: lerDemo().filter(function (it) { return it.status !== "recusado" && (!de || it.data >= de) && (!ate || it.data <= ate); }) });
    }
    return apiAuth({ acao: "listar", de: de, ate: ate });
  }

  /* ---------- bloqueios (dados) ---------- */
  function listarBloq() {
    if (DEMO) return Promise.resolve(lerBloqDemo());
    return apiAuth({ acao: "bloqueios" }).then(function (r) { return (r && r.ok && r.itens) || []; }).catch(function () { return []; });
  }
  function criarBloq(p) {
    if (DEMO) {
      var a = lerBloqDemo(); var b = { id: "bl-demo-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), data: p.data, ate: p.ate || "", inicio: p.inicio || "", fim: "", profissional: p.profissional, motivo: p.motivo || "", por: sessao.nome };
      if (p.inicio) { var f = minutos(p.inicio) + Number(p.duracao || 60); b.fim = f >= 1440 ? "24:00" : hhmm(f); }
      a.push(b); salvarBloqDemo(a); return Promise.resolve({ ok: true, item: b });
    }
    p.acao = "bloquear"; return apiAuth(p);
  }
  function apagarBloq(id) {
    if (DEMO) { salvarBloqDemo(lerBloqDemo().filter(function (b) { return b.id !== id; })); return Promise.resolve({ ok: true }); }
    return apiAuth({ acao: "desbloquear", id: id });
  }
  function itensDoIntervalo(de, ate) {
    if (cacheDe && (!de || de >= cacheDe)) {
      return Promise.resolve(cacheItens.filter(function (it) {
        if (de && it.data < de) return false;
        if (ate && it.data > ate) return false;
        return true;
      }));
    }
    return listar(de, ate).then(function (r) { return (r && r.itens) || []; }).catch(function () { return []; });
  }
  function setOcupada(on) {
    ocupadas += on ? 1 : -1;
    if (ocupadas < 0) ocupadas = 0;
    var o = ocupadas > 0;
    document.body.classList.toggle("agenda-ocupada", o);
    var bar = document.querySelector(".agenda-barra");
    if (bar) bar.classList.toggle("ocupada", o);
    var lista = $("lista-agenda");
    if (lista) lista.classList.toggle("ocupada", o);
  }
  function aplicarCache() {
    var i = intervalo(), hoje = isoLocal(hojeZero());
    itens = cacheItens.filter(function (it) { return it.status !== "recusado" && it.data >= i.de && it.data <= i.ate; });
    pendentes = cacheItens.filter(function (it) { return it.status === "aguardando" && it.data >= hoje; });
    desenhar();
  }
  function upsertItem(it) {
    if (!it || !it.id) return;
    var achou = false;
    cacheItens = cacheItens.map(function (x) { if (String(x.id) === String(it.id)) { achou = true; return it; } return x; });
    if (!achou) cacheItens.push(it);
    aplicarCache();
  }
  function tirarItem(id) {
    cacheItens = cacheItens.filter(function (x) { return String(x.id) !== String(id); });
    aplicarCache();
  }

  /* ---------- conflitos (bloqueios e horários já marcados) ---------- */
  function bloqueiaProf(b, prof) { return b.profissional === "Todos" || b.profissional === prof; }
  function bloqueioNoDia(b, dia) { return b.inicio ? b.data === dia : (dia >= b.data && dia <= (b.ate || b.data)); }
  function fimBloq(b) { return !b.fim || b.fim === "24:00" ? 1440 : minutos(b.fim); }
  function quemTxt(prof) { return prof === "Todos" ? "Jho e Bia" : prof; }
  function conflitos(prof, dia, hora, dur, ignorarId, doDia) {
    var out = [], ini = minutos(hora), fim = ini === null ? null : ini + dur;
    bloqueios.forEach(function (b) {
      if (!bloqueiaProf(b, prof) || !bloqueioNoDia(b, dia)) return;
      if (!b.inicio) out.push("o dia está bloqueado" + (b.motivo ? " (" + b.motivo + ")" : ""));
      else if (ini !== null && ini < fimBloq(b) && minutos(b.inicio) < fim) out.push("tem bloqueio das " + fmtMin(minutos(b.inicio)) + " às " + fmtMin(fimBloq(b)) + (b.motivo ? " (" + b.motivo + ")" : ""));
    });
    if (ini !== null) (doDia || []).forEach(function (x) {
      if (String(x.id) === String(ignorarId) || x.status !== "confirmado" || x.profissional !== prof || x.data !== dia || minutos(x.horario) === null) return;
      var xi = minutos(x.horario), xf = xi + duracaoDe(x);
      if (ini < xf && xi < fim) out.push(x.cliente + " já está marcado(a) das " + fmtMin(xi) + " às " + fmtMin(xf));
    });
    return out;
  }
  /* Avisa (sem impedir) quando o horário bate com algo. Devolve Promise<true = pode seguir>. */
  function checarConflito(prof, dia, hora, dur, ignorarId) {
    if (!suporta || !dia) return Promise.resolve(true);
    return itensDoIntervalo(dia, dia).then(function (lista) {
      var c = conflitos(prof, dia, hora, dur, ignorarId, lista);
      if (!c.length) return true;
      return perguntar("⚠ Atenção: " + c.join("; ") + ". Salvar mesmo assim?", "Salvar mesmo assim");
    });
  }

  /* ---------- login ---------- */
  function erroEntrar(msg) { $("entrar-erro").hidden = !msg; $("entrar-erro").textContent = msg || ""; }
  function telaLogada(on) {
    $("tela-entrar").hidden = on; $("tela-agenda").hidden = !on;
    $("nome-sessao").textContent = sessao.nome || "";
  }
  function entrar(nome, senha, lembrar) {
    erroEntrar(""); var btn = $("btn-entrar"); btn.disabled = true;
    function ok(token) { sessao = { nome: nome, token: token }; guardar(lembrar); telaLogada(true); carregar(); }
    if (DEMO) {
      if (senha !== "demo") erroEntrar("No modo demonstração, a senha de exemplo é: demo");
      else ok("demo");
      btn.disabled = false; return;
    }
    api({ acao: "entrar", nome: nome, senha: senha }).then(function (res) {
      if (!res || !res.ok) { erroEntrar((res && res.erro) || "Não foi possível entrar."); return; }
      ok(res.token);
    }).catch(function () {
      erroEntrar("Não foi possível falar com a agenda. Confira a internet e a URL em js/config.js.");
    }).then(function () { btn.disabled = false; });
  }
  function sair() {
    sessao = { nome: "", token: "" }; limparSessao(); itens = []; pendentes = []; bloqueios = []; cacheItens = []; cacheDe = ""; bloqOk = false; suporta = DEMO;
    telaLogada(false); $("form-entrar").reset();
    var n = ""; try { n = localStorage.getItem(LS_DONO) || ""; } catch (e) {}
    if (n) { var r = document.querySelector("[name=nome][value=\"" + n + "\"]"); if (r) r.checked = true; }
  }
  $("form-entrar").addEventListener("submit", function (e) {
    e.preventDefault();
    var r = document.querySelector("[name=nome]:checked");
    var senha = $("senha").value;
    if (!r) { erroEntrar("Toque no seu nome: Jho ou Bia."); return; }
    if (!senha) { erroEntrar("Digite a sua senha."); return; }
    entrar(r.value, senha, $("lembrar").checked);
  });
  $("btn-sair").addEventListener("click", sair);
  $("btn-esquecer").addEventListener("click", function () {
    perguntar("Tirar o botão Agenda do site neste celular? Para voltar, é só entrar de novo pela área do estúdio.", "Sim, tirar").then(function (ok) {
      if (!ok) return;
      try { localStorage.removeItem(LS_DONO); } catch (e) {}
      sair();
      if (document.body.classList.contains("embutida") && window.parent && window.parent !== window) {
        try { window.parent.postMessage({ jb: "fechar-agenda" }, "*"); } catch (err) {}
      } else {
        location.href = "index.html";
      }
    });
  });

  /* ---------- vista ---------- */
  function intervalo() {
    if (vista === "dia") return { de: isoLocal(ancora), ate: isoLocal(ancora) };
    var ini = inicioSemana(ancora); return { de: isoLocal(ini), ate: isoLocal(addDias(ini, 6)) };
  }
  function tituloPeriodo() {
    var i = intervalo(), a = parseISO(i.de), b = parseISO(i.ate), op = { day: "numeric", month: "short" };
    $("periodo-titulo").textContent = vista === "dia" ? fmtDia(a) : a.toLocaleDateString("pt-BR", op) + " — " + b.toLocaleDateString("pt-BR", op);
  }
  function setVista(v) { vista = v; $("vista-dia").setAttribute("aria-pressed", v === "dia"); $("vista-semana").setAttribute("aria-pressed", v === "semana"); carregar(); }
  function setFiltro(f) { filtro = f; $("filtro-todos").setAttribute("aria-pressed", f === "todos"); $("filtro-meus").setAttribute("aria-pressed", f === "meus"); desenhar(); }
  $("vista-dia").onclick = function () { setVista("dia"); };
  $("vista-semana").onclick = function () { setVista("semana"); };
  $("filtro-todos").onclick = function () { setFiltro("todos"); };
  $("filtro-meus").onclick = function () { setFiltro("meus"); };
  $("nav-ant").onclick = function () { ancora = addDias(ancora, vista === "dia" ? -1 : -7); carregar(); };
  $("nav-prox").onclick = function () { ancora = addDias(ancora, vista === "dia" ? 1 : 7); carregar(); };
  $("nav-hoje").onclick = function () { ancora = hojeZero(); carregar(); };

  /* ---------- carregar / desenhar ---------- */
  function carregar(forcar) {
    tituloPeriodo();
    var i = intervalo(), hoje = isoLocal(hojeZero());
    var de = i.de < hoje ? i.de : hoje;
    if (!forcar && cacheDe && de >= cacheDe && (bloqOk || !suporta)) { aplicarCache(); return; }
    if (DEMO) {
      cacheItens = lerDemo(); cacheDe = "0000-01-01";
      suporta = true; bloqueios = lerBloqDemo(); bloqOk = true;
      aplicarCache(); return;
    }
    var id = ++cargaId;
    var primeiro = !cacheItens.length;
    if (primeiro) $("lista-agenda").innerHTML = "<p class=\"sub\">Carregando…</p>";
    setOcupada(true);
    listar(de, "").then(function (r) {
      if (id !== cargaId) return;
      if (!r || !r.ok) {
        if (primeiro) $("lista-agenda").innerHTML = "<p class=\"agenda-erro\">" + esc((r && r.erro) || "Não foi possível carregar a agenda.") + "</p>";
        else aviso((r && r.erro) || "Não foi possível atualizar a agenda.");
        return;
      }
      cacheItens = r.itens || [];
      cacheDe = de;
      suporta = Number(r.versao) >= 13;
      if (!suporta) { bloqueios = []; bloqOk = true; aplicarCache(); return; }
      if (bloqOk && !forcar) { aplicarCache(); return; }
      return listarBloq().then(function (b) {
        if (id !== cargaId) return;
        bloqueios = b; bloqOk = true; aplicarCache();
      });
    }).catch(function () {
      if (id !== cargaId) return;
      if (primeiro) $("lista-agenda").innerHTML = "<p class=\"agenda-erro\">Não foi possível carregar a agenda. Confira a internet.</p>";
      else aviso("Não foi possível atualizar a agenda. Confira a internet.");
    }).then(function () { if (id === cargaId) setOcupada(false); });
  }
  function meu(it) { return filtro === "todos" || it.profissional === sessao.nome; }
  function cartao(it, comDia) {
    var prof = it.profissional === "Bia" ? "bia" : "jho", agd = it.status === "aguardando";
    var h = "<article class=\"agenda-item " + prof + (agd ? " aguardando" : "") + "\" data-id=\"" + esc(it.id) + "\">";
    if (comDia) h += "<p class=\"agenda-dia-lbl\">" + esc(fmtDia(it.data)) + "</p>";
    var durTxt = suporta && it.horario && (!agd || Number(it.duracao)) ? "<span class=\"agenda-dur\">⏱ " + esc(fmtDur(duracaoDe(it))) + "</span>" : "";
    h += "<div class=\"agenda-item-topo\"><p class=\"agenda-quando\">" + esc(quando(it)) + durTxt + "</p><p class=\"agenda-prof " + prof + "\">" + esc(it.profissional) + "</p></div>";
    h += "<h4>" + esc(it.cliente) + "</h4><p class=\"agenda-serv\">" + esc(it.servico) + "</p>";
    var obsTxt = obsSemTel(it.obs);
    if (obsTxt) h += "<p class=\"agenda-obs\">" + esc(obsTxt) + "</p>";
    if (agd) h += "<p class=\"agenda-badge\">Aguardando confirmação</p>";
    h += "<div class=\"agenda-item-acoes\">";
    var tel = telefoneDe(it);
    if (tel) h += "<a class=\"btn agenda-wa\" data-acao=\"whatsapp\" href=\"" + esc(urlWhatsCliente(it)) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Confirmar no WhatsApp</a>";
    if (agd) h += "<button type=\"button\" class=\"btn ouro\" data-acao=\"confirmar\">✔ Confirmar</button><button type=\"button\" class=\"agenda-recusar\" data-acao=\"recusar\">✖ Recusar</button>";
    h += "<button type=\"button\" class=\"agenda-editar\" data-acao=\"editar\">Editar</button><button type=\"button\" class=\"agenda-apagar\" data-acao=\"apagar\">Apagar</button></div></article>";
    return h;
  }
  function descBloq(b) {
    var quem = quemTxt(b.profissional) + (b.motivo ? " · " + b.motivo : "");
    if (b.inicio) return { t: "🚫 " + fmtMin(minutos(b.inicio)) + " às " + fmtMin(fimBloq(b)), d: fmtDiaCurto(b.data), q: quem };
    return { t: "🚫 Dia inteiro", d: b.ate && b.ate !== b.data ? fmtDiaCurto(b.data) + " até " + fmtDiaCurto(b.ate) : fmtDiaCurto(b.data), q: quem };
  }
  function cartaoBloq(b, noDia) {
    var x = descBloq(b);
    return "<article class=\"agenda-bloq" + (noDia ? " no-dia" : "") + "\" data-bid=\"" + esc(b.id) + "\"><div class=\"agenda-bloq-txt\"><p class=\"agenda-bloq-t\">" + esc(x.t) + "</p>" +
      (noDia ? "" : "<p class=\"agenda-bloq-d\">" + esc(x.d) + "</p>") + "<p class=\"agenda-bloq-q\">" + esc(x.q) + "</p></div>" +
      "<button type=\"button\" class=\"agenda-apagar\" data-bloq=\"remover\">Remover</button></article>";
  }
  function bloqVisivel(b) { return filtro === "todos" || b.profissional === "Todos" || b.profissional === sessao.nome; }
  function desenhar() {
    tituloPeriodo();
    $("bloq-barra").hidden = !suporta;
    $("bloqueios").hidden = !suporta || !bloqueios.length;
    $("lista-bloqueios").innerHTML = suporta ? bloqueios.map(function (b) { return cartaoBloq(b, false); }).join("") : "";
    var pend = pendentes.filter(meu);
    $("pendentes").hidden = !pend.length;
    $("lista-pendentes").innerHTML = pend.map(function (it) { return cartao(it, true); }).join("");
    var i = intervalo(), porDia = {}, d = parseISO(i.de), fim = parseISO(i.ate);
    while (d <= fim) { porDia[isoLocal(d)] = []; d = addDias(d, 1); }
    itens.filter(meu).forEach(function (it) { (porDia[it.data] = porDia[it.data] || []).push(it); });
    var html = "", hoje = isoLocal(hojeZero());
    Object.keys(porDia).sort().forEach(function (dia) {
      var g = porDia[dia].sort(function (a, b) { return (a.horario || "99:99") < (b.horario || "99:99") ? -1 : 1; });
      html += "<section class=\"agenda-dia" + (dia === hoje ? " hoje" : "") + "\"><h3>" + esc(fmtDia(dia)) + (dia === hoje ? " <span class=\"agenda-tag-hoje\">hoje</span>" : "") + "</h3>";
      if (suporta) html += bloqueios.filter(function (b) { return bloqVisivel(b) && bloqueioNoDia(b, dia); }).map(function (b) { return cartaoBloq(b, true); }).join("");
      html += g.length ? g.map(function (it) { return cartao(it, false); }).join("") : "<p class=\"agenda-vazio\">Nenhum horário.</p>";
      html += "</section>";
    });
    $("lista-agenda").innerHTML = html;
  }
  function achar(id) { id = String(id || ""); return itens.concat(pendentes).filter(function (x) { return String(x.id) === id; })[0]; }
  document.addEventListener("click", function (e) {
    var rb = e.target.closest("[data-bloq=\"remover\"]");
    if (rb) {
      var bart = rb.closest(".agenda-bloq"), bid = bart && bart.getAttribute("data-bid");
      var bl = bloqueios.filter(function (b) { return b.id === bid; })[0]; if (!bl) return;
      var dsc = descBloq(bl);
      perguntar("Remover o bloqueio (" + dsc.t.replace("🚫 ", "") + " · " + dsc.d + " · " + quemTxt(bl.profissional) + ")? O site volta a oferecer esse dia/horário.", "Sim, remover").then(function (ok) {
        if (!ok) return;
        if (document.body.classList.contains("agenda-ocupada")) return;
        setOcupada(true);
        apagarBloq(bl.id).then(function (res) {
          if (!res || !res.ok) { aviso((res && res.erro) || "Não foi possível remover o bloqueio."); return; }
          bloqueios = bloqueios.filter(function (b) { return b.id !== bl.id; });
          aplicarCache();
        }).catch(function () { aviso("Não foi possível remover o bloqueio."); }).then(function () { setOcupada(false); });
      });
      return;
    }
    var btn = e.target.closest("[data-acao]"); if (!btn) return;
    var art = btn.closest(".agenda-item"); if (!art) return;
    var it = achar(art.getAttribute("data-id")); if (!it) return;
    var a = btn.getAttribute("data-acao");
    if (a === "whatsapp") { e.preventDefault(); abrirWhatsApp(it); return; }
    if (a === "editar") abrirForm(it); if (a === "apagar") apagar(it);
    if (a === "confirmar") abrirConfirmar(it); if (a === "recusar") recusar(it);
  });


  /* Confirmação na própria página (window.confirm/alert falham ou somem
     no iframe da agenda no celular: o diálogo nativo é bloqueado e o botão
     parece não fazer nada). */
  function fundoDlg(on) {
    var f = $("agenda-dlg-fundo");
    if (on) {
      if (!f) { f = document.createElement("div"); f.id = "agenda-dlg-fundo"; f.className = "agenda-dlg-fundo"; document.body.appendChild(f); }
      f.hidden = false;
    } else if (f) f.hidden = true;
  }
  function abrirDlg(dlg) {
    if (!dlg) return;
    dlg.classList.remove("agenda-dlg-solto");
    if (typeof dlg.showModal === "function") {
      try { if (!dlg.open) dlg.showModal(); return; } catch (err) {}
    }
    fundoDlg(true);
    dlg.setAttribute("open", "");
    dlg.classList.add("agenda-dlg-solto");
  }
  function fecharDlg(dlg) {
    if (!dlg) return;
    dlg.classList.remove("agenda-dlg-solto");
    fundoDlg(false);
    if (typeof dlg.close === "function") {
      try { if (dlg.open) dlg.close(); return; } catch (err) {}
    }
    dlg.removeAttribute("open");
  }
  function perguntar(msg, rotuloSim) {
    return new Promise(function (resolve) {
      var dlg = $("dlg-confirma"), sim = $("confirma-sim"), nao = $("confirma-nao"), texto = $("confirma-msg");
      if (!dlg || !sim || !nao || !texto) { resolve(true); return; } // se o HTML falhar, não bloqueia a ação
      texto.textContent = msg;
      sim.textContent = rotuloSim || "Sim";
      function limpar() {
        sim.removeEventListener("click", ok);
        nao.removeEventListener("click", cancelar);
        dlg.removeEventListener("cancel", cancelar);
        fecharDlg(dlg);
      }
      function ok(e) { if (e) e.preventDefault(); limpar(); resolve(true); }
      function cancelar(e) { if (e) e.preventDefault(); limpar(); resolve(false); }
      sim.addEventListener("click", ok);
      nao.addEventListener("click", cancelar);
      dlg.addEventListener("cancel", cancelar);
      abrirDlg(dlg);
      try { sim.focus(); } catch (err) {}
    });
  }
  function aviso(msg) { return perguntar(msg, "Ok"); }

  /* ---------- criar / editar ---------- */
  var dlgForm = $("dlg-form"), formAg = $("form-agendamento");
  function falhaForm(m) { $("form-erro").hidden = false; $("form-erro").textContent = m; }
  function abrirForm(it) {
    $("form-erro").hidden = true; formAg.reset();
    $("dlg-titulo").textContent = it ? "Editar horário" : "Novo horário";
    $("ag-id").value = it ? it.id : "";
    $("ag-cliente").value = it ? it.cliente : "";
    $("ag-servico").value = it ? it.servico : "";
    $("ag-prof").value = it ? it.profissional : (sessao.nome || "Jho");
    $("ag-data").value = it ? it.data : isoLocal(ancora < hojeZero() ? hojeZero() : ancora);
    $("ag-horario").value = it ? (it.horario || "") : "";
    $("ag-status").value = it && it.status === "aguardando" ? "aguardando" : "confirmado";
    if ($("ag-tel")) $("ag-tel").value = it ? (telefoneDe(it).replace(/^55/, "") || "") : "";
    $("ag-obs").value = it ? obsSemTel(it.obs) : "";
    var per = it ? (it.periodo || "") : "";
    formAg.querySelectorAll("[name=periodo]").forEach(function (r) { r.checked = r.value === per; });
    $("ag-dur-wrap").hidden = !suporta;
    durMexida = !!(it && Number(it.duracao));
    preencherDur($("ag-dur"), it ? (Number(it.duracao) || duracaoPadrao(it.servico, it.obs)) : duracaoPadrao("", ""));
    abrirDlg(dlgForm);
  }
  $("btn-novo").onclick = function () { abrirForm(null); };
  $("ag-dur").addEventListener("change", function () { durMexida = true; });
  $("ag-servico").addEventListener("input", function () { if (!durMexida) preencherDur($("ag-dur"), duracaoPadrao($("ag-servico").value, $("ag-obs").value)); });
  $("ag-servico").addEventListener("change", function () { if (!durMexida) preencherDur($("ag-dur"), duracaoPadrao($("ag-servico").value, $("ag-obs").value)); });
  $("btn-cancelar").onclick = function () { fecharDlg(dlgForm); };
  formAg.addEventListener("submit", function (e) {
    e.preventDefault(); $("form-erro").hidden = true;
    var d = { id: $("ag-id").value, cliente: $("ag-cliente").value.trim(), servico: $("ag-servico").value.trim(), profissional: $("ag-prof").value,
      data: $("ag-data").value, horario: $("ag-horario").value, periodo: (formAg.querySelector("[name=periodo]:checked") || {}).value || "",
      status: $("ag-status").value, obs: obsComTel($("ag-obs").value.trim(), $("ag-tel") ? $("ag-tel").value : "") };
    if (d.obs.length > 400) d.obs = d.obs.slice(0, 400);
    if (suporta) d.duracao = Number($("ag-dur").value) || duracaoPadrao(d.servico, d.obs);
    if (d.cliente.length < 2) return falhaForm("Escreva o nome do cliente.");
    if (d.servico.length < 2) return falhaForm("Escreva o serviço.");
    if (!d.data) return falhaForm("Escolha o dia.");
    if (!d.horario && !d.periodo) return falhaForm("Escolha um horário ou um período.");
    var seguir = d.status === "confirmado" && d.horario ? checarConflito(d.profissional, d.data, d.horario, d.duracao || 60, d.id) : Promise.resolve(true);
    seguir.then(function (pode) {
      if (!pode) return;
      if (DEMO) {
        var arr = lerDemo();
        if (d.id) arr = arr.map(function (x) { return x.id === d.id ? d : x; }); else { d.id = uid(); arr.push(d); }
        salvarDemo(arr); fecharDlg(dlgForm); upsertItem(d); return;
      }
      var btn = $("btn-salvar"); if (btn.disabled) return; btn.disabled = true;
      var p = { acao: "salvar" }; Object.keys(d).forEach(function (k) { p[k] = d[k]; }); if (!p.id) delete p.id;
      return apiAuth(p).then(function (res) {
        if (!res || !res.ok) return falhaForm((res && res.erro) || "Não foi possível salvar.");
        fecharDlg(dlgForm); upsertItem(res.item || d);
      }).catch(function () { falhaForm("Não foi possível salvar."); }).then(function () { btn.disabled = false; });
    });
  });
  function apagar(it) {
    perguntar("Apagar o horário de " + it.cliente + " (" + fmtDia(it.data) + ")?", "Sim, apagar").then(function (ok) {
      if (!ok) return;
      if (DEMO) { salvarDemo(lerDemo().filter(function (x) { return x.id !== it.id; })); tirarItem(it.id); return; }
      if (document.body.classList.contains("agenda-ocupada")) return;
      setOcupada(true);
      apiAuth({ acao: "apagar", id: it.id }).then(function (res) {
        if (!res || !res.ok) { aviso((res && res.erro) || "Não foi possível apagar."); return; } tirarItem(it.id);
      }).catch(function () { aviso("Não foi possível apagar."); }).then(function () { setOcupada(false); });
    });
  }

  /* ---------- confirmar / recusar ---------- */
  var dlgConf = $("dlg-confirmar"), formConf = $("form-confirmar");
  function erroConf(m) { $("conf-erro").hidden = false; $("conf-erro").textContent = m; }
  function abrirConfirmar(it) {
    pendenteConf = it; $("conf-erro").hidden = true;
    $("conf-resumo").textContent = it.cliente + " · " + it.servico + " · " + it.profissional;
    $("conf-data").value = it.data; $("conf-horario").value = it.horario || "";
    formConf.querySelectorAll("[name=periodo]").forEach(function (r) { r.checked = r.value === (it.periodo || ""); });
    $("conf-dur-wrap").hidden = !suporta;
    preencherDur($("conf-dur"), duracaoDe(it));
    abrirDlg(dlgConf);
  }
  $("btn-conf-cancelar").onclick = function () { fecharDlg(dlgConf); pendenteConf = null; };
  formConf.addEventListener("submit", function (e) {
    e.preventDefault(); if (!pendenteConf) return;
    var data = $("conf-data").value, horario = $("conf-horario").value, periodo = (formConf.querySelector("[name=periodo]:checked") || {}).value || "";
    if (!data) return erroConf("Escolha o dia.");
    if (!horario && !periodo) return erroConf("Escolha um horário ou um período.");
    var dur = suporta ? (Number($("conf-dur").value) || duracaoDe(pendenteConf)) : 0;
    var it0 = pendenteConf;
    var seguir = horario ? checarConflito(it0.profissional, data, horario, dur || 60, it0.id) : Promise.resolve(true);
    seguir.then(function (pode) {
      if (!pode) return;
      if (DEMO) {
        var id = it0.id;
        var y0 = null;
        salvarDemo(lerDemo().map(function (x) { if (x.id !== id) return x; y0 = JSON.parse(JSON.stringify(x)); y0.data = data; y0.horario = horario; y0.periodo = periodo; y0.status = "confirmado"; if (dur) y0.duracao = dur; return y0; }));
        fecharDlg(dlgConf); pendenteConf = null; upsertItem(y0); return;
      }
      var btnC = formConf.querySelector("button[type=submit]");
      if (btnC && btnC.disabled) return;
      if (btnC) btnC.disabled = true;
      var pc = { acao: "confirmar", id: it0.id, data: data, horario: horario, periodo: periodo };
      if (suporta) pc.duracao = dur;
      return apiAuth(pc).then(function (res) {
        if (!res || !res.ok) return erroConf((res && res.erro) || "Não foi possível confirmar.");
        fecharDlg(dlgConf); pendenteConf = null; upsertItem(res.item || it0);
      }).catch(function () { erroConf("Não foi possível confirmar."); }).then(function () { if (btnC) btnC.disabled = false; });
    });
  });
  function recusar(it) {
    perguntar("Recusar o pedido de " + it.cliente + "?", "Sim, recusar").then(function (ok) {
      if (!ok) return;
      if (DEMO) { salvarDemo(lerDemo().map(function (x) { if (String(x.id) === String(it.id)) { x.status = "recusado"; } return x; })); tirarItem(it.id); return; }
      if (document.body.classList.contains("agenda-ocupada")) return;
      setOcupada(true);
      apiAuth({ acao: "recusar", id: it.id }).then(function (res) {
        if (!res || !res.ok) { aviso((res && res.erro) || "Não foi possível recusar."); return; } tirarItem(it.id);
      }).catch(function () { aviso("Não foi possível recusar."); }).then(function () { setOcupada(false); });
    });
  }

  /* ---------- bloquear dia ou horário ---------- */
  var dlgBloq = $("dlg-bloqueio"), formBloq = $("form-bloqueio");
  function erroBloq(m) { $("bloq-erro").hidden = !m; $("bloq-erro").textContent = m || ""; }
  function tipoBloq() { return (formBloq.querySelector("[name=bloq-tipo]:checked") || {}).value || "dia"; }
  function resumoBloq() {
    var ini = $("bloq-inicio").value, dur = Number($("bloq-dur").value) || 0, m = minutos(ini);
    $("bloq-resumo").textContent = m === null ? "" : "Fica bloqueado das " + fmtMin(m) + " às " + fmtMin(m + dur) + ".";
  }
  function ajustarTipoBloq() {
    var faixa = tipoBloq() === "faixa";
    $("bloq-bloco-dia").hidden = faixa; $("bloq-bloco-faixa").hidden = !faixa; resumoBloq();
  }
  function abrirBloq() {
    erroBloq(""); formBloq.reset();
    formBloq.querySelectorAll("[name=bloq-quem]").forEach(function (r) { r.checked = r.value === (sessao.nome || "Jho"); });
    formBloq.querySelectorAll("[name=bloq-tipo]").forEach(function (r) { r.checked = r.value === "dia"; });
    $("bloq-data").value = isoLocal(ancora < hojeZero() ? hojeZero() : ancora);
    $("bloq-ate").value = ""; $("bloq-inicio").value = ""; $("bloq-motivo").value = "";
    preencherDur($("bloq-dur"), 120);
    ajustarTipoBloq(); abrirDlg(dlgBloq);
  }
  $("btn-bloquear").onclick = abrirBloq;
  $("btn-bloq-cancelar").onclick = function () { fecharDlg(dlgBloq); };
  formBloq.querySelectorAll("[name=bloq-tipo]").forEach(function (r) { r.addEventListener("change", ajustarTipoBloq); });
  $("bloq-inicio").addEventListener("input", resumoBloq);
  $("bloq-dur").addEventListener("change", resumoBloq);
  formBloq.addEventListener("submit", function (e) {
    e.preventDefault(); erroBloq("");
    var quem = (formBloq.querySelector("[name=bloq-quem]:checked") || {}).value || "";
    var faixa = tipoBloq() === "faixa", data = $("bloq-data").value, ate = $("bloq-ate").value;
    var ini = $("bloq-inicio").value, dur = Number($("bloq-dur").value) || 0, motivo = $("bloq-motivo").value.trim();
    if (!quem) return erroBloq("Escolha quem fica indisponível: Jho, Bia ou os dois.");
    if (!data) return erroBloq("Escolha o dia.");
    if (data < isoLocal(hojeZero())) return erroBloq("Escolha um dia a partir de hoje.");
    var p = { data: data, profissional: quem, motivo: motivo };
    if (faixa) {
      if (minutos(ini) === null) return erroBloq("Escolha a hora em que começa.");
      p.inicio = ini; p.duracao = dur;
    } else if (ate) {
      if (ate < data) return erroBloq("O último dia precisa ser depois do primeiro.");
      if (ate !== data) p.ate = ate;
    }
    var de = data, fimDia = faixa ? data : (p.ate || data);
    var btnB = $("btn-bloq-salvar"); if (btnB.disabled) return; btnB.disabled = true;
    itensDoIntervalo(de, fimDia).then(function (lista) {
      var afetados = lista.filter(function (x) {
        if (x.status !== "confirmado" || !(quem === "Todos" || x.profissional === quem)) return false;
        if (!faixa) return true;
        var xi = minutos(x.horario); if (xi === null) return false;
        return xi < minutos(ini) + dur && minutos(ini) < xi + duracaoDe(x);
      });
      if (!afetados.length) return true;
      return perguntar("⚠ Já tem horário confirmado nesse bloqueio: " + afetados.slice(0, 3).map(function (x) { return x.cliente + " (" + fmtDiaCurto(x.data) + (x.horario ? ", " + fmtHora(x.horario) : "") + ")"; }).join("; ") + (afetados.length > 3 ? " e mais " + (afetados.length - 3) : "") + ". Bloquear mesmo assim? Os horários já marcados continuam na agenda.", "Bloquear mesmo assim");
    }).then(function (pode) {
      if (!pode) return;
      return criarBloq(p).then(function (res) {
        if (!res || !res.ok) return erroBloq((res && res.erro) || "Não foi possível bloquear.");
        fecharDlg(dlgBloq);
        if (res.item) bloqueios = bloqueios.concat([res.item]);
        bloqOk = true; aplicarCache();
      });
    }).catch(function () { erroBloq("Não foi possível bloquear. Confira a internet."); }).then(function () { $("btn-bloq-salvar").disabled = false; });
  });

  /* ---------- início ---------- */
  avisoDemo();
  var s = lerSessao();
  if (s && !(DEMO && s.token !== "demo")) { sessao = s; telaLogada(true); carregar(); }
  else sair();
})();
