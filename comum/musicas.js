(() => {
  const $ = selector => document.querySelector(selector);
  const list = $('#songList'), crumb = $('#breadcrumb'), backToCollections = $('#backToCollections'), player = $('#player'), audio = $('#audio'), title = $('#songTitle');
  const previous = $('#previous'), next = $('#next'), favorite = $('#favorite'), speedButton = $('#speedButton'), speedMenu = $('#speedMenu');
  const category = $('#category'), categoryButton = $('#categoryButton'), categoryRow = $('#categoryRow'), closePlayer = $('#closePlayer'), showFavorites = $('#showFavorites');
  const favoritesKey = 'juca-play-favorite-songs';
  let queue = [], current = null, activeCollection = '';
  const escapeHtml = value => String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const favorites = () => { try { return JSON.parse(localStorage.getItem(favoritesKey) || '[]'); } catch { return []; } };
  const saveFavorites = value => localStorage.setItem(favoritesKey, JSON.stringify(value));
  const isFavorite = item => !!item && favorites().some(saved => saved.id === item.id);
  const updateFavorite = () => { const active = isFavorite(current); favorite.textContent = active ? '♥' : '♡'; favorite.setAttribute('aria-label', active ? 'Remover dos favoritos' : 'Adicionar aos favoritos'); };

  function wireEntries() {
    list.querySelectorAll('[data-folder]').forEach(button => button.addEventListener('click', () => {
      const folder = button.dataset.folder || '';
      if (folder.startsWith('collection:')) load('', folder.slice('collection:'.length));
      else load(folder, activeCollection);
    }));
    list.querySelectorAll('[data-song]').forEach(button => button.addEventListener('click', () => play({ id: button.dataset.song, name: decodeURIComponent(button.dataset.name), type: button.dataset.type, readOnly: button.dataset.readonly === 'true' })));
  }
  function render(entries) {
    if (!entries.length) { list.innerHTML = '<p class="empty">Nenhuma música nesta pasta.</p>'; return; }
    list.innerHTML = entries.map(entry => entry.directory
      ? `<button class="folder" type="button" data-folder="${escapeHtml(entry.id)}"><span>⌁</span><b>${escapeHtml(entry.name)}</b><em>›</em></button>`
      : `<button class="song" type="button" data-song="${escapeHtml(entry.id)}" data-name="${encodeURIComponent(entry.name)}" data-type="${escapeHtml(entry.type || '')}" data-readonly="${entry.readOnly ? 'true' : 'false'}"><i>♫</i><b>${escapeHtml(entry.name)}</b><em>›</em></button>`).join('');
    wireEntries();
  }
  async function load(id = '', collection = '') {
    list.textContent = 'Carregando músicas…';
    try {
      activeCollection = collection;
      backToCollections.hidden = !collection;
      const params = new URLSearchParams();
      if (collection) params.set('collection', collection);
      if (id) params.set('id', id);
      const response = await fetch('/api/music/list' + (params.size ? '?' + params.toString() : ''), { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const data = await response.json();
      crumb.textContent = data.path || 'Músicas'; queue = (data.entries || []).filter(entry => !entry.directory); render(data.entries || []);
    } catch { list.innerHTML = '<p class="empty">Não foi possível carregar as músicas. Tente novamente em alguns segundos.</p>'; }
  }
  function play(item) {
    if (!item || !item.id) return;
    current = item; player.hidden = false; title.textContent = item.name;
    categoryButton.hidden = !!item.readOnly; categoryRow.hidden = true;
    audio.src = (item.readOnly ? '/api/music/file' : '/api/drive/file') + '?id=' + encodeURIComponent(item.id); audio.play().catch(() => {}); updateFavorite();
  }
  function step(direction) { if (!current || !queue.length) return; const index = queue.findIndex(song => song.id === current.id); play(queue[(Math.max(0, index) + direction + queue.length) % queue.length]); }
  function closeMusicPlayer() { audio.pause(); player.hidden = true; }

  audio.addEventListener('ended', () => step(1)); previous.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  closePlayer.addEventListener('click', closeMusicPlayer);
  closeMusicPlayer();
  window.addEventListener('pageshow', event => { if (event.persisted) closeMusicPlayer(); });
  favorite.addEventListener('click', () => { if (!current) return; const saved = favorites(); saveFavorites(isFavorite(current) ? saved.filter(song => song.id !== current.id) : [...saved, current]); updateFavorite(); });
  speedButton.addEventListener('click', () => { speedMenu.hidden = !speedMenu.hidden; categoryRow.hidden = true; });
  speedMenu.querySelectorAll('[data-speed]').forEach(button => button.addEventListener('click', () => {
    audio.playbackRate = Number(button.dataset.speed);
    speedButton.setAttribute('aria-label', 'Velocidade ' + button.textContent);
    speedMenu.hidden = true;
  }));
  categoryButton.addEventListener('click', () => { categoryRow.hidden = !categoryRow.hidden; speedMenu.hidden = true; });
  category.addEventListener('change', async () => {
    let chosen = category.value;
    if (!chosen || !current) return;
    if (chosen === '__new__') chosen = window.prompt('Nome da nova categoria:') || '';
    category.value = '';
    categoryRow.hidden = true;
    if (!chosen) return;
    try {
      const response = await fetch('/api/music/move?id=' + encodeURIComponent(current.id) + '&category=' + encodeURIComponent(chosen), { method: 'POST' });
      const moved = await response.json();
      if (!response.ok || !moved.ok) throw new Error();
      play({ ...current, id: moved.id, name: moved.name, type: moved.type });
    } catch { window.alert('Não foi possível mover esta música agora.'); }
  });
  showFavorites.addEventListener('click', () => { queue = favorites().filter(song => song.readOnly); crumb.textContent = 'Favoritas'; render(queue); });
  backToCollections.addEventListener('click', () => load());
  load();
})();
