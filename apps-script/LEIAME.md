# Apps Script do formulário v2: passo a passo (cerca de 5 minutos)

O formulário do site envia as respostas para um Apps Script. Ele grava a linha na planilha e manda o lead ao CRM.
A chave do CRM fica guardada no próprio Apps Script, nunca no site.

Planilha já criada: https://docs.google.com/spreadsheets/d/1QUcx7gfZymjL5rwYZWyHski8g8sNrq8wDvTwSR84pe8/edit
(aba "Respostas", com os cabeçalhos prontos)

## 1. Colar o código
1. Abra a planilha acima. Menu **Extensões > Apps Script**.
2. Apague o conteúdo de `Código.gs` e cole todo o arquivo `apps-script/formulario-v2.gs` deste repositório. Salve.

## 2. Guardar a chave do CRM
1. No Apps Script, clique na engrenagem **Configurações do projeto**.
2. Em **Propriedades do script > Adicionar propriedade**: nome `CRM_URL`, valor = o endereço da integração "Formulário DCPM v2" do CRM
   (o endereço completo está na nota privada da sessão: `side-session-notes/.../crm-formulario-v2.private.txt`; ou veja na tela Integrações do CRM).
3. Salvar propriedades.

## 3. Testar antes de publicar
1. No editor, escolha a função `testar` e clique em **Executar** (autorize quando pedir: planilha e conexão externa).
2. Deve aparecer uma linha nova na planilha com `crm_status` = `ok`, e um contato "Teste Formulario" no CRM.
   Depois apague essa linha de teste.

## 4. Implantar como app da web
1. **Implantar > Nova implantação > Tipo: App da Web**.
2. Executar como: **Eu**. Quem pode acessar: **Qualquer pessoa**.
3. Implantar e copiar o **URL do app da Web** (termina em `/exec`).

## 5. Ligar o site
No arquivo `aplicacao.html`, troque `COLE_AQUI_O_ENDERECO_DO_APPS_SCRIPT` pelo URL copiado e publique.
O URL do app não é segredo: sem a chave guardada no Apps Script ele não dá acesso ao CRM.

## Se o CRM falhar
A linha sempre fica na planilha. Na coluna `crm_status` aparece o erro. Para reenviar as que falharam,
execute a função `reenviarFalhas`.

## Se mudar uma regra (perfil, pontuação, opções)
A lógica fica em `aplicacao-regras.js` (usada no site e copiada no fim do `.gs`). Depois de editar, rode:
`sh apps-script/montar.sh` (gera o `formulario-v2.gs` novo), `node apps-script/teste-rotas.js`, e cole o `.gs` de novo no Apps Script (Implantar > Gerenciar implantações > editar > nova versão).

## Prévia local
`CRM_URL="..." node apps-script/teste-local.js` e abra http://localhost:8080/aplicacao?endpoint=http://localhost:8080/exec
(o código do `.gs` roda de verdade; a planilha vira o arquivo `saida-local.jsonl`, que não é versionado).

## Plano de Embarque dentro do painel (05/12/2026, ainda não publicado)
`plano-de-embarque.gs` ganhou `painelDoc_`: o painel lê o Google Doc cujo link está nas colunas `plano_embarque` e `sua_entrevista`
e mostra dentro do Meu Embarque, com botão de PDF. Nada muda na planilha: o link continua sendo colado como hoje.
Para publicar: colar o `.gs` no editor, rodar `testarDoc` uma vez (o Google pede a permissão de ler documentos),
Implantar > Gerenciar implantações > Nova versão, e só então subir `meu-embarque.html/.js/.css`.
O Doc não precisa mais estar compartilhado com o aluno. Prévia local: `node apps-script/teste-painel-local.js` (usa `exemplo-doc.json`).

## Painel novo e criar painel pelo menu (02/01/2027)
- Menu da planilha **Meu Embarque > Criar painel de aluno** (`onOpen`, `abrirCriarPainel`, `criarPainelAluno`): cria a linha na aba Painel
  com nome, e-mail, WhatsApp, plano, início, meta e cargo, e devolve o link pessoal. Um painel por e-mail: se já existe, devolve o mesmo link.
  A caixa "Mandar agora o e-mail de boas-vindas" vem marcada; desmarcada, nenhum e-mail de boas-vindas sai (você manda o link).
  O aluno abre o link e cai direto no painel, com um aviso dos termos de uso e o botão "Entendi".
- `rotinaPainel` avisa (e-mail e celular) na metade do prazo e quando faltam 2 dias ou menos: Plano de Embarque até o dia 10,
  primeira candidatura até o dia 14 (Sprint) ou 21 (Premium e VIP). Nada depois do prazo e no máximo um aviso por dia.
  Ficam anotados na coluna `avisos` como `pem`, `pe2`, `c1m`, `c12`.
- `detalhe_candidaturas` mostra o dia e a hora da entrevista marcada.
Para publicar: colar o `.gs` no editor, salvar, recarregar a planilha e abrir o menu uma vez (o Google pede a permissão de mostrar a janela),
Implantar > Gerenciar implantações > editar > Nova versão, e só então fazer o merge do site.
Prévia local: `node apps-script/teste-painel-local.js`.
