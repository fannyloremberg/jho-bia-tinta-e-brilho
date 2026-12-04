/* Agenda interna — Jho & Bia · Tinta e Brilho.
   Fala com o Google Apps Script (planilha). Sem URL em js/config.js = modo demonstração. */
(function () {
  "use strict";
  if (/(?:^|[?&])embutida=1(?:&|$)/.test(location.search)) document.body.classList.add("embutida");
  var C = window.CONFIG || {};
  var URL = String(C.AGENDA_WEB_APP_URL || "").trim();
  var DEMO = !URL;
  var LS_DEMO = "jb-agenda-demo";
  var LS_DONO = "jb-dono";          // este aparelho é do Jho ou da Bia (mostra o botão Agenda no site)
  var K_NOME = "jb-agenda-nome", K_TOKEN = "jb-agenda-token";
  var PROFS = ["Jho", "Bia"];
  var SERVICOS = ["Tatuagem", "Tatuagem: Preto e cinza", "Tatuagem: Fine line", "Tatuagem: Rosto / retrato", "Tatuagem: Flores", "Tatuagem: Anime", "Tatuagem: Lettering (escrita)", "Tatuagem: Blackwork", "Piercing", "Piercing: Orelha: lóbulo", "Piercing: Orelha: helix", "Piercing: Constelação na orelha", "Piercing: Nariz", "Piercing: Umbigo"];

  var sessao = { nome: "", token: "" };
  var vista = "semana", filtro = "todos";
  var ancora = hojeZero();
  var itens = [], pendentes = [];
  var pendenteConf = null;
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
      salvarDemo(lerDemo().map(function (x) { if (String(x.id) === String(it.id)) { x.status = "confirmado"; } return x; }));
      carregar(); return;
    }
    apiAuth({ acao: "confirmar", id: it.id, data: it.data || "", horario: it.horario || "", periodo: it.periodo || "" }).then(function (res) {
      if (res && res.ok) carregar();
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
    sessao = { nome: "", token: "" }; limparSessao(); itens = []; pendentes = [];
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
  function carregar() {
    tituloPeriodo();
    $("lista-agenda").innerHTML = "<p class=\"sub\">Carregando…</p>";
    var i = intervalo();
    Promise.all([listar(i.de, i.ate), listar(isoLocal(hojeZero()), "")]).then(function (r) {
      if (!r[0] || !r[0].ok) { $("lista-agenda").innerHTML = "<p class=\"agenda-erro\">" + esc((r[0] && r[0].erro) || "Não foi possível carregar a agenda.") + "</p>"; return; }
      itens = r[0].itens || [];
      pendentes = ((r[1] && r[1].itens) || []).filter(function (x) { return x.status === "aguardando"; });
      desenhar();
    }).catch(function () { $("lista-agenda").innerHTML = "<p class=\"agenda-erro\">Não foi possível carregar a agenda. Confira a internet.</p>"; });
  }
  function meu(it) { return filtro === "todos" || it.profissional === sessao.nome; }
  function cartao(it, comDia) {
    var prof = it.profissional === "Bia" ? "bia" : "jho", agd = it.status === "aguardando";
    var h = "<article class=\"agenda-item " + prof + (agd ? " aguardando" : "") + "\" data-id=\"" + esc(it.id) + "\">";
    if (comDia) h += "<p class=\"agenda-dia-lbl\">" + esc(fmtDia(it.data)) + "</p>";
    h += "<div class=\"agenda-item-topo\"><p class=\"agenda-quando\">" + esc(quando(it)) + "</p><p class=\"agenda-prof " + prof + "\">" + esc(it.profissional) + "</p></div>";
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
  function desenhar() {
    tituloPeriodo();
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
      html += g.length ? g.map(function (it) { return cartao(it, false); }).join("") : "<p class=\"agenda-vazio\">Nenhum horário.</p>";
      html += "</section>";
    });
    $("lista-agenda").innerHTML = html;
  }
  function achar(id) { id = String(id || ""); return itens.concat(pendentes).filter(function (x) { return String(x.id) === id; })[0]; }
  document.addEventListener("click", function (e) {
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
    abrirDlg(dlgForm);
  }
  $("btn-novo").onclick = function () { abrirForm(null); };
  $("btn-cancelar").onclick = function () { fecharDlg(dlgForm); };
  formAg.addEventListener("submit", function (e) {
    e.preventDefault(); $("form-erro").hidden = true;
    var d = { id: $("ag-id").value, cliente: $("ag-cliente").value.trim(), servico: $("ag-servico").value.trim(), profissional: $("ag-prof").value,
      data: $("ag-data").value, horario: $("ag-horario").value, periodo: (formAg.querySelector("[name=periodo]:checked") || {}).value || "",
      status: $("ag-status").value, obs: obsComTel($("ag-obs").value.trim(), $("ag-tel") ? $("ag-tel").value : "") };
    if (d.obs.length > 400) d.obs = d.obs.slice(0, 400);
    if (d.cliente.length < 2) return falhaForm("Escreva o nome do cliente.");
    if (d.servico.length < 2) return falhaForm("Escreva o serviço.");
    if (!d.data) return falhaForm("Escolha o dia.");
    if (!d.horario && !d.periodo) return falhaForm("Escolha um horário ou um período.");
    if (DEMO) {
      var arr = lerDemo();
      if (d.id) arr = arr.map(function (x) { return x.id === d.id ? d : x; }); else { d.id = uid(); arr.push(d); }
      salvarDemo(arr); fecharDlg(dlgForm); carregar(); return;
    }
    var btn = $("btn-salvar"); btn.disabled = true;
    var p = { acao: "salvar" }; Object.keys(d).forEach(function (k) { p[k] = d[k]; }); if (!p.id) delete p.id;
    apiAuth(p).then(function (res) {
      if (!res || !res.ok) return falhaForm((res && res.erro) || "Não foi possível salvar.");
      fecharDlg(dlgForm); carregar();
    }).catch(function () { falhaForm("Não foi possível salvar."); }).then(function () { btn.disabled = false; });
  });
  function apagar(it) {
    perguntar("Apagar o horário de " + it.cliente + " (" + fmtDia(it.data) + ")?", "Sim, apagar").then(function (ok) {
      if (!ok) return;
      if (DEMO) { salvarDemo(lerDemo().filter(function (x) { return x.id !== it.id; })); carregar(); return; }
      apiAuth({ acao: "apagar", id: it.id }).then(function (res) {
        if (!res || !res.ok) { aviso((res && res.erro) || "Não foi possível apagar."); return; } carregar();
      }).catch(function () { aviso("Não foi possível apagar."); });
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
    abrirDlg(dlgConf);
  }
  $("btn-conf-cancelar").onclick = function () { fecharDlg(dlgConf); pendenteConf = null; };
  formConf.addEventListener("submit", function (e) {
    e.preventDefault(); if (!pendenteConf) return;
    var data = $("conf-data").value, horario = $("conf-horario").value, periodo = (formConf.querySelector("[name=periodo]:checked") || {}).value || "";
    if (!data) return erroConf("Escolha o dia.");
    if (!horario && !periodo) return erroConf("Escolha um horário ou um período.");
    if (DEMO) {
      var id = pendenteConf.id;
      salvarDemo(lerDemo().map(function (x) { if (x.id !== id) return x; var y = JSON.parse(JSON.stringify(x)); y.data = data; y.horario = horario; y.periodo = periodo; y.status = "confirmado"; return y; }));
      fecharDlg(dlgConf); pendenteConf = null; carregar(); return;
    }
    apiAuth({ acao: "confirmar", id: pendenteConf.id, data: data, horario: horario, periodo: periodo }).then(function (res) {
      if (!res || !res.ok) return erroConf((res && res.erro) || "Não foi possível confirmar.");
      fecharDlg(dlgConf); pendenteConf = null; carregar();
    }).catch(function () { erroConf("Não foi possível confirmar."); });
  });
  function recusar(it) {
    perguntar("Recusar o pedido de " + it.cliente + "?", "Sim, recusar").then(function (ok) {
      if (!ok) return;
      if (DEMO) { salvarDemo(lerDemo().map(function (x) { if (String(x.id) === String(it.id)) { x.status = "recusado"; } return x; })); carregar(); return; }
      apiAuth({ acao: "recusar", id: it.id }).then(function (res) {
        if (!res || !res.ok) { aviso((res && res.erro) || "Não foi possível recusar."); return; } carregar();
      }).catch(function () { aviso("Não foi possível recusar."); });
    });
  }

  /* ---------- início ---------- */
  avisoDemo();
  var s = lerSessao();
  if (s && !(DEMO && s.token !== "demo")) { sessao = s; telaLogada(true); carregar(); }
  else sair();
})();
