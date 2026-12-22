// ===================================================================
// CONFIGURAÇÃO DO SITE — é o único arquivo que muda de um cliente para outro
// ===================================================================
window.CONFIG = {
  // URL do Apps Script (termina em /exec). Deixe vazio para o MODO DEMONSTRAÇÃO,
  // que funciona sem planilha e guarda tudo só no navegador.
  API_URL: '',

  // Endereço público do site de agendamento (usado no QR Code da plaquinha).
  // Ex.: 'https://seuusuario.github.io/agenda-mineiro/'
  SITE_URL: 'https://davicpc9-hub.github.io/agenda-mineiro/',

  // Usado enquanto carrega e no modo demonstração.
  // Com a planilha ligada, o nome vem da aba Config.
  NOME: 'Mineiro Studio Barber',
  SLOGAN: 'Agende seu horário em 30 segundos'
};
