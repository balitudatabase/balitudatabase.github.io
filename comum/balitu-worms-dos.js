(() => {
  const painel = document.getElementById('worms-dos');
  if (!painel) return;
  const arquivo = document.getElementById('worms-arquivo');
  const tela = document.getElementById('worms-emulador');
  const aviso = document.getElementById('worms-aviso');
  const iniciar = document.getElementById('worms-iniciar');
  let player = null, url = null, biblioteca = null;

  function carregar() {
    if (window.Dos) return Promise.resolve();
    if (biblioteca) return biblioteca;
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://v8.js-dos.com/latest/js-dos.css';
    document.head.append(css);
    biblioteca = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://v8.js-dos.com/latest/js-dos.js';
      s.onload = () => window.Dos ? resolve() : reject(new Error('Player indisponível.'));
      s.onerror = () => reject(new Error('Não foi possível carregar o player.'));
      document.head.append(s);
    }).catch(e => { biblioteca = null; throw e; });
    return biblioteca;
  }

  iniciar.addEventListener('click', async () => {
    const escolhido = arquivo.files?.[0];
    if (!escolhido) { aviso.textContent = 'Selecione um arquivo .jsdos.'; return; }
    iniciar.disabled = true;
    aviso.textContent = 'Carregando o emulador…';
    try {
      await carregar();
      if (player) await player.stop();
      if (url) URL.revokeObjectURL(url);
      tela.replaceChildren();
      tela.hidden = false;
      url = URL.createObjectURL(escolhido);
      player = window.Dos(tela, {
        url, backend: 'dosboxX', backendLocked: true, autoSave: false,
        fsChanges: {local: false}, renderAspect: '4/3', imageRendering: 'pixelated',
        onEvent: evento => {
          if (evento === 'ci-ready') aviso.textContent = 'Player iniciado.';
        }
      });
      aviso.textContent = 'Abrindo o arquivo local…';
    } catch (e) {
      aviso.textContent = e.message || 'Não foi possível abrir o arquivo.';
    } finally {
      iniciar.disabled = false;
    }
  });
})();
