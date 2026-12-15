// Balitu World's foi refeito (2026-12-15): o jogo agora é /balitu-world/jogo.js, carregado pela página nova.
// Se este arquivo foi carregado, a página guardada no aparelho é a antiga: recarrega uma vez para pegar a nova.
(() => {
  if (document.querySelector('script[src*="balitu-world/jogo.js"]')) return;
  try { if (sessionStorage.getItem('bw2-recarregou')) return; sessionStorage.setItem('bw2-recarregou', '1'); } catch {}
  location.replace('/balitu-online.html?v=2&t=' + Date.now());
})();
