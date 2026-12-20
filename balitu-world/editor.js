// Editor de mobília do Balitu World's (2026-12-15): só a conta principal. Arrasta, aumenta, espelha, apaga e põe
// peças novas da folha de móveis. Mostra em vermelho onde ninguém passa e em azul os assentos. Salvar manda para o
// servidor, que confere se todos os cômodos continuam com passagem antes de aceitar.
import {PISOS, PAREDES, ESTILO_PADRAO, limparEstilo, zonaDe} from './casa-regras.js?v=10';
import {piso, paredeFace} from './casa-base.js?v=12';
let aberto = false;

export function abrir(api) {
  if (aberto) return;
  aberto = true;
  const {D, cam, img} = api, T = D.T, cv = api.canvas;
  const copia = l => l.map(m => ({...m, pe: m.pe ? [...m.pe] : undefined}));
  const pessoal = !!api.minhaCasaMode;
  let rascunho = copia(pessoal ? api.minhaCasa.moveis : api.moveis), est = limparEstilo(pessoal ? api.minhaCasa.estilo : api.estilo), sel = null, desfazer = [], mudou = false, verGrade = true, encaixe = true, casaR = null, ultFundo = 0;
  let modoMover = false, abaDock = 'pecas', dockAberto = false;
  const limites = pessoal ? {x0: 2 * T, y0: 2 * T, x1: 42 * T, y1: 35 * T} : null;
  const dxCasa = pessoal ? api.CASA_DX : 0, dyCasa = pessoal ? api.CASA_DY : 0;
  function limitar(m) {
    if (!limites) return;
    const [x, y, w, h] = caixa(m);
    m.x = Math.round(Math.max(limites.x0, Math.min(limites.x1 - w, x)));
    m.y = Math.round(Math.max(limites.y0, Math.min(limites.y1 - h, y)));
  }
  const zoomAntes = cam.zoomUser;
  api.editando = true;

  // alfa do atlas para escolher a peça certa pelo pixel
  const ac = document.createElement('canvas'); ac.width = img.pecas.width; ac.height = img.pecas.height;
  const ax = ac.getContext('2d', {willReadFrequently: true}); ax.drawImage(img.pecas, 0, 0);
  const alfa = ax.getImageData(0, 0, ac.width, ac.height).data;

  document.head.insertAdjacentHTML('beforeend', `<style id="edEstilo">
    #edBarra{position:absolute;z-index:6;left:8px;right:196px;top:8px;display:flex;flex-wrap:wrap;gap:5px;align-items:center}
    #edBarra .titulo{font:900 15px system-ui;color:#ffe05a;text-shadow:0 2px #000;margin-right:4px}
    #edSel{position:absolute;z-index:6;left:50%;transform:translateX(-50%);bottom:164px;display:none;gap:5px;flex-wrap:wrap;justify-content:center;padding:6px;max-width:96%}
    #edSel.on{display:flex}#edSel b{align-self:center;color:#ffe05a;font-size:13px;max-width:150px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    #edPecas{position:absolute;z-index:6;left:8px;right:8px;bottom:8px;height:148px;padding:6px;display:flex;flex-direction:column;gap:4px}
    #edPecas input{background:#101b42;color:#fff;border:1px solid #e7c781;border-radius:7px;padding:5px 8px;font-size:14px;width:min(260px,100%)}
    #edLista{flex:1;display:flex;gap:5px;overflow-x:auto;overflow-y:hidden}
    #edLista button{flex:0 0 84px;height:100px;min-height:0;padding:3px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;font-size:10px;line-height:1.1}
    #edLista canvas{width:64px;height:58px;image-rendering:pixelated}
    #edBarra button,#edSel button{min-height:38px;padding:4px 9px}
    #app.editando #chat,#app.editando #acoes,#app.editando #btnGente,#app.editando #btnAvatar,#app.editando #btnEditar,#app.editando #btnMinhaCasa{display:none!important}
    #app.editando #comodo{display:none!important}
    @media(max-width:760px){#edBarra{right:126px}}
    .edPainel{position:absolute;z-index:7;left:50%;top:58px;transform:translateX(-50%);width:min(560px,94%);max-height:calc(100% - 230px);overflow:auto;padding:10px 12px;color:#fff}
    .edPainel h3{margin:4px 0 6px;font:900 15px system-ui;color:#ffe05a}.edPainel .fechar{float:right}
    .edLinha{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}.edLinha button{min-height:34px;padding:3px 8px}
    .edLinha button.on{outline:3px solid #ffe05a}
    .edAm{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10px;width:64px;padding:3px!important}
    .edAm canvas{width:48px;height:32px;border-radius:4px;image-rendering:pixelated}
    .edDec{display:flex;align-items:center;gap:6px;padding:5px 0;border-bottom:1px solid #fff2}.edDec b{flex:1}
    .edDec input{flex:1;background:#101b42;color:#fff;border:1px solid #e7c781;border-radius:7px;padding:6px 8px;font-size:14px}
  
    #edFerramentas{display:contents}#edFerramentasToggle{display:none}
    #edDock{display:contents}#edDockTabs{display:none}#edDockPecas,#edDockObjeto{display:contents}
    #edSemSelecao,#edAjudaSel{display:none}
    #edMoveTip{position:absolute;z-index:9;top:58px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;max-width:calc(100% - 16px);padding:6px 8px;background:#172441f5;border:1px solid #e7c781;border-radius:10px;box-shadow:0 3px 12px #0008;color:#fff;font:700 12px system-ui}
    #edMoveTip[hidden]{display:none}#edMoveTip button{min-height:32px;padding:3px 9px;white-space:nowrap}
    @media(max-width:760px){
      #edBarra{right:176px;flex-wrap:nowrap;gap:4px;overflow:visible}
      #edBarra .titulo{display:none}
      #edBarra button{min-height:38px;padding:4px 7px;font-size:12px;white-space:nowrap}
      #edFerramentasToggle{display:inline-flex;align-items:center}
      #edFerramentas{display:none;position:absolute;top:calc(100% + 6px);left:0;width:min(350px,calc(100vw - 16px));padding:7px;background:#1b2b50f5;border:2px solid #f3d389;border-radius:10px;box-shadow:0 5px 18px #0009;flex-wrap:wrap;gap:5px}
      #edBarra.ferramentas-abertas #edFerramentas{display:flex}
      #edFerramentas button{flex:1 1 42%;justify-content:center}
      #edDock{position:absolute;z-index:7;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));display:flex;flex-direction:column;height:52px;max-height:min(42dvh,320px);overflow:hidden;padding:4px;background:#1b2b50f5}
      #edDock.recolhido{height:52px}#edDock:not(.recolhido){height:min(42dvh,320px)}
      #edDockTabs{display:flex;flex:0 0 38px;align-items:center;gap:5px}
      #edDockTabs button{min-height:34px;padding:3px 9px;white-space:nowrap}
      #edDockTabs button.on{background:#ffe05a;color:#362000;text-shadow:none}
      #edDockToggle{margin-left:auto;min-width:36px;font-size:18px}
      #edDockPecas,#edDockObjeto{display:none;flex:1;min-height:0;overflow:hidden}
      #edDock[data-aba="pecas"]:not(.recolhido) #edDockPecas{display:flex;flex-direction:column}
      #edDock[data-aba="objeto"]:not(.recolhido) #edDockObjeto{display:block;overflow:auto}
      #edPecas{position:static;z-index:auto;left:auto;right:auto;bottom:auto;width:100%;height:auto;min-height:0;flex:1;padding:4px 0 0;border:0;border-radius:0;background:transparent;box-shadow:none}
      #edPecas input{width:100%;flex:0 0 38px;padding:7px 9px}
      #edLista{min-height:0;padding:3px 0 1px;align-items:stretch;overscroll-behavior-x:contain}
      #edLista button{flex-basis:78px;height:88px}
      #edLista canvas{width:60px;height:52px}
      #edSel{position:relative;z-index:auto;left:auto;right:auto;bottom:auto;transform:none;width:100%;max-width:none;justify-content:flex-start;align-items:center;padding:4px;border:0;border-radius:0;background:transparent;box-shadow:none}
      #edSel.on{display:flex}
      #edSel b{flex:1 0 100%;max-width:none}
      #edSel button{min-height:38px;padding:4px 8px}
      #edSemSelecao{display:block;margin:6px 4px;color:#fff;opacity:.85;font-size:13px}
      #edAjudaSel{display:block;margin:0 5px 5px;color:#fff;opacity:.8;font-size:11px}
      .edPainel{left:8px;right:8px;top:58px;bottom:60px;width:auto;max-height:none;transform:none;padding:8px;z-index:8}
      .edPainel .edLinha{gap:4px}
    }
    @media(max-width:420px){#edDockTabs button{padding:3px 7px;font-size:12px}}
</style>`);
  const palco = document.querySelector('#palco');
  palco.insertAdjacentHTML('beforeend', `
    <div id="edBarra"><span class="titulo">${pessoal ? '🏡 Minha casa' : '✏️ Mobiliar a casa do Balitu'}</span>
      <button id="edSalvar">💾 Salvar</button><button id="edDesfazer">↩ Desfazer</button>
      <button id="edGrade" class="on">🟥 Passagem</button><button id="edEncaixe" class="on">🧲 Encaixar</button>
      <button id="edCores">🎨 Chão e paredes</button>${pessoal ? '' : '<button id="edDecs">🗂 Decorações</button><button id="edOriginal">⟲ Casa original</button>'}
      <button id="edSair">${pessoal ? '✖ Voltar à casa do Balitu' : '✖ Sair'}</button></div>
    <div id="edCoresP" class="janela edPainel" hidden></div><div id="edDecsP" class="janela edPainel" hidden></div>
    <div id="edSel" class="janela"><b id="edNome"></b>
      <button id="edMenor">➖</button><button id="edMaior">➕</button><button id="edEspelhar">⇋ Espelhar</button>
      <button id="edSolido"></button><button id="edCamada"></button><button id="edDuplicar">⧉ Duplicar</button><button id="edApagar">🗑 Apagar</button></div>
    <div id="edPecas" class="janela"><input id="edBusca" placeholder="Procurar peça (ex.: poltrona, planta, quadro)…"><div id="edLista"></div></div>`);

  const barra = document.querySelector('#edBarra');
  const btnFerramentas = document.createElement('button');
  btnFerramentas.id = 'edFerramentasToggle';
  btnFerramentas.type = 'button';
  btnFerramentas.textContent = '\u2699 Mais';
  btnFerramentas.setAttribute('aria-controls', 'edFerramentas');
  btnFerramentas.setAttribute('aria-expanded', 'false');
  const ferramentas = document.createElement('div');
  ferramentas.id = 'edFerramentas';
  ferramentas.className = 'janela';
  for (const id of ['edDesfazer', 'edGrade', 'edEncaixe', 'edCores', 'edDecs', 'edOriginal', 'edSair']) {
    const b = document.getElementById(id);
    if (b) ferramentas.append(b);
  }
  barra.append(btnFerramentas, ferramentas);
  document.querySelector('#edSalvar').setAttribute('aria-label', 'Salvar constru\u00e7\u00e3o');
  document.querySelector('#edDesfazer').setAttribute('aria-label', 'Desfazer \u00faltima altera\u00e7\u00e3o');
  btnFerramentas.onclick = () => {
    const aberta = barra.classList.toggle('ferramentas-abertas');
    btnFerramentas.setAttribute('aria-expanded', String(aberta));
  };
  ferramentas.addEventListener('click', e => {
    if (e.target.closest('button')) {
      barra.classList.remove('ferramentas-abertas');
      btnFerramentas.setAttribute('aria-expanded', 'false');
    }
  });

  document.querySelector('#edMenor').insertAdjacentHTML('beforebegin',
    '<button id="edMover" type="button" aria-pressed="false" title="Toque no mapa para escolher onde colocar esta pe\u00e7a">&#x2316; Mover</button>');
  const dock = document.createElement('div');
  dock.id = 'edDock';
  dock.className = 'janela recolhido';
  dock.dataset.aba = 'pecas';
  const abas = document.createElement('div');
  abas.id = 'edDockTabs';
  abas.innerHTML = '<button id="edTabPecas" type="button" class="on" aria-controls="edDockPecas">&#x1F9E9; Pe\u00e7as</button><button id="edTabObjeto" type="button" aria-controls="edDockObjeto">&#x2726; Selecionado</button><button id="edDockToggle" type="button" aria-label="Abrir painel de constru\u00e7\u00e3o" aria-expanded="false">&#x2303;</button>';
  const painelPecas = document.createElement('div');
  painelPecas.id = 'edDockPecas';
  painelPecas.append(document.querySelector('#edPecas'));
  const painelObjeto = document.createElement('div');
  painelObjeto.id = 'edDockObjeto';
  const semSelecao = document.createElement('p');
  semSelecao.id = 'edSemSelecao';
  semSelecao.textContent = 'Toque numa pe\u00e7a no mapa para editar.';
  const ajudaSel = document.createElement('small');
  ajudaSel.id = 'edAjudaSel';
  ajudaSel.textContent = 'Arraste a pe\u00e7a no mapa ou use Mover para tocar no destino.';
  painelObjeto.append(semSelecao, document.querySelector('#edSel'), ajudaSel);
  dock.append(abas, painelPecas, painelObjeto);
  palco.append(dock);
  palco.insertAdjacentHTML('beforeend',
    '<div id="edMoveTip" role="status" hidden><span>Toque no destino. Arraste o mapa para ver outro canto.</span><button id="edCancelarMover" type="button">Cancelar</button></div>');

  document.querySelector('#app').classList.add('editando');
  api.iniciarAvisosEd?.();
  const $ = s => document.querySelector(s);
  if (pessoal) {
    $('#edBarra').title = 'Você pode construir e decorar apenas dentro do limite da sua casa.';
    $('#edBarra .titulo').title = 'Esta casa é salva somente na sua conta.';
  }

  // ---- lista de peças ----
  const chaves = Object.keys(D.PECAS).sort((a, b) => (D.PECAS[b].cat === 'natal') - (D.PECAS[a].cat === 'natal') || D.PECAS[a].n.localeCompare(D.PECAS[b].n, 'pt') || (+a || 0) - (+b || 0));
  for (const k of chaves) {
    const p = D.PECAS[k], b = document.createElement('button'), c = document.createElement('canvas');
    c.width = 64; c.height = 58; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const e = Math.min(64 / p.r[2], 58 / p.r[3], 2);
    x.drawImage(img.pecas, ...p.r, (64 - p.r[2] * e) / 2, (58 - p.r[3] * e) / 2, p.r[2] * e, p.r[3] * e);
    b.append(c, p.n); b.dataset.k = k; b.title = p.n;
    b.onclick = () => adicionar(k);
    $('#edLista').append(b);
  }
  $('#edBusca').oninput = () => { const q = $('#edBusca').value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); for (const b of $('#edLista').children) b.hidden = q && !b.title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q); };

  // ---- estado ----
  function guardar() { desfazer.push(JSON.stringify({m: rascunho, e: est})); if (desfazer.length > 80) desfazer.shift(); mudou = true; }
  function aplicar(fundoJa = true) {
    const listaMundo = api.mapaComMoveis(pessoal ? api.moveisCentrais : rascunho, pessoal ? rascunho : api.minhaCasa.moveis);
    casaR = api.montar(D, listaMundo);
    api.moveisVisiveis = listaMundo;
    const agora = performance.now();
    if (fundoJa || agora - ultFundo > 90) {
      const [f, mf] = api.fundoDe(pessoal ? api.moveisCentrais : rascunho, pessoal ? api.estiloCentral : est, pessoal ? rascunho : api.minhaCasa.moveis, pessoal ? est : api.minhaCasa.estilo);
      api.fundoVisivel = f; api.miniVisivel = mf; ultFundo = agora;
    }
    mostrarSel();
  }
  const peca = m => D.PECAS[m.p], solido = m => (m.sol ?? peca(m).sol) === 1, chao = m => (m.chao ?? peca(m).chao ?? 0) === 1;
  function caixa(m) { const p = peca(m), s = m.s || 1; return [m.x, m.y, p.r[2] * s, p.r[3] * s]; }

  function atualizarDock(aba = abaDock, expandido = dockAberto) {
    abaDock = aba;
    dockAberto = expandido;
    const d = $('#edDock');
    d.dataset.aba = abaDock;
    d.classList.toggle('recolhido', !dockAberto);
    $('#edTabPecas').classList.toggle('on', abaDock === 'pecas');
    $('#edTabObjeto').classList.toggle('on', abaDock === 'objeto');
    $('#edTabPecas').setAttribute('aria-pressed', String(abaDock === 'pecas'));
    $('#edTabObjeto').setAttribute('aria-pressed', String(abaDock === 'objeto'));
    $('#edDockToggle').setAttribute('aria-expanded', String(dockAberto));
    $('#edDockToggle').setAttribute('aria-label', dockAberto ? 'Recolher painel de constru\u00e7\u00e3o' : 'Abrir painel de constru\u00e7\u00e3o');
    $('#edDockToggle').textContent = dockAberto ? '\u2304' : '\u2303';
  }
  function definirModoMover(ativo, abrirPainel = true) {
    if (ativo && !rascunho.some(q => q.id === sel)) return api.toast('Selecione uma pe\u00e7a para mover.');
    modoMover = ativo;
    $('#edMoveTip').hidden = !ativo;
    $('#edMover').classList.toggle('on', ativo);
    $('#edMover').setAttribute('aria-pressed', String(ativo));
    $('#edMover').textContent = ativo ? '\u2713 Toque no destino' : '\u2316 Mover';
    if (ativo) {
      atualizarDock(abaDock, false);
      api.toast('Toque onde quer colocar a pe\u00e7a. Arraste o mapa para ver outro canto.', 4500);
    } else if (abrirPainel && sel !== null) atualizarDock('objeto', true);
  }
  function mostrarSel() {
    const m = rascunho.find(q => q.id === sel);
    $('#edSel').classList.toggle('on', !!m);
    $('#edSemSelecao').hidden = !!m;
    if (!m) {
      if (modoMover) definirModoMover(false, false);
      return;
    }
    $('#edNome').textContent = peca(m).n;
    $('#edSolido').textContent = solido(m) ? '\u{1F9F1} S\u00f3lido' : '\u{1F47B} Passa por cima';
    $('#edCamada').textContent = chao(m) ? '\u2B07 No ch\u00e3o' : '\u2B06 Em p\u00e9';
    $('#edMover').classList.toggle('on', modoMover);
    $('#edMover').setAttribute('aria-pressed', String(modoMover));
    $('#edMover').textContent = modoMover ? '\u2713 Toque no destino' : '\u2316 Mover';
  }
  atualizarDock('pecas', false);
  function adicionar(k) {
    guardar();
    const p = D.PECAS[k], id = Math.max(0, ...rascunho.map(m => m.id)) + 1;
    const m = {id, p: k, x: Math.round(cam.x - dxCasa - p.r[2] / 2), y: Math.round(cam.y - dyCasa - p.r[3] / 2)};
    limitar(m);
    rascunho.push(m); sel = id; aplicar(); atualizarDock('objeto', true);
  }
  function comSel(f, fundoJa = true) { const m = rascunho.find(q => q.id === sel); if (!m) return; guardar(); f(m); limitar(m); aplicar(fundoJa); }
  $('#edMaior').onclick = () => comSel(m => { const [x, y, w, h] = caixa(m); m.s = Math.min(3, Math.round(((m.s || 1) + .1) * 100) / 100); const [, , w2, h2] = caixa(m); m.x = Math.round(x - (w2 - w) / 2); m.y = Math.round(y - (h2 - h)); if (m.s === 1) delete m.s; });
  $('#edMenor').onclick = () => comSel(m => { const [x, y, w, h] = caixa(m); m.s = Math.max(.3, Math.round(((m.s || 1) - .1) * 100) / 100); const [, , w2, h2] = caixa(m); m.x = Math.round(x - (w2 - w) / 2); m.y = Math.round(y - (h2 - h)); if (m.s === 1) delete m.s; });
  $('#edEspelhar').onclick = () => comSel(m => { if (m.fl) delete m.fl; else m.fl = 1; });
  $('#edSolido').onclick = () => comSel(m => { const v = solido(m) ? 0 : 1; if (v === peca(m).sol) delete m.sol; else m.sol = v; });
  $('#edCamada').onclick = () => comSel(m => { const v = chao(m) ? 0 : 1; if (v === (peca(m).chao ?? 0)) delete m.chao; else m.chao = v; });
  $('#edDuplicar').onclick = () => comSel(m => { const id = Math.max(...rascunho.map(q => q.id)) + 1; rascunho.push({...m, id, x: m.x + 24, y: m.y + 24, pe: m.pe ? [...m.pe] : undefined}); sel = id; });
  $('#edApagar').onclick = () => comSel(m => { rascunho = rascunho.filter(q => q !== m); sel = null; });
  $('#edMover').onclick = () => definirModoMover(!modoMover);
  $('#edCancelarMover').onclick = () => definirModoMover(false, true);
  $('#edTabPecas').onclick = () => atualizarDock('pecas', true);
  $('#edTabObjeto').onclick = () => atualizarDock('objeto', true);
  $('#edDockToggle').onclick = () => atualizarDock(abaDock, !dockAberto);
  $('#edDesfazer').onclick = () => { const v = desfazer.pop(); if (!v) return api.toast('Nada para desfazer.'); const o = JSON.parse(v); rascunho = o.m; est = o.e; sel = null; aplicar(); if (!$('#edCoresP').hidden) painelCores(); };
  $('#edGrade').onclick = () => { verGrade = !verGrade; $('#edGrade').classList.toggle('on', verGrade); };
  $('#edEncaixe').onclick = () => { encaixe = !encaixe; $('#edEncaixe').classList.toggle('on', encaixe); };
  if (!pessoal) $('#edOriginal').onclick = () => { if (!confirm('Voltar para a mobília, o chão e as paredes originais da casa? (Só vale depois de Salvar.)')) return; guardar(); rascunho = copia(D.MOVEIS); est = limparEstilo({}); sel = null; aplicar(); };
  $('#edSalvar').onclick = () => { $('#edSalvar').disabled = true; $('#edSalvar').textContent = '⏳ Salvando…'; api.mandar({t: pessoal ? 'minhaCasaSalvar' : 'casa', moveis: rascunho, estilo: est}); };
  // ---- chão e paredes de cada cômodo ----
  const NOMES = {fliperama: 'Fliperama', cinema: 'Cinema', biblioteca: 'Biblioteca', corredor: 'Corredor', escola: 'Escola', galeria: 'Galeria', sala: 'Sala'};
  let comodo = zonaDe(D, cam.x / T, cam.y / T)?.l || 'sala';
  function amostra(desenho) { const c = document.createElement('canvas'); c.width = 64; c.height = 42; const x = c.getContext('2d'); desenho(x); return c; }
  function painelCores() {
    const p = $('#edCoresP'); p.hidden = false; $('#edDecsP').hidden = true;
    p.innerHTML = '<button class="fechar">×</button><h3>🎨 Chão e paredes</h3><div class="edLinha" id="edComodos"></div><h3>Chão</h3><div class="edLinha" id="edPisos"></div><h3>Parede</h3><div class="edLinha" id="edParedes"></div><small>Vale para o cômodo escolhido. Depois toque em 💾 Salvar.</small>';
    p.querySelector('.fechar').onclick = () => p.hidden = true;
    for (const [z, n] of Object.entries(NOMES)) {
      const b = document.createElement('button'); b.textContent = n; b.classList.toggle('on', z === comodo);
      b.onclick = () => { comodo = z; painelCores(); const r = D.ZONAS.find(q => q.l === z)?.r; if (r) { const ox = pessoal ? dxCasa / T - api.CASA_PRINCIPAL_X : 0, oy = pessoal ? dyCasa / T - api.CASA_PRINCIPAL_Y : 0; cam.x = ((r[0] + r[2] + 1) / 2 + ox) * T; cam.y = ((r[1] + r[3] + 1) / 2 + oy) * T; } };
      $('#edComodos').append(b);
    }
    for (const [k, v] of Object.entries(PISOS)) {
      const b = document.createElement('button'); b.className = 'edAm'; b.classList.toggle('on', est[comodo].c === k);
      b.append(amostra(x => piso(x, 32, k, 0, 0, 1, 1)), v[0]);
      b.onclick = () => { guardar(); est = {...est, [comodo]: {...est[comodo], c: k}}; aplicar(); painelCores(); };
      $('#edPisos').append(b);
    }
    for (const [k, v] of Object.entries(PAREDES)) {
      const b = document.createElement('button'); b.className = 'edAm'; b.classList.toggle('on', est[comodo].p === k);
      b.append(amostra(x => paredeFace(x, 21, v[1], 0, 0, 2, 1)), v[0]);
      b.onclick = () => { guardar(); est = {...est, [comodo]: {...est[comodo], p: k}}; aplicar(); painelCores(); };
      $('#edParedes').append(b);
    }
  }
  $('#edCores').onclick = () => { if ($('#edCoresP').hidden) painelCores(); else $('#edCoresP').hidden = true; atualizarDock(abaDock, false); };
  // ---- decorações guardadas (ex.: Natal, Dia a dia) ----
  function painelDecs() {
    const p = $('#edDecsP'); p.hidden = false; $('#edCoresP').hidden = true;
    p.innerHTML = '<button class="fechar">×</button><h3>🗂 Decorações guardadas</h3><div id="edDecLista"></div><h3>Guardar a casa como está agora</h3><div class="edDec"><input id="edDecNome" maxlength="30" placeholder="Nome (ex.: Natal, Aniversário)"><button id="edDecGuardar">💾 Guardar</button></div><small>“Usar” troca a casa de todo mundo na hora.</small>';
    p.querySelector('.fechar').onclick = () => p.hidden = true;
    const l = $('#edDecLista');
    if (!api.decs.length) l.innerHTML = '<p style="opacity:.75">Nenhuma ainda.</p>';
    for (const d of api.decs) {
      const r = document.createElement('div'); r.className = 'edDec';
      const b = document.createElement('b'); b.textContent = (d.nome === api.decAtual ? '✅ ' : '') + d.nome; r.append(b);
      const usar = document.createElement('button'); usar.textContent = 'Usar';
      usar.onclick = () => { if (mudou && !confirm('Você tem mudanças sem salvar. Trocar mesmo assim?')) return; if (!confirm('Trocar a casa de todo mundo para “' + d.nome + '”?')) return; api.mandar({t: 'decUsar', nome: d.nome}); };
      const apagar = document.createElement('button'); apagar.textContent = '🗑';
      apagar.onclick = () => { if (confirm('Apagar a decoração “' + d.nome + '”? (A casa de agora não muda.)')) api.mandar({t: 'decApagar', nome: d.nome}); };
      r.append(usar, apagar); l.append(r);
    }
    $('#edDecGuardar').onclick = () => { const n = $('#edDecNome').value.trim(); if (!n) return api.toast('Escreva um nome.'); api.mandar({t: 'decSalvar', nome: n, moveis: rascunho, estilo: est}); };
  }
  if (!pessoal) $('#edDecs').onclick = () => { if ($('#edDecsP').hidden) painelDecs(); else $('#edDecsP').hidden = true; atualizarDock(abaDock, false); };
  $('#edSair').onclick = () => { if (mudou && !confirm('Sair sem salvar as mudanças?')) return; fechar(); };
  api.aoReceber = m => {
    if (m.t === 'casaOk') { mudou = false; $('#edSalvar').disabled = false; $('#edSalvar').textContent = '💾 Salvar'; api.toast('✅ Casa salva! Todo mundo já vê os móveis novos.'); return true; }
    if (m.t === 'minhaCasaOk' && pessoal) {
      api.minhaCasa = {moveis: m.moveis || [], estilo: m.estilo || {}};
      rascunho = copia(api.minhaCasa.moveis); est = limparEstilo(api.minhaCasa.estilo); mudou = false; desfazer = []; sel = null; aplicar();
      $('#edSalvar').disabled = false; $('#edSalvar').textContent = '💾 Salvar'; api.toast('✅ Sua casa foi salva na sua conta.'); return true;
    }
    if (m.t === 'casaErro') { $('#edSalvar').disabled = false; $('#edSalvar').textContent = '💾 Salvar'; api.toast('⚠️ Não salvei: ' + m.txt, 6000); return true; }
    if (!pessoal && m.t === 'casa' && m.dec) { setTimeout(() => { rascunho = copia(api.moveis); est = limparEstilo(api.estilo); desfazer = []; mudou = false; sel = null; aplicar(); api.toast('✅ Agora a casa está com a decoração “' + m.dec + '”.'); }); return false; }
    if (m.t === 'decs') { setTimeout(() => { if (m.salva) api.toast('✅ Decoração “' + m.salva + '” guardada.'); if (!$('#edDecsP').hidden) painelDecs(); }); return false; }
    return false;
  };

  // ---- escolher e arrastar no mapa ----
  function acerta(m, wx, wy) {
    const p = peca(m), s = m.s || 1, [x, y, w, h] = caixa(m);
    if (wx < x || wy < y || wx >= x + w || wy >= y + h) return false;
    let lx = Math.floor((wx - x) / s), ly = Math.floor((wy - y) / s);
    if (m.fl) lx = p.r[2] - 1 - lx;
    return alfa[((p.r[1] + ly) * ac.width + p.r[0] + lx) * 4 + 3] > 30;
  }
  function pecaEm(wx, wy) {
    const base = m => solido(m) && !chao(m) ? m.y + (m.pe || peca(m).pe)[3] * (m.s || 1) : m.y + caixa(m)[3];
    const empe = rascunho.filter(m => !chao(m)).sort((a, b) => base(b) - base(a));
    const nochao = rascunho.filter(chao).reverse();
    return [...empe, ...nochao].find(m => acerta(m, wx, wy)) || null;
  }
  const dedos = new Map();
  let arrasto = null, pinca = null;
  const baixo = e => {
    if (!aberto) return;
    e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = {d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.zoomUser}; arrasto = null; return; }

    const [mx, my] = api.mundoDeTela(e.clientX, e.clientY), wx = mx - dxCasa, wy = my - dyCasa;
    if (modoMover) {
      const m = rascunho.find(q => q.id === sel);
      if (!m) { definirModoMover(false, false); return; }
      arrasto = {reposicionar: true, pan: false, m, x0: cam.x, y0: cam.y, cx: e.clientX, cy: e.clientY};
      return;
    }
    const m = pecaEm(wx, wy);
    if (m) { sel = m.id; arrasto = {m, x0: m.x, y0: m.y, cx: e.clientX, cy: e.clientY, guardou: false}; }
    else { sel = null; arrasto = {cam: true, x0: cam.x, y0: cam.y, cx: e.clientX, cy: e.clientY}; }
    mostrarSel();
  };
  const mover = e => {
    if (!aberto || !dedos.has(e.pointerId)) return;
    e.stopImmediatePropagation();
    dedos.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pinca && dedos.size === 2) { const [a, b] = [...dedos.values()]; cam.zoomUser = Math.max(.3, Math.min(3, pinca.z * Math.hypot(a.x - b.x, a.y - b.y) / pinca.d)); return; }
    if (!arrasto) return;
    const z = api.escala() / devicePixelRatio, dx = (e.clientX - arrasto.cx) / z, dy = (e.clientY - arrasto.cy) / z;
    if (arrasto.reposicionar) {
      if (!arrasto.pan && Math.hypot(e.clientX - arrasto.cx, e.clientY - arrasto.cy) < 7) return;
      arrasto.pan = true; cam.x = arrasto.x0 - dx; cam.y = arrasto.y0 - dy; return;
    }
    if (arrasto.cam) { cam.x = arrasto.x0 - dx; cam.y = arrasto.y0 - dy; return; }
    if (!arrasto.guardou) { if (Math.hypot(e.clientX - arrasto.cx, e.clientY - arrasto.cy) < 4) return; guardar(); arrasto.guardou = true; }
    const passo = encaixe && !e.altKey ? 8 : 1;
    arrasto.m.x = Math.round((arrasto.x0 + dx) / passo) * passo; arrasto.m.y = Math.round((arrasto.y0 + dy) / passo) * passo;
    limitar(arrasto.m);
    aplicar(false);
  };

  const cima = e => {
    if (!aberto || !dedos.has(e.pointerId)) return;
    e.stopImmediatePropagation(); dedos.delete(e.pointerId);
    if (dedos.size < 2) pinca = null;
    const acao = arrasto;
    if (acao?.reposicionar) {
      if (e.type !== 'pointercancel' && !acao.pan && modoMover) {
        const [mx, my] = api.mundoDeTela(e.clientX, e.clientY), wx = mx - dxCasa, wy = my - dyCasa;
        const [, , w, h] = caixa(acao.m), passo = encaixe ? 8 : 1;
        guardar();
        acao.m.x = Math.round((wx - w / 2) / passo) * passo;
        acao.m.y = Math.round((wy - h / 2) / passo) * passo;
        limitar(acao.m);
        sel = acao.m.id;
        definirModoMover(false, false);
        aplicar(true);
        atualizarDock('objeto', true);
      }
      arrasto = null;
      return;
    }
    if (acao?.guardou) aplicar(true);
    arrasto = null;
    if (acao && !acao.cam && sel !== null) atualizarDock('objeto', true);
  };
  const roda = e => { if (!aberto) return; e.preventDefault(); e.stopImmediatePropagation(); cam.zoomUser = Math.max(.3, Math.min(3, cam.zoomUser * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); };
  const tecla = e => {
    if (!aberto || e.target.closest?.('input, #avisosEd')) return;
    const m = rascunho.find(q => q.id === sel);
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); $('#edDesfazer').click(); return; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD' && m) { e.preventDefault(); $('#edDuplicar').click(); return; }
    if (e.code === 'Escape') { if (modoMover) { definirModoMover(false, true); return; } sel = null; mostrarSel(); return; }
    if (!m) { // sem peça escolhida: setas mexem a câmera
      const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code];
      if (d) { e.preventDefault(); e.stopImmediatePropagation(); cam.x += d[0] * 48; cam.y += d[1] * 48; }
      return;
    }
    if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); $('#edApagar').click(); return; }
    if (e.code === 'KeyF') { $('#edEspelhar').click(); return; }
    const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code];
    if (d) { e.preventDefault(); e.stopImmediatePropagation(); const k = e.shiftKey ? 8 : 1; comSel(q => { q.x += d[0] * k; q.y += d[1] * k; }, false); }
  };
  cv.addEventListener('pointerdown', baixo, true); cv.addEventListener('pointermove', mover, true);
  cv.addEventListener('pointerup', cima, true); cv.addEventListener('pointercancel', cima, true);
  cv.addEventListener('wheel', roda, {capture: true, passive: false}); addEventListener('keydown', tecla, true);
  const sairAntes = e => { if (mudou) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', sairAntes);

  // ---- desenho por cima do mapa ----
  api.desenharEditor = (g, z) => {
    if (!casaR) return;
    const t = performance.now() / 1000;
    if (limites) {
      g.save(); g.strokeStyle = '#ffe05a'; g.lineWidth = 3 / z * devicePixelRatio; g.setLineDash([12 / z * devicePixelRatio, 7 / z * devicePixelRatio]);
      g.strokeRect(limites.x0 + dxCasa, limites.y0 + dyCasa, limites.x1 - limites.x0, limites.y1 - limites.y0); g.restore();
    }
    if (verGrade) {
      for (let y = 0; y < D.H; y++) for (let x = 0; x < D.W; x++) {
        const c = casaR.grade[y * D.W + x], b = D.BASE[y * D.W + x];
        if (c === 'F' && b === '.') { g.fillStyle = 'rgba(255,40,40,.32)'; g.fillRect(x * T, y * T, T, T); }
        else if (c === 'A') { g.fillStyle = 'rgba(40,140,255,.45)'; g.fillRect(x * T, y * T, T, T); }
      }
      for (const a of casaR.assento.values()) if (a.pose === 'maquina') { g.fillStyle = 'rgba(255,220,60,.35)'; g.fillRect(a.tx * T, a.ty * T, T, T); }
    }
    const m = rascunho.find(q => q.id === sel);
    if (m) {
      const [x0, y0, w, h] = caixa(m), x = x0 + dxCasa, y = y0 + dyCasa;
      g.save(); g.lineWidth = 2 / z * devicePixelRatio; g.setLineDash([6 / z * devicePixelRatio, 4 / z * devicePixelRatio]); g.lineDashOffset = -t * 20;
      g.strokeStyle = '#ffe05a'; g.strokeRect(x, y, w, h);
      if (solido(m) && !chao(m)) {
        const p = peca(m), s = m.s || 1, pe = m.pe || p.pe;
        const r = m.fl ? [x + (p.r[2] - pe[2]) * s, y + pe[1] * s, x + (p.r[2] - pe[0]) * s, y + pe[3] * s] : [x + pe[0] * s, y + pe[1] * s, x + pe[2] * s, y + pe[3] * s];
        g.setLineDash([]); g.strokeStyle = '#ff5a5a'; g.strokeRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
      }
      g.restore();
    }
  };

  function fechar() {
    aberto = false;
    cv.removeEventListener('pointerdown', baixo, true); cv.removeEventListener('pointermove', mover, true);
    cv.removeEventListener('pointerup', cima, true); cv.removeEventListener('pointercancel', cima, true);
    cv.removeEventListener('wheel', roda, {capture: true}); removeEventListener('keydown', tecla, true); removeEventListener('beforeunload', sairAntes);
    for (const id of ['edBarra', 'edSel', 'edPecas', 'edDock', 'edMoveTip', 'edEstilo', 'edCoresP', 'edDecsP']) document.getElementById(id)?.remove();
    document.querySelector('#app').classList.remove('editando');
    api.editando = false; api.desenharEditor = null; api.aoReceber = null;
    api.moveisVisiveis = null; api.fundoVisivel = null; api.miniVisivel = null; cam.zoomUser = zoomAntes;
    if (pessoal) api.sairMinhaCasa?.(); else api.reconstruir();
  }
  api.fecharEditor = fechar;
  cam.zoomUser = Math.min(cam.zoomUser, .8);
  aplicar();
  api.toast(pessoal ? 'Toque numa pe\u00e7a para editar. Abra Pe\u00e7as na bandeja inferior para adicionar e use Mover para escolher o destino.' : 'Toque numa pe\u00e7a para editar e use Mover para escolher o destino. Abra Pe\u00e7as na bandeja inferior para adicionar.', 6000);
}
