// Player leve das faixas autorais Deep Focus Peak. Só toca após um gesto do jogador.
(() => {
  'use strict';
  const nomes = ['Aurora Code Drift','Drift Window','Flow State','Glass Desk Drift','Glass Phase Loop','Glassflow Session','Glassroom Pulse','Lantern Desk','Late Night Whistle','Midnight Glass Loop','Midnight Palm Circuit','Moonlit Switchboard','Mossy Desk Hours','Night Glass Tides','Nocturnal Whispers','Open Notebook','Paper Halo','Paper Rain','Pulse Under Glass','Quiet Grid','Rain on Glass','Soft Focus Loop','Soft Loop Theory','Study Drift','Velvet Alley Drift','Velvet Crosstalk','Velvet Doorway','Velvet Errand','Velvet Hour Drift','Velvet Switchback','Warm Focus Drift','Warm Pulse Study'];
  const arquivos = ['Eletronic-Aurora_Code_Drift.mp3','Eletronic-Drift_Window.mp3','Eletronic-Flow_State.mp3','Eletronic-Glass_Desk_Drift.mp3','Eletronic-Glass_Phase_Loop.mp3','Eletronic-Glassflow_Session.mp3','Eletronic-Glassroom_Pulse.mp3','Eletronic-Lantern_Desk.mp3','Eletronic-Late-Night_Whistle.mp3','Eletronic-Midnight_Glass_Loop.mp3','Eletronic-Midnight_Palm_Circuit.mp3','Eletronic-Moonlit_Switchboard.mp3','Eletronic-Mossy_Desk_Hours.mp3','Eletronic-Night_Glass_Tides.mp3','Eletronic-Nocturnal_Whispers.mp3','Eletronic-Open_Notebook.mp3','Eletronic-Paper_Halo.mp3','Eletronic-Paper_Rain.mp3','Eletronic-Pulse_Under_Glass.mp3','Eletronic-Quiet_Grid.mp3','Eletronic-Rain_on_Glass.mp3','Eletronic-Soft_Focus_Loop.mp3','Eletronic-Soft_Loop_Theory.mp3','Eletronic-Study_Drift.mp3','Eletronic-Velvet_Alley_Drift.mp3','Eletronic-Velvet_Crosstalk.mp3','Eletronic-Velvet_Doorway.mp3','Eletronic-Velvet_Errand.mp3','Eletronic-Velvet_Hour_Drift.mp3','Eletronic-Velvet_Switchback.mp3','Eletronic-Warm_Focus_Drift.mp3','Eletronic-Warm_Pulse_Study.mp3'];
  const faixas = arquivos.map((arquivo, i) => ({arquivo, nome: nomes[i]}));
  const ler = (chave, padrao) => { try { const v = localStorage.getItem(chave); return v == null ? padrao : JSON.parse(v); } catch { return padrao; } };
  const gravar = (chave, valor) => { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch {} };
  let indice = Math.max(0, Math.min(faixas.length - 1, Number(ler('balitu-online-musica-indice', 0)) || 0));
  let aleatorio = Boolean(ler('balitu-online-musica-aleatorio', false));
  let ligado = Boolean(ler('balitu-online-musica-ligado', false));
  const audio = document.createElement('audio');
  audio.preload = 'metadata'; audio.playsInline = true; audio.volume = Math.max(0, Math.min(1, Number(ler('balitu-online-musica-volume', .65)) || .65));
  audio.src = '/balitu-musicas/' + encodeURIComponent(faixas[indice].arquivo);
  audio.dataset.deepFocus = '1'; document.body.appendChild(audio);
  const painel = document.querySelector('#musicaPainel'), nome = painel.querySelector('.musica-nome'), tocar = painel.querySelector('[data-musica="tocar"]'), volume = painel.querySelector('[data-musica="volume"]'), botao = document.querySelector('#btnMusica');
  volume.value = String(audio.volume);
  const atualizar = () => {
    nome.textContent = faixas[indice].nome + (audio.paused ? (ligado ? ' · toque ▶ para continuar' : '') : ' · tocando');
    tocar.textContent = audio.paused ? '▶' : '⏸'; tocar.setAttribute('aria-label', audio.paused ? 'Tocar' : 'Pausar');
    painel.querySelector('[data-musica="aleatorio"]').style.background = aleatorio ? '#8c6b1a' : '';
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
  };
  const sessao = () => {
    if (!('mediaSession' in navigator)) return;
    try { navigator.mediaSession.metadata = new MediaMetadata({title: faixas[indice].nome, artist: 'Deep Focus Peak', album: 'Balitu World’s'}); } catch {}
  };
  const carregar = (i) => { indice = (i + faixas.length) % faixas.length; audio.src = '/balitu-musicas/' + encodeURIComponent(faixas[indice].arquivo); audio.load(); gravar('balitu-online-musica-indice', indice); sessao(); atualizar(); };
  const proxima = (passo = 1) => carregar(aleatorio ? Math.floor(Math.random() * faixas.length) : indice + passo);
  const iniciar = async () => { ligado = true; gravar('balitu-online-musica-ligado', true); try { await audio.play(); } catch { ligado = false; gravar('balitu-online-musica-ligado', false); } atualizar(); };
  const pausar = () => { ligado = false; audio.pause(); gravar('balitu-online-musica-ligado', false); atualizar(); };
  botao?.addEventListener('click', () => { document.querySelector('#app').classList.toggle('musica-aberto'); atualizar(); });
  painel.querySelector('.musica-fechar').onclick = () => document.querySelector('#app').classList.remove('musica-aberto');
  painel.querySelector('[data-musica="tocar"]').onclick = () => audio.paused ? iniciar() : pausar();
  painel.querySelector('[data-musica="proxima"]').onclick = () => { carregar(indice + 1); iniciar(); };
  painel.querySelector('[data-musica="anterior"]').onclick = () => { carregar(indice - 1); iniciar(); };
  painel.querySelector('[data-musica="aleatorio"]').onclick = () => { aleatorio = !aleatorio; gravar('balitu-online-musica-aleatorio', aleatorio); atualizar(); };
  volume.oninput = () => { audio.volume = Number(volume.value); gravar('balitu-online-musica-volume', audio.volume); };
  audio.onended = () => { proxima(); iniciar(); };
  audio.onplay = atualizar; audio.onpause = atualizar; audio.onerror = () => { ligado = false; gravar('balitu-online-musica-ligado', false); nome.textContent = 'Não consegui carregar esta faixa.'; atualizar(); };
  if ('mediaSession' in navigator) { for (const [acao, fn] of [['play', iniciar], ['pause', pausar], ['nexttrack', () => { carregar(indice + 1); iniciar(); }], ['previoustrack', () => { carregar(indice - 1); iniciar(); }]]) try { navigator.mediaSession.setActionHandler(acao, fn); } catch {} }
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
  window.__balituMusica = {audio, faixas, get indice() { return indice; }, get ligado() { return ligado; }, tocar: iniciar, pausar, proxima: () => { carregar(indice + 1); return iniciar(); }};
})();


