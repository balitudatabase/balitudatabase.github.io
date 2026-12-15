// Player leve das faixas autorais Deep Focus Peak. Só toca após um gesto do jogador.
(() => {
  'use strict';
  const nomes = ['Aurora Code Drift','Drift Window','Flow State','Glass Desk Drift','Glass Phase Loop','Glassflow Session','Glassroom Pulse','Lantern Desk','Late Night Whistle','Midnight Glass Loop','Midnight Palm Circuit','Moonlit Switchboard','Mossy Desk Hours','Night Glass Tides','Nocturnal Whispers','Open Notebook','Paper Halo','Paper Rain','Pulse Under Glass','Quiet Grid','Rain on Glass','Soft Focus Loop','Soft Loop Theory','Study Drift','Velvet Alley Drift','Velvet Crosstalk','Velvet Doorway','Velvet Errand','Velvet Hour Drift','Velvet Switchback','Warm Focus Drift','Warm Pulse Study'];
  const arquivos = ['Eletronic-Aurora_Code_Drift.mp3','Eletronic-Drift_Window.mp3','Eletronic-Flow_State.mp3','Eletronic-Glass_Desk_Drift.mp3','Eletronic-Glass_Phase_Loop.mp3','Eletronic-Glassflow_Session.mp3','Eletronic-Glassroom_Pulse.mp3','Eletronic-Lantern_Desk.mp3','Eletronic-Late-Night_Whistle.mp3','Eletronic-Midnight_Glass_Loop.mp3','Eletronic-Midnight_Palm_Circuit.mp3','Eletronic-Moonlit_Switchboard.mp3','Eletronic-Mossy_Desk_Hours.mp3','Eletronic-Night_Glass_Tides.mp3','Eletronic-Nocturnal_Whispers.mp3','Eletronic-Open_Notebook.mp3','Eletronic-Paper_Halo.mp3','Eletronic-Paper_Rain.mp3','Eletronic-Pulse_Under_Glass.mp3','Eletronic-Quiet_Grid.mp3','Eletronic-Rain_on_Glass.mp3','Eletronic-Soft_Focus_Loop.mp3','Eletronic-Soft_Loop_Theory.mp3','Eletronic-Study_Drift.mp3','Eletronic-Velvet_Alley_Drift.mp3','Eletronic-Velvet_Crosstalk.mp3','Eletronic-Velvet_Doorway.mp3','Eletronic-Velvet_Errand.mp3','Eletronic-Velvet_Hour_Drift.mp3','Eletronic-Velvet_Switchback.mp3','Eletronic-Warm_Focus_Drift.mp3','Eletronic-Warm_Pulse_Study.mp3'];
  // Rádio (2026-12-15, pedido do Alaor): todos ouvem a mesma música no mesmo ponto. A posição sai do relógio
  // (segundos desde 1970 divididos pela duração da lista), numa ordem embaralhada igual para todos.
  const DUR = {"Eletronic-Aurora_Code_Drift.mp3":347.96,"Eletronic-Drift_Window.mp3":399.2,"Eletronic-Flow_State.mp3":263.36,"Eletronic-Glassflow_Session.mp3":299.92,"Eletronic-Glassroom_Pulse.mp3":249.96,"Eletronic-Glass_Desk_Drift.mp3":198.84,"Eletronic-Glass_Phase_Loop.mp3":273.64,"Eletronic-Lantern_Desk.mp3":231.04,"Eletronic-Late-Night_Whistle.mp3":347.36,"Eletronic-Midnight_Glass_Loop.mp3":400.12,"Eletronic-Midnight_Palm_Circuit.mp3":285,"Eletronic-Moonlit_Switchboard.mp3":163.92,"Eletronic-Mossy_Desk_Hours.mp3":301.8,"Eletronic-Night_Glass_Tides.mp3":289.64,"Eletronic-Nocturnal_Whispers.mp3":240,"Eletronic-Open_Notebook.mp3":249.96,"Eletronic-Paper_Halo.mp3":344.48,"Eletronic-Paper_Rain.mp3":229.68,"Eletronic-Pulse_Under_Glass.mp3":284.96,"Eletronic-Quiet_Grid.mp3":153.92,"Eletronic-Rain_on_Glass.mp3":248.36,"Eletronic-Soft_Focus_Loop.mp3":199.12,"Eletronic-Soft_Loop_Theory.mp3":205.68,"Eletronic-Study_Drift.mp3":178.08,"Eletronic-Velvet_Alley_Drift.mp3":194.76,"Eletronic-Velvet_Crosstalk.mp3":354.08,"Eletronic-Velvet_Doorway.mp3":284.12,"Eletronic-Velvet_Errand.mp3":305.96,"Eletronic-Velvet_Hour_Drift.mp3":398.12,"Eletronic-Velvet_Switchback.mp3":233.6,"Eletronic-Warm_Focus_Drift.mp3":231.12,"Eletronic-Warm_Pulse_Study.mp3":217.52};
  const faixas = arquivos.map((arquivo, i) => ({arquivo, nome: nomes[i], dur: DUR[arquivo] || 0})).filter((f) => f.dur > 5);
  { let sd = 20261215; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296); for (let i = faixas.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [faixas[i], faixas[j]] = [faixas[j], faixas[i]]; } }
  const TOTAL = faixas.reduce((t, f) => t + f.dur, 0);
  const posicao = () => { let x = (Date.now() / 1000) % TOTAL; for (let i = 0; i < faixas.length; i++) { if (x < faixas[i].dur) return [i, x]; x -= faixas[i].dur; } return [0, 0]; };
  const ler = (chave, padrao) => { try { const v = localStorage.getItem(chave); return v == null ? padrao : JSON.parse(v); } catch { return padrao; } };
  const gravar = (chave, valor) => { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch {} };
  let indice = posicao()[0];
  let aleatorio = Boolean(ler('balitu-online-musica-aleatorio', false));
  let ligado = Boolean(ler('balitu-online-radio-ligado', true));
  const audio = document.createElement('audio');
  audio.preload = 'auto'; audio.playsInline = true; audio.volume = Math.max(0, Math.min(1, Number(ler('balitu-online-musica-volume', .65)) || .65));
  audio.src = '/balitu-musicas/' + encodeURIComponent(faixas[indice].arquivo);
  audio.dataset.deepFocus = '1'; document.body.appendChild(audio);
  const painel = document.querySelector('#musicaPainel'), nome = painel.querySelector('.musica-nome'), tocar = painel.querySelector('[data-musica="tocar"]'), volume = painel.querySelector('[data-musica="volume"]'), botao = document.querySelector('#btnMusica');
  volume.value = String(audio.volume);
  const atualizar = () => {
    nome.textContent = faixas[indice].nome + (audio.paused ? (ligado ? ' · toque ▶ para continuar' : '') : ' · tocando');
    tocar.textContent = audio.paused ? '▶' : '⏸'; tocar.setAttribute('aria-label', audio.paused ? 'Tocar' : 'Pausar');
    
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
  };
  const sessao = () => {
    if (!('mediaSession' in navigator)) return;
    try { navigator.mediaSession.metadata = new MediaMetadata({title: faixas[indice].nome, artist: 'Deep Focus Peak', album: 'Balitu World’s'}); } catch {}
  };
  const carregar = (i, seg = 0) => { indice = (i + faixas.length) % faixas.length; audio.src = '/balitu-musicas/' + encodeURIComponent(faixas[indice].arquivo) + '#t=' + seg.toFixed(1); audio.onloadedmetadata = () => { const [j, x] = posicao(); if (j === indice) try { audio.currentTime = x; } catch {} }; audio.load(); sessao(); atualizar(); };
  const sintonizar = () => { const [i, x] = posicao(); if (i !== indice || !audio.currentSrc) carregar(i, x); else if (audio.readyState > 0 && Math.abs(audio.currentTime - x) > 4) try { audio.currentTime = x; } catch {} };
  const proxima = () => sintonizar();
  const iniciar = async () => { ligado = true; gravar('balitu-online-radio-ligado', true); sintonizar(); try { await audio.play(); } catch {} atualizar(); };
  const pausar = () => { ligado = false; audio.pause(); gravar('balitu-online-radio-ligado', false); atualizar(); };
  botao?.addEventListener('click', () => { document.querySelector('#app').classList.toggle('musica-aberto'); atualizar(); });
  painel.querySelector('.musica-fechar').onclick = () => document.querySelector('#app').classList.remove('musica-aberto');
  painel.querySelector('[data-musica="tocar"]').onclick = () => audio.paused ? iniciar() : pausar();
  for (const q of ['proxima', 'anterior', 'aleatorio']) { const b = painel.querySelector('[data-musica="' + q + '"]'); if (b) b.style.display = 'none'; }
  { const t = painel.querySelector('.musica-titulo'); if (t) t.textContent = '📻 Rádio Deep Focus · todos ouvem juntos'; }
  // o navegador só deixa tocar depois de um toque: no primeiro toque a rádio liga sozinha
  const primeiro = () => { removeEventListener('pointerdown', primeiro, true); removeEventListener('keydown', primeiro, true); if (ligado && audio.paused) iniciar(); };
  addEventListener('pointerdown', primeiro, true); addEventListener('keydown', primeiro, true);
  setInterval(() => { if (ligado && !document.hidden) { sintonizar(); if (audio.paused) audio.play().catch(() => {}); } }, 3000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); else if (ligado) iniciar(); });
  volume.oninput = () => { audio.volume = Number(volume.value); gravar('balitu-online-musica-volume', audio.volume); };
  audio.onended = () => { if (ligado) iniciar(); };
  audio.onplay = atualizar; audio.onpause = atualizar; audio.onerror = () => { nome.textContent = 'Não consegui carregar esta faixa.'; atualizar(); };
  if ('mediaSession' in navigator) { for (const [acao, fn] of [['play', iniciar], ['pause', pausar], ]) try { navigator.mediaSession.setActionHandler(acao, fn); } catch {} }
  // Teclado virtual não encolhe o palco: o chat sobe apenas enquanto recebe texto.
  const chat = document.querySelector('#aFalar'), campo = document.querySelector('#msg');
  chat.onclick = () => { document.querySelector('#app').classList.add('chat-aberto'); campo.focus({preventScroll: true}); };
  campo.addEventListener('blur', () => setTimeout(() => { if (!campo.value) document.querySelector('#app').classList.remove('chat-aberto'); }, 120));
  // Troca de rede/tela apagada: a conexão já tem reconexão no cliente; esta mensagem deixa isso claro e força uma nova aba se ela ficou presa.
  const rede = () => { if (!window.__balituOnline?.conectado) { const capa = document.querySelector('#capaTxt'); if (capa) capa.textContent = 'Reconectando…'; } };
  addEventListener('online', rede);
  // O cliente do mundo já abre outro WebSocket no onclose; deixa o estado claro enquanto ele tenta de novo.
  let avisoRede = false;
  setInterval(() => { const caiu = window.__balituOnline && !window.__balituOnline.conectado && document.querySelector('#capa')?.style.display === 'none'; const caixa = document.querySelector('#toast'); if (caiu && !avisoRede) { caixa.textContent = 'Reconectando…'; caixa.style.display = 'block'; avisoRede = true; } if (!caiu && avisoRede) { caixa.style.display = 'none'; avisoRede = false; } }, 800);
  sessao(); atualizar();
  window.__balituMusica = {audio, faixas, get indice() { return indice; }, get ligado() { return ligado; }, tocar: iniciar, pausar, proxima: () => iniciar(), posicao};
})();


