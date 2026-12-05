/**
 * Agenda do Jho & Bia · Tinta e Brilho — código do Apps Script (versão 14)
 * Novidades da v13: bloquear dias/horários (aba "Bloqueios"), duração dos
 * atendimentos (coluna "duracao") e leitura pública só do que está OCUPADO.
 * v14: cache de 45s no que está ocupado (invalida ao gravar) e grava a linha
 * inteira de uma vez (em vez de célula por célula).
 * Cole este arquivo no editor do Apps Script (veja GUIA-AGENDA.txt).
 * Planilha NOVA e separada da do Studio Vilela.
 *
 * Propriedades do script (Engrenagem > Propriedades do script):
 *   SENHA_JHO = a senha do Jho (obrigatória)
 *   SENHA_BIA = a senha da Bia (obrigatória)
 *   SEGREDO   = gerado sozinho na primeira entrada (não precisa criar)
 *
 * Publicação: Implantar > Nova implantação > Tipo: App da Web
 *   Executar como: Eu
 *   Quem pode acessar: Qualquer pessoa
 */

var PROFISSIONAIS = { Jho: true, Bia: true };
var PROPRIEDADE_SENHA = { Jho: 'SENHA_JHO', Bia: 'SENHA_BIA' };
var STATUS_OK = { aguardando: true, confirmado: true, recusado: true };
var VERSAO = 14;
var CACHE_OCUP_CHAVE = 'ocupados_v14';
var CACHE_OCUP_SEG = 45;
var COLUNAS = ['id', 'data', 'horario', 'periodo', 'cliente', 'servico', 'profissional', 'status', 'obs', 'criado', 'atualizado', 'duracao'];
var ABA_BLOQUEIOS = 'Bloqueios';
var COLUNAS_BLOQ = ['id', 'data', 'ate', 'inicio', 'fim', 'profissional', 'motivo', 'criado', 'por'];
var MAX_BLOQUEIOS = 400;
var MAX_DIAS_BLOQUEIO = 120;
var DIAS_A_FRENTE = 240;
var DURACAO_MIN = 5;
var DURACAO_MAX = 720;
var TOKEN_HORAS = 24 * 30; // o celular fica conectado por 30 dias
var MAX_PEDIDOS_10MIN = 20;
var MAX_PEDIDOS_MESMO_NOME_1H = 4;
var TAM_MAX = { cliente: 80, servico: 80, periodo: 20, horario: 8, obs: 400, profissional: 20, data: 10 };

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (String(p.acao || '') === 'ocupados') {
    try {
      return json_(ocupados_());
    } catch (err) {
      return json_({ ok: false, erro: 'Não foi possível ler os horários.' });
    }
  }
  return json_({ ok: true, servico: 'agenda-jho-bia', versao: VERSAO });
}

function doPost(e) {
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
    return json_(tratar_(body || {}));
  } catch (err) {
    return json_({ ok: false, erro: 'Não foi possível processar o pedido.' });
  }
}

function tratar_(b) {
  var acao = String(b.acao || '').toLowerCase();
  if (acao === 'pedido') return criarPedidoPublico_(b);
  if (acao === 'entrar') return entrar_(b);

  var sess = validarSessao_(b.token);
  if (!sess) {
    return { ok: false, codigo: 'nao_autorizado', erro: 'Sessão expirada. Entre de novo, por favor.' };
  }
  if (acao === 'listar') return listar_(b);
  if (acao === 'salvar') return salvar_(b, sess);
  if (acao === 'apagar') return apagar_(b);
  if (acao === 'confirmar') return confirmar_(b, sess);
  if (acao === 'recusar') return recusar_(b, sess);
  if (acao === 'bloqueios') return listarBloqueios_(b);
  if (acao === 'bloquear') return bloquear_(b, sess);
  if (acao === 'desbloquear') return desbloquear_(b);
  return { ok: false, erro: 'Ação não reconhecida.' };
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- entrada ---------- */

function entrar_(b) {
  var nome = normalizarProf_(b.nome);
  if (!PROFISSIONAIS[nome]) {
    return { ok: false, erro: 'Escolha Jho ou Bia.' };
  }
  var senhaEsperada = PropertiesService.getScriptProperties().getProperty(PROPRIEDADE_SENHA[nome]);
  if (!senhaEsperada) {
    return { ok: false, erro: 'A senha de ' + nome + ' ainda não foi configurada. Veja o GUIA-AGENDA.txt.' };
  }
  if (String(b.senha || '') !== senhaEsperada) {
    Utilities.sleep(400);
    return { ok: false, erro: 'Senha incorreta. Tente de novo, por favor.' };
  }
  return { ok: true, token: emitirToken_(nome), nome: nome };
}

function segredo_() {
  var p = PropertiesService.getScriptProperties();
  var s = p.getProperty('SEGREDO');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    p.setProperty('SEGREDO', s);
  }
  return s;
}

function hmacHex_(texto) {
  var raw = Utilities.computeHmacSha256Signature(texto, segredo_());
  return raw.map(function (byte) {
    var v = (byte < 0 ? byte + 256 : byte).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function emitirToken_(nome) {
  var exp = Date.now() + TOKEN_HORAS * 60 * 60 * 1000;
  var payload = nome + '.' + exp;
  return payload + '.' + hmacHex_(payload);
}

function validarSessao_(token) {
  token = String(token || '');
  var i = token.lastIndexOf('.');
  if (i < 1) return null;
  var payload = token.substring(0, i);
  var sig = token.substring(i + 1);
  if (!sig || hmacHex_(payload) !== sig) return null;
  var partes = payload.split('.');
  var nome = partes[0];
  var exp = Number(partes[1]);
  if (!PROFISSIONAIS[nome] || !exp || Date.now() > exp) return null;
  return { nome: nome };
}

/* ---------- planilha ---------- */

function planilha_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Agenda');
  if (!sh) {
    sh = ss.insertSheet('Agenda');
    sh.appendRow(COLUNAS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLUNAS.length).setFontWeight('bold');
    sh.setColumnWidths(1, COLUNAS.length, 120);
    sh.setColumnWidth(5, 180);
    sh.setColumnWidth(6, 160);
    sh.setColumnWidth(9, 220);
    colunasOk_ = true;
  }
  garantirColunas_(sh);
  return sh;
}

var colunasOk_ = false;

// Planilhas criadas antes da v13 ganham a coluna "duracao" sozinhas.
function garantirColunas_(sh) {
  if (colunasOk_) return;
  var n = Math.max(sh.getLastColumn(), 1);
  var cab = sh.getRange(1, 1, 1, n).getDisplayValues()[0].map(function (c) { return String(c).trim(); });
  COLUNAS.forEach(function (c) {
    if (cab.indexOf(c) < 0) {
      var vazio = cab.indexOf('');
      var col = vazio >= 0 ? vazio + 1 : cab.length + 1;
      sh.getRange(1, col).setValue(c).setFontWeight('bold');
      if (vazio >= 0) cab[vazio] = c; else cab.push(c);
    }
  });
  colunasOk_ = true;
}

function cabecalho_(sh) {
  return sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getDisplayValues()[0].map(function (c) { return String(c).trim(); });
}

function linhas_() {
  var sh = planilha_();
  var vals = sh.getDataRange().getDisplayValues();
  if (!vals.length) return [];
  var cab = vals[0].map(function (c) { return String(c).trim(); });
  var idx = {};
  COLUNAS.forEach(function (c) { idx[c] = cab.indexOf(c); });
  var out = [];
  for (var i = 1; i < vals.length; i++) {
    var row = vals[i];
    if (!row[idx.id]) continue;
    var item = { _linha: i + 1 };
    COLUNAS.forEach(function (c) {
      item[c] = idx[c] >= 0 ? String(row[idx[c]] || '').trim() : '';
    });
    out.push(item);
  }
  return out;
}

function publico_(item) {
  return {
    id: item.id,
    data: item.data,
    horario: item.horario,
    periodo: item.periodo,
    cliente: item.cliente,
    servico: item.servico,
    profissional: item.profissional,
    status: item.status,
    obs: item.obs,
    duracao: item.duracao
  };
}

function agoraISO_() {
  return Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ss");
}

function novoId_() {
  return 'ag-' + Utilities.getUuid().replace(/-/g, '').substring(0, 16);
}

function gravarNovo_(dados) {
  var sh = planilha_();
  var agora = agoraISO_();
  var id = novoId_();
  var valor = {
    id: id,
    data: dados.data,
    horario: dados.horario || '',
    periodo: dados.periodo || '',
    cliente: dados.cliente,
    servico: dados.servico,
    profissional: dados.profissional,
    status: dados.status,
    obs: dados.obs || '',
    criado: agora,
    atualizado: agora,
    duracao: dados.duracao || ''
  };
  // Escreve pelo nome da coluna (a ordem das colunas na planilha não importa).
  var linha = cabecalho_(sh).map(function (c) { return valor[c] !== undefined ? valor[c] : ''; });
  sh.appendRow(linha);
  dados.id = id;
  return dados;
}

function atualizarLinha_(item, campos) {
  var sh = planilha_();
  var cab = cabecalho_(sh);
  campos.atualizado = agoraISO_();
  // Uma leitura e uma escrita da linha inteira (não uma por célula).
  var row = sh.getRange(item._linha, 1, 1, cab.length).getValues()[0];
  Object.keys(campos).forEach(function (c) {
    var i = cab.indexOf(c);
    if (i >= 0) row[i] = campos[c];
  });
  sh.getRange(item._linha, 1, 1, cab.length).setValues([row]);
}

function invalidarOcupados_() {
  try { CacheService.getScriptCache().remove(CACHE_OCUP_CHAVE); } catch (e) {}
}

/* ---------- validação ---------- */

function cortar_(v, max) {
  return String(v || '').replace(/\s+/g, ' ').trim().substring(0, max);
}

function normalizarProf_(v) {
  var s = String(v || '').replace(/\s+/g, ' ').trim();
  if (/^(jho|jonathan)$/i.test(s)) return 'Jho';
  if (/^bia$/i.test(s)) return 'Bia';
  return s;
}

function validarData_(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Informe o dia no formato AAAA-MM-DD.';
  var p = v.split('-');
  var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  if (isNaN(d.getTime()) || d.getFullYear() !== Number(p[0]) || d.getMonth() + 1 !== Number(p[1]) || d.getDate() !== Number(p[2])) {
    return 'Dia inválido.';
  }
  return '';
}

function validarHorario_(v) {
  if (!v) return '';
  if (!/^\d{2}:\d{2}$/.test(v)) return 'Horário inválido. Use HH:MM.';
  var h = Number(v.slice(0, 2)), m = Number(v.slice(3));
  if (h > 23 || m > 59) return 'Horário inválido.';
  return '';
}

function camposComuns_(b) {
  var dados = {
    cliente: cortar_(b.cliente || b.nome, TAM_MAX.cliente),
    servico: cortar_(b.servico, TAM_MAX.servico),
    profissional: normalizarProf_(b.profissional),
    data: cortar_(b.data, TAM_MAX.data),
    horario: cortar_(b.horario || b.hora, TAM_MAX.horario),
    periodo: cortar_(b.periodo, TAM_MAX.periodo),
    obs: cortar_(b.obs, TAM_MAX.obs)
  };
  var dur = validarDuracao_(b.duracao);
  if (dur.erro) return { erro: dur.erro };
  dados.duracao = dur.valor;
  if (dados.cliente.length < 2) return { erro: 'Informe o nome do cliente.' };
  if (dados.servico.length < 2) return { erro: 'Informe o serviço.' };
  if (!PROFISSIONAIS[dados.profissional]) return { erro: 'Escolha Jho ou Bia.' };
  var ed = validarData_(dados.data);
  if (ed) return { erro: ed };
  var eh = validarHorario_(dados.horario);
  if (eh) return { erro: eh };
  if (dados.periodo && !/^(Manhã|Tarde|Noite)$/.test(dados.periodo)) {
    dados.periodo = cortar_(dados.periodo, TAM_MAX.periodo);
  }
  return { dados: dados };
}

/* ---------- ações ---------- */

function limitePedido_(nome) {
  var cache = CacheService.getScriptCache();
  var g = Number(cache.get('rl_global') || '0') + 1;
  if (g > MAX_PEDIDOS_10MIN) {
    return 'Muitos pedidos ao mesmo tempo. Tente de novo em alguns minutos.';
  }
  cache.put('rl_global', String(g), 600);
  var chave = 'rl_' + nome.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 40);
  var n = Number(cache.get(chave) || '0') + 1;
  if (n > MAX_PEDIDOS_MESMO_NOME_1H) {
    return 'Já recebemos pedidos recentes com este nome. Fale direto no WhatsApp, por favor.';
  }
  cache.put(chave, String(n), 3600);
  return '';
}

function criarPedidoPublico_(b) {
  var v = camposComuns_(b);
  if (v.erro) return { ok: false, erro: v.erro };
  if (!v.dados.periodo && !v.dados.horario) {
    return { ok: false, erro: 'Informe um período ou um horário.' };
  }
  var lim = limitePedido_(v.dados.cliente);
  if (lim) return { ok: false, erro: lim };

  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    v.dados.status = 'aguardando';
    v.dados.duracao = ''; // quem define a duração é o Jho/a Bia ao confirmar
    var item = gravarNovo_(v.dados);
    return { ok: true, id: item.id, status: 'aguardando' };
  } finally {
    lock.releaseLock();
  }
}

function listar_(b) {
  var de = String(b.de || '');
  var ate = String(b.ate || '');
  var incluirRecusados = !!b.incluirRecusados;
  var itens = linhas_().filter(function (it) {
    if (!incluirRecusados && it.status === 'recusado') return false;
    if (de && it.data < de) return false;
    if (ate && it.data > ate) return false;
    return true;
  });
  itens.sort(function (a, b) {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    var ha = a.horario || '99:99';
    var hb = b.horario || '99:99';
    if (ha !== hb) return ha < hb ? -1 : 1;
    return 0;
  });
  return { ok: true, versao: VERSAO, itens: itens.map(publico_) };
}

function achar_(id) {
  id = String(id || '');
  if (!id) return null;
  var todos = linhas_();
  for (var i = 0; i < todos.length; i++) {
    if (todos[i].id === id) return todos[i];
  }
  return null;
}

function salvar_(b, sess) {
  var v = camposComuns_(b);
  if (v.erro) return { ok: false, erro: v.erro };
  var status = String(b.status || 'confirmado');
  if (!STATUS_OK[status]) return { ok: false, erro: 'Status inválido.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    if (b.id) {
      var item = achar_(b.id);
      if (!item) return { ok: false, erro: 'Agendamento não encontrado.' };
      invalidarOcupados_();
      atualizarLinha_(item, {
        data: v.dados.data,
        horario: v.dados.horario,
        periodo: v.dados.periodo,
        cliente: v.dados.cliente,
        servico: v.dados.servico,
        profissional: v.dados.profissional,
        status: status,
        obs: v.dados.obs,
        duracao: v.dados.duracao
      });
      item = achar_(b.id);
      return { ok: true, item: publico_(item) };
    }
    v.dados.status = status;
    var novo = gravarNovo_(v.dados);
    invalidarOcupados_();
    return { ok: true, item: publico_(novo) };
  } finally {
    lock.releaseLock();
  }
}

function apagar_(b) {
  var item = achar_(b.id);
  if (!item) return { ok: false, erro: 'Agendamento não encontrado.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    planilha_().deleteRow(item._linha);
    invalidarOcupados_();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function confirmar_(b, sess) {
  var item = achar_(b.id);
  if (!item) return { ok: false, erro: 'Agendamento não encontrado.' };
  var campos = { status: 'confirmado' };
  if (b.data) {
    var ed = validarData_(cortar_(b.data, TAM_MAX.data));
    if (ed) return { ok: false, erro: ed };
    campos.data = cortar_(b.data, TAM_MAX.data);
  }
  if (b.horario !== undefined && b.horario !== null) {
    var h = cortar_(b.horario, TAM_MAX.horario);
    var eh = validarHorario_(h);
    if (eh) return { ok: false, erro: eh };
    campos.horario = h;
  }
  if (b.periodo !== undefined && b.periodo !== null) {
    campos.periodo = cortar_(b.periodo, TAM_MAX.periodo);
  }
  if (b.duracao !== undefined && b.duracao !== null) {
    var dur = validarDuracao_(b.duracao);
    if (dur.erro) return { ok: false, erro: dur.erro };
    campos.duracao = dur.valor;
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    atualizarLinha_(item, campos);
    invalidarOcupados_();
    return { ok: true, item: publico_(achar_(b.id)) };
  } finally {
    lock.releaseLock();
  }
}

function recusar_(b, sess) {
  var item = achar_(b.id);
  if (!item) return { ok: false, erro: 'Agendamento não encontrado.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    atualizarLinha_(item, { status: 'recusado' });
    invalidarOcupados_();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- datas e horas (v13) ---------- */

function pad2_(n) { return (n < 10 ? '0' : '') + n; }

function hoje_() {
  return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
}

// Aceita 2026-12-10 ou 10/12/2026 e devolve AAAA-MM-DD ('' se não entender).
function normData_(v) {
  var s = String(v || '').trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return m[3] + '-' + pad2_(Number(m[2])) + '-' + pad2_(Number(m[1]));
  return '';
}

// Aceita 9:30, 09:30 ou 09:30:00 e devolve HH:MM ('' se não entender).
function normHora_(v) {
  var m = /^(\d{1,2}):(\d{2})/.exec(String(v || '').trim());
  if (!m) return '';
  var h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return '';
  return pad2_(h) + ':' + pad2_(mi);
}

function toMin_(hhmm) {
  var p = hhmm.split(':');
  return Number(p[0]) * 60 + Number(p[1]);
}

function fmtMin_(m) {
  if (m >= 1440) return '24:00';
  return pad2_(Math.floor(m / 60)) + ':' + pad2_(m % 60);
}

function addDias_(iso, n) {
  var p = iso.split('-');
  var d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + n));
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

function diasEntre_(a, b) {
  var pa = a.split('-'), pb = b.split('-');
  return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
}

// '' (sem duração) ou um número de minutos (5 a 720, de 5 em 5).
function validarDuracao_(v) {
  if (v === undefined || v === null || String(v).trim() === '') return { valor: '' };
  var n = Math.round(Number(String(v).replace(',', '.')));
  if (isNaN(n) || n < DURACAO_MIN || n > DURACAO_MAX) {
    return { erro: 'Duração inválida. Use de 5 minutos até 12 horas.' };
  }
  return { valor: Math.round(n / 5) * 5 };
}

// Duração sugerida quando ninguém definiu (mesma regra do site).
function duracaoPadrao_(servico, obs) {
  servico = String(servico || '');
  obs = String(obs || '');
  if (/piercing/i.test(servico)) {
    var m = /\((\d)(\+| ou mais)?\s*furo/i.exec(servico);
    var n = m ? Number(m[1]) : 1;
    return 30 + (n - 1) * 15;
  }
  var t = /Tamanho:\s*([^.]+)\./i.exec(obs);
  var tam = t ? t[1].toLowerCase() : '';
  if (/at[eé] 5/.test(tam)) return 60;
  if (/^5/.test(tam)) return 120;
  if (/^10/.test(tam)) return 180;
  if (/^15/.test(tam)) return 240;
  if (/maior/.test(tam)) return 300;
  return 120;
}

/* ---------- bloqueios (v13) ---------- */

function planilhaBloq_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(ABA_BLOQUEIOS);
  if (!sh) {
    sh = ss.insertSheet(ABA_BLOQUEIOS);
    sh.appendRow(COLUNAS_BLOQ);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLUNAS_BLOQ.length).setFontWeight('bold');
    sh.setColumnWidths(1, COLUNAS_BLOQ.length, 120);
    sh.setColumnWidth(7, 220);
  }
  return sh;
}

function linhasBloq_() {
  var sh = planilhaBloq_();
  var vals = sh.getDataRange().getDisplayValues();
  if (!vals.length) return [];
  var cab = vals[0].map(function (c) { return String(c).trim(); });
  var idx = {};
  COLUNAS_BLOQ.forEach(function (c) { idx[c] = cab.indexOf(c); });
  var out = [];
  for (var i = 1; i < vals.length; i++) {
    var row = vals[i];
    if (idx.id < 0 || !row[idx.id]) continue;
    var it = { _linha: i + 1 };
    COLUNAS_BLOQ.forEach(function (c) { it[c] = idx[c] >= 0 ? String(row[idx[c]] || '').trim() : ''; });
    it.data = normData_(it.data);
    it.ate = normData_(it.ate);
    it.inicio = normHora_(it.inicio);
    it.fim = it.fim === '24:00' ? '24:00' : normHora_(it.fim);
    if (!it.data) continue;
    out.push(it);
  }
  return out;
}

function publicoBloq_(it) {
  return {
    id: it.id,
    data: it.data,
    ate: it.ate,
    inicio: it.inicio,
    fim: it.fim,
    profissional: it.profissional,
    motivo: it.motivo,
    por: it.por
  };
}

function listarBloqueios_(b) {
  var hoje = hoje_();
  var itens = linhasBloq_().filter(function (it) {
    return (it.ate || it.data) >= hoje;
  });
  itens.sort(function (a, c) {
    if (a.data !== c.data) return a.data < c.data ? -1 : 1;
    var ha = a.inicio || '00:00', hc = c.inicio || '00:00';
    return ha < hc ? -1 : ha > hc ? 1 : 0;
  });
  return { ok: true, versao: VERSAO, itens: itens.map(publicoBloq_) };
}

function bloquear_(b, sess) {
  var data = normData_(cortar_(b.data, TAM_MAX.data));
  if (!data || validarData_(data)) return { ok: false, erro: 'Escolha o dia do bloqueio.' };
  if (data < hoje_()) return { ok: false, erro: 'Escolha um dia a partir de hoje.' };

  var prof = cortar_(b.profissional || sess.nome, 20);
  if (/^(todos|todas|estudio|estúdio)$/i.test(prof)) prof = 'Todos';
  else prof = normalizarProf_(prof);
  if (prof !== 'Todos' && !PROFISSIONAIS[prof]) return { ok: false, erro: 'Escolha Jho, Bia ou Todos.' };

  var ate = '', inicio = '', fim = '';
  var ini = normHora_(b.inicio);
  if (String(b.inicio || '').trim() && !ini) return { ok: false, erro: 'Horário inválido.' };
  if (ini) {
    var fimMin;
    if (b.duracao !== undefined && b.duracao !== null && String(b.duracao).trim() !== '') {
      var dur = validarDuracao_(b.duracao);
      if (dur.erro) return { ok: false, erro: dur.erro };
      fimMin = Math.min(1440, toMin_(ini) + dur.valor);
    } else {
      var f = normHora_(b.fim);
      if (!f) return { ok: false, erro: 'Informe até que horas (ou a duração).' };
      fimMin = toMin_(f);
    }
    if (fimMin <= toMin_(ini)) return { ok: false, erro: 'O horário final precisa ser depois do inicial.' };
    inicio = ini;
    fim = fmtMin_(fimMin);
  } else {
    ate = normData_(cortar_(b.ate, TAM_MAX.data));
    if (String(b.ate || '').trim() && !ate) return { ok: false, erro: 'Dia final inválido.' };
    if (ate) {
      if (ate < data) return { ok: false, erro: 'O último dia precisa ser depois do primeiro.' };
      if (diasEntre_(data, ate) > MAX_DIAS_BLOQUEIO) return { ok: false, erro: 'Bloqueie no máximo ' + MAX_DIAS_BLOQUEIO + ' dias de uma vez.' };
      if (ate === data) ate = '';
    }
  }
  var motivo = cortar_(b.motivo, 60);

  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    var sh = planilhaBloq_();
    if (linhasBloq_().length >= MAX_BLOQUEIOS) {
      return { ok: false, erro: 'Muitos bloqueios guardados. Remova os antigos primeiro.' };
    }
    var id = 'bl-' + Utilities.getUuid().replace(/-/g, '').substring(0, 14);
    var cab = cabecalho_bloq_(sh);
    var valor = { id: id, data: data, ate: ate, inicio: inicio, fim: fim, profissional: prof, motivo: motivo, criado: agoraISO_(), por: sess.nome };
    var linha = cab.map(function (c) { return valor[c] !== undefined ? valor[c] : ''; });
    var r = sh.getLastRow() + 1;
    // Guarda datas e horas como TEXTO (a planilha não converte nada).
    sh.getRange(r, 1, 1, linha.length).setNumberFormat('@').setValues([linha]);
    invalidarOcupados_();
    return { ok: true, item: publicoBloq_(valor) };
  } finally {
    lock.releaseLock();
  }
}

function cabecalho_bloq_(sh) {
  return sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getDisplayValues()[0].map(function (c) { return String(c).trim(); });
}

function desbloquear_(b) {
  var id = String(b.id || '');
  if (!id) return { ok: false, erro: 'Bloqueio não encontrado.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    var todos = linhasBloq_();
    for (var i = 0; i < todos.length; i++) {
      if (todos[i].id === id) {
        planilhaBloq_().deleteRow(todos[i]._linha);
        invalidarOcupados_();
        return { ok: true };
      }
    }
    return { ok: false, erro: 'Bloqueio não encontrado.' };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- o que está ocupado (público, sem nomes) ---------- */

function ocupados_() {
  var cache = CacheService.getScriptCache();
  try {
    var hit = cache.get(CACHE_OCUP_CHAVE);
    if (hit) return JSON.parse(hit);
  } catch (e) {}
  var out = calcularOcupados_();
  try { cache.put(CACHE_OCUP_CHAVE, JSON.stringify(out), CACHE_OCUP_SEG); } catch (e) {}
  return out;
}

function calcularOcupados_() {
  var hoje = hoje_();
  var limite = addDias_(hoje, DIAS_A_FRENTE);
  var out = { Jho: { dias: [], faixas: {} }, Bia: { dias: [], faixas: {} } };

  function dia(prof, d) {
    if (out[prof].dias.indexOf(d) < 0) out[prof].dias.push(d);
  }
  function faixa(prof, d, ini, fim) {
    if (!out[prof].faixas[d]) out[prof].faixas[d] = [];
    out[prof].faixas[d].push([fmtMin_(ini), fmtMin_(fim)]);
  }

  linhasBloq_().forEach(function (bl) {
    var profs = bl.profissional === 'Todos' ? ['Jho', 'Bia'] : (out[bl.profissional] ? [bl.profissional] : []);
    var ultimo = bl.ate || bl.data;
    if (ultimo < hoje || bl.data > limite) return;
    if (bl.inicio) {
      var fimMin = bl.fim ? (bl.fim === '24:00' ? 1440 : toMin_(bl.fim)) : 1440;
      profs.forEach(function (p) { faixa(p, bl.data, toMin_(bl.inicio), fimMin); });
    } else {
      var d = bl.data < hoje ? hoje : bl.data;
      var n = 0;
      while (d <= ultimo && d <= limite && n < 400) {
        profs.forEach(function (p) { dia(p, d); });
        d = addDias_(d, 1);
        n++;
      }
    }
  });

  linhas_().forEach(function (it) {
    if (it.status !== 'confirmado' || !out[it.profissional]) return;
    var d = normData_(it.data);
    var h = normHora_(it.horario);
    if (!d || !h || d < hoje || d > limite) return;
    var dur = Number(it.duracao) || duracaoPadrao_(it.servico, it.obs);
    var ini = toMin_(h);
    faixa(it.profissional, d, ini, Math.min(1440, ini + dur));
  });

  out.Jho.dias.sort();
  out.Bia.dias.sort();
  return { ok: true, versao: VERSAO, hoje: hoje, ocupado: out };
}
