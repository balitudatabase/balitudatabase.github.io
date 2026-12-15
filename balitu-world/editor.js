// Editor de mobília do Balitu World's (2026-12-15): só a conta principal. Arrasta, aumenta, espelha, apaga e põe
// peças novas da folha de móveis. Mostra em vermelho onde ninguém passa e em azul os assentos. Salvar manda para o
// servidor, que confere se todos os cômodos continuam com passagem antes de aceitar.
let aberto = false;

export function abrir(api) {
  if (aberto) return;
  aberto = true;
  const {D, cam, img} = api, T = D.T, cv = api.canvas;
  const copia = l => l.map(m => ({...m, pe: m.pe ? [...m.pe] : undefined}));
  let rascunho = copia(api.moveis), sel = null, desfazer = [], mudou = false, verGrade = true, encaixe = true, casaR = null, ultFundo = 0;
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
    #app.editando #chat,#app.editando #acoes,#app.editando #btnGente,#app.editando #btnAvatar,#app.editando #btnEditar{display:none!important}
    @media(max-width:760px){#edBarra{right:126px}}
  </style>`);
  const palco = document.querySelector('#palco');
  palco.insertAdjacentHTML('beforeend', `
    <div id="edBarra"><span class="titulo">✏️ Mobiliar</span>
      <button id="edSalvar">💾 Salvar</button><button id="edDesfazer">↩ Desfazer</button>
      <button id="edGrade" class="on">🟥 Passagem</button><button id="edEncaixe" class="on">🧲 Encaixar</button>
      <button id="edOriginal">⟲ Casa original</button><button id="edSair">✖ Sair</button></div>
    <div id="edSel" class="janela"><b id="edNome"></b>
      <button id="edMenor">➖</button><button id="edMaior">➕</button><button id="edEspelhar">⇋ Espelhar</button>
      <button id="edSolido"></button><button id="edCamada"></button><button id="edDuplicar">⧉ Duplicar</button><button id="edApagar">🗑 Apagar</button></div>
    <div id="edPecas" class="janela"><input id="edBusca" placeholder="Procurar peça (ex.: poltrona, planta, quadro)…"><div id="edLista"></div></div>`);
  document.querySelector('#app').classList.add('editando');
  const $ = s => document.querySelector(s);

  // ---- lista de peças ----
  const chaves = Object.keys(D.PECAS).sort((a, b) => D.PECAS[a].n.localeCompare(D.PECAS[b].n, 'pt') || (+a || 0) - (+b || 0));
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
  function guardar() { desfazer.push(JSON.stringify(rascunho)); if (desfazer.length > 80) desfazer.shift(); mudou = true; }
  function aplicar(fundoJa = true) {
    casaR = api.montar(D, rascunho);
    api.moveisVisiveis = rascunho;
    const agora = performance.now();
    if (fundoJa || agora - ultFundo > 90) { const [f, mf] = api.fundoDe(rascunho); api.fundoVisivel = f; api.miniVisivel = mf; ultFundo = agora; }
    mostrarSel();
  }
  const peca = m => D.PECAS[m.p], solido = m => (m.sol ?? peca(m).sol) === 1, chao = m => (m.chao ?? peca(m).chao ?? 0) === 1;
  function caixa(m) { const p = peca(m), s = m.s || 1; return [m.x, m.y, p.r[2] * s, p.r[3] * s]; }
  function mostrarSel() {
    const m = rascunho.find(q => q.id === sel);
    $('#edSel').classList.toggle('on', !!m);
    if (!m) return;
    $('#edNome').textContent = peca(m).n;
    $('#edSolido').textContent = solido(m) ? '🧱 Sólido' : '👻 Passa por cima';
    $('#edCamada').textContent = chao(m) ? '⬇ No chão' : '⬆ Em pé';
  }
  function adicionar(k) {
    guardar();
    const p = D.PECAS[k], id = Math.max(0, ...rascunho.map(m => m.id)) + 1;
    const m = {id, p: k, x: Math.round(cam.x - p.r[2] / 2), y: Math.round(cam.y - p.r[3] / 2)};
    rascunho.push(m); sel = id; aplicar();
  }
  function comSel(f, fundoJa = true) { const m = rascunho.find(q => q.id === sel); if (!m) return; guardar(); f(m); aplicar(fundoJa); }
  $('#edMaior').onclick = () => comSel(m => { const [x, y, w, h] = caixa(m); m.s = Math.min(3, Math.round(((m.s || 1) + .1) * 100) / 100); const [, , w2, h2] = caixa(m); m.x = Math.round(x - (w2 - w) / 2); m.y = Math.round(y - (h2 - h)); if (m.s === 1) delete m.s; });
  $('#edMenor').onclick = () => comSel(m => { const [x, y, w, h] = caixa(m); m.s = Math.max(.3, Math.round(((m.s || 1) - .1) * 100) / 100); const [, , w2, h2] = caixa(m); m.x = Math.round(x - (w2 - w) / 2); m.y = Math.round(y - (h2 - h)); if (m.s === 1) delete m.s; });
  $('#edEspelhar').onclick = () => comSel(m => { if (m.fl) delete m.fl; else m.fl = 1; });
  $('#edSolido').onclick = () => comSel(m => { const v = solido(m) ? 0 : 1; if (v === peca(m).sol) delete m.sol; else m.sol = v; });
  $('#edCamada').onclick = () => comSel(m => { const v = chao(m) ? 0 : 1; if (v === (peca(m).chao ?? 0)) delete m.chao; else m.chao = v; });
  $('#edDuplicar').onclick = () => comSel(m => { const id = Math.max(...rascunho.map(q => q.id)) + 1; rascunho.push({...m, id, x: m.x + 24, y: m.y + 24, pe: m.pe ? [...m.pe] : undefined}); sel = id; });
  $('#edApagar').onclick = () => comSel(m => { rascunho = rascunho.filter(q => q !== m); sel = null; });
  $('#edDesfazer').onclick = () => { const v = desfazer.pop(); if (!v) return api.toast('Nada para desfazer.'); rascunho = JSON.parse(v); sel = null; aplicar(); };
  $('#edGrade').onclick = () => { verGrade = !verGrade; $('#edGrade').classList.toggle('on', verGrade); };
  $('#edEncaixe').onclick = () => { encaixe = !encaixe; $('#edEncaixe').classList.toggle('on', encaixe); };
  $('#edOriginal').onclick = () => { if (!confirm('Voltar para a mobília original da casa? (Só vale depois de Salvar.)')) return; guardar(); rascunho = copia(D.MOVEIS); sel = null; aplicar(); };
  $('#edSalvar').onclick = () => { $('#edSalvar').disabled = true; $('#edSalvar').textContent = '⏳ Salvando…'; api.mandar({t: 'casa', moveis: rascunho}); };
  $('#edSair').onclick = () => { if (mudou && !confirm('Sair sem salvar as mudanças?')) return; fechar(); };
  api.aoReceber = m => {
    if (m.t === 'casaOk') { mudou = false; $('#edSalvar').disabled = false; $('#edSalvar').textContent = '💾 Salvar'; api.toast('✅ Casa salva! Todo mundo já vê os móveis novos.'); return true; }
    if (m.t === 'casaErro') { $('#edSalvar').disabled = false; $('#edSalvar').textContent = '💾 Salvar'; api.toast('⚠️ Não salvei: ' + m.txt, 6000); return true; }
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
    const [wx, wy] = api.mundoDeTela(e.clientX, e.clientY), m = pecaEm(wx, wy);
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
    if (arrasto.cam) { cam.x = arrasto.x0 - dx; cam.y = arrasto.y0 - dy; return; }
    if (!arrasto.guardou) { if (Math.hypot(e.clientX - arrasto.cx, e.clientY - arrasto.cy) < 4) return; guardar(); arrasto.guardou = true; }
    const passo = encaixe && !e.altKey ? 8 : 1;
    arrasto.m.x = Math.round((arrasto.x0 + dx) / passo) * passo; arrasto.m.y = Math.round((arrasto.y0 + dy) / passo) * passo;
    aplicar(false);
  };
  const cima = e => {
    if (!aberto || !dedos.has(e.pointerId)) return;
    e.stopImmediatePropagation(); dedos.delete(e.pointerId);
    if (dedos.size < 2) pinca = null;
    if (arrasto?.guardou) aplicar(true);
    arrasto = null;
  };
  const roda = e => { if (!aberto) return; e.preventDefault(); e.stopImmediatePropagation(); cam.zoomUser = Math.max(.3, Math.min(3, cam.zoomUser * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); };
  const tecla = e => {
    if (!aberto || e.target.closest?.('input')) return;
    const m = rascunho.find(q => q.id === sel);
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); $('#edDesfazer').click(); return; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD' && m) { e.preventDefault(); $('#edDuplicar').click(); return; }
    if (e.code === 'Escape') { sel = null; mostrarSel(); return; }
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
      const [x, y, w, h] = caixa(m);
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
    for (const id of ['edBarra', 'edSel', 'edPecas', 'edEstilo']) document.getElementById(id)?.remove();
    document.querySelector('#app').classList.remove('editando');
    api.editando = false; api.desenharEditor = null; api.aoReceber = null;
    api.moveisVisiveis = null; api.fundoVisivel = null; api.miniVisivel = null; cam.zoomUser = zoomAntes;
    api.reconstruir();
  }
  api.fecharEditor = fechar;
  cam.zoomUser = Math.min(cam.zoomUser, .8);
  aplicar();
  api.toast('Toque num móvel para escolher e arraste para mudar de lugar. Peças novas: lista embaixo.', 5000);
}
