/* Formulário do Currículo Vencedor.
   Usa o mesmo motor do Plano de Embarque (plano-de-embarque.js) e o mesmo Apps Script,
   só com as etapas que o currículo precisa. Carregar ANTES de plano-de-embarque.js.
   O plano escolhido na página de vendas chega pelo endereço: ?t=1&s=2&r=1
   (x: entrega em 48 horas, t: treino de entrevista, s: simulações, r: roteiro de respostas). */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search);
  var TREINO = ["Só o currículo", "Currículo + treino de entrevista"];
  var SIMS = ["1 simulação", "2 simulações", "3 simulações", "4 simulações", "5 simulações"];
  var ROTEIRO = ["Com roteiro de respostas", "Sem roteiro de respostas"];
  var ENTREGA = ["Prazo normal", "Em até 48 horas"];
  var COM_TREINO = ["plano_treino", TREINO[1]];
  var COM_ROTEIRO = ["plano_roteiro", ROTEIRO[0]];

  window.PE_FORM = {
    chave: "dcpm-formulario-curriculo-v1",
    enviar: "Enviar as minhas respostas",
    final: "As suas respostas chegaram. Agora eu escrevo o seu currículo.",
    dados: function () {
      var d = { servico: "Consultoria Currículo" };
      var t = q.get("t"), s = Number(q.get("s")), r = q.get("r"), x = q.get("x");
      if (t === null) { // sem plano no endereço: usa o que a pessoa montou na página de vendas, neste aparelho
        try { var p = JSON.parse(localStorage.getItem("dcpm-curriculo-plano") || "null"); if (p) { t = String(p.t); s = Number(p.s); r = String(p.r); x = String(p.x); } } catch (e) {}
      }
      if (x === "1") d.plano_entrega = ENTREGA[1];
      if (x === "0") d.plano_entrega = ENTREGA[0];
      if (t === "0") d.plano_treino = TREINO[0];
      if (t === "1") {
        d.plano_treino = TREINO[1];
        if (s >= 1 && s <= 5) d.plano_simulacoes = SIMS[s - 1];
        if (r === "1") d.plano_roteiro = ROTEIRO[0];
        if (r === "0") d.plano_roteiro = ROTEIRO[1];
      }
      return d;
    },
    etapas: function (base) {
      var mapa = {};
      base.forEach(function (et) { et.campos.forEach(function (c) { mapa[c.id] = c; }); });
      var c = function (id) { return mapa[id]; };
      // cópia de um campo da base que só aparece em parte dos planos
      var se = function (id, cond) { var n = {}, o = mapa[id]; for (var k in o) n[k] = o[k]; n.mostrarSe = cond; return n; };
      return [
        { titulo: "Para começar, quem é você?", ajuda: "O nome e o contato vão no topo do seu currículo, então confira se estão certos.", campos: [c("nome"), c("email"), c("whatsapp"), c("cidade")] },

        { titulo: "O cargo que você quer", ajuda: "O currículo é escrito para um cargo. Quanto mais claro o alvo, mais forte ele fica.", campos: [
          c("departamento"), c("posicoes"),
          { id: "cv_atual", tipo: "opcoes", rotulo: "Você já tem um currículo hoje?", obrig: true,
            opcoes: ["Não tenho", "Tenho, só em português", "Tenho em inglês"] },
          { id: "ja_aplicou", tipo: "opcoes", rotulo: "Já enviou currículo para navio?", obrig: true,
            opcoes: ["Ainda não", "Já enviei e não tive resposta", "Já enviei e fui chamado para alguma etapa"] },
          { id: "onde_aplicou", tipo: "texto", rotulo: "Para onde você enviou?", mostrarSe: ["ja_aplicou", "Já enviei e não tive resposta"],
            ex: "Exemplo: \"MSC, pelo site, em agosto\". Serve para eu saber onde o currículo novo pode entrar." }
        ]},

        { titulo: "Suas experiências de trabalho", ajuda: "Esta é a parte mais importante: é dela que sai o seu currículo. Uma experiência por cartão, da mais recente para a mais antiga. Pode colocar todas: eu escolho as 3 ou 4 que mais contam para a vaga.",
          campos: [c("experiencias"), c("pausas")] },

        { titulo: "Formação e habilidades", campos: [c("formacao"), c("certificacoes"), c("habilidades"), c("voluntario")] },

        { titulo: "Idiomas", ajuda: "Seja honesto no nível. O que vai no currículo é o que você consegue sustentar na entrevista.",
          campos: [c("ingles"), c("ingles_prova"), c("outros_idiomas")] },

        { titulo: "Documentos", ajuda: "Se ainda não tem algum, tudo bem. Nada aqui te impede de aplicar.",
          campos: [c("passaporte"), c("passaporte_validade"), c("stcw"), c("stcw_validade"), c("visto")] },

        { titulo: "O seu plano", ajuda: "Se você veio da página de pagamento, isto já vem preenchido. É só conferir.", campos: [
          { id: "plano_treino", tipo: "opcoes", rotulo: "O que está no seu plano?", obrig: true, opcoes: TREINO },
          { id: "plano_entrega", tipo: "opcoes", rotulo: "Qual é a entrega do seu currículo?", obrig: true, opcoes: ENTREGA },
          { id: "plano_simulacoes", tipo: "opcoes", rotulo: "Quantas simulações estão no seu plano?", obrig: true, duas: true, opcoes: SIMS, mostrarSe: COM_TREINO },
          { id: "plano_roteiro", tipo: "opcoes", rotulo: "O seu plano tem o roteiro de respostas?", obrig: true, opcoes: ROTEIRO, mostrarSe: COM_TREINO },
          { id: "disponibilidade", tipo: "area", rotulo: "Em quais dias e horários você consegue fazer as simulações?", obrig: true, curto: true, mostrarSe: COM_TREINO,
            ex: "Exemplo: \"Segunda a sexta depois das 19h, sábado de manhã.\" A simulação é por vídeo, então precisa ser um horário em que você consiga ficar em um lugar calmo." },
          { id: "medo_entrevista", tipo: "area", rotulo: "O que mais te preocupa na entrevista?", obrig: true, mostrarSe: COM_TREINO,
            ex: "Exemplo: \"Dar branco no inglês\", \"Não saber falar de mim\" ou \"Travar na frente da câmera\". Pode ser sincero: é o que eu vou atacar primeiro na simulação." },
          { id: "prazo_vaga", tipo: "texto", rotulo: "Tem alguma vaga ou data que você não quer perder?",
            ex: "Exemplo: \"Quero aplicar para a MSC até o dia 20\". Se não tem, deixe em branco." }
        ]},

        { titulo: "Para fechar", ajuda: "Se o seu plano tem o roteiro de respostas, as perguntas dele aparecem aqui. Responda em português, do seu jeito.", campos: [
          se("porque_navio", COM_ROTEIRO), se("o_que_sabe", COM_ROTEIRO), se("fortes_fraqueza", COM_ROTEIRO),
          se("pressao", COM_ROTEIRO), se("cliente_dificil", COM_ROTEIRO), se("cinco_anos", COM_ROTEIRO),
          { id: "observacoes", tipo: "area", rotulo: "Tem mais alguma coisa que eu preciso saber para escrever o seu currículo?", curto: true,
            ex: "Exemplo: \"Meu nome no passaporte é diferente do que uso no dia a dia\" ou \"Tenho um curso que termina mês que vem\". Se não tem, deixe em branco." }
        ]}
      ];
    }
  };
})();
