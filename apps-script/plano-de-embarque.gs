/**
 * Plano de Embarque: recebe o POST do formulário do site (plano-de-embarque.html),
 * grava na planilha e manda as respostas organizadas por e-mail.
 * E-mail de destino: propriedade do script EMAIL_AVISO; sem ela, vai para a conta dona do script.
 */

var ABA = "Respostas";
var COLUNAS = ["data_hora", "status", "id", "servico", "nome", "email", "whatsapp", "cidade", "nascimento",
  "departamento", "posicoes", "ingles", "passaporte", "stcw", "visto", "tatuagem", "experiencias", "respostas_json"];

var SECOES = [
  ["Contato", [["Nome", "nome"], ["E-mail", "email"], ["WhatsApp", "whatsapp"], ["Serviço", "servico"], ["Cidade", "cidade"], ["Nascimento", "nascimento"]]],
  ["Objetivo", [["Departamento", "departamento"], ["Cargos de interesse", "posicoes"], ["O que quer resolver na consultoria", "resolver"], ["O que motiva", "motivador"], ["Maior barreira", "desafio"], ["Por que contratou", "porque_contratou"]]],
  ["Experiências", "EXP"],
  ["Formação e habilidades", [["Pausas acima de 6 meses", "pausas"], ["Formação", "formacao"], ["Certificações", "certificacoes"], ["Habilidades", "habilidades"], ["Voluntário", "voluntario"]]],
  ["Idiomas", [["Inglês", "ingles"], ["Prova do inglês", "ingles_prova"], ["Outros idiomas", "outros_idiomas"]]],
  ["Documentos", [["Passaporte", "passaporte"], ["Validade do passaporte", "passaporte_validade"], ["STCW", "stcw"], ["Validade do STCW", "stcw_validade"], ["Visto C1/D", "visto"], ["Tatuagem", "tatuagem"]]],
  ["Consultoria Entrevista", [["Situação", "tem_data"], ["Data da entrevista", "data_entrevista"], ["Companhia ou agência", "empresa_entrevista"], ["Simulações contratadas", "plano_simulacoes"], ["Roteiro de respostas", "plano_roteiro"], ["Quando pode simular", "disponibilidade"], ["O que mais preocupa", "medo_entrevista"], ["Já fez entrevista de navio", "ja_fez"], ["Como foi", "como_foi"]], "tem_data"],
  ["Currículo Vencedor", [["O que está no plano", "plano_treino"], ["Entrega", "plano_entrega"], ["Simulações contratadas", "plano_simulacoes"], ["Roteiro de respostas", "plano_roteiro"], ["Quando pode simular", "disponibilidade"], ["O que mais preocupa", "medo_entrevista"], ["Vaga ou data que não quer perder", "prazo_vaga"], ["Currículo atual", "cv_atual"], ["Já enviou currículo para navio", "ja_aplicou"], ["Para onde enviou", "onde_aplicou"], ["Observações", "observacoes"]], "plano_treino"],
  ["Entrevista", [["Por que navio", "porque_navio"], ["O que sabe da vida a bordo", "o_que_sabe"], ["Pontos fortes e fraqueza", "fortes_fraqueza"], ["Sob pressão", "pressao"], ["Cliente ou momento difícil", "cliente_dificil"], ["Daqui a 5 anos", "cinco_anos"], ["Salário esperado (US$ por mês)", "salario"]]]
];
var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function doGet(e) {
  var id = e && e.parameter && e.parameter.painel;
  if (id && e.parameter.doc) return painelDoc_(String(id), String(e.parameter.doc), String(e.parameter.pdf || "") === "1");
  if (id) return painelLer_(String(id));
  return ContentService.createTextOutput("Plano de Embarque no ar.");
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var c = JSON.parse(e.postData.contents);
    if (c.site) return resposta_({ ok: true }); // campo isca preenchido: robô
    if (c.tipo === "painel") return painelSalvar_(c);
    var d = c.dados || {};
    if (!c.id || !d.nome || !d.email) return resposta_({ ok: false, erro: "dados incompletos" });
    var aba = aba_();
    var linha = montarLinha_(c, d);
    var numero = acharLinha_(aba, c.id);
    if (numero) {
      var statusAtual = aba.getRange(numero, 2).getValue();
      if (statusAtual === "enviado" && c.tipo !== "final") return resposta_({ ok: true, ignorado: true });
      aba.getRange(numero, 1, 1, COLUNAS.length).setValues([linha]);
    } else {
      aba.appendRow(linha);
    }
    if (c.tipo === "final") enviarEmail_(d);
    return resposta_({ ok: true });
  } catch (err) {
    console.error(err);
    return resposta_({ ok: false, erro: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function montarLinha_(c, d) {
  var v = {
    data_hora: Utilities.formatDate(new Date(), "America/Sao_Paulo", "yyyy-MM-dd HH:mm:ss"),
    status: c.tipo === "final" ? "enviado" : "começou",
    id: c.id, experiencias: (d.experiencias || []).map(expTexto_).join("\n\n"),
    respostas_json: JSON.stringify(d)
  };
  return COLUNAS.map(function (k) { return limpar_(k in v ? v[k] : d[k]); });
}

function limpar_(x) {
  if (x == null) return "";
  if (Array.isArray(x)) x = x.join(", ");
  x = String(x).slice(0, 45000);
  return /^[=+\-@]/.test(x) ? "'" + x : x; // evita fórmula na planilha
}

function periodo_(x) {
  var ini = x.mes_ini ? MESES[Number(x.mes_ini) - 1] + "/" + x.ano_ini : "?";
  var fim = x.atual ? "atual" : (x.mes_fim ? MESES[Number(x.mes_fim) - 1] + "/" + x.ano_fim : "?");
  return ini + " até " + fim;
}

function expTexto_(x) {
  return [x.cargo + " | " + x.empresa + (x.local ? " | " + x.local : ""), periodo_(x) + " (" + x.tipo + ")",
    "Dia a dia: " + x.tarefas, x.marcante ? "Situação marcante: " + x.marcante : ""].filter(String).join("\n");
}

function esc_(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
}

function valor_(d, k) {
  var v = d[k];
  if (Array.isArray(v)) v = v.join(", ");
  return v && String(v).trim() ? v : "";
}

function htmlEmail_(d) {
  var navy = "#1D3557", gold = "#E8AB00";
  var h = '<div style="font-family:Arial,sans-serif;max-width:680px;color:#2E2E2E">';
  h += '<div style="background:' + navy + ';color:#fff;padding:20px 24px;border-radius:10px 10px 0 0">' +
    '<div style="color:' + gold + ';font-size:12px;font-weight:bold;letter-spacing:2px">PLANO DE EMBARQUE</div>' +
    '<div style="font-size:22px;font-weight:bold;margin-top:4px">' + esc_(d.nome) + '</div>' +
    '<div style="font-size:14px;color:#C9D2DE;margin-top:4px">' + esc_(d.servico) + ' | ' + esc_(d.departamento) + ' | Inglês: ' + esc_(d.ingles) + '</div></div>';
  h += '<div style="border:1px solid #E4E1D8;border-top:none;padding:8px 24px 20px;border-radius:0 0 10px 10px">';
  SECOES.forEach(function (s) {
    if (s[2] && !valor_(d, s[2])) return; // seção de outro formulário
    h += '<h3 style="color:' + navy + ';border-bottom:2px solid ' + gold + ';padding-bottom:4px;margin:22px 0 10px;font-size:16px">' + s[0] + '</h3>';
    if (s[1] === "EXP") {
      if (d.sem_experiencia) { h += '<p>Ainda não tem experiência de trabalho.</p>'; return; }
      (d.experiencias || []).forEach(function (x, i) {
        h += '<div style="background:#FAF6EE;border-left:4px solid ' + gold + ';padding:10px 14px;margin-bottom:10px;border-radius:4px">' +
          '<b>' + (i + 1) + '. ' + esc_(x.cargo) + '</b> | ' + esc_(x.empresa) + (x.local ? ' | ' + esc_(x.local) : '') +
          '<div style="color:#6B7C8D;font-size:13px;margin:2px 0 6px">' + esc_(periodo_(x)) + ' (' + esc_(x.tipo) + ')</div>' +
          '<div><b>Dia a dia:</b> ' + esc_(x.tarefas) + '</div>' +
          (x.marcante ? '<div style="margin-top:6px"><b>Situação marcante:</b> ' + esc_(x.marcante) + '</div>' : '') + '</div>';
      });
      return;
    }
    s[1].forEach(function (par) {
      var v = valor_(d, par[1]);
      h += '<p style="margin:0 0 10px"><b style="color:' + navy + '">' + par[0] + ':</b> ' + (v ? esc_(v) : '<span style="color:#7A8696">em branco</span>') + '</p>';
    });
  });
  h += '<p style="color:#7A8696;font-size:12px;margin-top:24px">Responda este e-mail para falar direto com ' + esc_(d.nome) + '. As respostas também estão na planilha.</p></div></div>';
  return h;
}

function textoEmail_(d) {
  var t = "PLANO DE EMBARQUE: " + d.nome + "\n";
  SECOES.forEach(function (s) {
    if (s[2] && !valor_(d, s[2])) return;
    t += "\n== " + s[0] + " ==\n";
    if (s[1] === "EXP") { t += d.sem_experiencia ? "Sem experiência\n" : (d.experiencias || []).map(expTexto_).join("\n\n") + "\n"; return; }
    s[1].forEach(function (par) { t += par[0] + ": " + (valor_(d, par[1]) || "em branco") + "\n"; });
  });
  return t;
}

function enviarEmail_(d) {
  var para = PropertiesService.getScriptProperties().getProperty("EMAIL_AVISO") || Session.getEffectiveUser().getEmail();
  var opcoes = { to: para, name: "Plano de Embarque", subject: "Plano de Embarque: " + d.nome + " (" + (d.servico || "") + ")",
    htmlBody: htmlEmail_(d), body: textoEmail_(d) };
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(d.email || "").trim())) opcoes.replyTo = String(d.email).trim();
  MailApp.sendEmail(opcoes);
}

function aba_() {
  var pl = SpreadsheetApp.getActiveSpreadsheet();
  var aba = pl.getSheetByName(ABA);
  if (!aba) {
    aba = pl.insertSheet(ABA);
    aba.appendRow(COLUNAS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, COLUNAS.length).setFontWeight("bold");
  }
  return aba;
}

function acharLinha_(aba, id) {
  var ultima = aba.getLastRow();
  if (ultima < 2) return 0;
  var achou = aba.getRange(2, 3, ultima - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return achou ? achou.getRow() : 0;
}

function resposta_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Painel do aluno (meu-embarque.html) ----------
 * Aba "Painel": uma linha por aluno. O aluno grava o progresso; a coluna "carimbos" é sua:
 * escreva ali os carimbos entregues (ex.: 1,2) e eles aparecem no painel dele. */
var ABA_PAINEL = "Painel";
var COL_PAINEL = ["id", "nome", "plano", "email", "whatsapp", "inicio", "fim", "situacao", "meta_embarque", "cargo", "proximo_passo",
  "itens_feitos", "nivel_ingles", "ingles", "carimbos", "candidaturas", "detalhe_candidaturas", "documentos", "anotacoes", "link", "contrato", "plano_embarque", "sua_entrevista",
  "termos", "atualizado", "criado",
  "avisos", "dados_json"];
// Colunas que o Augusto edita ou que guardam data: voltam para a planilha do jeito que estão.
var CRUAS_PAINEL = ["carimbos", "contrato", "plano_embarque", "sua_entrevista", "inicio", "fim", "criado", "avisos"];
var LINK_PAINEL = "https://decasapromundo.com/meu-embarque?a=";
var DOCS_PAINEL = [["passaporte", "Passaporte"], ["stcw", "STCW"], ["visto", "Visto C1/D"], ["medico", "Exame médico"],
  ["vacinas", "Vacinas"], ["antecedentes", "Antecedentes"]];
var CARIMBOS_PAINEL = ["Plano de Embarque pronto", "Primeira aplicação", "Entrevista marcada", "Aprovação na entrevista",
  "Embarque marcado", "A bordo"];
var DIAS_PARA_EXPIRAR = 1825; // cinco anos, como está nos termos de uso // depois do fim da consultoria, os dados do aluno são apagados

function abaPainel_() {
  var pl = SpreadsheetApp.getActiveSpreadsheet();
  var aba = pl.getSheetByName(ABA_PAINEL);
  if (!aba) {
    aba = pl.insertSheet(ABA_PAINEL);
    aba.appendRow(COL_PAINEL);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, COL_PAINEL.length).setFontWeight("bold");
    return aba;
  }
  // Se as colunas mudaram de uma versão para outra, reorganiza as linhas que já existem pelo nome da coluna.
  var larg = aba.getLastColumn(), alt = aba.getLastRow();
  var cab = aba.getRange(1, 1, 1, larg).getValues()[0];
  if (cab.join("|") !== COL_PAINEL.join("|")) {
    var todas = aba.getRange(1, 1, alt, larg).getValues();
    var novas = todas.map(function (l, i) {
      if (i === 0) return COL_PAINEL;
      return COL_PAINEL.map(function (k) {
        if (k === "link") return LINK_PAINEL + l[0];
        var j = cab.indexOf(k); return j > -1 ? l[j] : "";
      });
    });
    aba.clearContents();
    aba.getRange(1, 1, novas.length, COL_PAINEL.length).setValues(novas);
    aba.getRange(1, 1, 1, COL_PAINEL.length).setFontWeight("bold");
  }
  return aba;
}

function linhaPainel_(aba, id) {
  var ultima = aba.getLastRow();
  if (ultima < 2) return 0;
  var achou = aba.getRange(2, 1, ultima - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return achou ? achou.getRow() : 0;
}

function idPainelValido_(id) { return /^[a-z0-9-]{10,40}$/.test(String(id || "")); }
function emailValido_(x) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x || "").trim()); }
function agora_() { return Utilities.formatDate(new Date(), "America/Sao_Paulo", "yyyy-MM-dd HH:mm:ss"); }
function hoje_() { return agora_().slice(0, 10); }

/* Datas. Por dentro tudo é "aaaa-mm-dd"; a célula da planilha pode vir como data ou como texto. */
function iso_(v) {
  if (Object.prototype.toString.call(v) === "[object Date]") {
    return Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), "yyyy-MM-dd");
  }
  var s = String(v || "").trim(), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[1] + "-" + m[2] + "-" + m[3];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  return m ? m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2) : "";
}
function dataBR_(iso) {
  var p = String(iso || "").split("-");
  return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : "";
}
function somar_(iso, dias, meses) {
  var p = iso.split("-");
  return new Date(Date.UTC(+p[0], +p[1] - 1 + (meses || 0), +p[2] + (dias || 0))).toISOString().slice(0, 10);
}
function diasEntre_(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
/* Duração de cada plano: Sprint 30 dias, Premium 90 dias, VIP 12 meses. */
function fim_(inicio, plano) {
  if (!inicio) return "";
  if (/VIP/i.test(plano)) return somar_(inicio, 0, 12);
  if (/Sprint/i.test(plano)) return somar_(inicio, 30);
  return somar_(inicio, 90);
}
function avisos_(v) { try { return JSON.parse(v || "{}") || {}; } catch (x) { return {}; } }

function painelLer_(id) {
  if (!idPainelValido_(id)) return resposta_({ ok: false, erro: "id" });
  var aba = abaPainel_();
  var n = linhaPainel_(aba, id);
  if (!n) return resposta_({ ok: true, existe: false });
  var l = aba.getRange(n, 1, 1, COL_PAINEL.length).getValues()[0];
  var c = function (k) { return l[COL_PAINEL.indexOf(k)]; };
  if (c("situacao") === "expirado") return resposta_({ ok: true, existe: true, expirado: true });
  var dados = {};
  try { dados = JSON.parse(c("dados_json") || "{}"); } catch (x) {}
  var inicio = iso_(c("inicio")) || iso_(c("criado"));
  return resposta_({ ok: true, existe: true, dados: dados, carimbos: String(c("carimbos") || ""), contrato: String(c("contrato") || ""),
    plano_embarque: String(c("plano_embarque") || ""), sua_entrevista: String(c("sua_entrevista") || ""),
    inicio: inicio, fim: fim_(inicio, String(c("plano") || dados.plano || "")) });
}

/* ---------- Plano de Embarque e Sua Entrevista dentro do painel ----------
 * O link do Google Doc continua sendo colado na planilha (colunas plano_embarque e sua_entrevista).
 * O painel pede o conteúdo por aqui e mostra em formato de celular; o aluno não precisa abrir o Google Docs.
 * ?painel=ID&doc=plano|entrevista        devolve o documento em blocos
 * ?painel=ID&doc=plano|entrevista&pdf=1  devolve o PDF do mesmo documento
 * Precisa da permissão de ler documentos (o Google pede na primeira execução de testarDoc). */
function idDoc_(link) {
  var m = /docs\.google\.com\/document\/d\/([A-Za-z0-9_-]{20,})/.exec(String(link || ""));
  return m ? m[1] : "";
}

function painelDoc_(id, qual, pdf) {
  if (!idPainelValido_(id)) return resposta_({ ok: false, erro: "id" });
  var aba = abaPainel_();
  var n = linhaPainel_(aba, id);
  if (!n) return resposta_({ ok: false, erro: "id" });
  var l = aba.getRange(n, 1, 1, COL_PAINEL.length).getValues()[0];
  if (l[COL_PAINEL.indexOf("situacao")] === "expirado") return resposta_({ ok: false, erro: "expirado" });
  var docId = idDoc_(l[COL_PAINEL.indexOf(qual === "entrevista" ? "sua_entrevista" : "plano_embarque")]);
  if (!docId) return resposta_({ ok: false, erro: "sem_doc" });
  try {
    if (pdf) {
      var d = DocumentApp.openById(docId);
      return resposta_({ ok: true, nome: d.getName().replace(/[\\\/:*?"<>|]+/g, " ") + ".pdf",
        b64: Utilities.base64Encode(d.getAs("application/pdf").getBytes()) });
    }
    var cache = CacheService.getScriptCache(), chave = "doc3-" + docId, guardado = cache.get(chave);
    if (guardado) return ContentService.createTextOutput(guardado).setMimeType(ContentService.MimeType.JSON);
    var doc = DocumentApp.openById(docId);
    var saida = JSON.stringify({ ok: true, titulo: doc.getName(), secoes: secoesDoc_(blocosDoc_(doc.getBody())) });
    if (saida.length < 95000) cache.put(chave, saida, 300); // 5 minutos: uma correção no Doc aparece no painel em seguida
    return ContentService.createTextOutput(saida).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    console.error(err);
    return resposta_({ ok: false, erro: "leitura" });
  }
}

/* Um parágrafo vira { x: texto, r: [[trecho, negrito, link]], tam: tamanho da fonte, tudoNegrito } */
function trechosDoc_(p) {
  var texto = p.getText();
  if (!String(texto).replace(/\s/g, "")) return null;
  var t = p.editAsText(), cortes = t.getTextAttributeIndices(), r = [], tudo = true, tam = null;
  if (!cortes.length || cortes[0] !== 0) cortes.unshift(0);
  cortes.forEach(function (ini, i) {
    var fim = i + 1 < cortes.length ? cortes[i + 1] : texto.length, pedaco = texto.slice(ini, fim);
    if (!pedaco) return;
    var neg = false, link = "", sz = null;
    try { neg = t.isBold(ini) === true; } catch (x) {}
    try { link = t.getLinkUrl(ini) || ""; } catch (x) {}
    try { sz = t.getFontSize(ini); } catch (x) {}
    if (tam == null && sz) tam = sz;
    if (!neg && pedaco.replace(/\s/g, "")) tudo = false;
    if (!/^https?:\/\//.test(link)) link = "";
    var ult = r[r.length - 1];
    if (ult && ult[1] === (neg ? 1 : 0) && ult[2] === link) ult[0] += pedaco; else r.push([pedaco, neg ? 1 : 0, link]);
  });
  return { x: texto.replace(/\s+$/, ""), r: r, tam: tam, tudoNegrito: tudo };
}

function blocoParagrafo_(p, ehLista) {
  var f = trechosDoc_(p);
  if (!f) return null;
  var x = f.x.replace(/^\s+/, ""), titulo = null;
  try { titulo = String(p.getHeading()); } catch (e) {}
  if (titulo && titulo !== "NORMAL" && titulo !== "Normal") {
    return { t: "h", n: /TITLE|HEADING1|Heading 1/i.test(titulo) && !/SUB/i.test(titulo) ? 1 : /HEADING2|Heading 2/i.test(titulo) ? 2 : 3, x: x };
  }
  if (ehLista) return { t: "li", r: f.r };
  if (f.tam >= 18 && /^\d{1,2}$/.test(x)) return { t: "num", x: x };
  if (f.tam >= 14) return { t: "h", n: f.tam >= 18 ? 1 : 2, x: x };
  var marca = /^(\d{1,2})[.)]\s+/.exec(x) || /^([☐☑✓•\-–])\s+/.exec(x);
  if (marca) {
    var corte = f.x.indexOf(marca[0]) + marca[0].length, resto = [], pulo = corte;
    f.r.forEach(function (t) { // tira o marcador do começo, mantendo negrito e links do resto
      if (pulo >= t[0].length) { pulo -= t[0].length; return; }
      resto.push([t[0].slice(pulo), t[1], t[2]]); pulo = 0;
    });
    return { t: "li", r: resto, m: /^\d/.test(marca[1]) ? marca[1] : /[☐☑✓]/.test(marca[1]) ? "check" : "" };
  }
  if (f.tudoNegrito && x.length <= 70 && !/[.;,!?]$/.test(x)) return { t: "h", n: 3, x: x };
  return { t: "p", r: f.r };
}

function corCartao_(cor) {
  var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(cor || ""));
  if (!m) return "";
  var r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
  if ((r * 299 + g * 587 + b * 114) / 1000 < 110) return "escuro";
  if (r > 245 && g > 245 && b > 245) return "";
  if (r - b > 10) return "destaque";
  if (b - r > 5) return "info";
  return "neutro";
}

function blocosCaixa_(caixa) {
  var out = [], tipos = DocumentApp.ElementType;
  for (var i = 0; i < caixa.getNumChildren(); i++) {
    var f = caixa.getChild(i), tipo = f.getType(), b = null;
    if (tipo === tipos.PARAGRAPH) b = blocoParagrafo_(f.asParagraph(), false);
    else if (tipo === tipos.LIST_ITEM) b = blocoParagrafo_(f.asListItem(), true);
    else if (tipo === tipos.TABLE) b = blocoTabela_(f.asTable());
    if (b) out.push(b);
  }
  return out;
}

function blocoTabela_(tab) {
  var linhas = [], cores = [];
  for (var i = 0; i < tab.getNumRows(); i++) {
    var lin = tab.getRow(i), cels = [], cs = [];
    for (var j = 0; j < lin.getNumCells(); j++) {
      var cel = lin.getCell(j), cor = "";
      try { cor = corCartao_(cel.getBackgroundColor()); } catch (x) {}
      cels.push(blocosCaixa_(cel)); cs.push(cor);
    }
    linhas.push(cels); cores.push(cs);
  }
  if (!linhas.length) return null;
  if (linhas.length === 1 && linhas[0].length === 1) return linhas[0][0].length ? { t: "card", cor: cores[0][0] || "neutro", b: linhas[0][0] } : null;
  if (linhas.length === 1) return { t: cores[0][0] === "escuro" ? "stats" : "cols", c: linhas[0] };
  var texto = function (blocos) { return blocos.map(function (b) { return b.x || (b.r || []).map(function (t) { return t[0]; }).join(""); }).join(" "); };
  return { t: "tab", h: linhas[0].map(texto), l: linhas.slice(1) };
}

function blocosDoc_(corpo) { return blocosCaixa_(corpo); }

/* Separa em seções: o número grande ("01") seguido do título abre uma seção. Sem número, separa pelos títulos maiores. */
function secoesDoc_(blocos) {
  var secoes = [{ titulo: "Resumo", num: "", b: [] }], temNum = blocos.some(function (b) { return b.t === "num"; });
  var h1s = blocos.filter(function (b) { return b.t === "h" && b.n === 1; }).length;
  for (var i = 0; i < blocos.length; i++) {
    var b = blocos[i], prox = blocos[i + 1];
    if (b.t === "num") {
      var tit = prox && prox.t === "h" ? prox.x : "Parte " + b.x;
      if (prox && prox.t === "h") i++;
      secoes.push({ titulo: tit, num: b.x, b: [] });
    } else if (!temNum && h1s > 2 && b.t === "h" && b.n === 1 && secoes[secoes.length - 1].b.length) {
      secoes.push({ titulo: b.x, num: "", b: [] });
    } else secoes[secoes.length - 1].b.push(b);
  }
  return secoes.filter(function (s) { return s.b.length; });
}

/* Rode uma vez no editor depois de colar esta versão: o Google pede a permissão de ler documentos.
 * Usa o primeiro aluno que tiver Plano de Embarque na planilha e mostra o resumo no registro. */
function testarDoc() {
  var aba = abaPainel_(), ult = aba.getLastRow();
  if (ult < 2) { console.log("Nenhum aluno na aba Painel."); return; }
  var linhas = aba.getRange(2, 1, ult - 1, COL_PAINEL.length).getValues(), j = COL_PAINEL.indexOf("plano_embarque");
  for (var i = 0; i < linhas.length; i++) {
    if (!idDoc_(linhas[i][j])) continue;
    var r = JSON.parse(painelDoc_(String(linhas[i][0]), "plano", false).getContent());
    console.log(r.ok ? "Leu: " + r.titulo + " | seções: " + r.secoes.map(function (s) { return s.titulo + " (" + s.b.length + ")"; }).join(", ") : "Falhou: " + r.erro);
    var p = JSON.parse(painelDoc_(String(linhas[i][0]), "plano", true).getContent());
    console.log(p.ok ? "PDF: " + p.nome + " | " + Math.round(p.b64.length * 0.75 / 1024) + " KB" : "PDF falhou: " + p.erro);
    return;
  }
  console.log("Nenhuma linha com link de Google Doc na coluna plano_embarque.");
}

/* op só vem do menu da planilha (criarPainelAluno), nunca do site: { inicio: "aaaa-mm-dd", semEmail: true } */
function painelSalvar_(c, op) {
  op = op || {};
  if (!idPainelValido_(c.id)) return resposta_({ ok: false, erro: "id" });
  var d = c.dados || {};
  var json = JSON.stringify(d);
  if (json.length > 40000) return resposta_({ ok: false, erro: "grande demais" });
  var cands = Array.isArray(d.candidaturas) ? d.candidaturas : [];
  var aba = abaPainel_();
  var n = linhaPainel_(aba, c.id);
  var antiga = n ? aba.getRange(n, 1, 1, COL_PAINEL.length).getValues()[0] : null;
  var col = function (k) { return antiga ? antiga[COL_PAINEL.indexOf(k)] : ""; };
  if (col("situacao") === "expirado") return resposta_({ ok: false, erro: "expirado" });
  var meta = String(d.meta || "").split("-");
  var docs = d.docs || {};
  var inicio = op.inicio || iso_(col("inicio")) || iso_(col("criado")) || hoje_();
  var fim = fim_(inicio, String(d.plano || ""));
  var av = avisos_(col("avisos"));
  var email = String(d.email || "").trim();
  if (!av.bv && op.semEmail) av.bv = "sem e-mail"; // o Augusto manda o link por conta própria
  if (!av.bv && emailValido_(email) && d.nome) {
    try { emailBoasVindas_(email, d.nome, LINK_PAINEL + c.id, fim); av.bv = hoje_(); } catch (x) { console.error(x); }
  }
  var v = {
    id: c.id, criado: antiga ? col("criado") : agora_(), atualizado: agora_(),
    nome: d.nome, plano: d.plano, email: email, whatsapp: d.whatsapp,
    inicio: op.inicio ? op.inicio : antiga && col("inicio") ? col("inicio") : inicio, fim: fim, situacao: hoje_() > fim ? "encerrada" : "ativa",
    proximo_passo: c.proximo, itens_feitos: Object.keys(d.feitos || {}).length,
    ingles: Array.isArray(d.ingles) && d.ingles.length ? d.ingles.length + (d.ingles.length === 1 ? " dia" : " dias") + " de prática (último em " + dataBR_(d.ingles[d.ingles.length - 1]) + ")" : "",
    meta_embarque: meta.length === 2 ? MESES[Number(meta[1]) - 1] + " de " + meta[0] : "", cargo: d.cargo,
    candidaturas: cands.length,
    detalhe_candidaturas: cands.map(function (x) {
      var linhaCand = [x.onde, x.cargo, dataBR_(x.data), x.status].filter(function (t) { return t; }).join(" · ");
      // v11: aprovação, motivo, anotação e checklist da entrevista também aparecem na planilha
      var extras = [];
      if (x.status === "Aprovado" && dataBR_(x.aprovado)) extras.push("aprovado em " + dataBR_(x.aprovado));
      if (x.status === "Não passou" && x.motivo) extras.push("motivo: " + String(x.motivo).slice(0, 300));
      if (x.status !== "Aprovado" && x.nota) extras.push("nota: " + String(x.nota).slice(0, 300));
      if (x.status === "Entrevista marcada" && dataBR_(x.entrevista)) extras.push("entrevista " + dataBR_(x.entrevista).slice(0, 5) + (x.hora ? " às " + String(x.hora).slice(0, 5) : ""));
      if (x.status === "Entrevista marcada" && x.lista && typeof x.lista === "object") {
        var feitas = Object.keys(x.lista).filter(function (k) { return x.lista[k]; }).length;
        extras.push("checklist " + feitas + "/6");
      }
      return extras.length ? linhaCand + " (" + extras.join("; ") + ")" : linhaCand;
    }).join("\n"),
    documentos: DOCS_PAINEL.map(function (k) {
      var x = docs[k[0]] || {};
      return k[1] + ": " + (x.status || "sem resposta") + (x.validade && dataBR_(x.validade) ? " (válido até " + dataBR_(x.validade) + ")" : "");
    }).join("\n"),
    nivel_ingles: { basico: "Básico", intermediario: "Intermediário", avancado: "Avançado" }[d.nivel] || "", anotacoes: d.notas, termos: dataBR_(d.termos) ? "aceitos em " + dataBR_(d.termos) : "",
    link: LINK_PAINEL + c.id,
    carimbos: col("carimbos"), contrato: col("contrato"), plano_embarque: col("plano_embarque"), sua_entrevista: col("sua_entrevista"), avisos: JSON.stringify(av), dados_json: json
  };
  var linha = COL_PAINEL.map(function (k) { return CRUAS_PAINEL.indexOf(k) > -1 ? v[k] : limpar_(v[k]); });
  if (n) aba.getRange(n, 1, 1, COL_PAINEL.length).setValues([linha]); else aba.appendRow(linha);
  return resposta_({ ok: true });
}

/* ---------- E-mails para o aluno ---------- */
function escP_(t) { return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function primeiroNome_(nome) { return String(nome || "").trim().split(/\s+/)[0] || ""; }

function emailPainel_(para, assunto, nome, paragrafos, botao, link) {
  var p = function (t) { return '<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#13233b">' + t + "</p>"; };
  var html = '<div style="background:#ffffff;padding:24px 16px;font-family:Arial,Helvetica,sans-serif">' +
    '<div style="max-width:520px;margin:0 auto">' + p("Oi, " + escP_(primeiroNome_(nome)) + ".") +
    paragrafos.map(function (t) { return p(escP_(t)); }).join("") +
    '<p style="margin:26px 0"><a href="' + escP_(link) + '" style="display:inline-block;background:#13233b;color:#ffffff;' +
    'text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:999px">' + escP_(botao) + "</a></p>" +
    '<p style="margin:0;font-size:14px;line-height:1.5;color:#5b6676">Augusto<br>De Casa Pro Mundo</p></div></div>';
  var texto = "Oi, " + primeiroNome_(nome) + ".\n\n" + paragrafos.join("\n\n") + "\n\n" + botao + ": " + link + "\n\nAugusto\nDe Casa Pro Mundo";
  MailApp.sendEmail({ to: para, subject: assunto, htmlBody: html, body: texto, name: "Augusto | De Casa Pro Mundo" });
}

function emailBoasVindas_(para, nome, link, fim) {
  emailPainel_(para, "Seu painel de embarque está aqui", nome, [
    "Este é o link do seu painel. Guarde este e-mail: se você trocar de celular ou perder o link, é por aqui que você volta.",
    "No painel você vê o seu próximo passo, anota as candidaturas e acompanha os documentos.",
    "Sua consultoria vai até " + dataBR_(fim) + "."
  ], "Abrir meu painel", link);
}

/* Aviso no celular (OneSignal), para quem ativou os avisos no painel. A chave secreta fica na propriedade do script ONESIGNAL_KEY. */
var ONESIGNAL_APP = "2651117a-bf3d-4320-9e39-43d67fca5665";
function push_(id, titulo, texto, link) {
  try {
    var chave = PropertiesService.getScriptProperties().getProperty("ONESIGNAL_KEY");
    if (!chave) return "sem chave";
    var r = UrlFetchApp.fetch("https://api.onesignal.com/notifications", {
      method: "post", contentType: "application/json", muteHttpExceptions: true, headers: { Authorization: "Key " + chave },
      payload: JSON.stringify({ app_id: ONESIGNAL_APP, target_channel: "push", include_aliases: { external_id: [String(id)] },
        headings: { en: titulo, pt: titulo }, contents: { en: texto, pt: texto }, url: link })
    });
    return r.getResponseCode() + " " + r.getContentText().slice(0, 300);
  } catch (x) { console.error(x); return String(x); }
}
/* Manda o mesmo aviso por e-mail (se houver e-mail) e para o celular. */
function avisar_(id, para, assunto, nome, paragrafos, botao, link) {
  if (emailValido_(para)) emailPainel_(para, assunto, nome, paragrafos, botao, link);
  push_(id, assunto, paragrafos[0], link);
}
/* Teste no editor: manda um aviso de celular só para o painel de teste (nunca para um aluno). O resultado aparece no registro de execução. */
var PAINEL_DE_TESTE = "teste-claude-avisos-01";
function testarPush() {
  console.log("Painel de teste | resposta: " + push_(PAINEL_DE_TESTE, "Teste do Meu Embarque",
    "Se você está vendo isto, os avisos no celular estão funcionando.", LINK_PAINEL + PAINEL_DE_TESTE));
}

/* Roda de hora em hora (ver ligarAvisos). Confere contrato e carimbos novos, prazo, aluno parado e painel expirado.
   Cada aviso sai uma vez só: o que já foi mandado fica anotado na coluna "avisos". */
function rotinaPainel(hojeTeste) {
  var teste = typeof hojeTeste === "string";
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var hoje = teste ? hojeTeste : hoje_();
    var hora = Number(agora_().slice(11, 13));
    var horaBoa = teste || (hora >= 9 && hora < 20); // lembretes só saem em horário comercial
    var aba = abaPainel_(), ult = aba.getLastRow();
    if (ult < 2) return;
    var I = {}; COL_PAINEL.forEach(function (k, i) { I[k] = i; });
    var linhas = aba.getRange(2, 1, ult - 1, COL_PAINEL.length).getValues();
    linhas.forEach(function (l, n) {
      if (!l[I.id] || l[I.situacao] === "expirado") return;
      var antes = JSON.stringify(l);
      var plano = String(l[I.plano] || ""), inicio = iso_(l[I.inicio]) || iso_(l[I.criado]), fim = fim_(inicio, plano);
      if (fim && diasEntre_(fim, hoje) > DIAS_PARA_EXPIRAR) { // apaga os dados do aluno, guarda só o registro de que existiu
        COL_PAINEL.forEach(function (k) { if (["id", "plano", "inicio", "fim", "criado"].indexOf(k) < 0) l[I[k]] = ""; });
        l[I.situacao] = "expirado";
        aba.getRange(n + 2, 1, 1, COL_PAINEL.length).setValues([l]);
        return;
      }
      if (iso_(l[I.fim]) !== fim) l[I.fim] = fim;
      var situacao = fim && hoje > fim ? "encerrada" : "ativa";
      if (l[I.situacao] !== situacao) l[I.situacao] = situacao;

      var para = String(l[I.email] || "").trim(), nome = l[I.nome], link = String(l[I.link] || LINK_PAINEL + l[I.id]);
      var av = avisos_(l[I.avisos]), proximo = String(l[I.proximo_passo] || "");
      {
        try {
          var ct = String(l[I.contrato] || "").trim();
          if (/^https:\/\/\S+$/.test(ct) && av.contrato !== ct) {
            avisar_(l[I.id], para, "Seu contrato está no painel", nome, [
              "Coloquei o seu contrato no painel.", "Abre, lê com calma e assina por lá."], "Abrir meu painel", link);
            av.contrato = ct;
          }
          var pe = String(l[I.plano_embarque] || "").trim();
          if (/^https:\/\/\S+$/.test(pe) && av.plano !== pe) {
            avisar_(l[I.id], para, "Seu Plano de Embarque está pronto", nome, [
              "O seu Plano de Embarque está pronto e já aparece no painel.", "Lê inteiro antes da nossa próxima conversa."], "Abrir meu painel", link);
            av.plano = pe;
          }
          var se = String(l[I.sua_entrevista] || "").trim();
          if (/^https:\/\/\S+$/.test(se) && av.entrevista !== se) {
            avisar_(l[I.id], para, "Seu material de entrevista está pronto", nome, [
              "O seu material Sua Entrevista está pronto e já aparece no painel.", "Começa pelas perguntas que sempre caem e treina em voz alta."], "Abrir meu painel", link);
            av.entrevista = se;
          }
          var nums = String(l[I.carimbos] || "").split(/[^0-9]+/).map(Number).filter(function (x) { return x >= 1 && x <= 6; });
          var ja = av.carimbos || [];
          var novos = nums.filter(function (x) { return ja.indexOf(x) < 0; });
          if (novos.length) {
            avisar_(l[I.id], para, "Carimbo novo no seu passaporte", nome,
              novos.map(function (x) { return "Você conquistou o carimbo " + x + ": " + CARIMBOS_PAINEL[x - 1] + "."; })
                .concat(["Abra o painel para ver o carimbo no seu passaporte."]), "Ver meu passaporte", link);
            av.carimbos = nums;
          }
          // Simulações de entrevista em áudio: liberadas 7, 14 e 21 dias depois da entrada. Quem já passou do prazo há mais de 5 dias só tem o registro atualizado, sem aviso.
          if (horaBoa && situacao === "ativa" && inicio) {
            var simLib = Math.min(3, Math.floor(diasEntre_(inicio, hoje) / 7)), simJa = Number(av.sim) || 0;
            if (simLib > simJa) {
              if (diasEntre_(somar_(inicio, simLib * 7), hoje) <= 5) {
                avisar_(l[I.id], para, "Simulação de entrevista " + simLib + " liberada", nome, [
                  "A simulação " + simLib + " de 3 já está liberada na aba Prática do seu painel.",
                  "São cinco perguntas seguidas, como numa entrevista de verdade: ouça, responda em voz alta na pausa e compare com a resposta modelo."], "Abrir meu painel", link);
                var mandouSim = true;
              }
              av.sim = simLib;
            }
          }
          if (horaBoa && situacao === "ativa" && fim) {
            var faltam = diasEntre_(hoje, fim), mandouHoje = !!mandouSim; // um aviso por dia
            // Prazos do CS Playbook: Plano de Embarque até o dia 10; primeira candidatura até o dia 14 (Sprint) ou 21 (Premium e VIP).
            // Um aviso na metade do prazo e outro quando faltam 2 dias ou menos. Nada depois do prazo, e no máximo um aviso por dia.
            var dj = {}; try { dj = JSON.parse(l[I.dados_json] || "{}") || {}; } catch (x) {}
            var diasCand = /Sprint/i.test(plano) ? 14 : 21;
            [
              { k: "pe", dias: 10, feito: !!(dj.feitos && dj.feitos.plano) || /^https:\/\/\S+$/.test(String(l[I.plano_embarque] || "").trim()),
                oque: "preencher o seu Plano de Embarque", assunto: "seu Plano de Embarque",
                extra: "É com as suas respostas que eu monto o seu plano. Se travou em alguma pergunta, me chama no grupo." },
              { k: "c1", dias: diasCand, feito: Array.isArray(dj.candidaturas) && dj.candidaturas.length > 0,
                oque: "enviar a sua primeira candidatura", assunto: "sua primeira candidatura",
                extra: "Enviou? Anote na aba Candidaturas do painel. É por lá que eu acompanho." }
            ].forEach(function (pz) {
              if (mandouHoje || pz.feito) return;
              var limite = somar_(inicio, pz.dias - 1), meio = somar_(inicio, Math.floor(pz.dias / 2)), resta = diasEntre_(hoje, limite);
              if (resta < 0) return;
              if (resta <= 2 && !av[pz.k + "2"]) {
                avisar_(l[I.id], para, resta === 0 ? "Hoje é o último dia para " + pz.oque : (resta === 1 ? "Falta 1 dia" : "Faltam " + resta + " dias") + " para " + pz.oque, nome, [
                  "O prazo para " + pz.oque + " vai até " + dataBR_(limite) + ".", pz.extra], "Abrir meu painel", link);
                av[pz.k + "2"] = hoje; av[pz.k + "m"] = av[pz.k + "m"] || hoje; mandouHoje = true;
              } else if (resta > 2 && hoje >= meio && diasEntre_(meio, hoje) <= 2 && !av[pz.k + "m"]) {
                avisar_(l[I.id], para, "Metade do prazo para " + pz.assunto, nome, [
                  "Já passou metade do prazo para " + pz.oque + ". Ele vai até " + dataBR_(limite) + ".", pz.extra], "Abrir meu painel", link);
                av[pz.k + "m"] = hoje; mandouHoje = true;
              }
            });
            var avisoPrazo = function () {
              avisar_(l[I.id], para, faltam === 1 ? "Falta 1 dia da sua consultoria" : "Faltam " + faltam + " dias da sua consultoria", nome, [
                "Sua consultoria vai até " + dataBR_(fim) + ".",
                proximo && proximo !== "Trilha completa" ? "Seu próximo passo no painel é: " + proximo + "." : "Você fez todos os passos do painel.",
                "Se travou em alguma coisa, me chama no grupo."], "Abrir meu painel", link);
              mandouHoje = true;
            };
            if (!mandouHoje && faltam <= 3 && faltam >= 1 && av.p3 !== fim) { avisoPrazo(); av.p3 = fim; av.p15 = fim; }
            else if (!mandouHoje && faltam <= 15 && faltam > 3 && av.p15 !== fim) { avisoPrazo(); av.p15 = fim; }
            var atual = iso_(l[I.atualizado]);
            if (!mandouHoje && atual && diasEntre_(atual, hoje) >= 7 && av.parado !== atual && proximo && proximo !== "Trilha completa") {
              avisar_(l[I.id], para, "Seu próximo passo no painel", nome, [
                "Faz uns dias que você não marca nada no painel.",
                "Seu próximo passo é: " + proximo + ".",
                "Se travou, me conta no grupo o que está pegando."], "Abrir meu painel", link);
              av.parado = atual;
            }
          }
        } catch (x) { console.error(x); }
      }
      var avTxt = JSON.stringify(av);
      if (avTxt !== "{}" || l[I.avisos]) l[I.avisos] = avTxt;
      if (JSON.stringify(l) !== antes) aba.getRange(n + 2, 1, 1, COL_PAINEL.length).setValues([l]);
    });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ---------- Menu da planilha: criar o painel do aluno ----------
 * Aparece como "Meu Embarque > Criar painel de aluno" quando a planilha abre.
 * Cria a linha na aba Painel com os dados e o início da consultoria, e devolve o link pessoal.
 * O aluno abre o link e cai direto no painel, sem preencher a tela de entrada. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Meu Embarque").addItem("Criar painel de aluno", "abrirCriarPainel").addToUi();
}
function abrirCriarPainel() {
  var html = HtmlService.createHtmlOutput(HTML_CRIAR_PAINEL).setWidth(440).setHeight(640);
  SpreadsheetApp.getUi().showModalDialog(html, "Criar painel de aluno");
}
function criarPainelAluno(f) {
  f = f || {};
  var nome = String(f.nome || "").trim().replace(/\s+/g, " ").slice(0, 60), email = String(f.email || "").trim().toLowerCase().slice(0, 80);
  var whats = String(f.whatsapp || "").trim().slice(0, 20), plano = String(f.plano || ""), inicio = iso_(f.inicio);
  var meta = /^\d{4}-\d{2}$/.test(String(f.meta || "")) ? String(f.meta) : "", cargo = String(f.cargo || "").trim().slice(0, 40);
  if (nome.split(" ").length < 2) return { ok: false, erro: "Escreva o nome e o sobrenome." };
  if (!emailValido_(email)) return { ok: false, erro: "Confira o e-mail." };
  if (whats.replace(/\D/g, "").length < 10) return { ok: false, erro: "Escreva o WhatsApp com DDD." };
  if (["Consultoria RADAR Sprint", "Consultoria RADAR Premium", "Consultoria RADAR VIP"].indexOf(plano) < 0) return { ok: false, erro: "Escolha o plano." };
  if (!inicio) return { ok: false, erro: "Escolha a data de início." };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var aba = abaPainel_(), ult = aba.getLastRow();
    if (ult > 1) { // um painel por e-mail: se já existe, devolve o mesmo link
      var I = {}; COL_PAINEL.forEach(function (k, i) { I[k] = i; });
      var ls = aba.getRange(2, 1, ult - 1, COL_PAINEL.length).getValues();
      for (var i = 0; i < ls.length; i++) {
        if (String(ls[i][I.email] || "").trim().toLowerCase() === email && ls[i][I.situacao] !== "expirado") {
          return { ok: true, existia: true, nome: String(ls[i][I.nome] || nome), link: LINK_PAINEL + ls[i][I.id] };
        }
      }
    }
    var id = "me-" + Utilities.getUuid().replace(/-/g, "").slice(0, 24);
    var dados = { nome: nome, plano: plano, email: email, whatsapp: whats, inicio: inicio, meta: meta, cargo: cargo, nivel: "", notas: "", termos: "",
      ingles: [], feitos: {}, candidaturas: [], docs: {}, t: new Date().getTime() };
    var r = JSON.parse(painelSalvar_({ tipo: "painel", id: id, proximo: "", dados: dados }, { inicio: inicio, semEmail: !f.emailAgora }).getContent());
    if (!r.ok) return { ok: false, erro: "Não consegui criar: " + r.erro };
    return { ok: true, nome: nome, link: LINK_PAINEL + id, email: !!f.emailAgora };
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
var HTML_CRIAR_PAINEL = '<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8"><style>' +
  'body{font-family:Arial,Helvetica,sans-serif;color:#13233b;margin:0;padding:4px 2px;font-size:14px}' +
  'label{display:block;font-weight:bold;margin:12px 0 4px}label small{font-weight:normal;color:#5b6676}' +
  'input,select{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #c5cbd5;border-radius:8px;font:inherit}' +
  '.linha{display:flex;gap:8px}.linha>div{flex:1}.caixa{display:flex;gap:8px;align-items:flex-start;margin:16px 0 0;font-weight:normal}.caixa input{width:auto;margin-top:2px}' +
  'button{margin-top:16px;width:100%;padding:11px;border:0;border-radius:999px;background:#13233b;color:#fff;font:inherit;font-weight:bold;cursor:pointer}' +
  'button.sec{background:#fff;color:#13233b;border:2px solid #c5cbd5}button:disabled{opacity:.6}' +
  '#erro{color:#b3261e;min-height:18px;margin-top:8px}#pronto{display:none}#pronto p{line-height:1.5}' +
  '</style></head><body>' +
  '<form id="f"><label for="nome">Nome e sobrenome</label><input id="nome" maxlength="60" required>' +
  '<label for="email">E-mail</label><input id="email" type="email" maxlength="80" required>' +
  '<label for="whatsapp">WhatsApp com DDD</label><input id="whatsapp" maxlength="20" placeholder="+55 13 99999-0000" required>' +
  '<div class="linha"><div><label for="plano">Plano</label><select id="plano"><option value="">Escolha</option>' +
  '<option>Consultoria RADAR Sprint</option><option>Consultoria RADAR Premium</option><option>Consultoria RADAR VIP</option></select></div>' +
  '<div><label for="inicio">Início</label><input id="inicio" type="date" required></div></div>' +
  '<div class="linha"><div><label for="meta">Meta de embarque <small>(opcional)</small></label><input id="meta" type="month"></div>' +
  '<div><label for="cargo">Cargo <small>(opcional)</small></label><input id="cargo" maxlength="40" placeholder="Assistant Waiter"></div></div>' +
  '<label class="caixa"><input type="checkbox" id="emailAgora" checked> Mandar agora o e-mail de boas-vindas com o link</label>' +
  '<p id="erro" role="alert"></p><button id="criar" type="submit">Criar painel</button></form>' +
  '<div id="pronto"><p id="msg"></p><input id="link" readonly><button id="copiar" type="button">Copiar o link</button>' +
  '<button class="sec" type="button" onclick="google.script.host.close()">Fechar</button></div>' +
  '<script>' +
  'var h=new Date();document.getElementById("inicio").value=new Date(h.getTime()-h.getTimezoneOffset()*6e4).toISOString().slice(0,10);' +
  'document.getElementById("f").addEventListener("submit",function(e){e.preventDefault();var g=function(i){return document.getElementById(i)};' +
  'g("erro").textContent="";g("criar").disabled=true;g("criar").textContent="Criando...";' +
  'google.script.run.withSuccessHandler(function(r){g("criar").disabled=false;g("criar").textContent="Criar painel";' +
  'if(!r||!r.ok){g("erro").textContent=(r&&r.erro)||"Não deu certo. Tente de novo.";return}' +
  'g("f").style.display="none";g("pronto").style.display="block";g("link").value=r.link;' +
  'g("msg").textContent=r.existia?"Já existe um painel para este e-mail ("+r.nome+"). Este é o link dele.":' +
  '"Painel criado para "+r.nome+"."+(r.email?" O e-mail de boas-vindas com o link já saiu.":" Nenhum e-mail saiu: mande o link você mesmo.")})' +
  '.withFailureHandler(function(x){g("criar").disabled=false;g("criar").textContent="Criar painel";g("erro").textContent=String(x&&x.message||x)})' +
  '.criarPainelAluno({nome:g("nome").value,email:g("email").value,whatsapp:g("whatsapp").value,plano:g("plano").value,' +
  'inicio:g("inicio").value,meta:g("meta").value,cargo:g("cargo").value,emailAgora:g("emailAgora").checked})});' +
  'document.getElementById("copiar").addEventListener("click",function(){var l=document.getElementById("link");l.select();' +
  'try{navigator.clipboard.writeText(l.value)}catch(e){document.execCommand("copy")}this.textContent="Link copiado"});' +
  '</script></body></html>';

/* Rode UMA vez no editor para ligar os avisos automáticos (o Google pede autorização). */
function ligarAvisos() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "rotinaPainel") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("rotinaPainel").timeBased().everyHours(1).create();
}

/* Teste no editor: grava uma linha e manda o e-mail para você. Apague a linha depois. */
function testar() {
  var d = { nome: "Teste Formulario", email: "teste@example.com", whatsapp: "+55 13 99999-0000", servico: "Consultoria RADAR Premium",
    cidade: "Santos, SP", nascimento: "10/04/1995", departamento: "Bar", posicoes: "Bar Server", motivador: "Teste", desafio: "Teste",
    experiencias: [{ cargo: "Garçom", empresa: "Restaurante Teste", local: "Santos, Brasil", mes_ini: "3", ano_ini: "2021", mes_fim: "8", ano_fim: "2023",
      atual: false, tipo: "Contínuo", tarefas: "Atendia 10 mesas por turno.", marcante: "" }],
    habilidades: ["Comunicação", "Organização"], ingles: "Intermediário: entendo e respondo, com erros", passaporte: "Tenho e está válido" };
  doPost({ postData: { contents: JSON.stringify({ tipo: "final", id: "teste-" + new Date().getTime(), dados: d }) } });
}

/* Rode UMA vez no editor para o Google pedir a permissão de falar com o OneSignal. */
function autorizarAvisosNoCelular() {
  UrlFetchApp.fetch("https://api.onesignal.com/", { muteHttpExceptions: true });
}
