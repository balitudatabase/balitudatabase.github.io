(() => {
  const $ = selector => document.querySelector(selector);
  const list = $('#songList'), crumb = $('#breadcrumb'), backToCollections = $('#backToCollections'), player = $('#player'), audio = $('#audio'), title = $('#songTitle'), artistLabel = $('#songArtist');
  const previous = $('#previous'), next = $('#next'), favorite = $('#favorite'), speedButton = $('#speedButton'), speedMenu = $('#speedMenu');
  const category = $('#category'), categoryButton = $('#categoryButton'), categoryRow = $('#categoryRow'), closePlayer = $('#closePlayer'), showFavorites = $('#showFavorites'), search = $('#musicSearch');
  // Reserve the actual space used by the fixed navigation and player.
  const page = document.body;
  let observedNav = null;
  const dockObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(syncDock) : null;
  function syncDock() {
    const nav = document.getElementById('bnav');
    if (nav !== observedNav) {
      if (observedNav && dockObserver) dockObserver.unobserve(observedNav);
      observedNav = nav;
      if (nav && dockObserver) dockObserver.observe(nav);
    }
    const navHeight = nav && getComputedStyle(nav).position === 'fixed' ? Math.ceil(nav.getBoundingClientRect().height) : 0;
    const playerHeight = player.hidden ? 0 : Math.ceil(player.getBoundingClientRect().height);
    for (const [key, value] of [['--music-nav-height', navHeight], ['--music-player-height', playerHeight]]) {
      const px = value + 'px';
      if (page.style.getPropertyValue(key) !== px) page.style.setProperty(key, px);
    }
  }
  if (dockObserver) dockObserver.observe(player);
  if (typeof MutationObserver === 'function') {
    new MutationObserver(syncDock).observe(page, { childList: true });
  }
  window.addEventListener('resize', syncDock);
  syncDock();
  const favoritesKey = 'juca-play-favorite-songs';
  const palette = ['#57dcb3','#67b9f2','#a78bfa','#f39b6b','#ef7ba8','#80c66b'];
  let queue = [], current = null, activeCollection = '', activeId = '', activeParent = null, atCollectionRoot = false, requestId = 0, visibleEntries = [];
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const favorites = () => { try { return JSON.parse(localStorage.getItem(favoritesKey) || '[]'); } catch { return []; } };
  const saveFavorites = value => localStorage.setItem(favoritesKey, JSON.stringify(value));
  const isFavorite = item => !!item && favorites().some(saved => saved.id === item.id);
  const updateFavorite = () => { const active = isFavorite(current); favorite.textContent = active ? '♥' : '♡'; favorite.setAttribute('aria-label', active ? 'Remover dos favoritos' : 'Adicionar aos favoritos'); };

  function trackInfo(entry, index = 0) {
    if (entry.title || entry.artist) return { title: entry.title || entry.name, artist: entry.artist || 'Balitu Music', number: entry.number || String(index + 1).padStart(2, '0') };
    const raw = String(entry.name || '').replace(/\.[^.]+$/, '');
    const match = raw.match(/^(\d+)\s*-\s*(.+?)\s*-\s*(.+)$/);
    return match ? { number: match[1], artist: match[2], title: match[3] } : { number: String(index + 1).padStart(2, '0'), artist: activeCollection === 'deep-focus' ? 'Deep Focus' : activeCollection === 'silent-kingdom' ? 'Silent Kingdom' : 'Balitu Music', title: raw };
  }
  function wireEntries() {
    list.querySelectorAll('[data-folder]').forEach(button => button.addEventListener('click', () => {
      const folder = button.dataset.folder || '';
      if (folder.startsWith('collection:')) load('', folder.slice('collection:'.length));
      else load(folder, activeCollection);
    }));
    list.querySelectorAll('[data-song]').forEach(button => button.addEventListener('click', () => {
      const item = JSON.parse(decodeURIComponent(button.dataset.item));
      play(item);
    }));
  }
  function syncNowPlaying() {
    const playing = !!current && !player.hidden && !audio.paused && !audio.ended;
    const currentId = String(current?.id || '');
    list.querySelectorAll('.song[data-track-id]').forEach(row => {
      const active = playing && row.dataset.trackId === currentId;
      row.classList.toggle('is-playing', active);
      if (active) row.setAttribute('aria-current', 'true'); else row.removeAttribute('aria-current');
      const icon = row.querySelector('.track-play');
      if (icon) icon.textContent = active ? '\u23f8' : '\u25b6';
    });
  }
  function render(entries) {
    const query = (search.value || '').trim().toLocaleLowerCase('pt-BR');
    const directories = entries.filter(entry => entry.directory && (!query || entry.name.toLocaleLowerCase('pt-BR').includes(query)));
    const songs = entries.filter(entry => !entry.directory).map((entry, index) => ({ ...entry, ...trackInfo(entry, index) })).filter(entry => !query || `${entry.name} ${entry.title} ${entry.artist}`.toLocaleLowerCase('pt-BR').includes(query));
    if (directories.length) {
      const isCollectionRoot = !activeCollection;
      const heading = isCollectionRoot ? 'Coleções para ouvir' : 'Escolha um estilo';
      const intro = isCollectionRoot ? 'Sua música organizada em espaços diferentes' : `${activeCollection === 'top-300' ? 'Top 300 Hits' : activeCollection === 'deep-focus' ? 'Deep Focus' : 'Silent Kingdom'} · selecione uma categoria`;
      const cards = directories.map((entry, index) => {
        const icon = entry.id === 'collection:deep-focus' ? '◉' : entry.id === 'collection:silent-kingdom' ? '◌' : entry.id === 'collection:top-300' ? '♫' : ['⌁','◈','◍','◉','◇','⦿'][index % 6];
        const count = entry.count ? `${entry.count} faixas` : entry.genre ? 'Categoria musical' : 'Sua coleção';
        return `<button class="collection-card" type="button" data-folder="${escapeHtml(entry.id)}" style="--tone:${palette[index % palette.length]}"><span class="collection-icon">${icon}</span><span class="collection-copy"><b>${escapeHtml(entry.name)}</b><small>${escapeHtml(count)}</small></span><span class="collection-go" aria-hidden="true">▶</span></button>`;
      }).join('');
      list.innerHTML = `<div class="section-head"><div><h2>${heading}</h2><p>${intro}</p></div><span class="count">${directories.length} ${directories.length === 1 ? 'coleção' : 'coleções'}</span></div><div class="collection-grid">${cards}</div>`;
    } else if (songs.length) {
      const heading = activeCollection === 'top-300' ? 'Top 300 Hits' : activeCollection === 'deep-focus' ? 'Deep Focus' : activeCollection === 'silent-kingdom' ? 'Silent Kingdom' : 'Faixas';
      list.innerHTML = `<div class="section-head"><div><h2>${heading}</h2><p>${songs.length} ${songs.length === 1 ? 'faixa pronta' : 'faixas prontas'} para tocar</p></div><span class="count">PLAYLIST</span></div><div class="song-list-header"><span>#</span><span>Faixa</span><span class="artist-head">Artista</span><span></span></div><div class="track-list">${songs.map((entry, index) => `<button class="song" type="button" data-song="1" data-track-id="${escapeHtml(entry.id || "")}" data-item="${encodeURIComponent(JSON.stringify(entry))}"><span class="track-number">${escapeHtml(entry.number)}</span><span class="track-main"><b>${escapeHtml(entry.title)}</b><small>${escapeHtml(activeCollection === 'top-300' ? 'Top 300 Hits' : heading)}</small></span><span class="track-artist">${escapeHtml(entry.artist)}</span><span class="track-cover" aria-hidden="true">♫</span><span class="track-play" aria-hidden="true">▶</span></button>`).join('')}</div>`;
    } else {
      list.innerHTML = `<p class="empty">${query ? 'Nenhuma faixa ou coleção corresponde à busca.' : 'Nenhuma música nesta coleção.'}</p>`;
    }
    wireEntries();
    syncNowPlaying();
  }
  async function load(id = '', collection = '') {
    const request = ++requestId;
    list.innerHTML = '<p class="empty">Carregando sua biblioteca…</p>';
    try {
      activeCollection = collection; activeId = id; search.value = '';
      const params = new URLSearchParams(); if (collection) params.set('collection', collection); if (id) params.set('id', id);
      const response = await fetch('/api/music/list' + (params.size ? '?' + params.toString() : ''), { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const data = await response.json(); if (request !== requestId) return;
      activeParent = data.parent || null; atCollectionRoot = Boolean(data.atCollectionRoot); crumb.textContent = (data.path || 'Músicas').toLocaleUpperCase('pt-BR');
      backToCollections.hidden = !collection; backToCollections.textContent = collection === 'top-300' && id && !atCollectionRoot ? '‹ Todas as categorias' : '‹ Todas as coleções';
      visibleEntries = data.entries || [];
      queue = visibleEntries.filter(entry => !entry.directory).map((entry, index) => ({ ...entry, ...trackInfo(entry, index) }));
      const total = (data.entries || []).reduce((sum, entry) => sum + Number(entry.count || 0), 0);
      $('#collectionCount').textContent = total ? `${total} FAIXAS · ${data.entries.filter(entry => entry.directory).length} CATEGORIAS` : 'DEEP FOCUS · SILENT KINGDOM · TOP HITS';
      render(data.entries || []);
    } catch {
      if (request !== requestId) return;
      list.innerHTML = '<p class="empty">Não foi possível carregar a biblioteca agora. Verifique sua conexão e tente novamente.</p>';
    }
  }
  function play(item) {
    if (!item?.id) return;
    current = item; player.hidden = false; title.textContent = item.title || item.name; artistLabel.textContent = item.artist || activeCollection || 'Balitu Music';
    categoryButton.hidden = !!item.readOnly; categoryRow.hidden = true;
    syncDock();
    audio.src = (item.readOnly ? '/api/music/file' : '/api/drive/file') + '?id=' + encodeURIComponent(item.id); const request = audio.play(); if (request?.then) request.then(syncNowPlaying, syncNowPlaying); else syncNowPlaying(); updateFavorite();
  }
  function step(direction) { if (!current || !queue.length) return; const index = queue.findIndex(song => song.id === current.id); play(queue[(Math.max(0, index) + direction + queue.length) % queue.length]); }
  function closeMusicPlayer() { audio.pause(); audio.removeAttribute('src'); audio.load(); player.hidden = true; syncDock(); }

  audio.addEventListener('play', syncNowPlaying); audio.addEventListener('playing', syncNowPlaying); audio.addEventListener('pause', syncNowPlaying);
  audio.addEventListener('ended', () => { syncNowPlaying(); step(1); }); previous.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  closePlayer.addEventListener('click', closeMusicPlayer); closeMusicPlayer();
  window.addEventListener('pageshow', event => { if (event.persisted) closeMusicPlayer(); });
  favorite.addEventListener('click', () => { if (!current) return; const saved = favorites(); saveFavorites(isFavorite(current) ? saved.filter(song => song.id !== current.id) : [...saved, current]); updateFavorite(); });
  speedButton.addEventListener('click', () => { speedMenu.hidden = !speedMenu.hidden; categoryRow.hidden = true; });
  speedMenu.querySelectorAll('[data-speed]').forEach(button => button.addEventListener('click', () => { audio.playbackRate = Number(button.dataset.speed); speedButton.setAttribute('aria-label', 'Velocidade ' + button.textContent); speedMenu.hidden = true; }));
  categoryButton.addEventListener('click', () => { categoryRow.hidden = !categoryRow.hidden; speedMenu.hidden = true; });
  category.addEventListener('change', async () => {
    let chosen = category.value; if (!chosen || !current) return; if (chosen === '__new__') chosen = window.prompt('Nome da nova categoria:') || ''; category.value = ''; categoryRow.hidden = true; if (!chosen) return;
    try { const response = await fetch('/api/music/move?id=' + encodeURIComponent(current.id) + '&category=' + encodeURIComponent(chosen), { method: 'POST' }); const moved = await response.json(); if (!response.ok || !moved.ok) throw new Error(); play({ ...current, id: moved.id, name: moved.name, type: moved.type }); }
    catch { window.alert('Não foi possível mover esta música agora.'); }
  });
  showFavorites.addEventListener('click', () => {
    const saved = favorites(); queue = saved; visibleEntries = saved; activeCollection = ''; activeId = ''; backToCollections.hidden = false; backToCollections.textContent = '‹ Voltar à biblioteca'; crumb.textContent = 'SUAS FAVORITAS';
    list.innerHTML = '<div class="section-head"><div><h2>Favoritas</h2><p>As faixas que você guardou</p></div></div>';
    if (!saved.length) list.insertAdjacentHTML('beforeend', '<p class="empty">Toque no coração do player para guardar suas favoritas.</p>'); else render(saved);
  });
  const loadRoot = async () => {
    try { const response = await fetch('/api/music/list', {cache:'no-store'}); if (!response.ok) throw new Error(); const data=await response.json(); visibleEntries=data.entries||[]; activeCollection=''; activeId=''; activeParent=null; atCollectionRoot=false; crumb.textContent='SUA BIBLIOTECA'; backToCollections.hidden=true; queue=[]; $('#collectionCount').textContent='DEEP FOCUS · SILENT KINGDOM · TOP HITS'; render(visibleEntries); }
    catch { list.innerHTML='<p class="empty">Não foi possível carregar a biblioteca agora. Verifique sua conexão e tente novamente.</p>'; }
  };
  backToCollections.onclick=()=>{
    if (activeCollection === 'top-300' && activeId && !atCollectionRoot && activeParent) load(activeParent, activeCollection);
    else if (activeCollection === 'silent-kingdom' && activeId && activeParent) load(activeParent, activeCollection);
    else loadRoot();
  };
  search.addEventListener('input', () => render(visibleEntries));
  loadRoot();
})();
