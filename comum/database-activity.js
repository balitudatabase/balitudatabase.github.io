if (!window.__balituTempoAtivo) {
window.__balituTempoAtivo = true;
(() => {
  let lastSent = 0;

  function report() {
    if (document.visibilityState !== 'visible') return;

    const now = Date.now();
    if (now - lastSent < 30000) return;

    lastSent = now;

    fetch('/api/database-activity', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json'
      },
      body: '{}'
    }).catch(() => {});
  }

  for (const eventName of [
    'pointerdown',
    'keydown',
    'scroll',
    'touchstart'
  ]) {
    document.addEventListener(
      eventName,
      report,
      { passive: true }
    );
  }

  document.addEventListener(
    'visibilitychange',
    report
  );

  setInterval(report, 30000);

  report();
})();

// Tempo pessoal por sessão. Só soma a aba visível e em uso; áudio tocando conta mesmo com a tela apagada.
(() => {
  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const readText = selector => clean(document.querySelector(selector)?.textContent);
  let lastInput = Date.now(), lastTick = Date.now(), visible = document.visibilityState === 'visible';
  let tracked = current(), activeMs = 0, sequence = 0, sending = false;
  const session = globalThis.crypto?.randomUUID?.().replace(/-/g, '') || (Date.now().toString(36) + Math.random().toString(36).slice(2));
  const outbox = [];

  function pageName() {
    const heading = readText('main h1');
    const title = clean(document.title.replace(/\s*[·|—-]\s*Balitu Database.*$/i, ''));
    return (heading || title || 'Início').slice(0, 120);
  }

  function current() {
    const path = location.pathname.toLowerCase();
    if (path === '/meu-status.html') return null;
    if (path === '/jogos.html') {
      const player = document.getElementById('player'), title = readText('#pTitle').split(/\s+(?:Salvo|Salvando)\b/i)[0];
      if (player && !player.hidden && title) {
        if (typeof gameStartedAt !== 'undefined' && !gameStartedAt && !window.__jjEmPartida?.()) return null;
        if (window.EJS_emulator?.paused) return null;
        const nome = typeof currentGame !== 'undefined' && currentGame?.name;
        return {category: 'jogos', item: clean(nome || document.getElementById('pTitle').firstChild?.textContent || title)};
      }
      return { category: 'atividades', item: 'Catálogo de jogos' };
    }
    if (/^\/balitu-trap(?:\.html)?$/.test(path) || path === '/balitutrap' || path === '/balitubtrap') {
      return document.getElementById('panel')?.hidden ? { category: 'jogos', item: 'Balitu Trap' } : { category: 'atividades', item: 'Balitu Trap · preparação' };
    }
    if (/^\/balitu-online(?:\.html)?$/.test(path) || path.startsWith('/balitu-world/')) return window.__balituOnline?.conectado && !window.__balituOnline.visitante && !window.__balituOnline.api?.editando && !document.getElementById('fliper') ? { category: 'jogos', item: 'Balitu World' } : null;
    if (path === '/xadrez.html') return { category: 'jogos', item: 'Xadrez' };
    if (path === '/balitu-minhocas.html' || path === '/worms-pc.html') return { category: 'jogos', item: pageName() };
    if (path.startsWith('/balito-leitor/')) {
      const audio = document.getElementById('audio');
      if (audio && !audio.paused && !audio.ended) return { category: 'leituras', item: readText('#playingTitle') || 'Audiolivro', media: audio };
      return { category: 'atividades', item: 'Biblioteca de audiolivros' };
    }
    if (path === '/balitu-books.html') {
      const reader = document.getElementById('reader');
      if (reader && !reader.hidden) return { category: 'leituras', item: readText('#readerTitle') || 'Livro ou gibi', visualReading: true };
      return { category: 'atividades', item: 'Balitu Books' };
    }
    return { category: 'atividades', item: pageName() };
  }

  function keyOf(value) { return value ? value.category + '\u0000' + value.item : ''; }
  function active(value, now) {
    if (!value) return false;
    if (value.media && !value.media.paused && !value.media.ended) return true;
    if (!visible) return false;
    const windowMs = value.visualReading ? 10 * 60 * 1000 : value.category === 'jogos' ? 2 * 60 * 1000 : 90 * 1000;
    return now - lastInput <= windowMs;
  }

  function drain() {
    if (sending || !outbox.length) return;
    sending = true;
    const payload = outbox[0];
    let sent = false;
    fetch('/api/meu-status/tempo', {
      method: 'POST', credentials: 'same-origin', keepalive: true,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    }).then(response => { if (response.ok || response.status === 400) { if (outbox[0] === payload) outbox.shift(); sent = true; } })
      .catch(() => {})
      .finally(() => { sending = false; if (outbox.length) setTimeout(drain, sent ? 0 : 15000); });
  }

  function saveTime(target, milliseconds, live = false) {
    let seconds = Math.floor(milliseconds / 1000);
    if (!target) return;
    if (seconds < 1) {
      if (!live && target.category === 'jogos' && sequence) {
        outbox.push({category:'jogos', item:target.item, seconds:0, live:false, session, seq:++sequence});
        drain();
      }
      return;
    }
    while (seconds > 0) {
      const part = Math.min(300, seconds);
      outbox.push({ category: target.category, item: target.item, seconds: part, live: live && target.category === 'jogos', session, seq: ++sequence });
      seconds -= part;
    }
    while (outbox.length > 100) outbox.shift();
    drain();
  }

  let primeiroEnvio = true;
  function tick(now = Date.now()) {
    if (location.pathname.toLowerCase() === '/jogos.html' && visible && !document.getElementById('player')?.hidden) {
      try { if ([...(navigator.getGamepads?.() || [])].some(pad => pad && (pad.buttons.some(button => button.pressed) || pad.axes.some(axis => Math.abs(axis) > 0.15)))) lastInput = now; } catch {}
    }
    const elapsed = Math.min(90000, Math.max(0, now - lastTick));
    const contando = active(tracked, now);
    if (contando) activeMs += elapsed;
    lastTick = now;
    const next = current();
    if (keyOf(next) !== keyOf(tracked)) {
      saveTime(tracked, activeMs);
      activeMs = 0;
      tracked = next; primeiroEnvio = true;
    }
    const jogo = tracked?.category === 'jogos';
    if (jogo && !contando && !primeiroEnvio) {
      saveTime(tracked, activeMs); activeMs = 0; primeiroEnvio = true;
    }
    if (activeMs >= (jogo ? (primeiroEnvio ? 5000 : 30000) : 300000)) {
      const whole = Math.floor(activeMs / 1000) * 1000;
      activeMs -= whole;
      saveTime(tracked, whole, jogo); primeiroEnvio = false;
    }
  }

  // Um toque mantido no direcional também é atividade.
  document.addEventListener('pointermove', e => { if (e.buttons && tracked?.category === 'jogos') lastInput = Date.now(); }, {passive:true,capture:true});
  const touch = () => { const now = Date.now(); tick(now); lastInput = now; };
  for (const eventName of ['pointerdown', 'keydown', 'scroll', 'touchstart', 'input']) document.addEventListener(eventName, touch, { passive: true, capture: true });
  if (location.pathname.toLowerCase() === '/jogos.html') {
    const observeFrames = () => {
      for (const frame of document.querySelectorAll('#game iframe')) {
        if (frame.dataset.balituTempoHook) continue;
        frame.dataset.balituTempoHook = '1';
        const attach = () => {
          try { for (const eventName of ['pointerdown', 'keydown', 'scroll', 'touchstart', 'input']) frame.contentDocument?.addEventListener(eventName, touch, { passive: true, capture: true }); } catch {}
        };
        frame.addEventListener('load', attach);
        attach();
      }
    };
    const game = document.querySelector('#game');
    if (game) new MutationObserver(observeFrames).observe(game, { childList: true, subtree: true });
    observeFrames();
  }
  document.addEventListener('visibilitychange', () => {
    const now = Date.now();
    tick(now);
    visible = document.visibilityState === 'visible';
    if (visible) lastInput = now;
    if (!visible) { saveTime(tracked, activeMs); activeMs = 0; primeiroEnvio = true; }
  });
  window.addEventListener('pagehide', () => { tick(); if (visible || activeMs) saveTime(tracked, activeMs); activeMs = 0; primeiroEnvio = true; });
  window.addEventListener('balitu-partida', touch);
  if (location.pathname === '/jogos.html' && document.getElementById('player')) {
    new MutationObserver(() => tick()).observe(document.getElementById('player'), {attributes:true,attributeFilter:['hidden']});
  }
  setInterval(tick, 5000);
})();

}
