(() => {
  const el = id => document.getElementById(id);
  const tela = el('pc-emulador'), espera = el('pc-espera'), aviso = el('pc-aviso');
  const consolePc = el('pc-console'), config = el('pc-config');
  let player = null, blobUrl = null, ocupado = false;
  const informar = mensagem => { aviso.textContent = mensagem; };

  function banco(acao, valor) {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('Armazenamento indisponível.'));
      const abrir = indexedDB.open('balitu-worms-pc', 1);
      abrir.onupgradeneeded = () => abrir.result.createObjectStore('arquivos');
      abrir.onerror = () => reject(abrir.error);
      abrir.onsuccess = () => {
        const db = abrir.result;
        const tx = db.transaction('arquivos', acao === 'ler' ? 'readonly' : 'readwrite');
        const store = tx.objectStore('arquivos');
        const pedido = acao === 'ler' ? store.get('jogo') :
          acao === 'salvar' ? store.put(valor, 'jogo') : store.delete('jogo');
        tx.oncomplete = () => { db.close(); resolve(pedido.result); };
        tx.onerror = () => { db.close(); reject(tx.error); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }

  async function parar() {
    const atual = player;
    player = null;
    if (atual) try { await atual.stop(); } catch {}
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
    tela.replaceChildren();
    tela.hidden = true;
    espera.hidden = false;
    el('pc-parar').disabled = true;
  }

  async function iniciar(fonte) {
    if (ocupado || !fonte) return;
    ocupado = true;
    el('pc-iniciar').disabled = true;
    try {
      await parar();
      if (typeof window.Dos !== 'function') throw new Error('O emulador não carregou.');
      const url = fonte instanceof Blob ? (blobUrl = URL.createObjectURL(fonte)) : fonte;
      tela.hidden = false; espera.hidden = true;
      player = window.Dos(tela, {
        url, pathPrefix: '/worms-pc/emulators/', backend: 'dosboxX', backendLocked: true,
        autoStart: true, countDownStart: 0, autoSave: false, fsChanges: {local: false},
        renderAspect: '4/3', imageRendering: 'pixelated', noCloud: true,
        onEvent: tipo => {
          if (tipo === 'ci-ready') informar('PC iniciado.');
        }
      });
      el('pc-parar').disabled = false;
      config.open = false;
      informar('Carregando o PC virtual…');
    } catch (e) {
      await parar();
      informar(e.message || 'Não foi possível iniciar o PC.');
    } finally {
      ocupado = false;
      el('pc-iniciar').disabled = false;
    }
  }

  el('pc-iniciar').onclick = async () => {
    const arquivo = el('pc-arquivo').files?.[0];
    if (!arquivo) { informar('Selecione um arquivo .jsdos.'); return; }
    if (el('pc-lembrar').checked) {
      try { await banco('salvar', arquivo); }
      catch { informar('Não foi possível guardar o arquivo neste aparelho.'); }
    }
    await iniciar(arquivo);
  };
  el('pc-parar').onclick = async () => { await parar(); config.open = true; informar('PC parado.'); };
  el('pc-esquecer').onclick = async () => {
    try { await banco('apagar'); informar('Arquivo salvo removido deste aparelho.'); }
    catch { informar('Não foi possível remover o arquivo salvo.'); }
  };
  el('pc-full').onclick = async () => {
    if (document.fullscreenElement === consolePc) {
      try { await document.exitFullscreen(); } catch {}
    } else if (consolePc.classList.contains('pc-ampliado')) {
      consolePc.classList.remove('pc-ampliado');
    } else {
      try { await consolePc.requestFullscreen(); }
      catch { consolePc.classList.add('pc-ampliado'); }
      if (matchMedia('(pointer:coarse)').matches) {
        try { await screen.orientation?.lock?.('landscape'); } catch {}
      }
    }
  };
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) try { screen.orientation?.unlock?.(); } catch {}
  });

  (async () => {
    try {
      const resposta = await fetch('/worms-pc/config.json', {cache: 'no-cache'});
      const cfg = resposta.ok ? await resposta.json() : {};
      if (cfg.bundlePath) {
        const url = new URL(cfg.bundlePath, location.origin);
        if (url.origin === location.origin) { await iniciar(url.href); return; }
      }
    } catch {}
    try {
      const salvo = await banco('ler');
      if (salvo instanceof Blob) await iniciar(salvo);
    } catch {}
  })();
})();
