// Barra de navegação de baixo.
// Quem define a barra (abas, ícones e visual) é o servidor, em lib/nav-html.mjs, e ele já a coloca em toda página.
// Este arquivo só cobre a página que chegar sem ela: pede a mesma barra em /api/nav, sem repetir a lista aqui.
(() => {
  if (window.__balituNav || window.top !== window) return; window.__balituNav = true;
  const ready = () => {
    document.body.classList.add('has-bnav');
    if (location.pathname === '/' || location.pathname === '/index.html') {
      const livros = document.querySelector('#bnav a[href="/balitu-books.html"] span');
      if (livros) livros.textContent = 'Gibiteca';
    }
  };
  const start = () => {
    if (document.getElementById('bnav')) return ready();
    fetch('/api/nav?p=' + encodeURIComponent(location.pathname), { credentials: 'same-origin', cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d || !d.html || document.getElementById('bnav')) return;
        const style = document.createElement('style'); style.textContent = d.css; document.head.append(style);
        document.body.insertAdjacentHTML('beforeend', d.html); ready();
      }).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
