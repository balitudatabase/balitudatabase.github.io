(() => {
  const section = document.getElementById('pcGames');
  const list = document.getElementById('pcGamesList');
  if (!section || !list) return;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);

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
      list.innerHTML = games.map(game => `
        <article class="gx-pc-card" data-game-id="${esc(game.id)}">
          <span class="gx-pc-icon" aria-hidden="true">💻</span>
          <span class="gx-pc-copy">
            <strong>${esc(game.title)}</strong>
            <small>${esc(game.genre || 'Jogo para PC')} · ${esc(game.description || '')}</small>
          </span>
          <span class="gx-pc-platform">${esc(game.platform || 'PC')}</span>
        </article>`).join('');
      section.hidden = false;
    })
    .catch(() => { section.hidden = true; });
})();
