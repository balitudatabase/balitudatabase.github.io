(() => {
  const section = document.getElementById('pcGames');
  const list = document.getElementById('pcGamesList');
  if (!section || !list) return;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const steamUrl = value => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'store.steampowered.com' ? url.href : '';
    } catch { return ''; }
  };

  fetch('pc-games.json', {cache: 'no-store'})
    .then(response => {
      if (!response.ok) throw new Error('Catálogo de PC indisponível');
      return response.json();
    })
    .then(database => {
      const games = Array.isArray(database?.games) ? database.games : [];
      if (!games.length) {
        section.hidden = true;
        return;
      }
      list.innerHTML = games.map(game => {
        const link = steamUrl(game.storeUrl);
        const tag = link ? 'a' : 'article';
        const attrs = link
          ? `href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="Ver ${esc(game.title)} no Steam"`
          : `data-game-id="${esc(game.id)}"`;
        return `
        <${tag} class="gx-pc-card" ${attrs}>
          <span class="gx-pc-icon" aria-hidden="true">💻</span>
          <span class="gx-pc-copy">
            <strong>${esc(game.title)}</strong>
            <small>${esc(game.genre || 'Jogo para PC')} · ${esc(game.description || '')}</small>
          </span>
          <span class="gx-pc-open">${link ? 'Ver no Steam ↗' : esc(game.platform || 'PC')}</span>
        </${tag}>`;
      }).join('');
      section.hidden = false;
    })
    .catch(() => { section.hidden = true; });
})();
