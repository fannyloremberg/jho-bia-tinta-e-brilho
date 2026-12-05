Publicado em: https://fannyloremberg.github.io/jho-bia-tinta-e-brilho/

# Jho & Bia · Tinta e Brilho — site (prévia local, não publicada)

Site estático em HTML, CSS e JavaScript puros (sem programas extras).
Abra `index.html` no navegador.

## Arquivos
- `index.html` — site público (início, quem somos, portfólio, serviços, como agendar, onde estamos).
- `agenda.html` — agenda interna do Jho e da Bia (não aparece no site para clientes; `noindex`).
- `js/config.js` — **o único arquivo para editar**: WhatsApp, Instagram, endereço, horário, dias fechados e URL da agenda.
- `js/app.js` — menu, portfólio, assistente **Ryu** (local, tamanho ou furos, ideia), acesso escondido dos donos.
- `js/agenda.js` — agenda (login, dia/semana, pedidos aguardando, Confirmar/Recusar, bloquear dia/horário, duração dos atendimentos).
- `css/style.css` — visual.
- `apps-script/Code.gs` — código da planilha do Google (mesmo modelo do Studio Vilela, planilha nova).
- `GUIA-AGENDA.txt` — passo a passo para ligar a agenda à planilha e criar as senhas.
- `img/` — logo/dragão, Ryu (recortado com fundo transparente), fotos do Jho (`img/jho`) e da Bia (`img/bia`).

## Acesso dos donos
Clientes nunca veem o botão da agenda. Na primeira vez, o Jho ou a Bia abre o site com `#area-estudio`
no fim do endereço (ou segura o dedo no logo do topo por 3 segundos), entra com nome e senha e marca
"Lembrar neste celular". Depois disso aparece um botão grande "📅 Agenda" no topo, só naquele celular.

## Bloqueios e duração (v13)
O Jho e a Bia bloqueiam dias inteiros ou faixas de horário na agenda (botão "🚫 Bloquear dia ou horário") e cada horário confirmado tem uma duração. Tudo fica na planilha (aba `Bloqueios` e coluna `duracao`). O Ryu lê só o que está ocupado, por `GET <URL>?acao=ocupados` (dias e faixas por profissional, sem nomes) e não oferece dias bloqueados nem horários dentro de um atendimento. Precisa do `apps-script/Code.gs` versão 13 ou 14 publicado (a 14 é mais rápida: cache de 45s no que está ocupado); com o código antigo o site funciona como antes (botões novos escondidos). Passo a passo em `GUIA-AGENDA.txt`, item 8.

## Senhas
Ficam só no Google (Propriedades do script `SENHA_JHO` e `SENHA_BIA`). Nunca no site.


## Vídeo do topo
O arquivo `video/hero.mp4` é um clipe mudo em loop (cerca de 12 s, 1280×720), no mesmo lugar do vídeo do Studio Vilela: atrás do nome, com um véu escuro por cima. Foi montado com fotos reais de tatuagem e piercing deste estúdio (sem texto na tela e sem som). Se a pessoa preferir reduzir movimento, o site mostra só o pôster (`video/hero-poster.jpg`).

Para trocar por um vídeo filmado (máquina de tatuagem, piercing em close, etc.), é só substituir `video/hero.mp4` e `video/hero-poster.jpg`, no mesmo tamanho.

## Cantinho Pokémon · JJ TCG Shop
Fotos em `img/pokemon/` (01–12 + logo). WhatsApp e Instagram da loja ficam em `js/config.js` (`WHATSAPP_POKEMON`, `INSTAGRAM_POKEMON`). Sem preços no site: consulte pelo WhatsApp.

## Fundo animado
A arte do dragão voando (`img/voo-dragao.webp`) atravessa o fundo da página devagar, atrás do texto, no mesmo espírito das borboletas do Studio Vilela (cerca de 5 no celular e 7 no computador). No Cantinho Pokémon eles dão lugar a versos de cartas genéricas (verso liso, sem arte oficial) e a faiscas de energia. A camada ignora o toque (`pointer-events: none`). Se o celular estiver em “reduzir movimento”, quase param. As cartas ficam em `img/voo-carta.svg`.
