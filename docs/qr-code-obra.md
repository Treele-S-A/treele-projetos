# QR Code do projeto na obra

Desde 16/12/2026. A equipe de obra imprime uma folha A4 com o QR Code de um
projeto e cola na parede do setor que usa aquele projeto. O empreiteiro
escaneia com o celular e vê o projeto, sem login. Quando sai revisão nova, a
mesma folha já abre a nova.

## Quem faz o quê

- **Baixar a folha**: equipe de obra, coordenador e administrador, na página do
  documento (seção "QR Code para a obra", que só aparece com revisão liberada).
  O QR é criado na primeira vez; imprimir de novo traz o mesmo código.
- **Ver os acessos e cancelar o QR**: coordenador e administrador. Cancelar faz
  as folhas impressas pararem de abrir na hora e gera um código novo.
- Projetista e comercial não veem a seção.

## A folha

A4, com a logo e as três cores da marca, o nome da obra, o código, o título e a
disciplina do projeto, o QR com cerca de 13 cm e a instrução de uso. Não traz
número de revisão, porque a folha fica colada e o código sempre abre a
vigente. Fonte Helvetica (as fontes do site não estão disponíveis para o
gerador de PDF).

## O que o empreiteiro vê (`/q/<código>`)

1. O projeto (obra, código, título) e o aviso: "Para abrir o projeto, a Treèle
   registra a localização e o horário deste acesso".
2. "Ver o projeto" pede a localização. **Sem permitir, não abre**: a tela
   explica como liberar no iPhone e no Android.
3. O projeto ocupa a tela inteira, desenhado no próprio site (pdf.js, build
   "legacy", que roda em celular antigo). Na barra de cima ficam o código e
   "R03 · vigente"; o "i" mostra obra, título, disciplina, data de liberação e
   o texto do acesso. Cada página leva a marca d'água "Uso exclusivo da obra
   SER · Treèle · data hora · acesso nº N".
4. Amplia com **pinça**, arrasta com um dedo (com embalo) e o **toque duplo**
   aproxima três vezes no ponto tocado (outro toque duplo volta). "Ajustar à
   tela" aparece quando está ampliado. A prancha abre inteira na tela; com o
   celular deitado ela cabe de altura, e girar sem estar ampliado reencaixa.
   No computador: roda do mouse rola, Ctrl + roda (ou pinça do touchpad)
   amplia, e há botões + e −. No Android há botão de tela cheia (o iPhone não
   deixa site esconder a barra do Safari).

Como fica nítido: durante o gesto a página só muda de escala (rápido, mas
borrado); quando o dedo para, o trecho que está na tela, com uma folga em
volta, é redesenhado na resolução da ampliação (até 8 milhões de pixels). A
ampliação vai até uns 2,5 px de tela por ponto do PDF (no mínimo 6×), o que
deixa ler texto de 2 mm de uma prancha A0. Páginas longe da tela só são
desenhadas quando chegam perto, para não estourar a memória do celular.

Não há botão de baixar nem de imprimir, o toque longo e o menu do botão direito
não salvam a imagem, e o endereço do PDF que o servidor entrega vale 5 minutos.
Escolha da TREELE (opção B): o arquivo chega à memória do celular para ser
desenhado, então alguém com conhecimento técnico ainda conseguiria extraí-lo;
o print da tela sempre é possível e leva a marca d'água com o número do acesso.

Só abre revisão **liberada para obra**. Sem ela, a tela avisa. QR cancelado
responde "Este QR Code foi cancelado".

## Localização e aviso

- A localização da obra fica em **Configurações da obra → Localização da obra**
  (latitude, longitude, como o Google Maps copia). Sem ela, os acessos ficam
  registrados sem distância e sem aviso.
- Cada acesso grava data, hora, revisão, latitude, longitude, precisão do GPS,
  distância até a obra e o tipo de aparelho. Situação: na obra (até 2 km), fora
  da obra, localização imprecisa (fora pela leitura, mas o erro do GPS cobre a
  diferença) ou obra sem localização.
- **Fora da obra** avisa os coordenadores da obra no sininho, sem e-mail, uma
  vez por QR por dia. O aviso leva ao registro de acessos na página do
  documento.
- O registro é apagado depois de 12 meses (LGPD), a cada novo acesso.

## Código

- `backend/app/api/qr.py` (rotas e regras), `services/qr_pdf.py` (a folha,
  com o QR do reportlab), modelos `QrDocumento` e `AcessoQr`, campos
  `Obra.latitude/longitude`; migração `c4e6a8b0d2f3`.
- Rotas: `GET /documentos/{id}/qr`, `GET /documentos/{id}/qr/pdf`,
  `POST /documentos/{id}/qr/cancelar`, `GET /documentos/{id}/qr/acessos`; sem
  login: `GET /publico/qr/{código}` e `POST /publico/qr/{código}/abrir`.
- Tela: `frontend/src/QrDaObra.tsx` (página do documento),
  `paginas/LeitorQr.tsx` (o leitor, carregado à parte em `main.tsx`, fora da
  sessão). Testes: `backend/tests/test_qr.py`.
