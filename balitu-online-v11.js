/* Balitu Online v11 — camada RPG Maker 2D ligada ao estado autoritativo do mundo. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), palco = $('#palco'), tela = $('#tela');
  if (!palco || !tela) return;
  document.head.insertAdjacentHTML('beforeend', `<style>
    #destinoRpg{position:absolute;z-index:15;width:28px;height:28px;margin:-14px 0 0 -14px;pointer-events:none;border:3px solid #fff5a8;border-radius:50%;box-shadow:0 0 0 3px #56351f,0 0 12px #ffe05a;animation:destinoRpg .68s ease-in-out infinite alternate}#destinoRpg:after{content:'';position:absolute;inset:6px;border:2px solid #ffdc4d;border-radius:50%}@keyframes destinoRpg{to{transform:translateY(-8px) scale(.72);opacity:.45}}
    #fadeRpg{display:none;position:absolute;z-index:30;inset:0;background:#050914;opacity:0;pointer-events:none;transition:opacity .2s}#fadeRpg.on{display:block;opacity:1}#interiorRpg{display:none;position:absolute;z-index:29;inset:0;background:#060c18}#interiorRpg.on{display:block}#interiorRpg canvas{width:100%;height:100%;image-rendering:pixelated}#interiorRpg .placaInterior{position:absolute;top:18px;left:50%;transform:translateX(-50%);padding:7px 18px;color:#fff3bd;text-shadow:0 2px #382114;font-weight:900;letter-spacing:.08em;background:#1b2b50 url('/balitu-online-arte/UI/Theme/Theme%20Wood/nine_path_panel.png') center/16px 16px;border:2px solid #f3d389;border-radius:7px}#sairInterior{position:absolute;right:12px;bottom:12px;z-index:1}
    #dialogo .rostoRpg{float:left;width:92px;height:92px;margin:0 12px 3px 0;object-fit:cover;object-position:left top;image-rendering:pixelated;border:2px solid #f3d389;background:#101b42}#dialogo .textoRpg{min-height:66px;white-space:pre-wrap;line-height:1.42}#dialogo .avancarRpg{float:right;margin-top:5px}
    #menuRpg{display:none;position:absolute;z-index:31;inset:8px;max-width:650px;margin:auto;padding:10px;overflow:auto}#menuRpg.on{display:block}#menuRpg h2{margin:0 0 8px}#menuRpg .abasRpg{display:flex;gap:5px;flex-wrap:wrap;border-bottom:1px solid #f6da91;padding-bottom:8px}#menuRpg .abasRpg button{min-width:86px}#menuRpg .corpoRpg{padding:12px 4px}.linhaRpg{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 2px;border-bottom:1px solid #ffffff33}.linhaRpg small{display:block;opacity:.8}@media(max-width:760px){#dialogo .rostoRpg{width:66px;height:66px}.abasRpg button{min-width:70px!important;padding:5px!important}.linhaRpg{font-size:12px}}
  </style>`);
  palco.insertAdjacentHTML('beforeend', '<i id="destinoRpg" hidden></i><div id="fadeRpg"></div><section id="interiorRpg" aria-label="Interior do prédio"><canvas width="640" height="400"></canvas><b class="placaInterior"></b><button id="sairInterior">Sair pela porta</button></section><section id="menuRpg" class="janela" aria-label="Menu do jogo"></section>');
  const marker = $('#destinoRpg'), fade = $('#fadeRpg'), inside = $('#interiorRpg'), ic = inside.querySelector('canvas'), ig = ic.getContext('2d');
  const nomes = {cinema:'CINEMA BALITU', fliperama:'FLIPERAMA', biblioteca:'BIBLIOTECA', escola:'ESCOLA', casa1:'CASA DA PRAÇA', casa2:'CASA DO JARDIM'};
  const face = {Rosa:'Woman', 'Rosa da Agência':'Woman', 'Gerente Sônia':'Villager4', 'Professora Lila':'Princess', 'Dora do Táxi':'Cavegirl', 'Nina Fotógrafa':'Villager5', 'Rita Turbo':'Villager6', 'Paulo Pizzaiolo':'Villager', 'Seu Jorge':'OldMan', 'Beto do Mapa':'Villager2', 'Tião Pescador':'OldMan2'};
  const image = src => { const i = new Image(); i.src = '/balitu-online-arte/' + src; return i; };
  // Corrige o recorte v10: a árvore completa é o sprite 16×16 do atlas,
  // escalado com a base no chão; o antigo corte 32×32 misturava quatro peças.
  const drawImageRpg = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(...a) {
    const im = a[0], src = String(im?.src || '');
    if (false && src.includes('TilesetNature.png') && a.length === 9 && a[1] === 0 && a[2] === 0 && a[3] === 32 && a[4] === 32 && a[7] === 64 && a[8] === 64) return drawImageRpg.call(this, im, 0, 0, 16, 16, a[5], a[6], a[7], a[8]);
    return drawImageRpg.apply(this, a);
  };
  const floor = image('Backgrounds/Tilesets/TilesetFloor.png'), element = image('Backgrounds/Tilesets/TilesetElement.png'), house = image('Backgrounds/Tilesets/TilesetHouse.png'), dialog = image('UI/Dialog/DialogBox.png');
  let interior = '', destino = null, dialogTimer = 0;
  const tile = (im, sx, sy, dx, dy, w = 32, h = 32) => { if (im.complete && im.naturalWidth) ig.drawImage(im, sx, sy, 16, 16, dx, dy, w, h); };
  const panel = (dx, dy, w, h) => { if (dialog.complete && dialog.naturalWidth) ig.drawImage(dialog, 0, 0, dialog.naturalWidth, dialog.naturalHeight, dx, dy, w, h); };
  function room(kind) {
    const w = ic.width, h = ic.height; ig.imageSmoothingEnabled = false; ig.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) tile(floor, 48, 0, x, y);
    for (let x = 0; x < w; x += 32) { tile(house, 0, 32, x, 0); tile(house, 0, 32, x, h - 32); }
    for (let y = 32; y < h - 32; y += 32) { tile(house, 0, 32, 0, y); tile(house, 0, 32, w - 32, y); }
    if (kind === 'cinema') { panel(118, 52, 404, 74); for (let y = 160; y < 320; y += 54) for (let x = 118; x < 530; x += 48) tile(element, 0, 0, x, y, 36, 36); }
    else if (kind === 'biblioteca') { for (let x = 70; x < w - 70; x += 62) tile(element, 96, 112, x, 55, 64, 64); for (let x = 130; x < w - 110; x += 98) tile(element, 16, 0, x, 230, 48, 48); }
    else if (kind === 'escola') { for (let y = 125; y < 300; y += 62) for (let x = 125; x < w - 110; x += 82) tile(element, 16, 0, x, y, 48, 48); tile(element, 112, 0, w / 2 - 32, 48, 64, 64); }
    else if (kind === 'fliperama') { for (let x = 100; x < w - 90; x += 76) tile(element, 128, 48, x, 75, 64, 64); for (let x = 140; x < w - 130; x += 82) tile(element, 128, 48, x, 220, 64, 64); }
    else { tile(element, 16, 0, 110, 90, 64, 64); tile(element, 48, 0, 275, 115, 64, 64); tile(element, 96, 112, 440, 84, 64, 64); }
    tile(house, 32, 32, w / 2 - 16, h - 38); 
  }
  const transition = fn => { fade.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => fade.classList.remove('on'), 110); }, 210); };
  function enter(kind) { if (!nomes[kind] || interior === kind) return; transition(() => { interior = kind; room(kind); inside.querySelector('.placaInterior').textContent = nomes[kind]; inside.classList.add('on'); marker.hidden = true; }); }
  function exit() { if (!interior) return; transition(() => { inside.classList.remove('on'); interior = ''; window.__balituOnline?.mandar?.({t:'sairInterior'}); }); }
  $('#sairInterior').onclick = exit;
  function menu(tab = 'Itens') { const m = $('#menuRpg'); m.innerHTML = '<h2>Menu</h2><div class="abasRpg"></div><div class="corpoRpg"></div>'; const box = m.querySelector('.abasRpg'), body = m.querySelector('.corpoRpg'); const tabs = ['Itens','Personagem','Missões','Mapa','Opções']; for (const t of tabs) { const b = document.createElement('button'); b.textContent = t; b.className = t === tab ? 'on' : ''; b.onclick = () => menu(t); box.append(b); } const close = document.createElement('button'); close.textContent = '×'; close.onclick = () => m.classList.remove('on'); box.append(close); const data = {Itens:[['Mochila','Itens coletados e materiais de obra'],['Moedas',String(window.__balituOnline?.eu?.ouro ?? 0)+' moedas']],Personagem:[['Aventureiro',window.__balituOnline?.eu?.nome || 'Carregando…'],['Nível','Explorador']],'Missões':[['Missões','Fale com os personagens marcados com !'],['Progresso','As missões do mundo continuam ativas']],Mapa:[['Vila Balitu','Praça, rio, ponte, bosque e prédios'],['Legenda','Portas levam a interiores']],'Opções':[['Gráficos','Pixel art nítida a 60 FPS'],['Controles','WASD/setas; Shift ou dois toques para correr']]}; for (const [a,b] of data[tab]) { const line = document.createElement('div'); line.className = 'linhaRpg'; line.innerHTML = '<b>'+a+'<small>'+b+'</small></b>'; body.append(line); } m.classList.add('on'); }
  $('#btnMenu').onclick = () => { const m = $('#menuRpg'), legacy = $('#menu'); if (m.classList.contains('on')) { m.classList.remove('on'); legacy.style.display = 'none'; } else { menu(); legacy.style.display = 'flex'; legacy.style.visibility = 'hidden'; legacy.style.pointerEvents = 'none'; } };
  tela.addEventListener('pointerdown', ev => { if (interior || (ev.button && ev.button !== 0)) return; const r = palco.getBoundingClientRect(); marker.style.left = (ev.clientX-r.left)+'px'; marker.style.top = (ev.clientY-r.top)+'px'; marker.hidden = false; }, true);
  let lastTouch = 0; tela.addEventListener('pointerdown', () => { const now = performance.now(); if (now-lastTouch < 300) for (const e of window.__balituOnline?.ents?.values?.() || []) if (e.local) e.correndo = now + 900; lastTouch = now; }, true);
  document.addEventListener('keydown', e => { if (e.code === 'Escape') { if (interior) { e.preventDefault(); e.stopImmediatePropagation(); exit(); } else if (!$('#menuRpg').classList.contains('on')) { e.preventDefault(); e.stopImmediatePropagation(); menu(); } } if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') for (const p of window.__balituOnline?.ents?.values?.() || []) if (p.local) p.correndo = performance.now()+900; }, true);
  const observe = new MutationObserver(() => { const d = $('#dialogo'); if (getComputedStyle(d).display === 'none') return; const p = d.querySelector('p'); if (!p || p.dataset.rpg === '1') return; const complete = p.textContent; if (!complete) return; p.dataset.rpg = '1'; d.querySelector('.rostoRpg')?.remove(); d.querySelector('.avancarRpg')?.remove(); const img = document.createElement('img'); img.className = 'rostoRpg'; img.alt = 'Rosto de '+d.querySelector('h3').textContent; img.src = '/balitu-online-arte/Actor/Character/'+(face[d.querySelector('h3').textContent] || 'Boy')+'/Faceset.png'; const text = document.createElement('p'); text.className = 'textoRpg'; text.dataset.rpg = '1'; p.replaceWith(text); d.querySelector('h3').after(img); let n = 0; clearInterval(dialogTimer); dialogTimer = setInterval(() => { text.textContent = complete.slice(0, ++n); if (n >= complete.length) clearInterval(dialogTimer); }, 16); const next = document.createElement('button'); next.className = 'avancarRpg'; next.textContent = 'Avançar ▷'; next.onclick = () => { if (n < complete.length) { n = complete.length; text.textContent = complete; } else d.style.display = 'none'; }; d.querySelector('.ops').before(next); });
  observe.observe($('#dialogo'), {childList:true, subtree:true, attributes:true, attributeFilter:['style']});
  setInterval(() => { const a = window.__balituOnline, e = [...(a?.ents?.values?.() || [])].find(q => q.local); if (destino && e && Math.hypot((e.dx ?? e.x)-destino.x, (e.dy ?? e.y)-destino.y) < .45) { marker.hidden = true; destino = null; } const serverInterior = a?.eu?.interior; if (serverInterior && serverInterior !== interior) enter(serverInterior); if (!serverInterior && interior && !inside.classList.contains('on')) interior = ''; }, 100);
  window.__balituV11 = { clicar({x,y}) { destino = {x,y}; return false; }, entrar:enter, sair:exit, get interior() { return interior; }, menu };
})();




