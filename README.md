Publicado em: https://fannyloremberg.github.io/jho-bia-tinta-e-brilho/

# Jho & Bia · Tinta e Brilho — site (prévia local, não publicada)

Site estático em HTML, CSS e JavaScript puros (sem programas extras).
Abra `index.html` no navegador.

## Arquivos
- `index.html` — site público (início, quem somos, portfólio, serviços, como agendar, onde estamos).
- `agenda.html` — agenda interna do Jho e da Bia (não aparece no site para clientes; `noindex`).
- `js/config.js` — **o único arquivo para editar**: WhatsApp, Instagram, endereço, horário, dias fechados e URL da agenda.
- `js/app.js` — menu, portfólio, assistente **Ryu** (local, tamanho ou furos, ideia), acesso escondido dos donos.
- `js/agenda.js` — agenda (login, dia/semana, pedidos aguardando, Confirmar/Recusar).
- `css/style.css` — visual.
- `apps-script/Code.gs` — código da planilha do Google (mesmo modelo do Studio Vilela, planilha nova).
- `GUIA-AGENDA.txt` — passo a passo para ligar a agenda à planilha e criar as senhas.
- `img/` — logo/dragão, Ryu (recortado com fundo transparente), fotos do Jho (`img/jho`) e da Bia (`img/bia`).

## Acesso dos donos
Clientes nunca veem o botão da agenda. Na primeira vez, o Jho ou a Bia abre o site com `#area-estudio`
no fim do endereço (ou segura o dedo no logo do topo por 3 segundos), entra com nome e senha e marca
"Lembrar neste celular". Depois disso aparece um botão grande "📅 Agenda" no topo, só naquele celular.

## Senhas
Ficam só no Google (Propriedades do script `SENHA_JHO` e `SENHA_BIA`). Nunca no site.


## Vídeo do topo
No celular o site usa `video/hero-mobile.mp4` (retrato, 720×1280). No computador, `video/hero.mp4` (1280×720) mostra três fotos retrato lado a lado, preenchendo a largura, sem faixas pretas. Os dois são clips mudos em loop, montados com fotos reais deste estúdio, atrás do nome, com um véu escuro por cima. Se a pessoa preferir reduzir movimento, o site mostra o pôster correspondente (`video/hero-mobile-poster.jpg` ou `video/hero-poster.jpg`).

Para trocar por um vídeo filmado, substitua os arquivos em `video/` nos mesmos tamanhos.

## Cantinho Pokémon · JJ TCG Shop
Fotos em `img/pokemon/` (01–12 + logo). WhatsApp e Instagram da loja ficam em `js/config.js` (`WHATSAPP_POKEMON`, `INSTAGRAM_POKEMON`). Sem preços no site: consulte pelo WhatsApp.

## Fundo animado
Pequenos dragões estilizados (prata, carmim, roxo e ouro) atravessam o fundo da página, atrás do texto, no mesmo espírito das borboletas do Studio Vilela. No Cantinho Pokémon eles dão lugar a versos de cartas genéricas (verso liso, sem arte oficial) e a faiscas de energia. A camada ignora o toque (`pointer-events: none`). Se o celular estiver em “reduzir movimento”, quase param. Os desenhos ficam em `img/voo-dragao.svg`, `img/voo-dragao-2.svg` e `img/voo-carta.svg`.
