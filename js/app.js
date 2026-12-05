/* Jho & Bia · Tinta e Brilho — site público + assistente Ryu (por regras, sem IA).
   Números, horários e endereço ficam em js/config.js. */
(function () {
  "use strict";
  var C = window.CONFIG || {};
  var WA = { jho: C.WHATSAPP_JHO || "", bia: C.WHATSAPP_BIA || "", pokemon: C.WHATSAPP_POKEMON || C.WHATSAPP_JHO || "" };
  var INSTA = { jho: C.INSTAGRAM_JHO || "#", bia: C.INSTAGRAM_BIA || "#", pokemon: C.INSTAGRAM_POKEMON || "#" };
  var NOME = { jho: "Jho", bia: "Bia", pokemon: "JJ TCG" };
  var FECHADOS = C.DIAS_FECHADOS || [0, 1];
  var reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var vid = document.querySelector(".hero-vid");
  var heroPoster = document.querySelector(".hero-poster");
  function heroCelular() {
    return matchMedia("(max-aspect-ratio: 1/1)").matches || innerWidth <= 768;
  }
  function aplicarHero() {
    if (!vid) return;
    var cel = heroCelular();
    var src = cel ? "video/hero-mobile.mp4" : "video/hero.mp4";
    var poster = cel ? "video/hero-mobile-poster.jpg" : "video/hero-poster.jpg";
    if (vid.getAttribute("data-hero") === src) {
      if (reduz) { vid.pause(); vid.removeAttribute("autoplay"); }
      return;
    }
    vid.setAttribute("data-hero", src);
    vid.setAttribute("poster", poster);
    var s = vid.querySelector("source");
    if (s) s.src = src;
    vid.src = src;
    if (heroPoster) heroPoster.src = poster;
    if (reduz) { vid.pause(); vid.removeAttribute("autoplay"); }
    else {
      vid.load();
      var play = vid.play();
      if (play && play.catch) play.catch(function () {});
    }
  }
  aplicarHero();
  addEventListener("resize", aplicarHero);
  addEventListener("orientationchange", aplicarHero);

  var LS_DONO = "jb-dono"; // aparelho do Jho ou da Bia (mostra o botão Agenda)
  var syncFundo = function () {}; // preenchido no final: pausa dragões, vídeo e brilhos

  function wa(quem, msg) {
    var n = WA[quem];
    return "https://wa.me/" + n + (msg ? "?text=" + encodeURIComponent(msg) : "");
  }
  function fmtTel(n) { // 5511942766770 -> (11) 94276-6770
    var d = String(n).replace(/\D/g, "").replace(/^55/, "");
    return "(" + d.slice(0, 2) + ") " + d.slice(2, d.length - 4) + "-" + d.slice(-4);
  }
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  /* ---------- preencher dados do config ---------- */
  function msgPadrao(q) {
    if (q === "pokemon") return "Oi! Vim pelo site Jho & Bia e queria saber quais cartas, ETBs e boxes vocês têm disponíveis, e os valores. 😊";
    return "Oi, " + NOME[q] + "! Vim pelo site Jho & Bia e queria um orçamento. 😊";
  }
  document.querySelectorAll(".js-wa").forEach(function (a) {
    var q = a.getAttribute("data-quem");
    a.href = wa(q, msgPadrao(q));
    if (a.classList.contains("js-num")) a.textContent = fmtTel(WA[q]);
  });
  document.querySelectorAll(".js-insta").forEach(function (a) { a.href = INSTA[a.getAttribute("data-quem")]; });
  document.querySelectorAll("[data-config]").forEach(function (el) { el.textContent = C[el.getAttribute("data-config")] || ""; });
  var lh = document.getElementById("lista-horas");
  if (lh) lh.innerHTML = (C.HORARIO || []).map(function (l) { return "<li><span>" + esc(l[0]) + "</span><b>" + esc(l[1]) + "</b></li>"; }).join("");
  var mapa = document.getElementById("btn-mapa");
  if (mapa) mapa.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent((C.ENDERECO || "") + ", Brasil");

  /* ---------- menu ---------- */
  var mb = document.querySelector(".menu-btn"), ul = document.getElementById("menu");
  function menuAberto(o) { ul.classList.toggle("aberto", !!o); mb.setAttribute("aria-expanded", o ? "true" : "false"); }
  mb.addEventListener("click", function () { menuAberto(!ul.classList.contains("aberto")); });
  ul.addEventListener("click", function (e) { if (e.target.tagName === "A") menuAberto(false); });
  function ajustaTopo() { document.documentElement.style.setProperty("--topo-h", document.querySelector(".topo").offsetHeight + "px"); }
  ajustaTopo(); addEventListener("resize", ajustaTopo);

  /* ---------- ACESSO ESCONDIDO DOS DONOS ----------
     1) Endereço do site + #area-estudio  -> abre a agenda DENTRO do site (login, se precisar).
     2) Segurar o dedo no logo do topo por 3 segundos -> o mesmo.
     Depois do primeiro login, o aparelho lembra e mostra o botão "📅 Agenda" no menu.
     O botão abre o painel da agenda no próprio site (não troca de página). */
  var painelAg = document.getElementById("painel-agenda");
  var frameAg = document.getElementById("agenda-frame");
  function mostrarBotoesDono() {
    var dono = "";
    try { dono = localStorage.getItem(LS_DONO) || ""; } catch (e) {}
    var eh = dono === "Jho" || dono === "Bia";
    document.body.classList.toggle("dono", eh);
    var btn = document.getElementById("btn-agenda-dono");
    var mi = document.querySelector(".menu-agenda");
    if (btn) btn.hidden = !eh;
    if (mi) mi.hidden = !eh;
    ajustaTopo();
  }
  function fecharAgendaSite() {
    if (!painelAg) return;
    painelAg.hidden = true;
    document.body.classList.remove("agenda-aberta");
    syncFundo();
    if (/^#(area-estudio|agenda-estudio|agenda)$/.test(location.hash)) {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    }
  }
  function abrirAgendaSite() {
    if (!painelAg || !frameAg) return;
    if (!frameAg.getAttribute("src") || frameAg.getAttribute("src") === "about:blank") {
      frameAg.src = "agenda.html?embutida=1";
    }
    painelAg.hidden = false;
    document.body.classList.add("agenda-aberta");
    syncFundo();
    menuAberto(false);
    var rp = document.getElementById("ryu-painel"), rb = document.getElementById("ryu-btn"), re = document.getElementById("ryu");
    if (rp) rp.hidden = true;
    if (re) re.classList.remove("aberto");
    if (rb) rb.setAttribute("aria-expanded", "false");
    ajustaTopo();
  }
  function irAgenda(e) { if (e && e.preventDefault) e.preventDefault(); abrirAgendaSite(); }
  if (/^#(area-estudio|agenda-estudio|agenda)$/.test(location.hash)) abrirAgendaSite();
  addEventListener("hashchange", function () {
    if (/^#(area-estudio|agenda-estudio|agenda)$/.test(location.hash)) abrirAgendaSite();
  });
  var marca = document.getElementById("marca"), segTm = null, segurou = false;
  function iniciaSegurar() {
    segurou = false; clearTimeout(segTm);
    marca.classList.add("segurando");
    segTm = setTimeout(function () { segurou = true; marca.classList.remove("segurando"); irAgenda(); }, 3000);
  }
  function paraSegurar() { clearTimeout(segTm); marca.classList.remove("segurando"); }
  marca.addEventListener("pointerdown", iniciaSegurar);
  ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { marca.addEventListener(ev, paraSegurar); });
  marca.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  marca.addEventListener("click", function (e) {
    if (segurou) e.preventDefault();
    if (document.body.classList.contains("agenda-aberta") && !segurou) fecharAgendaSite();
  });
  mostrarBotoesDono();
  addEventListener("storage", function (e) { if (e.key === LS_DONO) mostrarBotoesDono(); });
  var btnAg = document.getElementById("btn-agenda-dono");
  if (btnAg) btnAg.addEventListener("click", irAgenda);
  var linkMenuAg = document.querySelector(".menu-agenda a");
  if (linkMenuAg) linkMenuAg.addEventListener("click", irAgenda);
  var btnFecharAg = document.getElementById("fechar-agenda");
  if (btnFecharAg) btnFecharAg.addEventListener("click", fecharAgendaSite);
  addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.body.classList.contains("agenda-aberta")) fecharAgendaSite();
  });
  addEventListener("message", function (e) {
    if (e && e.data && e.data.jb === "fechar-agenda") fecharAgendaSite();
  });

  /* ---------- brilhos dourados no topo (pausam com o chat/agenda e fora da tela) ---------- */
  var cv = document.querySelector(".brilhos");
  var brilhoRaf = 0, heroVisivel = true;
  if (cv && !reduz) {
    var cx = cv.getContext("2d"), P = [], W, H;
    var nBrilho = matchMedia("(max-width:768px)").matches ? 12 : 24;
    var rs = function () { W = cv.width = cv.offsetWidth; H = cv.height = cv.offsetHeight; };
    rs(); addEventListener("resize", rs);
    for (var i = 0; i < nBrilho; i++) P.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + .5, v: Math.random() * .0006 + .0002, f: Math.random() * 6 });
    function loopBrilho(t) {
      brilhoRaf = 0;
      if (reduz || !heroVisivel || document.hidden || document.body.classList.contains("agenda-aberta") || document.body.classList.contains("ryu-aberto")) return;
      cx.clearRect(0, 0, W, H);
      // sem shadowBlur no celular: é o que mais pesa no canvas
      var fino = matchMedia("(max-width:768px)").matches;
      if (!fino) { cx.shadowColor = "#f6de96"; cx.shadowBlur = 6; } else { cx.shadowBlur = 0; }
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        p.y -= p.v; if (p.y < 0) p.y = 1;
        var a = .3 + .5 * Math.abs(Math.sin(t / 900 + p.f));
        cx.beginPath(); cx.fillStyle = "rgba(246,222,150," + a + ")";
        cx.arc(p.x * W, p.y * H, p.r, 0, 6.283); cx.fill();
      }
      brilhoRaf = requestAnimationFrame(loopBrilho);
    }
    brilhoRaf = requestAnimationFrame(loopBrilho);
    window.__retomaBrilho = function () { if (!brilhoRaf && cv && !reduz) brilhoRaf = requestAnimationFrame(loopBrilho); };
  }

  /* ---------- portfólio: abas + lightbox ---------- */
  var abas = { jho: document.getElementById("aba-jho"), bia: document.getElementById("aba-bia") };
  function mostraAba(q) {
    ["jho", "bia"].forEach(function (k) {
      abas[k].setAttribute("aria-selected", k === q ? "true" : "false");
      document.getElementById("galeria-" + k).hidden = k !== q;
    });
  }
  abas.jho.addEventListener("click", function () { mostraAba("jho"); });
  abas.bia.addEventListener("click", function () { mostraAba("bia"); });

  var lb = document.getElementById("lightbox"), lbImg = document.getElementById("lb-img"), lbTxt = document.getElementById("lb-txt");
  var fotosAtuais = [], idx = 0;
  function abreFoto(i) {
    idx = (i + fotosAtuais.length) % fotosAtuais.length;
    var im = fotosAtuais[idx];
    lbImg.src = im.src; lbImg.alt = im.alt; lbTxt.textContent = im.alt;
  }
  document.querySelectorAll(".galeria").forEach(function (g) {
    g.addEventListener("click", function (e) {
      var b = e.target.closest(".foto"); if (!b) return;
      fotosAtuais = Array.prototype.slice.call(g.querySelectorAll("img"));
      abreFoto(fotosAtuais.indexOf(b.querySelector("img")));
      lb.showModal();
    });
  });
  document.getElementById("lb-ant").onclick = function () { abreFoto(idx - 1); };
  document.getElementById("lb-prox").onclick = function () { abreFoto(idx + 1); };
  document.getElementById("lb-fechar").onclick = function () { lb.close(); };
  lb.addEventListener("click", function (e) { if (e.target === lb) lb.close(); });
  var tx0 = null;
  lb.addEventListener("touchstart", function (e) { tx0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", function (e) {
    if (tx0 === null) return; var dx = e.changedTouches[0].clientX - tx0; tx0 = null;
    if (Math.abs(dx) > 50) abreFoto(idx + (dx < 0 ? 1 : -1));
  });

  /* =====================================================================
     RYU — assistente. Pergunta: tatuagem (Jho) ou piercing (Bia),
     local no corpo, tamanho (tattoo) ou quantidade de furos (piercing),
     nome, dia e período. Abre o WhatsApp certo com a mensagem pronta
     e grava o pedido na agenda como "aguardando" (detalhes no campo obs).
     ===================================================================== */
  var painel = document.getElementById("ryu-painel"), rbtn = document.getElementById("ryu-btn");
  var rtxt = document.getElementById("ryu-txt"), rbox = document.getElementById("ryu-botoes"), rpasso = document.getElementById("ryu-passo");
  var ryuEl = document.getElementById("ryu");

  var LOCAIS_TATTOO = ["Braço", "Antebraço", "Mão", "Perna", "Panturrilha", "Costas", "Peito", "Costela", "Pescoço", "Pé", "Outro"];
  var LOCAIS_PIERCING = ["Orelha – lóbulo", "Hélix", "Tragus", "Conch", "Daith", "Nariz – narina", "Septo", "Sobrancelha", "Lábio", "Umbigo", "Língua", "Outro"];
  var TAMANHOS_TATTOO = ["até 5 cm", "5–10 cm", "10–15 cm", "15–20 cm", "maior que 20 cm", "Não sei"];
  var ped = null, passo = "";

  /* ---- o que está ocupado (bloqueios do Jho/da Bia + horários já confirmados) ----
     Vem do Apps Script (GET ?acao=ocupados): só dias e faixas de horário, nunca nomes.
     Se a agenda ainda não for a versão 13, nada é bloqueado (tudo continua como antes). */
  var OCUP = null, ocupTxt = "", msgData = "";
  var ocupQuando = 0, ocupEmVoo = null, OCUP_TTL = 45000;
  var JANELA = { "Manhã": [480, 720], "Tarde": [720, 1080], "Noite": [1080, 1260] }; // 8h–12h, 12h–18h, 18h–21h
  function minH(h) { var m = /^(\d{1,2}):(\d{2})/.exec(String(h || "")); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function fmtH(m) { if (m >= 1440) return "24h"; var h = Math.floor(m / 60), mm = m % 60; return h + "h" + (mm ? String(mm).padStart(2, "0") : ""); }
  function duracaoPadraoRyu(servico, obs) {
    servico = String(servico || ""); obs = String(obs || "");
    if (/piercing/i.test(servico)) { var m = /\((\d)(\+| ou mais)?\s*furo/i.exec(servico); return 30 + ((m ? +m[1] : 1) - 1) * 15; }
    var t = /Tamanho:\s*([^.]+)\./i.exec(obs), tam = t ? t[1].toLowerCase() : "";
    if (/at[eé] 5/.test(tam)) return 60; if (/^5/.test(tam)) return 120; if (/^10/.test(tam)) return 180; if (/^15/.test(tam)) return 240; if (/maior/.test(tam)) return 300;
    return 120;
  }
  function ocupDemo() { /* modo demonstração: lê o que a agenda de exemplo guardou neste aparelho */
    var o = { Jho: { dias: [], faixas: {} }, Bia: { dias: [], faixas: {} } };
    function dia(pr, d) { if (o[pr].dias.indexOf(d) < 0) o[pr].dias.push(d); }
    function faixa(pr, d, a, b) { (o[pr].faixas[d] = o[pr].faixas[d] || []).push([fmtHH(a), fmtHH(b)]); }
    function fmtHH(m) { m = Math.min(m, 1439); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
    try {
      JSON.parse(localStorage.getItem("jb-bloqueios-demo") || "[]").forEach(function (b) {
        (b.profissional === "Todos" ? ["Jho", "Bia"] : [b.profissional]).forEach(function (pr) {
          if (!o[pr]) return;
          if (b.inicio) faixa(pr, b.data, minH(b.inicio), b.fim === "24:00" || !b.fim ? 1440 : minH(b.fim));
          else { var d = parseISO(b.data), f = parseISO(b.ate || b.data); while (d && f && d <= f) { dia(pr, iso(d)); d.setDate(d.getDate() + 1); } }
        });
      });
      JSON.parse(localStorage.getItem("jb-agenda-demo") || "[]").forEach(function (x) {
        if (x.status !== "confirmado" || !o[x.profissional] || minH(x.horario) === null) return;
        var a = minH(x.horario); faixa(x.profissional, x.data, a, a + (Number(x.duracao) || duracaoPadraoRyu(x.servico, x.obs)));
      });
    } catch (e) {}
    return o;
  }
  function carregarOcupados(depois, forcar) {
    var url = (C.AGENDA_WEB_APP_URL || "").trim();
    if (!url) { OCUP = ocupDemo(); ocupTxt = JSON.stringify(OCUP); ocupQuando = Date.now(); if (depois) depois(false); return; }
    var agora = Date.now();
    if (!forcar && OCUP && agora - ocupQuando < OCUP_TTL) { if (depois) depois(false); return; }
    if (ocupEmVoo) { ocupEmVoo.then(function (m) { if (depois) depois(m); }); return; }
    var ctrl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    ocupEmVoo = fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "acao=ocupados", ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok || !j.ocupado) return false;
        var novo = JSON.stringify(j.ocupado), mudou = novo !== ocupTxt;
        OCUP = j.ocupado; ocupTxt = novo; ocupQuando = Date.now();
        return mudou;
      }).catch(function () { return false; }).then(function (m) {
        clearTimeout(t); ocupEmVoo = null; return !!m;
      });
    ocupEmVoo.then(function (mudou) { if (depois) depois(mudou); });
  }
  function ocupProf() { return (OCUP && ped && OCUP[NOME[ped.quem]]) || null; }
  function diaBloq(d) { var o = ocupProf(); return !!(o && o.dias && o.dias.indexOf(d) >= 0); }
  function faixasDe(d) {
    var o = ocupProf(), fx = (o && o.faixas && o.faixas[d]) || [];
    var lista = fx.map(function (f) { return [minH(f[0]), f[1] === "24:00" ? 1440 : minH(f[1])]; }).filter(function (f) { return f[0] !== null && f[1] !== null && f[1] > f[0]; });
    lista.sort(function (a, b) { return a[0] - b[0]; });
    var out = [];
    lista.forEach(function (f) { var u = out[out.length - 1]; if (u && f[0] <= u[1]) u[1] = Math.max(u[1], f[1]); else out.push([f[0], f[1]]); });
    return out;
  }
  function periodoLivre(d, per) {
    var j = JANELA[per], fx = faixasDe(d);
    for (var t = j[0]; t < j[1]; t += 30) {
      var ocupado = fx.some(function (f) { return t < f[1] && f[0] < t + 30; });
      if (!ocupado) return true;
    }
    return false;
  }
  function diaCheio(d) {
    if (!OCUP) return false;
    if (diaBloq(d)) return true;
    return !["Manhã", "Tarde", "Noite"].some(function (p) { return periodoLivre(d, p); });
  }
  function errHora(v) {
    var m = minH(v); if (m === null) return "Horário inválido.";
    var f = faixasDe(ped.data).filter(function (x) { return m >= x[0] && m < x[1]; })[0];
    if (f) return "Esse horário já está ocupado (das " + fmtH(f[0]) + " às " + fmtH(f[1]) + "). Escolha outro, por favor.";
    return "";
  }

  function abrirRyu(o) {
    painel.hidden = !o; ryuEl.classList.toggle("aberto", !!o);
    rbtn.setAttribute("aria-expanded", o ? "true" : "false");
    if (o) {
      document.body.classList.add("ryu-aberto");
      menuAberto(false);
      carregarOcupados();
    } else {
      document.body.classList.remove("ryu-aberto");
    }
    syncFundo();
  }
  /* o balãozinho "Fala comigo!" some depois de alguns segundos ou quando a pessoa rola a página */
  function someBalao() { ryuEl.classList.add("sem-balao"); }
  setTimeout(someBalao, 7000);
  addEventListener("scroll", function () { if (scrollY > 300) someBalao(); }, { passive: true });
  rbtn.addEventListener("click", function () { if (painel.hidden) { abrirRyu(true); menu(); } else abrirRyu(false); });
  document.getElementById("ryu-fechar").addEventListener("click", function () { abrirRyu(false); });

  function botao(txt, fn, cls) {
    var b = document.createElement("button"); b.type = "button"; b.textContent = txt;
    if (cls) b.className = cls; b.addEventListener("click", fn); rbox.appendChild(b); return b;
  }
  function tela(texto, rotuloPasso) {
    rtxt.textContent = texto; rbox.innerHTML = "";
    rpasso.hidden = !rotuloPasso; rpasso.textContent = rotuloPasso || "";
    painel.querySelector(".rp-corpo").scrollTop = 0;
  }

  function menu() {
    tela("E aí! Eu sou o Ryu, o dragão que cuida do estúdio 🐉✨\nComo posso te ajudar hoje?");
    botao("📅 Quero agendar", function () { iniciar(); }, "principal");
    botao("🖋️ Tatuagem com o Jho", function () { iniciar("jho"); }, "jho-op");
    botao("💎 Piercing com a Bia", function () { iniciar("bia"); }, "bia-op");
    botao("🃏 Cartas Pokémon", pokemon, "poke-op");
    botao("💬 Quanto custa?", preco);
    botao("🕐 Horário", horario);
    botao("📍 Onde fica", onde);
  }
  function pokemon() {
    tela("O universo de Pokémon TCG em suas mãos! ✨\nNo JJ TCG Shop tem cartas avulsas, ETBs e boxes seladas, com entrega na região de São Roque. O valor e o que está disponível a gente consulta pelo WhatsApp, combinado?");
    linkWa("pokemon", "📲 WhatsApp da loja de cartas", msgPadrao("pokemon"));
    var a = document.createElement("a"); a.href = INSTA.pokemon; a.target = "_blank"; a.rel = "noopener";
    a.textContent = "Instagram @j.jtcg"; rbox.appendChild(a);
    botao("← Voltar", menu, "voltar");
  }
  function preco() {
    tela("Cada trabalho é único, então o orçamento é feito direitinho pelo WhatsApp, combinado com o artista. Com quem você quer falar?");
    linkWa("jho", "WhatsApp do Jho (tatuagem)", "Oi, Jho! Vim pelo site e queria um orçamento de tatuagem. 😊");
    linkWa("bia", "WhatsApp da Bia (piercing)", "Oi, Bia! Vim pelo site e queria um orçamento de piercing. 😊");
    botao("← Voltar", menu, "voltar");
  }
  function horario() {
    tela((C.HORARIO_RESUMO || "") + "\nQuer que eu monte o seu pedido de horário?");
    botao("📅 Quero agendar", function () { iniciar(); }, "principal");
    botao("← Voltar", menu, "voltar");
  }
  function onde() {
    tela("A gente fica na " + String(C.ENDERECO || "").replace("R. ", "Rua ") + ". É o mesmo endereço do Studio Vilela, tudo em família 💛");
    var a = document.createElement("a"); a.href = mapa ? mapa.href : "#"; a.target = "_blank"; a.rel = "noopener";
    a.className = "principal"; a.textContent = "📍 Abrir o mapa"; rbox.appendChild(a);
    botao("← Voltar", menu, "voltar");
  }
  function linkWa(q, txt, msg) {
    var a = document.createElement("a"); a.className = "wa"; a.target = "_blank"; a.rel = "noopener";
    a.href = wa(q, msg); a.textContent = txt; rbox.appendChild(a); return a;
  }

  /* ----- pedido passo a passo ----- */
  function ordem() {
    if (ped && ped.quem === "jho") return ["local", "tamanho", "ideia", "nome", "data", "periodo", "resumo"];
    if (ped && ped.quem === "bia") return ["local", "furos", "nome", "data", "periodo", "resumo"];
    return ["area"];
  }
  function rotulo() { var o = ordem(); var i = o.indexOf(passo); return "Passo " + (i + 1) + " de " + o.length; }
  function pedidoEmBranco(quem) {
    return { quem: quem || "", local: "", localOutro: false, tamanho: "", cor: "", ideia: "", furos: "", nome: "", data: "", periodo: "", hora: "", viaArea: !quem };
  }
  function iniciar(quem) {
    ped = pedidoEmBranco(quem);
    abrirRyu(true);
    passo = quem ? "local" : "area"; render();
  }
  function ir(p) { passo = p; render(); }
  function voltar() {
    var o = ordem(), i = o.indexOf(passo);
    if (i <= 0) {
      if (ped && ped.viaArea && passo !== "area") { ir("area"); return; }
      menu(); return;
    }
    ir(o[i - 1]);
  }
  function cortarTxt(s, n) {
    s = String(s || "").trim();
    return s.length > n ? s.slice(0, n - 1).trim() + "…" : s;
  }
  function rotuloFuros(v) {
    if (v === "1") return "1 furo";
    if (v === "4+") return "4 ou mais furos";
    return v ? v + " furos" : "";
  }
  function servicoNome() {
    if (ped.quem === "jho") return cortarTxt("Tatuagem: " + ped.local, 80);
    return cortarTxt("Piercing: " + ped.local + " (" + rotuloFuros(ped.furos) + ")", 80);
  }
  function obsPedido() {
    var p = ["Pelo site (Ryu)."];
    if (ped.quem === "jho") {
      p.push("Local: " + ped.local + ".");
      p.push("Tamanho: " + ped.tamanho + ".");
      if (ped.cor) p.push("Cor: " + ped.cor + ".");
      if (ped.ideia) p.push("Ideia: " + ped.ideia + ".");
      p.push("Referência pelo WhatsApp.");
    } else {
      p.push("Local: " + ped.local + ".");
      p.push("Furos: " + rotuloFuros(ped.furos) + ".");
    }
    return cortarTxt(p.join(" "), 400);
  }

  function chips(lista, escolhido, onPick, clsExtra) {
    var g = document.createElement("div"); g.className = "rp-chips" + (clsExtra ? " " + clsExtra : "");
    lista.forEach(function (t) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = t;
      if (t === escolhido) { b.classList.add("escolhido"); b.setAttribute("aria-pressed", "true"); }
      else b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () { onPick(t); });
      g.appendChild(b);
    });
    rbox.appendChild(g);
    return g;
  }

  function campo(labelTxt, tipo, valor, attrs, onOk, okTxt, opcional) {
    var wrap = document.createElement("div"); wrap.className = "rp-campo";
    var id = "rp-in-" + passo + (rbox.querySelectorAll(".rp-campo").length ? "-" + rbox.querySelectorAll(".rp-campo").length : "");
    wrap.innerHTML = "<label for=\"" + id + "\">" + esc(labelTxt) + "</label>" +
      (tipo === "textarea" ? "<textarea id=\"" + id + "\" maxlength=\"180\"></textarea>" : "<input id=\"" + id + "\" type=\"" + tipo + "\">") +
      "<p class=\"rp-erro\" hidden></p>";
    rbox.appendChild(wrap);
    var inp = wrap.querySelector(tipo === "textarea" ? "textarea" : "input"), err = wrap.querySelector(".rp-erro");
    inp.value = valor || "";
    Object.keys(attrs || {}).forEach(function (k) { inp.setAttribute(k, attrs[k]); });
    function ok() {
      var r = onOk(inp.value.trim());
      if (r) { err.hidden = false; err.textContent = r; inp.focus(); }
    }
    if (tipo !== "textarea") inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ok(); } });
    botao(okTxt || "Continuar ▶", ok, "principal");
    if (opcional) botao("Pular esta parte", function () { onOk(""); });
    setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 50);
    return inp;
  }

  /* datas */
  function hojeZero() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parseISO(v) { var p = String(v || "").split("-"); if (p.length !== 3) return null; var d = new Date(+p[0], +p[1] - 1, +p[2]); return isNaN(d) ? null : d; }
  function fechado(d) { return FECHADOS.indexOf(d.getDay()) >= 0; }
  function fmtData(v) { var d = parseISO(v); return d ? d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : v; }
  function proximosDias(n) {
    var out = [], d = hojeZero();
    var guarda = 0;
    while (out.length < n && guarda++ < 400) { d.setDate(d.getDate() + 1); if (!fechado(d) && !diaCheio(iso(d))) out.push(new Date(d.getTime())); }
    return out;
  }
  function errData(v) {
    var d = parseISO(v);
    if (!d) return "Escolha um dia, por favor.";
    if (d < hojeZero()) return "Escolha um dia a partir de hoje.";
    if (fechado(d)) return "Nesse dia o estúdio fecha. " + (C.HORARIO_RESUMO || "");
    if (diaCheio(iso(d))) return "Esse dia não tem horário disponível. Escolha outro dia, por favor.";
    return "";
  }
  function quando() { return [ped.periodo, ped.hora ? ped.hora.replace(":", "h") : ""].filter(Boolean).join(" · ") || "A combinar"; }

  function msgWhats() {
    var nome = NOME[ped.quem];
    var l = ["Oi, " + nome + "! 🐉", "", "Meu nome é " + ped.nome + ". Vim pelo site Jho & Bia · Tinta e Brilho e queria agendar " + (ped.quem === "jho" ? "uma tatuagem" : "um piercing") + " com você.", ""];
    if (ped.quem === "jho") {
      l.push("Local no corpo: " + ped.local);
      l.push("Tamanho: " + ped.tamanho);
      if (ped.cor) l.push("Cor: " + ped.cor);
      if (ped.ideia) l.push("Ideia: " + ped.ideia);
      l.push("Posso te mandar a foto de referência por aqui.");
    } else {
      l.push("Local: " + ped.local);
      l.push("Quantos furos: " + rotuloFuros(ped.furos));
    }
    l.push("", "Dia de preferência: " + fmtData(ped.data), "Período/horário: " + quando(), "", "Pode me passar o orçamento e confirmar se esse horário dá certo? Obrigado(a)! ✨");
    return l.join("\n");
  }
  function enviarAgenda() {
    var url = (C.AGENDA_WEB_APP_URL || "").trim(); if (!url) return;
    var corpo = { acao: "pedido", cliente: ped.nome, servico: servicoNome(), profissional: NOME[ped.quem], data: ped.data,
      periodo: ped.periodo, horario: ped.hora, obs: obsPedido() };
    try {
      fetch(url, { method: "POST", mode: "cors", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(corpo) }).catch(function () {});
    } catch (e) {}
  }

  function proximoDepoisLocal() { return ped.quem === "jho" ? "tamanho" : "furos"; }

  function render() {
    if (passo === "area") {
      tela("Bora lá! O que você quer fazer?", "");
      botao("🖋️ Tatuagem, com o Jho", function () { ped.quem = "jho"; ped.viaArea = true; ir("local"); }, "jho-op");
      botao("💎 Piercing, com a Bia", function () { ped.quem = "bia"; ped.viaArea = true; ir("local"); }, "bia-op");
      botao("← Voltar", menu, "voltar"); return;
    }
    if (passo === "local") {
      var lista = ped.quem === "jho" ? LOCAIS_TATTOO : LOCAIS_PIERCING;
      var ehOutro = !!(ped.localOutro || (ped.local && lista.indexOf(ped.local) < 0));
      tela(ped.quem === "jho" ? "Onde no corpo vai ser a tattoo?" : "Onde você quer o piercing?", rotulo());
      chips(lista, ehOutro ? "Outro" : ped.local, function (t) {
        if (t === "Outro") { ped.localOutro = true; if (lista.indexOf(ped.local) >= 0) ped.local = ""; ir("local"); return; }
        ped.localOutro = false; ped.local = t; ir(proximoDepoisLocal());
      }, ped.quem === "jho" ? "jho-chips" : "bia-chips");
      if (ehOutro) {
        campo("Escreve o lugar", "text", lista.indexOf(ped.local) < 0 ? ped.local : "", { maxlength: "40", autocomplete: "off" }, function (v) {
          if (v.length < 2) return "Escreve o lugar, por favor 🙂";
          if (v.length > 40) return "Fica mais curtinho, por favor (até 40 letras).";
          ped.local = v; ped.localOutro = true; ir(proximoDepoisLocal()); return "";
        });
      }
      botao("← Voltar", voltar, "voltar"); return;
    }
    if (passo === "tamanho") {
      var ehChipTam = TAMANHOS_TATTOO.indexOf(ped.tamanho) >= 0;
      tela("Mais ou menos qual o tamanho, em centímetros?\nPode escolher uma opção ou escrever a largura e a altura, tipo 8 x 12.", rotulo());
      chips(TAMANHOS_TATTOO, ehChipTam ? ped.tamanho : "", function (t) { ped.tamanho = t; ir("ideia"); });
      campo("Ou escreva o tamanho (ex.: 8 x 12 cm)", "text", ehChipTam ? "" : ped.tamanho, { maxlength: "40", autocomplete: "off" }, function (v) {
        if (v.length < 2) return "Escreve o tamanho, por favor, ou escolha uma opção acima.";
        if (v.length > 40) return "Fica mais curtinho, por favor (até 40 letras).";
        ped.tamanho = v; ir("ideia"); return "";
      }, "Usar este tamanho ▶");
      botao("← Voltar", voltar, "voltar"); return;
    }
    if (passo === "ideia") {
      tela("É preto e cinza ou colorido? Isso é opcional.\nSe quiser, conta a ideia em poucas palavras. Se tiver uma foto de referência, você manda no WhatsApp na hora de enviar o pedido. ✨", rotulo());
      var gCor = chips(["Preto e cinza", "Colorido"], ped.cor, function (t) {
        ped.cor = ped.cor === t ? "" : t;
        gCor.querySelectorAll("button").forEach(function (b) {
          var on = b.textContent === ped.cor;
          b.classList.toggle("escolhido", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
      campo("A ideia (opcional)", "textarea", ped.ideia, { maxlength: "180" }, function (v) {
        if (v.length > 180) return "Fica mais curtinho, por favor (até 180 letras).";
        ped.ideia = v; ir("nome"); return "";
      }, "Continuar ▶", true);
      botao("← Voltar", voltar, "voltar"); return;
    }
    if (passo === "furos") {
      tela("E quantos furos?", rotulo());
      chips(["1 furo", "2 furos", "3 furos", "4 ou mais"], ({ "1": "1 furo", "2": "2 furos", "3": "3 furos", "4+": "4 ou mais" })[ped.furos] || "", function (t) {
        ped.furos = t === "1 furo" ? "1" : t === "2 furos" ? "2" : t === "3 furos" ? "3" : "4+";
        ir("nome");
      }, "furos");
      botao("← Voltar", voltar, "voltar"); return;
    }
    if (passo === "nome") {
      tela("Qual é o seu nome?", rotulo());
      campo("Seu nome", "text", ped.nome, { autocomplete: "name", maxlength: "60" }, function (v) {
        if (v.length < 2) return "Escreve o seu nome, por favor 🙂";
        if (v.length > 60) return "Fica mais curtinho, por favor (até 60 letras).";
        ped.nome = v; ir("data"); return "";
      });
      botao("← Voltar", voltar, "voltar"); return;
    }
    if (passo === "data") {
      var avisoDia = msgData ? msgData + "\n" : ""; msgData = "";
      tela(avisoDia + "Qual dia você prefere?\n" + (C.HORARIO_RESUMO || ""), rotulo());
      if (!OCUP || Date.now() - ocupQuando >= OCUP_TTL) {
        carregarOcupados(function (mudou) { if (mudou && passo === "data") render(); });
      }
      var gd = document.createElement("div"); gd.className = "rp-grade"; rbox.appendChild(gd);
      proximosDias(6).forEach(function (d) {
        var b = document.createElement("button"); b.type = "button";
        var s = d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
        b.textContent = s.charAt(0).toUpperCase() + s.slice(1);
        b.addEventListener("click", function () { ped.data = iso(d); ir("periodo"); }); gd.appendChild(b);
      });
      var lim = new Date(); lim.setMonth(lim.getMonth() + 8);
      campo("Ou escolha outro dia no calendário", "date", ped.data, { min: iso(hojeZero()), max: iso(lim) }, function (v) {
        var e = errData(v); if (e) return e; ped.data = v; ir("periodo"); return "";
      }, "Usar este dia ▶");
      botao("← Voltar", voltar, "voltar"); return;
    }
    if (passo === "periodo") {
      if (ped.data && diaCheio(ped.data)) { msgData = "Esse dia acabou de ficar sem horário. Escolha outro, por favor."; ped.data = ""; passo = "data"; render(); return; }
      var fxo = faixasDe(ped.data);
      var dicaOcup = fxo.length ? "\nJá estão ocupados nesse dia: " + fxo.map(function (f) { return fmtH(f[0]) + " às " + fmtH(f[1]); }).join(", ") + "." : "";
      tela("E qual período fica melhor pra você?" + dicaOcup, rotulo());
      var gp = document.createElement("div"); gp.className = "rp-grade"; rbox.appendChild(gp);
      ["Manhã", "Tarde", "Noite"].forEach(function (p) {
        var b = document.createElement("button"); b.type = "button";
        if (!periodoLivre(ped.data, p)) { b.textContent = p + " (ocupado)"; b.disabled = true; b.className = "indisponivel"; gp.appendChild(b); return; }
        b.textContent = p;
        b.addEventListener("click", function () { ped.periodo = p; ir("resumo"); }); gp.appendChild(b);
      });
      campo("Ou um horário certinho (opcional)", "time", ped.hora, { step: "900" }, function (v) {
        if (!v && !ped.periodo) return "Escolha um período ou um horário.";
        if (v) { var eh = errHora(v); if (eh) return eh; }
        ped.hora = v; if (!ped.periodo) ped.periodo = ""; ir("resumo"); return "";
      }, "Usar este horário ▶");
      botao("← Voltar", voltar, "voltar"); return;
    }
    if (passo === "resumo") {
      var nome = NOME[ped.quem];
      tela("Prontinho, " + ped.nome.split(" ")[0] + "! Confere os dados e toque no botão verde pra mandar pro WhatsApp. 🐉✨", rotulo());
      var r = document.createElement("div"); r.className = "rp-resumo";
      var html = "<p><b>Com:</b> " + esc(nome) + (ped.quem === "jho" ? " (tatuagem)" : " (piercing)") + "</p>";
      if (ped.quem === "jho") {
        html += "<p><b>Local:</b> " + esc(ped.local) + "</p>";
        html += "<p><b>Tamanho:</b> " + esc(ped.tamanho) + "</p>";
        if (ped.cor) html += "<p><b>Cor:</b> " + esc(ped.cor) + "</p>";
        if (ped.ideia) html += "<p><b>Ideia:</b> " + esc(ped.ideia) + "</p>";
      } else {
        html += "<p><b>Local:</b> " + esc(ped.local) + "</p>";
        html += "<p><b>Furos:</b> " + esc(rotuloFuros(ped.furos)) + "</p>";
      }
      html += "<p><b>Nome:</b> " + esc(ped.nome) + "</p><p><b>Dia:</b> " + esc(fmtData(ped.data)) + "</p><p><b>Período:</b> " + esc(quando()) + "</p>";
      r.innerHTML = html;
      rbox.appendChild(r);
      var prevWrap = document.createElement("div"); prevWrap.id = "ryu-wa-bloco";
      prevWrap.innerHTML = "<p class=\"rp-wa-previa-tit\">Mensagem que vai no WhatsApp</p>";
      var prev = document.createElement("pre"); prev.className = "rp-wa-previa"; prev.id = "ryu-wa-previa"; prev.textContent = msgWhats();
      prevWrap.appendChild(prev);
      rbox.appendChild(prevWrap);
      var env = linkWa(ped.quem, "📲 Enviar no WhatsApp " + (ped.quem === "jho" ? "do Jho" : "da Bia"), msgWhats());
      env.classList.add("wa-envio");
      env.addEventListener("click", function () {
        enviarAgenda();
        setTimeout(function () {
          tela("Pedido enviado! 💛 Assim que " + (ped.quem === "jho" ? "o Jho" : "a Bia") + " ver, já te responde no WhatsApp. Se o WhatsApp não abriu, toque no botão abaixo.");
          linkWa(ped.quem, "Abrir o WhatsApp de novo", msgWhats());
          botao("Fazer outro pedido", function () { iniciar(); });
          botao("← Menu do Ryu", menu, "voltar");
        }, 400);
      });
      var dica = document.createElement("p"); dica.className = "rp-dica";
      dica.textContent = "Isso é um pedido: o horário só fica garantido depois que " + (ped.quem === "jho" ? "o Jho" : "a Bia") + " confirmar.";
      rbox.appendChild(dica);
      botao("✏️ Corrigir algo", voltar, "voltar");
    }
  }

  /* botões do site que abrem o Ryu */
  document.querySelectorAll("[data-ryu]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var k = a.getAttribute("data-ryu");
      if (k === "tattoo") iniciar("jho"); else if (k === "piercing") iniciar("bia"); else iniciar();
    });
  });
  if (location.hash === "#ryu") { abrirRyu(true); menu(); }

  /* ---------- fundo: dragões (página) e cartas (Cantinho Pokémon) ----------
     Mesma técnica do Studio Vilela: camada fixa atrás do conteúdo,
     pointer-events none, pausa com a aba oculta, quase parado se prefers-reduced-motion. */
  var voos = document.getElementById("voos");
  if (voos) {
    voos.hidden = false;
    if (reduz) voos.classList.add("pausado");
    var fino = matchMedia("(max-width:768px)").matches;
    var nDrag = fino ? 3 : 7;
    var nCart = fino ? 2 : 4;
    var lista = [];
    var vooHide = false, vooTick = 0;
    var pokeEl = document.getElementById("pokemon");
    var pokeFaixa = null;

    function atualizaFaixa() {
      pokeFaixa = null;
      if (!pokeEl) return;
      var r = pokeEl.getBoundingClientRect(), t = Math.max(0, r.top), b = Math.min(innerHeight, r.bottom);
      if (b - t > 8) pokeFaixa = [t, b];
    }
    function visPoke(y) {
      if (!pokeFaixa) return 0;
      if (y < pokeFaixa[0] || y > pokeFaixa[1]) return 0;
      var d = Math.min(y - pokeFaixa[0], pokeFaixa[1] - y);
      return d < 28 ? d / 28 : 1;
    }

    function criaDragao(i) {
      var el = document.createElement("span");
      el.className = "voo dragao";
      var img = document.createElement("img");
      img.src = "img/voo-dragao.webp";
      img.alt = "";
      img.decoding = "async"; img.loading = "eager";
      img.setAttribute("aria-hidden", "true");
      img.draggable = false;
      el.appendChild(img);
      var tam = fino ? 120 + Math.random() * 100 : 150 + Math.random() * 90;
      var op = 0.75 + Math.random() * 0.15;
      var dir = i % 2 === 0 ? -1 : 1; // metade para cada lado, cabeça na direção do voo
      var periodo = 18000 + Math.random() * 17000; // 18–35 s por travessia
      var vx = (reduz ? (innerWidth + tam) / 180000 : (innerWidth + tam) / periodo) * dir;
      el.style.setProperty("--s", Math.round(tam) + "px");
      el.style.setProperty("--o", op.toFixed(2));
      // "delay negativo": já nascem no meio do caminho, visíveis ao abrir
      var span = innerWidth + tam + 24;
      var prog = ((i / nDrag) + Math.random() * 0.12) % 1;
      var x0 = dir > 0 ? (-tam + prog * span) : (innerWidth - prog * span);
      var faixa = Math.max(80, innerHeight - 140);
      var y0 = 50 + (i / Math.max(1, nDrag - 1)) * faixa + (Math.random() - 0.5) * 28;
      lista.push({
        el: el, tipo: "dragao",
        x: x0,
        y: Math.max(36, Math.min(innerHeight - 80, y0)),
        s: tam, op: op, dir: dir, vx: vx,
        amp: reduz ? 3 : 10 + Math.random() * 16,
        freq: 0.00018 + Math.random() * 0.00025,
        ph: Math.random() * 6.28,
        rot: dir * (1.5 + Math.random() * 4)
      });
      voos.appendChild(el);
    }
    function criaCarta(i) {
      var el = document.createElement("span");
      el.className = "voo carta" + (i % 3 === 1 ? " c2" : i % 3 === 2 ? " c3" : "");
      el.innerHTML = '<span class="carta-corpo"></span>';
      var tam = fino ? 34 + Math.random() * 16 : 38 + Math.random() * 20;
      var op = 0.58 + Math.random() * 0.16;
      var dir = Math.random() < 0.5 ? 1 : -1;
      var vx = (reduz ? 0.003 + Math.random() * 0.004 : 0.012 + Math.random() * 0.02) * dir; // px/ms (~0.7–1.9 px/frame at 60 Hz)
      el.style.setProperty("--s", Math.round(tam) + "px");
      el.style.setProperty("--o", op.toFixed(2));
      lista.push({
        el: el, tipo: "carta",
        x: 8 + Math.random() * Math.max(24, innerWidth - tam - 16),
        y: 90 + Math.random() * Math.max(80, innerHeight * 0.5),
        s: tam, op: op, dir: dir, vx: vx,
        amp: reduz ? 4 : 10 + Math.random() * 22,
        freq: 0.0002 + Math.random() * 0.00035,
        ph: Math.random() * 6.28,
        rot: dir * (6 + Math.random() * 12)
      });
      voos.appendChild(el);
    }
    for (var i = 0; i < nDrag; i++) criaDragao(i);
    for (var j = 0; j < nCart; j++) criaCarta(j);

    var vooT0 = 0, vooRaf = 0, vooUltimo = 0;
    function fundoDevePausar() {
      return reduz || document.hidden || document.body.classList.contains("agenda-aberta") || document.body.classList.contains("ryu-aberto");
    }
    function passoVoo(t) {
      vooRaf = 0;
      if (fundoDevePausar()) { vooT0 = 0; return; }
      if (!vooT0) vooT0 = t;
      var dt = Math.min(48, t - vooT0); // ms, cap to avoid jumps
      vooT0 = t;
      // no celular, 30 fps basta e alivia o processador
      if (fino && t - vooUltimo < 32) { vooRaf = requestAnimationFrame(passoVoo); return; }
      vooUltimo = t;
      lista.forEach(function (b) {
        b.x += b.vx * dt;
        if (b.dir > 0 && b.x > innerWidth + b.s) b.x = -b.s - 12;
        if (b.dir < 0 && b.x < -b.s - 12) b.x = innerWidth + 12;
        var y = b.y + Math.sin(t * b.freq + b.ph) * b.amp;
        var cy = y + b.s * 0.35;
        var vis = b.tipo === "carta" ? visPoke(cy) : 1 - visPoke(cy) * 0.88;
        var op = (b.op * vis).toFixed(2);
        if (b._op !== op) { b._op = op; b.el.style.opacity = op; }
        var flip = b.dir < 0 && b.tipo === "dragao" ? " scaleX(-1)" : "";
        b.el.style.webkitTransform = b.el.style.transform =
          "translate3d(" + b.x.toFixed(1) + "px," + y.toFixed(1) + "px,0) rotate(" + b.rot.toFixed(1) + "deg)" + flip;
      });
      vooRaf = requestAnimationFrame(passoVoo);
    }
    function retomaVoo() { if (!vooRaf && !fundoDevePausar()) vooRaf = requestAnimationFrame(passoVoo); }

    var sparkTm;
    function soltaFaisca() {
      if (reduz || vooHide || !pokeFaixa) return;
      var t0 = pokeFaixa[0], t1 = pokeFaixa[1];
      if (t1 - t0 < 20) return;
      var sp = document.createElement("span");
      sp.className = "faisca-energia" + (Math.random() < 0.4 ? " violeta" : "");
      var x = 16 + Math.random() * Math.max(20, innerWidth - 32);
      var y = t0 + 12 + Math.random() * Math.max(10, t1 - t0 - 24);
      sp.style.left = x.toFixed(1) + "px";
      sp.style.top = y.toFixed(1) + "px";
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
      var dist = 18 + Math.random() * 36;
      sp.style.setProperty("--dx", (Math.cos(ang) * dist).toFixed(1) + "px");
      sp.style.setProperty("--dy", (Math.sin(ang) * dist).toFixed(1) + "px");
      voos.appendChild(sp);
      setTimeout(function () { sp.remove(); }, 1800);
    }
    function ligaFaiscas(on) {
      clearInterval(sparkTm);
      sparkTm = null;
      if (on && !reduz) sparkTm = setInterval(soltaFaisca, fino ? 1400 : 700);
    }
    if (!reduz) ligaFaiscas(true);

    var heroSec = document.querySelector(".hero");
    if (heroSec && "IntersectionObserver" in window) {
      try {
        new IntersectionObserver(function (ents) {
          heroVisivel = !!(ents[0] && ents[0].isIntersecting);
          syncFundo();
        }, { threshold: 0.15 }).observe(heroSec);
      } catch (e) {}
    }

    syncFundo = function () {
      var pausar = fundoDevePausar();
      vooHide = pausar;
      voos.classList.toggle("pausado", pausar || reduz);
      ligaFaiscas(!pausar && !!pokeFaixa);
      if (pausar) {
        if (vid && !reduz) try { vid.pause(); } catch (e) {}
      } else {
        retomaVoo();
        if (window.__retomaBrilho) window.__retomaBrilho();
        if (vid && !reduz && heroVisivel) {
          var play = vid.play(); if (play && play.catch) play.catch(function () {});
        } else if (vid && !heroVisivel) {
          try { vid.pause(); } catch (e2) {}
        }
      }
    };
    document.addEventListener("visibilitychange", syncFundo);
    function onRelayout() {
      if (vooTick) return;
      vooTick = 1;
      requestAnimationFrame(function () { atualizaFaixa(); vooTick = 0; });
    }
    addEventListener("scroll", onRelayout, { passive: true });
    addEventListener("resize", onRelayout);
    addEventListener("orientationchange", onRelayout);
    atualizaFaixa();
    setTimeout(atualizaFaixa, 300);
    syncFundo();
  }
})();
