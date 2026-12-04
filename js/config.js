/* =====================================================================
   CONFIGURAÇÃO DO SITE — Jho & Bia · Tinta e Brilho
   ---------------------------------------------------------------------
   Este é o ÚNICO arquivo que você precisa mexer para trocar:
   WhatsApp, horários, endereço e a ligação com a planilha (agenda).
   Mude só o que está entre as aspas "..." e salve.
   ===================================================================== */
var CONFIG = {

  /* WhatsApp: só números, começando com 55 + DDD + número. */
  WHATSAPP_JHO: "5511942766770",      // Jho · tatuagem  · (11) 94276-6770
  WHATSAPP_BIA: "5511945278722",      // Bia · piercing  · (11) 94527-8722

  INSTAGRAM_JHO: "https://www.instagram.com/jonathan._.tattoo/",
  INSTAGRAM_BIA: "https://www.instagram.com/biapiercingstudio/",

  /* Cantinho Pokémon · JJ TCG Shop (cartas e pacotes).
     WhatsApp: por enquanto é o mesmo do Jho; troque se a loja tiver um número só dela. */
  WHATSAPP_POKEMON: "5511942766770",
  INSTAGRAM_POKEMON: "https://www.instagram.com/j.jtcg/",

  /* Endereço (o mesmo do Studio Vilela). */
  ENDERECO: "R. Padre Marçal, 112 - Centro, São Roque - SP, CEP 18120-000",

  /* HORÁRIO (confirmado: igual ao Studio Vilela, somente com horário marcado).
     Cada linha vira uma linha da tabela de horários do site. */
  HORARIO: [
    ["Terça a sábado", "Somente com horário marcado"],
    ["Domingo e segunda", "Fechado"]
  ],
  /* Frase curta usada pelo Ryu e no topo da seção de horário. */
  HORARIO_RESUMO: "Terça a sábado, somente com horário marcado. Domingo e segunda, fechado.",
  /* Dias FECHADOS (o Ryu não deixa escolher esses dias).
     0 = domingo, 1 = segunda, 2 = terça, 3 = quarta, 4 = quinta, 5 = sexta, 6 = sábado */
  DIAS_FECHADOS: [0, 1],

  /* AGENDA (planilha do Google). Cole aqui a URL do "App da Web" do Apps Script.
     Enquanto ficar vazia, a agenda funciona em MODO DEMONSTRAÇÃO.
     As senhas NÃO ficam aqui: ficam escondidas no Google (veja GUIA-AGENDA.txt). */
  AGENDA_WEB_APP_URL: "https://script.google.com/macros/s/AKfycbzSIj4pLyeKi1t2qN9SndfUCoi1WxOWK1zuwTi-LOVFbG1gQvk4mDFmnDq7mv4S4X1nbw/exec"
};
