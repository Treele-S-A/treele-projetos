# Contexto para IA — Portal de Projetos (controle de revisões)

Documentos: **`README.md`** (rodar local, fases), `docs/roteiro.md` (fases seguintes), `docs/hospedagem.md`,
`docs/vercel.md`, `docs/render.md`, `docs/permissoes.md`, `docs/nomenclatura.md`, `docs/modelo3d.md`,
`docs/chat.md`, `docs/notificacoes.md`, `docs/backup.md`, `docs/ata-analise-critica.md`, `docs/fornecedores.md`. Mapa de todos os sistemas:
`C:\GitHub\Desenvolvimento\MAPA_SISTEMAS.md`.

## Onde paramos

- **16/12/2026, leitor do QR em tela cheia com pinça:** o projeto aberto pelo QR ocupa a tela inteira e amplia com pinça (antes só pelos botões + e −), arrasta com um dedo, aproxima com toque duplo e redesenha o trecho visível na resolução da ampliação quando o dedo para, então dá para ler cota de prancha grande no celular. Celular deitado mostra a prancha inteira. `paginas/LeitorQr.tsx`, `docs/qr-code-obra.md`. Só frontend.

- **16/12/2026, QR Code do projeto na obra:** na página do documento, a equipe de obra e os coordenadores baixam uma folha A4 com o QR do projeto; quem escaneia vê sem login a revisão liberada vigente (link fixo `/q/<código>`), num leitor pdf.js sem botão de baixar, com marca d'água do acesso, e só depois de permitir a localização. Registro de acessos (12 meses) com distância até a obra; fora de 2 km avisa os coordenadores no sininho, sem e-mail, uma vez por QR por dia. Coordenador cancela o QR. Localização da obra nas configurações. `docs/qr-code-obra.md`, `api/qr.py`, `tests/test_qr.py`. Migração `c4e6a8b0d2f3`. Dependência nova: `pdfjs-dist` 4.10.38.

- **10/12/2026, logo da obra sem fundo:** ao enviar o logo, o navegador retira o fundo claro e liso (branco, quase branco, creme, cinza claro) antes de cortar as margens; a saída é sempre PNG transparente. Sem isso sobrava um retângulo no quadrinho do logo e a estampa do cartão virava um bloco (caso do VTR). Fundo escuro, colorido ou foto fica como veio; logo todo branco é recusado com explicação. `frontend/src/imagem.ts`. Logo enviado antes não é refeito: precisa subir de novo.

- **09/12/2026, nome da obra editável:** seção "Nome da obra" no topo das Configurações da obra (administrador). O código não muda, porque está no nome dos arquivos. Nome vazio ou com mais de 200 caracteres é recusado. `tests/test_nome_obra.py`. Sem migração.

- **09/12/2026, exportar requisitos do PRO-FL-005:** botão "Exportar requisitos" na tela de atas de análise crítica; escolhe uma ou mais disciplinas (as com bloco próprio na planilha) e baixa um PDF com os itens, para anexar ao contrato do projetista externo. `ata_pdf.requisitos`, rotas `/atas/requisitos` e `/atas/requisitos/pdf`, `tests/test_requisitos.py`. Sem migração.

- **03/12/2026, quadro de conflitos do Acervo só para quem é do ramo:** aparece para administrador, coordenador e o engenheiro responsável da obra; a equipe de obra, o projetista e o comercial não veem mais (pedido da chefia: "quem é leigo vai dar ruim"). O painel de conflitos do 3D não mudou.

- **26/11/2026, manter conectado na Microsoft:** a caixa "Manter conectado por 30 dias" passou a valer também no botão "Entrar com Microsoft Entra ID" (antes a sessão era sempre de 12 h): a tela manda `?manter=1` para `/auth/microsoft/start`, que guarda no cookie assinado do login, e o retorno cria o token longo. `tests/test_entrar_microsoft.py` simula a Microsoft.

- **25/11/2026, atas de mudança de projeto:** página nova no módulo Qualidade (coordenadores e administrador), com as obras e, em cada uma, "Enviar atas" (só PDF, qualquer nome, escolhendo a disciplina). O sistema nomeia na ordem de chegada por obra e disciplina (`SER-HID-AMP01-R00`), aceita revisões (R01, R02…) e exclusão de revisão ou da ata inteira. Não é a ata de análise crítica. `api/atas_mudanca.py`, `paginas/AtasMudanca.tsx`, `docs/atas-mudanca.md`, `tests/test_atas_mudanca.py`. Migração `b3d5f7a9c1e2`.

- **16/11/2026, conflitos do 3D no pedido de revisão e na ata:** no painel de conflitos, marcar vários e "Pedir correção (N)" abre um pedido (ou reprovação) por disciplina, cada um com os conflitos dela. O pedido de revisão leva, além da vista, o BCF desses conflitos com uma foto de cada, como anexo (baixa na página do documento). A ata da revisão que traz a correção ganha o quadro "Conflitos tratados nesta revisão", congelado no dia; conflito ainda aberto não impede ata conforme, mas o formulário avisa e sugere rodar a detecção com a revisão nova. A reprovação com conflitos os lista na "Solicitação de alterações" da ata da revisão reprovada. `services/conflitos_correcao.py`, `ConflitosDaAta.tsx`, `tests/test_conflitos_na_ata.py`. Migração `a2c4e6b8d0f1` (duas tabelas de ligação e `atas_analise.conflitos`).

- **12/11/2026, voltar ao acervo com filtros:** o Acervo guarda os últimos filtros de cada obra em `sessionStorage`; o "← Voltar ao acervo" do visualizador 3D e o link da obra na página do documento usam `enderecoAcervo()` (api.ts) e reabrem a lista filtrada.

- **12/11/2026, filtros do Acervo no endereço:** busca, disciplina, fase, status, formato, página e tamanho da página vão para a URL (`?q=&disciplina=&fase=&status=&tipo=&pagina=&por=`, com `replace`, sem passo a mais no histórico). Voltar de um documento pelo navegador traz a lista filtrada e na mesma posição de rolagem (guardada em `sessionStorage` por obra). O link copiado abre com os mesmos filtros.

- **10/11/2026, controle de acessos:** tela *Controle de acessos* (Configurações, coordenadores) com cada entrada no sistema: login com senha, login Microsoft e a volta de quem estava com a sessão de 30 dias aberta (a tela avisa em `POST /auth/acesso`, uma vez a cada 30 min). Administrador vê todos; coordenador, a equipe das obras que coordena. Eventos `login`/`acesso` da auditoria, com o dispositivo nos detalhes. `api/acessos.py`, `paginas/Acessos.tsx`, `tests/test_acessos.py`. Sem migração.

- **06/11/2026, filtro de status do Acervo por perfil:** a lista de status mostra só o que o perfil enxerga (`status_visiveis`). A equipe de obra fica com Todos, Liberado para obra e Obsoleto; Em revisão, Reprovada e Cancelado só para quem tem `ver_em_revisao`. O filtro olha a revisão atual do documento: Obsoleto não lista as revisões antigas de um projeto liberado, que ficam no histórico dele.

- **06/11/2026, checkup geral do site (04 a 06/11):** rodada de testes em todas as telas, com os 7 perfis, nos temas claro e escuro e na largura de celular; `backend/tests/test_checkup.py` reproduz os defeitos do servidor. Corrigido: permissões do projetista externo que vazavam (conflitos, vistas, chat, contagens) e lista de e-mails aberta a qualquer pessoa logada (ver `docs/permissoes.md`, "Limites reforçados"); horários e datas em UTC (`services/tempo.py` no servidor, `hojeLocal()` na tela); destaque dos conflitos no 3D (do segundo em diante, A e B saíam apagados porque a biblioteca mantém a opacidade anterior; focos passaram a ser em fila, vale o último clique); erros de validação em português (`app/erros_validacao.py`); limite de tentativas de login e de pedidos de acesso; conversa longa do chat (a 7ª pergunta falhava); IFC substituído mantinha o modelo 3D antigo; revisão nova com número menor que a última; textos ilegíveis no tema escuro (caixa do chat, checklist da ata, selo de revisão autorizada, notas de fornecedores); cronograma inutilizável no celular (o Gantt ficava com 31 px). Medição de contraste feita por script no navegador, tela a tela. Sem migração nova. Pendente de decisão do Vinícius: cabeçalhos de segurança em `vercel.json` (mexe na configuração da Vercel), `react-router` v7 (alerta moderado do `npm audit`, migração que quebra), editar disciplinas e papel de quem já está na equipe (hoje não há tela), e a vista de conflito reaberta não repetir a transparência da foto.

- **03/11/2026, cronograma: status e planejado × realizado; modelo = Treviso:** o % virou status (não iniciado, em andamento, concluído); colunas de início/término planejados (congelam quando a atividade começa) e realizados, com atraso em dias úteis e resumo de concluídas no prazo/com atraso. O modelo de cronograma novo passou a ser o do TRE (48 atividades, 7 fases), sem drenagem (28), aprovação nas concessionárias (33) e a fase da CEF; essas linhas também saíram dos cronogramas do UNO e do TRE em produção, a pedido. Migração `f3c5e7a9b1d4`.

- **03/11/2026, "Perguntar ao acervo" na barra do topo:** o botão do chat saiu do canto inferior direito (cobria tabelas) e foi para a barra superior, ao lado do nome da pessoa, por portal (`#vaga-assistente` em App.tsx).

- **03/11/2026, cronograma de projetos em Gantt (PRO-FL-001):** novo item em Qualidade, só para coordenadores da obra (administrador incluso). Um cronograma por obra, criado vazio ou pelo modelo de 56 atividades em 8 fases compilado da PRO-FL-001 e do macrofluxo do Vivere Due, com as predecessoras. Datas em dias úteis calculadas no servidor (TI/II/TT com defasagem, "não iniciar antes de" ao arrastar a barra, folga e caminho crítico). Tabela editável estilo MS Project, barras arrastáveis, fases recolhíveis, exportação CSV. Durações do modelo são estimativas para os coordenadores ajustarem. Detalhes em `docs/cronograma.md`. Em tela cheia como o 3D (menu recolhe sozinho) e com a tabela em três tamanhos (completa, compacta, só nomes), lembrando a escolha.

- **03/11/2026, câmera em todos os conflitos:** só o primeiro conflito clicado saía bem enquadrado; nos seguintes, a caixa da região somava as peças de todos os conflitos já clicados e a câmera se afastava. A região agora usa só as peças do conflito clicado. Testado com os modelos do SER (HID × EST, 71 conflitos): o conflito clicado em quarto lugar fica igual a quando é o primeiro. Também apagados de produção, a pedido, os documentos de teste SER-EST-PE-TESTE e SER-HID-PE-TESTE (cópias de 21/10).

- **03/11/2026, visualizador 3D em tela cheia de novo:** com a barra superior de 62 px da moldura nova, o 3D ficava menor e a página rolava por trás dele; a roda do mouse apertada disparava a rolagem automática do navegador. Agora, em `/modelos`, o menu recolhe sozinho (o logo traz de volta), a área perde a margem e o 3D ocupa toda a altura abaixo da barra; a roda apertada não rola mais a página. Ao sair do 3D, o menu volta. Também conferido o SER: os 10 modelos estão alinhados entre si e os pavimentos agrupam em 20 andares (Subsolo a Cobertura).

- **30/10/2026, integração para publicação:** as melhorias locais de interface, tema, perfil e seletor de obra foram mescladas aos quatro commits recentes do estágio de projetos (tipos de acesso, solicitações externas, chat e 3D). Build do frontend e suíte do backend passaram após o rebase. Próximo passo: publicar a `main` e verificar a implantação; pendente com a TREELE: homologar o visual e a edição de perfil em produção. `.env`, `.env1`, `.env.local` e a configuração local de banco/S3 não entram no Git.

- **30/10/2026, seletor de obra e carimbo:** o seletor nativo da barra lateral foi substituído por uma lista própria com destaque da obra ativa, contraste em temas claro/escuro, fechamento por clique externo/Escape e animação leve. O carimbo de liberação no tema escuro deixou de usar `mix-blend-mode:multiply` e ganhou tinta verde clara legível sobre fundo escuro. Build validado; homologar no localhost. Sem commit/publicação.

- **30/10/2026, PDFs no localhost:** preview usava PostgreSQL de produção, mas `STORAGE_BACKEND=local` com pasta temporária vazia; por isso documentos retornavam 404. Confirmado em leitura que o PDF de MIL existe no S3 de produção. API local reiniciada com `STORAGE_BACKEND=s3` e variáveis S3 já fornecidas no `vercel-producao.env`, sem copiar credenciais ao Git e mantendo `--lifespan off`. `/saude` por localhost e IP responde `storage=s3`; URL pré-assinada para o PDF retornou HTTP 206 `application/pdf`. Usuário precisa reabrir o documento a partir do sistema para obter novo link. Sem commit/publicação.

- **30/10/2026, contraste do tema escuro:** ajustadas cores de estados e fundos de cartões, campos, avisos e controles que permaneciam claros. No visualizador 3D, lista de modelos, propriedades, vistas, BCF, conflitos, menu de contexto e formulários receberam superfícies e texto legíveis. Canvas BIM/IFC e capas/logos das obras não foram alterados. Build frontend validado; falta homologação visual pelo usuário no localhost. Sem commit/publicação.

- **30/10/2026, API no acesso pela LAN:** a API estava ativa, mas o processo Vite havia herdado `VITE_API=http://127.0.0.1:8000` do ambiente do shell, prevalecendo sobre `frontend/.env.local`. Isso fazia o outro PC chamar a própria porta 8000. Vite reiniciado com `VITE_API=/api` explicitamente; o módulo servido confirma `/api` e `http://192.168.0.160:5173/api/saude` responde 200. No outro PC, recarregar sem cache. Sem commit/publicação.

- **30/10/2026, menu de Projetos:** abertura e recolhimento da barra lateral suavizados no padrão do RH, com transição da largura, deslocamento curto e fade; no mobile a altura também anima. Mantido o giro do ícone e respeitada a preferência por movimento reduzido. Validar visualmente no localhost. Sem commit/publicação a pedido do usuário.

- **30/10/2026, localhost em rede:** Vite de Projetos escuta em `0.0.0.0:5173`; `frontend/.env.local` usa `VITE_API=/api` para encaminhar chamadas ao backend local em `127.0.0.1:8000`. O IP atual do host é `192.168.0.160`. O backend local usa o banco PostgreSQL de produção no schema `treele`, com `--lifespan off` para não executar migrações na inicialização. A porta 5173 respondeu pelo IP na própria máquina. **Pendente com a TI:** abrir no Firewall do Windows a porta TCP 5173 para a rede confiável; a tentativa automática foi negada por falta de privilégio de administrador. Acesso Microsoft pelo IP não funciona com o redirect local `localhost:8000`; no outro PC, usar e-mail e senha ou configurar um endereço HTTPS apropriado. Sem commit/publicação a pedido do usuário.

- **30/10/2026:** frontend local atualizado no padrão visual do RH: entrada com foto integral gerada da equipe de projetos/obra e cartão central, ícone amarelo oficial do sistema também na aba do navegador, moldura clara com blur leve e ícone que recolhe/expande o menu com giro. Build validado. O preview da API em `localhost:8000` usa uma cópia SQLite em `%TEMP%` feita por backup somente leitura de `backend/data/treele-local.db`, com armazenamento local isolado; o banco original não foi alterado. A conta `ti@treele.com.br` está ativa na cópia. Sem commit/publicação a pedido do usuário.
- **30/10/2026, revisão Entra ID local:** `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID` e `ENTRA_CLIENT_SECRET` estão presentes; o início redireciona para Microsoft e o callback chega a `localhost:8000` com cookie. O diagnóstico seguro mostrou **HTTP 401 / `invalid_client` / AADSTS7000215** na troca do código. A produção foi consultada somente para comparar o início do OAuth: **Tenant ID e Client ID são iguais aos locais**, e o usuário confirma que o login de produção funciona. Portanto o problema está no **Value do Client Secret local**. O preview foi reiniciado sem access log. **Pendente com a TI:** obter o Value válido existente ou criar um segredo separado para desenvolvimento no mesmo aplicativo Entra, atualizar apenas `backend/.env`, sem enviar o segredo no chat; reiniciar a API e testar novamente. Nenhum segredo foi alterado nesta revisão.
- **30/10/2026, exportação Vercel:** CLI autenticada como TI vinculou o projeto local `treele2/treele-projetos` para consulta e confirmou que `ENTRA_CLIENT_SECRET` existe em Production com tipo **Secret**. `vercel env run -e production` informou que valores desse tipo **não podem ser extraídos**; o arquivo `vercel-producao.env` fornecido pelo usuário é de 14/10 e não tem variáveis `ENTRA_*`. Nada foi exportado para o backend local, e a mudança automática do CLI em `.gitignore` foi revertida. Próximo passo: usar um Value guardado ou criar um segredo separado para localhost no mesmo registro Entra.
- **Próximo passo visual:** homologar em `http://localhost:5173/`; o trabalho funcional e as pendências da TREELE seguem abaixo.
- **29/10/2026:** no ar:
  - a **ata de análise crítica (PRO-FL-005 / modelo ENG-FL-001)**, obrigatória antes de liberar para obra, com PDF;
  - o campo **endereço** da obra;
  - o módulo **Fornecedores de projetos (PRO-FL-002)**: cadastro, qualificação documental e avaliação de desempenho,
    com os 2 fornecedores da planilha importados;
  - o **menu lateral** em três módulos, Projetos, Configurações e Qualidade, cada um com o título acima da linha.
  - **30/10/2026:** os **tipos de acesso** (administrador, comercial, todas as obras, obra específica), editáveis em
    Usuários. Os 97 acessos da planilha de cargos foram cadastrados, e cada pessoa entra com a conta Microsoft.
  - **30/10/2026:** **solicitação de acesso** para quem é de fora do domínio @treele (projetista ou comercial):
    pedido na tela de entrada, aprovação em Configurações → Solicitações de acesso, projetista só nas obras e
    disciplinas aprovadas. Módulos: Configurações e Qualidade só do administrador (com as exceções em
    `docs/permissoes.md`).

  Detalhes em `docs/ata-analise-critica.md`, `docs/fornecedores.md` e `docs/permissoes.md` (tipo de acesso).
- **Próximo passo:** a TREELE usar a ata e os fornecedores e dizer o que ajustar. Depois, seguir `docs/roteiro.md`.
- **Pendente com a TREELE:**
  - preencher o endereço das obras já cadastradas (Configurações da obra);
  - cadastrar os demais fornecedores;
  - confirmar se a sondagem fica com Fundação (FUN) e se o desempenho de vedação (VED) fica com Arquitetura.

## O que é
Gestão de revisões de projetos de engenharia e arquitetura: nomenclatura padronizada, catálogo por
obra/disciplina/fase/formato, status de liberação, trilha de auditoria, visualizador 3D (IFC, BCF, conflitos) e
login Microsoft Entra ID.

## Onde está
- Produção: **https://projetos.treele.com.br** (Vercel `treele-projetos`, time `treele2`; ver `docs/vercel.md` e
  `docs/render.md` para a parte do servidor). GitHub `Treele-S-A/treele-projetos`, branch `main`.
- Stack: API **FastAPI** (Python 3.12, `backend/`) + interface **Vite** (`frontend/`). Local: SQLite em
  `backend/data/`. Também há `Dockerfile`, `docker-compose.yml`, `render.yaml`, `index.py` (entrada na Vercel).
- Backup: `.github/workflows/backup.yml`. Variáveis em `.env.example` (`SECRET_KEY`, `ADMIN_EMAIL`,
  `STORAGE_BACKEND`, `BASE_URL`, `CORS_ORIGINS`…). Nunca commitar `.env`/`.env.local`.

## Mapa do código
| Pasta | Conteúdo |
|---|---|
| `backend/` | API (app.main), modelos, scripts (`dados_demo.py`) |
| `frontend/` | Interface |
| `deploy/` | Apoio de publicação |
| `docs/` | Documentação por tema |

## Histórico

Uma linha por trabalho, a mais recente no fim: `AAAA-MM-DD · pessoa · IA usada · o que mudou · commit`.

- 2026-10-28 · TI (titreele) · Claude Code · criado este `CONTEXTO_IA.md`, `CLAUDE.md` e `AGENTS.md` com as regras obrigatórias de registro · (este commit)
- 2026-10-29 · Estágio de projetos (Vinícius) · Claude Code · ata de análise crítica PRO-FL-005 obrigatória antes de liberar para obra: checklist por disciplina, lista de atas no menu e link na revisão · (este commit)
- 2026-10-29 · Estágio de projetos (Vinícius) · Claude Code · ata: caixa "Marcar todos como S" no topo do checklist, no lugar do "Restantes: S" de cada grupo · (este commit)
- 2026-10-29 · Estágio de projetos (Vinícius) · Claude Code · ata no modelo ENG-FL-001 (itens analisados, solicitação de alterações com a reprovação, analisado por) e endereço da obra, obrigatório ao criar · (este commit)
- 2026-10-29 · Estágio de projetos (Vinícius) · Claude Code · ata em PDF (Ver PDF / Baixar PDF na página da ata), gerado no servidor no modelo ENG-FL-001 com ReportLab · (este commit)
- 2026-10-29 · Estágio de projetos (Vinícius) · Claude Code · módulo Fornecedores de projetos (PRO-FL-002) com avaliação de desempenho; menu lateral em três módulos (Projetos, Configurações, Qualidade) · (este commit)
- 2026-10-30 · Estágio de projetos (Vinícius) · Claude Code · tipo de acesso editável (novo: usuário de todas as obras), usuário sem senha entra com a Microsoft; cadastro dos 97 acessos da planilha de cargos · (este commit)
- 2026-10-30 · Estágio de projetos (Vinícius) · Claude Code · solicitação de acesso para externos (projetista por obra e disciplina, comercial), login de fora do domínio barrado com convite; Configurações e Qualidade só do administrador · (este commit)
- 2026-10-30 · Estágio de projetos (Vinícius) · Claude Code · chat: avaliações revistas — limite de tokens 2048 → 16000 (o raciocínio do Haiku 5.5 gastava tudo e a resposta saía vazia) e endereço da obra vindo do cadastro · (este commit)
- 2026-10-30 · Estágio de projetos (Vinícius) · Claude Code · 3D: câmera do conflito vai à região real das peças (conflitos antigos apontavam longe); pavimentos sem os vazios, agrupados por andar e com nome limpo · (este commit)
- 2026-10-30 · TI · Codex · visual local do portal e login ajustado ao cartão central do RH · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · favicon amarelo de Projetos e CHANGELOG.md local · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · API local passou a usar cópia isolada do banco local com a conta TI ativa, sem alterar o original · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · revisão do Entra local; AADSTS7000215 identificado e log seguro da troca do token · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · Vercel confirma segredo de produção não exportável; aguardando Value ou segredo local separado · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · perfil/tema e menu do usuário no frontend local; Vite aberto à LAN com proxy /api, firewall pendente de privilégio administrativo · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · menu lateral de Projetos com transição de largura, deslocamento e fade inspirada no RH · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · corrigido VITE_API herdado no processo local; frontend LAN agora chama /api pela mesma origem · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · corrigido contraste do modo escuro nas telas gerais e nos painéis do visualizador 3D · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · API local passou a usar S3 de produção com o banco já configurado; PDF validado por URL assinada · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · seletor de obra repaginado e carimbo de liberação legível no tema escuro · sem commit a pedido do usuário
- 2026-10-30 · TI · Codex · melhorias locais integradas aos commits novos de Projetos, com build e testes validados · 1251c4c (antes do ajuste final)
- 2026-11-03 · Vinícius · Claude · visualizador 3D volta a ocupar a tela toda na moldura nova; roda apertada não rola a página · 9e235e8
- 2026-11-03 · Vinícius · Claude · câmera enquadra cada conflito como o primeiro; apagados os documentos SER-*-TESTE · b1f8826
- 2026-11-03 · Vinícius · Claude · cronograma de projetos em Gantt (PRO-FL-001) no módulo Qualidade, só coordenadores · e68121b
- 2026-11-03 · Vinícius · Claude · cronograma em tela cheia e tabela em três tamanhos · 4b72ca4
- 2026-11-03 · Vinícius · Claude · botão "Perguntar ao acervo" na barra do topo · bf6826f
- 2026-11-03 · Vinícius · Claude · cronograma: status, planejado × realizado e modelo do Treviso; exclusões no UNO e TRE · 5d74e97
- 2026-11-03 · Vinícius · Claude · chat: sugestões e respostas legíveis no tema escuro · (este commit)
- 2026-11-06 · Vinícius · Claude · checkup geral: permissões do projetista externo, datas em UTC, destaque dos conflitos no 3D, erros em português, limite de login, tema escuro e celular · (este commit)
- 2026-11-06 · Vinícius · Claude · Acervo: filtro de status mostra só as opções que o perfil enxerga · (este commit)
- 2026-11-10 · Vinícius · Claude · controle de acessos: cada entrada no sistema, com horário e dispositivo, para os coordenadores · (este commit)
- 2026-11-12 · Vinícius · Claude · Acervo: filtros no endereço; voltar do documento mantém a lista filtrada · (este commit)
- 2026-11-12 · Vinícius · Claude · Voltar ao acervo do 3D e do documento mantém os filtros · (este commit)
- 2026-11-16 · Vinícius · Claude · conflitos do 3D no pedido de revisão (vários por pedido, BCF com fotos anexado) e na ata · c47f49f
- 2026-11-25 · Vinícius · Claude · atas de mudança de projeto no módulo Qualidade · b5b1e73
- 2026-11-25 · Vinícius · Claude · chat: link dentro de negrito volta a ser clicável (avaliação 👎 de 12/11) · df74dfc
- 2026-11-26 · Vinícius · Claude · manter conectado por 30 dias também na entrada pela Microsoft · d8a5e5a
- 2026-12-03 · Vinícius · Claude · quadro de conflitos do Acervo só para administrador, coordenador e engenheiro responsável · 4dc7954
- 2026-12-09 · Vinícius · Claude · exportar requisitos do PRO-FL-005 por disciplina em PDF, para contrato de projetista · dc427b8
- 2026-12-09 · Vinícius · Claude · nome da obra editável nas configurações · 6064f4a
- 2026-12-10 · Vinícius · Claude · logo da obra: fundo claro retirado no envio · eec14cf
- 2026-12-16 · Vinícius · Claude · QR Code do projeto na obra, com leitor sem login, localização e aviso fora de 2 km · 3631837
- 2026-12-16 · Vinícius · Claude · leitor do QR em tela cheia, com pinça, toque duplo e nitidez na ampliação · (este commit)
