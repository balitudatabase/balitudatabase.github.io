// Fotos das pessoas (círculos com o nome embaixo): se alguma falhar — internet oscilando, Google Drive ocupado,
// PC ainda preparando a foto — ela tenta de novo sozinha, com pausas crescentes, até aparecer.
// Também tenta de novo todas as que faltam quando a internet volta ou a página volta para a tela.
(() => {
  if (window.__rostosDeNovo) return; window.__rostosDeNovo = true;
  const ROSTO = /\/api\/people\/face\?/;
  const faltando = new Set();
  function tentar(img) {
    const src = img.dataset.rostoSrc || img.getAttribute('src') || '';
    if (!ROSTO.test(src)) return;
    img.dataset.rostoSrc = src;
    const vez = Number(img.dataset.rostoVez || 0) + 1;
    img.dataset.rostoVez = vez;
    faltando.add(img);
    if (vez > 15) return;   // depois disso, só quando a internet voltar ou a página voltar para a tela
    img.removeAttribute('src');
    setTimeout(() => { if (img.isConnected) img.src = src; else faltando.delete(img); }, Math.min(20000, 1500 * 2 ** Math.min(vez - 1, 4)));
  }
  document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG') tentar(t); }, true);
  document.addEventListener('load', e => { const t = e.target; if (t && t.tagName === 'IMG' && faltando.has(t)) { faltando.delete(t); delete t.dataset.rostoVez; } }, true);
  const todasDeNovo = () => { for (const img of [...faltando]) { if (!img.isConnected) { faltando.delete(img); continue; } img.dataset.rostoVez = 0; img.src = img.dataset.rostoSrc; } };
  addEventListener('online', todasDeNovo);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) todasDeNovo(); });
})();
