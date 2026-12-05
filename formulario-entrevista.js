/* Formulário da Consultoria Entrevista.
   Usa o mesmo motor do Plano de Embarque (plano-de-embarque.js) e o mesmo Apps Script,
   só com as etapas que a entrevista precisa. Carregar ANTES de plano-de-embarque.js.
   O plano escolhido na página de vendas chega pelo endereço: ?s=3&r=1 (3 simulações, com roteiro). */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search);
  var SIMS = ["1 simulação", "2 simulações", "3 simulações", "4 simulações", "5 simulações"];
  var ROTEIRO = ["Com roteiro de respostas", "Sem roteiro de respostas"];

  window.PE_FORM = {
    chave: "dcpm-formulario-entrevista-v1",
    enviar: "Enviar as minhas respostas",
    final: "As suas respostas chegaram. Agora a gente marca a sua simulação.",
    dados: function () {
      var d = { servico: "Consultoria Entrevista" };
      var s = Number(q.get("s")), r = q.get("r");
      if (!s && r === null) { // sem plano no endereço: usa o que a pessoa montou na página de vendas, neste aparelho
        try { var p = JSON.parse(localStorage.getItem("dcpm-entrevista-plano") || "null"); if (p) { s = Number(p.s); r = String(p.r); } } catch (e) {}
      }
      if (s >= 1 && s <= 5) d.plano_simulacoes = SIMS[s - 1];
      if (r === "1") d.plano_roteiro = ROTEIRO[0];
      if (r === "0") d.plano_roteiro = ROTEIRO[1];
      return d;
    },
    etapas: function (base) {
      var mapa = {};
      base.forEach(function (et) { et.campos.forEach(function (c) { mapa[c.id] = c; }); });
      var c = function (id) { return mapa[id]; };
      return [
        { titulo: "Para começar, quem é você?", ajuda: "É por aqui que eu te identifico e marco as suas simulações.", campos: [c("nome"), c("email"), c("whatsapp")] },

        { titulo: "A sua entrevista", ajuda: "Quanto mais eu sei da vaga e da data, mais certeiro fica o treino.", campos: [
          { id: "tem_data", tipo: "opcoes", rotulo: "Em que ponto você está?", obrig: true,
            opcoes: ["Já tenho data marcada", "Apliquei e estou esperando a data", "Ainda não apliquei"] },
          { id: "data_entrevista", tipo: "texto", rotulo: "Quando é a entrevista?", obrig: true, mostrarSe: ["tem_data", "Já tenho data marcada"],
            ex: "Dia, mês e horário de Brasília. Exemplo: 18/12 às 14h. Eu preciso de 4 a 7 dias para deixar tudo pronto: se está mais perto que isso, me avisa no WhatsApp agora." },
          { id: "empresa_entrevista", tipo: "texto", rotulo: "Para qual companhia ou agência?",
            ex: "Exemplo: \"MSC, pela ISMBR\" ou \"Royal Caribbean\". Se ainda não sabe, deixe em branco." },
          c("departamento"), c("posicoes"), c("cidade")
        ]},

        { titulo: "O seu plano e a sua agenda", campos: [
          { id: "plano_simulacoes", tipo: "opcoes", rotulo: "Quantas simulações estão no seu plano?", obrig: true, duas: true, opcoes: SIMS },
          { id: "plano_roteiro", tipo: "opcoes", rotulo: "O seu plano tem o roteiro de respostas?", obrig: true, opcoes: ROTEIRO },
          { id: "disponibilidade", tipo: "area", rotulo: "Em quais dias e horários você consegue fazer as simulações?", obrig: true, curto: true,
            ex: "Exemplo: \"Segunda a sexta depois das 19h, sábado de manhã.\" A simulação é por vídeo, então precisa ser um horário em que você consiga ficar em um lugar calmo." },
          { id: "ja_fez", tipo: "opcoes", rotulo: "Você já fez alguma entrevista para navio?", obrig: true,
            opcoes: ["Nunca fiz", "Já fiz e não passei", "Já fiz e passei"] },
          { id: "como_foi", tipo: "area", rotulo: "Como foi? Onde você sentiu que travou?", mostrarSe: ["ja_fez", "Já fiz e não passei"],
            ex: "Exemplo: \"Fiz pela ISMBR em março. Travei quando perguntaram sobre um cliente difícil e respondi curto demais.\" É por aí que a gente começa." },
          { id: "medo_entrevista", tipo: "area", rotulo: "O que mais te preocupa na entrevista?", obrig: true,
            ex: "Exemplo: \"Dar branco no inglês\", \"Não saber falar de mim\" ou \"Ficar nervoso na câmera\". Pode ser sincero: é o que eu vou atacar primeiro na simulação." }
        ]},

        { titulo: "Suas experiências de trabalho", ajuda: "É delas que saem as suas melhores respostas. Uma experiência por cartão, da mais recente para a mais antiga. Não precisa de todas: as 3 ou 4 mais importantes bastam.",
          campos: [c("experiencias"), c("pausas")] },

        { titulo: "O seu inglês", ajuda: "Seja honesto no nível. É com ele que eu ajusto o tamanho das respostas e o ritmo da simulação.",
          campos: [c("ingles"), c("ingles_prova"), c("outros_idiomas")] },

        { titulo: "Para as suas respostas", ajuda: "Responda em português, do seu jeito. Quanto mais real e específico, melhor fica o treino.",
          campos: [c("porque_navio"), c("o_que_sabe"), c("fortes_fraqueza"), c("pressao"), c("cliente_dificil"), c("cinco_anos"), c("salario")] }
      ];
    }
  };
})();
