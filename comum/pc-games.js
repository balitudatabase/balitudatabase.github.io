(() => {
  const section = document.getElementById('pcGames');
  const list = document.getElementById('pcGamesList');
  const player = document.getElementById('pcPlayer');
  const frame = document.getElementById('pcGameFrame');
  if (!section || !list || !player || !frame) return;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const browserUrl = value => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'shellbear.me' && url.pathname === '/aoe2/' ? url.href : '';
    } catch { return ''; }
  };

  const startGame = game => {
    const url = browserUrl(game?.playUrl);
    if (!url) return;
    document.getElementById('pcPlayerTitle').textContent = game.title || 'Age of Empires II';
    if (frame.dataset.src !== url) {
      frame.src = url;
      frame.dataset.src = url;
    }
    player.hidden = false;
    player.setAttribute('aria-hidden', 'false');
    document.getElementById('pcGameClose').focus();
  };

  const closeGame = () => {
    const active = list.querySelector('[data-game-id="age-of-empires-ii"]');
    player.hidden = true;
    player.setAttribute('aria-hidden', 'true');
    active?.focus();
  };

  document.getElementById('pcGameClose').addEventListener('click', closeGame);
  document.getElementById('pcGameFullscreen').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await player.requestFullscreen();
    } catch { /* O navegador pode bloquear a tela cheia; o jogo continua no quadro. */ }
  });
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-game-id]');
    if (!button) return;
    const game = button._pcGame;
    if (game) startGame(game);
  });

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
        return `
        <button type="button" class="gx-pc-card" data-game-id="${esc(game.id)}" aria-label="Jogar ${esc(game.title)} no navegador">
          <span class="gx-pc-icon" aria-hidden="true">💻</span>
          <span class="gx-pc-copy">
            <strong>${esc(game.title)}</strong>
            <small>${esc(game.genre || 'Jogo para PC')} · ${esc(game.description || '')}</small>
          </span>
          <span class="gx-pc-open">Jogar no navegador</span>
        </button>`;
      }).join('');
      games.forEach((game, index) => { list.children[index]._pcGame = game; });
      section.hidden = false;
    })
    .catch(() => { section.hidden = true; });
})();
