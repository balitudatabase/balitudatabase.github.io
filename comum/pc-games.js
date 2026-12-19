(() => {
  const list = document.getElementById('pcGamesList');
  if (!list) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const onlineUrl = value => {
    try {
      const url = new URL(value);
      return url.origin === 'https://aoe2.aestech.org' && url.pathname === '/index.html' &&
        !url.username && !url.password && !url.search && !url.hash ? url.href : '';
    } catch { return ''; }
  };
  fetch('pc-games.json', {cache: 'no-store'})
    .then(response => response.ok ? response.json() : null)
    .then(database => {
      const games = Array.isArray(database?.games) ? database.games.filter(game => onlineUrl(game.playUrl)) : [];
      if (!games.length) return;
      list.innerHTML = games.map(game => `<a class="gx-pc-card" href="${esc(onlineUrl(game.playUrl))}" target="_blank" rel="noopener noreferrer">
        <span class="gx-pc-icon" aria-hidden="true">🏰</span>
        <span class="gx-pc-copy"><strong>${esc(game.title)}</strong><small>${esc(game.description)}</small></span>
        <span class="gx-pc-open">Jogar online ↗</span></a>`).join('');
    })
    .catch(() => { /* O link inicial continua disponível sem o catálogo. */ });
})();
