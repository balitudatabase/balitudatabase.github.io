// Balitu World's 2 (2026-12-15) — refeito do zero para rodar como jogo de verdade.
// • Seu boneco anda na hora (no aparelho) e o servidor só confere; os outros andam suaves (interpolação).
// • A casa é desenhada em camadas: chão/paredes + tapetes embaixo, e móveis e pessoas ordenados pela altura
//   (quem está atrás do sofá fica atrás do sofá).
// • Quem está no site aparece sentado/usando o móvel da atividade (cinema, fliperama, carteira, poltrona, sofá).
// • A conta principal mobília a casa pelo editor (editor.js).
import {DADOS as D} from './casa-dados.js?v=3';
import {montar, rota, livrePos, assentos, caixa, pegada, solido, noChao, zonaDe, perto} from './casa-regras.js?v=3';

const $ = s => document.querySelector(s);
const T = D.T, WPX = D.W * T, HPX = D.H * T, ART = '/balitu-online-arte/';
const url = new URL(location.href);
const SERV = (/^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url.searchParams.get('servidor') || '') ? url.searchParams.get('servidor') : 'wss://balitu-porteiro.alaorfrangullysjunior.workers.dev').replace(/\/$/, '');
const AVATARES = ['Pessoa01', 'Pessoa02', 'Pessoa03', 'Pessoa04', 'Pessoa05', 'Pessoa06', 'Pessoa07', 'Pessoa08'];
const ANDA = 4.3, CORRE = 6.6, ATRASO = 130;
const cv = $('#tela'), g = cv.getContext('2d'), mini = $('#mini'), mg = mini.getContext('2d');
const hash = s => { let n = 2166136261; for (const c of String(s)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; };
const toast = (txt, ms = 2600) => { const t = $('#toast'); t.textContent = txt; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', ms); };

// ---------- arte ----------
const img = {};
function carregar() {
  const lista = [['base', '/balitu-world/base.webp?v=3'], ['pecas', '/balitu-world/pecas.webp?v=3'], ...AVATARES.map(a => [a, ART + 'Actor/Character/' + a + '/SpriteSheet.png?v=3'])];
  let feitos = 0;
  return Promise.all(lista.map(([k, src]) => new Promise(ok => {
    const im = new Image();
    im.onload = () => { img[k] = im; ok(); };
    im.onerror = () => { console.warn('arte não carregou', src); ok(); };
    im.src = src;
  }).then(() => { feitos++; $('#loadBar').style.width = Math.round(feitos * 100 / lista.length) + '%'; $('#capaTxt').textContent = 'Carregando a casa… ' + Math.round(feitos * 100 / lista.length) + '%'; })));
}

// ---------- estado ----------
let ws = null, conectado = false, meuId = null, editor = false, ping = 0, online = 0;
let moveis = D.MOVEIS, casa = montar(D, moveis);
const ents = new Map(), falas = new Map();
const eu = {x: D.INICIO[0] + .5, y: D.INICIO[1] + .5, dir: 2, mov: 0, passo: 0, look: 'Pessoa01', nome: '', sen: null, caminho: [], alvoSentar: null, enviado: 0, ultEnvio: {x: 0, y: 0, dir: 2, mov: 0, sen: null}};
const cam = {x: eu.x * T, y: eu.y * T, zoomUser: 1};
let fundo = null, miniFundo = null, zonaAtual = null;
const api = {editando: false, desenharEditor: null, aoReceber: null};

// ---------- camadas da casa ----------
function reconstruir(lista = moveis) {
  casa = montar(D, lista);
  [fundo, miniFundo] = camadas(lista);
  if (!livrePos(D, casa.grade, eu.x, eu.y) && !eu.sen) { [eu.x, eu.y] = perto(D, casa, eu.x, eu.y); eu.caminho = []; }
}
function camadas(lista) {
  const fundo = document.createElement('canvas'); fundo.width = WPX; fundo.height = HPX;
  const f = fundo.getContext('2d'); f.imageSmoothingEnabled = false;
  if (img.base) f.drawImage(img.base, 0, 0);
  for (const m of lista) if (D.PECAS[m.p] && noChao(D, m)) desenharPeca(f, m);
  placas(f);
  const miniFundo = document.createElement('canvas'); miniFundo.width = mini.width; miniFundo.height = mini.height;
  const mf = miniFundo.getContext('2d'); mf.imageSmoothingEnabled = true;
  const x0 = 2 * T, y0 = 1.5 * T, w = 40 * T, h = 34.5 * T;
  mf.drawImage(fundo, x0, y0, w, h, 0, 0, mini.width, mini.height);
  for (const m of lista) if (D.PECAS[m.p] && !noChao(D, m)) { const [x, y, ww, hh] = caixa(D, m), p = D.PECAS[m.p]; mf.drawImage(img.pecas, p.r[0], p.r[1], p.r[2], p.r[3], (x - x0) * mini.width / w, (y - y0) * mini.height / h, ww * mini.width / w, hh * mini.height / h); }
  mini.dataset.x0 = x0; mini.dataset.y0 = y0; mini.dataset.w = w; mini.dataset.h = h;
  return [fundo, miniFundo];
}
function desenharPeca(c, m, sub) {
  const p = D.PECAS[m.p], s = m.s || 1;
  if (!img.pecas || !p) return;
  if (sub) { // pedaço da peça (encosto da cadeira por cima de quem senta)
    const [rx, ry, rw, rh] = sub;
    if (rw <= 0 || rh <= 0) return;
    if (m.fl) { c.save(); c.translate(m.x + p.r[2] * s, m.y); c.scale(-1, 1); c.drawImage(img.pecas, p.r[0] + rx, p.r[1] + ry, rw, rh, rx * s, ry * s, rw * s, rh * s); c.restore(); }
    else c.drawImage(img.pecas, p.r[0] + rx, p.r[1] + ry, rw, rh, m.x + rx * s, m.y + ry * s, rw * s, rh * s);
    return;
  }
  if (m.fl) { c.save(); c.translate(m.x + p.r[2] * s, m.y); c.scale(-1, 1); c.drawImage(img.pecas, ...p.r, 0, 0, p.r[2] * s, p.r[3] * s); c.restore(); }
  else c.drawImage(img.pecas, ...p.r, m.x, m.y, p.r[2] * s, p.r[3] * s);
}
function placas(c) {
  const lista = [[9, 14, 'FLIPERAMA', '#ff72d2'], [22, 14, 'CINEMA', '#ff6b5f'], [35, 14, 'BIBLIOTECA', '#70c8ff'], [13, 19, 'ESCOLA', '#ffe15b'], [27, 19, 'GALERIA', '#67f0d4'], [30, 19, 'SALA', '#ff9ed2']];
  c.save(); c.font = '900 12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [x, y, txt, cor] of lista) {
    const w = c.measureText(txt).width + 16, px = x * T, py = y * T - 2;
    c.fillStyle = '#3b2414'; c.fillRect(px - w / 2 - 2, py - 11, w + 4, 22);
    c.fillStyle = '#6b4226'; c.fillRect(px - w / 2, py - 9, w, 18);
    c.fillStyle = cor; c.fillText(txt, px, py + 1);
  }
  c.restore();
}

// ---------- rede ----------
async function token() {
  try { const r = await fetch('/api/nuvem/meu-token', {cache: 'no-store'}); return r.ok ? (await r.json()).token : null; } catch { return null; }
}
async function conectar() {
  if (ws) return;
  $('#capaTxt').textContent = 'Conectando à casa…';
  const t = await token();
  if (!t) { $('#capaTxt').textContent = 'Entre com sua conta Google no site para jogar.'; return; }
  const meu = ws = new WebSocket(SERV + '/mundo?t=' + encodeURIComponent(t));
  meu.onmessage = e => { try { receber(JSON.parse(e.data)); } catch (err) { console.error('Balitu World’s:', err); } };
  meu.onclose = () => { if (ws !== meu) return; ws = null; conectado = false; if (!foraDeVez) setTimeout(conectar, 1500); };
}
let foraDeVez = false;
const mandar = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
function receber(m) {
  if (api.aoReceber && api.aoReceber(m)) return;
  switch (m.t) {
    case 's': return snapshot(m);
    case 'oi':
      meuId = m.eu; editor = !!m.editor; conectado = true;
      Object.assign(eu, {x: m.x, y: m.y, look: m.look, nome: m.nome, caminho: [], sen: null});
      cam.x = eu.x * T; cam.y = eu.y * T;
      moveis = m.moveis; reconstruir();
      $('#btnEditar').hidden = !editor;
      $('#log').innerHTML = ''; for (const f of m.falas || []) linhaChat(f.de, f.txt);
      $('#capa').classList.add('sumir'); setTimeout(() => $('#capa').style.display = 'none', 400);
      return;
    case 'casa':
      moveis = m.moveis; if (!api.editando) reconstruir();
      if (m.por && m.por !== eu.nome) toast('🛋️ ' + m.por + ' mudou os móveis da casa');
      return;
    case 'corr': eu.x = m.x; eu.y = m.y; eu.caminho = []; eu.sen = null; return;
    case 'chat': linhaChat(m.de, m.txt); falas.set(m.id, {txt: m.txt, ate: performance.now() + 6000}); return;
    case 'pong': ping = Math.round(performance.now() - m.at); online = m.n; $('#ping').textContent = ping + ' ms'; return;
    case 'fora': foraDeVez = true; $('#capa').style.display = 'flex'; $('#capa').classList.remove('sumir'); $('#capaTxt').textContent = m.txt + ' Recarregue a página para voltar aqui.'; return;
    case 'casaErro': return toast('⚠️ ' + m.txt, 5000);
  }
}
function snapshot(m) {
  const agora = performance.now(), vistos = new Set();
  for (const r of m.e) {
    const [id, x100, y100, dir, mov, look, nome, site, sen] = r;
    vistos.add(id);
    if (id === meuId) { eu.siteServ = site || null; continue; }
    let e = ents.get(id);
    if (!e) { e = {id, buf: [], x: x100 / 100, y: y100 / 100, passo: 0, bot: id[0] === 'b'}; ents.set(id, e); }
    e.buf.push([agora, x100 / 100, y100 / 100, dir, mov]); if (e.buf.length > 12) e.buf.shift();
    e.look = look; e.nome = nome; e.site = site || null; e.sen = sen || null;
  }
  for (const id of ents.keys()) if (!vistos.has(id)) ents.delete(id);
  $('#nGente').textContent = String(m.e.length);
  if (!$('#gentePainel').hidden) listaGente();
}
function interpolar(e, agora) {
  const t = agora - ATRASO, b = e.buf;
  if (!b.length) return;
  let a = b[0], c = b[b.length - 1];
  for (let i = 0; i < b.length - 1; i++) if (b[i][0] <= t && b[i + 1][0] >= t) { a = b[i]; c = b[i + 1]; break; }
  const k = c[0] === a[0] ? 1 : Math.max(0, Math.min(1, (t - a[0]) / (c[0] - a[0])));
  let nx = a[1] + (c[1] - a[1]) * k, ny = a[2] + (c[2] - a[2]) * k;
  if (t > b[b.length - 1][0]) { nx = c[1]; ny = c[2]; }
  const d = Math.hypot(nx - e.x, ny - e.y);
  if (d > 3) e.passo = 0; else e.passo += d;
  e.x = nx; e.y = ny; e.dir = (k < .5 ? a : c)[3]; e.mov = d > .002 || (c[4] && t <= b[b.length - 1][0]);
}

// ---------- movimento do jogador ----------
const teclas = new Set();
let stick = null;
function entrada() {
  let dx = 0, dy = 0;
  if (teclas.has('ArrowLeft') || teclas.has('KeyA')) dx--;
  if (teclas.has('ArrowRight') || teclas.has('KeyD')) dx++;
  if (teclas.has('ArrowUp') || teclas.has('KeyW')) dy--;
  if (teclas.has('ArrowDown') || teclas.has('KeyS')) dy++;
  if (stick?.ativo) { dx = stick.vx; dy = stick.vy; }
  const n = Math.hypot(dx, dy);
  return n > 1 ? [dx / n, dy / n] : [dx, dy];
}
function levantar() {
  if (!eu.sen) return;
  const [tx, ty] = eu.sen.split(',').map(Number), a = casa.assento.get(eu.sen);
  eu.sen = null;
  if (a?.pose === 'maquina') return;
  const opcoes = (a?.pose === 'frente' ? [[0, 1], [-1, 0], [1, 0], [0, -1]] : [[0, 1], [0, -1], [-1, 0], [1, 0]]).map(([dx, dy]) => [tx + dx, ty + dy]);
  const livre = opcoes.find(([x, y]) => casa.grade[y * D.W + x] === '.');
  if (livre) { eu.x = livre[0] + .5; eu.y = livre[1] + .5; }
}
function atualizarEu(dt) {
  if (api.editando) { eu.mov = 0; return; }
  let [dx, dy] = entrada();
  const correndo = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || (stick?.ativo && Math.hypot(stick.vx, stick.vy) > .95);
  if (dx || dy) { eu.caminho = []; eu.alvoSentar = null; if (eu.sen) levantar(); }
  else if (eu.caminho.length) {
    const [tx, ty] = eu.caminho[0], ddx = tx + .5 - eu.x, ddy = ty + .5 - eu.y, d = Math.hypot(ddx, ddy);
    if (d < .08) { eu.caminho.shift(); if (!eu.caminho.length) chegou(); }
    else { dx = ddx / d; dy = ddy / d; }
  }
  const vel = (correndo ? CORRE : ANDA) * dt;
  eu.mov = 0;
  if (dx || dy) {
    let passo = vel;
    if (eu.caminho.length) { const [tx, ty] = eu.caminho[0]; passo = Math.min(vel, Math.hypot(tx + .5 - eu.x, ty + .5 - eu.y)); }
    const x0 = eu.x, y0 = eu.y;
    if (livrePos(D, casa.grade, eu.x + dx * passo, eu.y)) eu.x += dx * passo;
    else if (eu.caminho.length) eu.x += dx * passo; // seguindo o caminho: o caminho já evita os móveis
    if (livrePos(D, casa.grade, eu.x, eu.y + dy * passo)) eu.y += dy * passo;
    else if (eu.caminho.length) eu.y += dy * passo;
    const andou = Math.hypot(eu.x - x0, eu.y - y0);
    if (andou > 0) { eu.mov = 1; eu.passo += andou; }
    eu.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  }
  // envia a posição (até ~12 vezes por segundo, e um "estou aqui" a cada segundo)
  const agora = performance.now(), u = eu.ultEnvio;
  const mudou = Math.abs(u.x - eu.x) > .01 || Math.abs(u.y - eu.y) > .01 || u.dir !== eu.dir || u.mov !== eu.mov || u.sen !== eu.sen;
  if ((mudou && agora - eu.enviado > 80) || agora - eu.enviado > 1000) {
    mandar({t: 'pos', x: Math.round(eu.x * 100) / 100, y: Math.round(eu.y * 100) / 100, d: eu.dir, m: eu.mov, sen: eu.sen || undefined});
    eu.enviado = agora; Object.assign(u, {x: eu.x, y: eu.y, dir: eu.dir, mov: eu.mov, sen: eu.sen});
  }
  const z = zonaDe(D, eu.x, eu.y);
  if (z?.n !== zonaAtual) { zonaAtual = z?.n; if (z) { const c = $('#comodo'); c.textContent = z.n.toUpperCase(); c.classList.add('on'); clearTimeout(c.t); c.t = setTimeout(() => c.classList.remove('on'), 1600); } }
}
function chegou() {
  if (!eu.alvoSentar) return;
  const k = eu.alvoSentar, a = casa.assento.get(k); eu.alvoSentar = null;
  if (!a) return;
  eu.sen = k; eu.x = a.tx + .5; eu.y = a.ty + .5; eu.dir = a.pose === 'frente' ? 2 : 0;
}
function irPara(tx, ty) {
  const sx = Math.floor(eu.x), sy = Math.floor(eu.y);
  if (eu.sen) levantar();
  const a = casa.assento.get(tx + ',' + ty) || casa.assento.get(tx + ',' + (ty + 1));
  if (a && !casa.assento.get(tx + ',' + ty)) { tx = a.tx; ty = a.ty; }
  if (a && a.bloq) { // sentar: vai até uma casa do lado e senta
    const vizinhos = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => casa.grade[y * D.W + x] === '.');
    let melhor = null;
    for (const [x, y] of vizinhos) { const r = rota(D, casa.grade, Math.floor(eu.x), Math.floor(eu.y), x, y); if (r && (!melhor || r.length < melhor.length)) melhor = r; }
    if (!melhor) return toast('Não tem como chegar nesse lugar.');
    eu.caminho = melhor; eu.alvoSentar = tx + ',' + ty;
    if (!melhor.length) chegou();
    return marcar(tx, ty);
  }
  let alvo = [tx, ty];
  if (casa.grade[ty * D.W + tx] !== '.') alvo = perto(D, casa, tx + .5, ty + .5).map(Math.floor);
  const r = rota(D, casa.grade, sx, sy, alvo[0], alvo[1]);
  if (!r) return;
  eu.caminho = r; eu.alvoSentar = a && alvo[0] === tx && alvo[1] === ty ? tx + ',' + ty : null;
  if (!r.length && eu.alvoSentar) chegou();
  marcar(alvo[0], alvo[1]);
}
let marca = null;
const marcar = (x, y) => { marca = {x, y, t: performance.now()}; };

// ---------- entrada: teclado, toque, mouse ----------
addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea')) { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === 'Enter') { e.preventDefault(); $('#app').classList.add('chat-aberto'); $('#msg').focus(); return; }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Equal' || e.code === 'NumpadAdd') cam.zoomUser = Math.min(2.5, cam.zoomUser * 1.15);
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') cam.zoomUser = Math.max(.45, cam.zoomUser / 1.15);
  teclas.add(e.code);
});
addEventListener('keyup', e => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());
function mundoDeTela(cx, cy) {
  const r = cv.getBoundingClientRect(), z = escala() / devicePixelRatio;
  return [cam.x + (cx - r.left - r.width / 2) / z, cam.y + (cy - r.top - r.height / 2) / z];
}
const dedos = new Map();
let pinca = null;
cv.addEventListener('pointerdown', e => {
  if (api.editando) return;
  cv.setPointerCapture(e.pointerId);
  dedos.set(e.pointerId, {x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), tipo: e.pointerType});
  if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = {d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.zoomUser}; stick = null; $('#stick').hidden = true; }
});
cv.addEventListener('pointermove', e => {
  const d = dedos.get(e.pointerId); if (!d || api.editando) return;
  d.x = e.clientX; d.y = e.clientY;
  if (pinca && dedos.size === 2) { const [a, b] = [...dedos.values()]; cam.zoomUser = Math.max(.45, Math.min(2.5, pinca.z * Math.hypot(a.x - b.x, a.y - b.y) / pinca.d)); return; }
  const mx = d.x - d.x0, my = d.y - d.y0, dist = Math.hypot(mx, my);
  if (d.tipo !== 'mouse' && (stick || dist > 14)) {
    if (!stick) { stick = {ativo: true, vx: 0, vy: 0}; const s = $('#stick'), r = $('#palco').getBoundingClientRect(); s.style.left = (d.x0 - r.left) + 'px'; s.style.top = (d.y0 - r.top) + 'px'; s.hidden = false; }
    const k = Math.min(1, dist / 55);
    stick.vx = mx / (dist || 1) * k; stick.vy = my / (dist || 1) * k;
    if (dist < 8) stick.vx = stick.vy = 0;
    const b = $('#stick i'), lim = Math.min(dist, 45); b.style.transform = `translate(${mx / (dist || 1) * lim}px,${my / (dist || 1) * lim}px)`;
  }
});
function soltar(e) {
  const d = dedos.get(e.pointerId); if (!d) return;
  dedos.delete(e.pointerId);
  if (pinca) { if (!dedos.size) pinca = null; return; }
  if (stick) { stick = null; $('#stick').hidden = true; return; }
  if (api.editando || Math.hypot(d.x - d.x0, d.y - d.y0) > 14) return;
  const [wx, wy] = mundoDeTela(e.clientX, e.clientY);
  // tocou numa pessoa: vai até ela
  for (const o of ents.values()) if (Math.abs(o.x * T - wx) < 18 && wy < o.y * T + 14 && wy > o.y * T - 60) return irPara(Math.floor(o.x), Math.floor(o.y) + 1);
  irPara(Math.floor(wx / T), Math.floor((wy - 6) / T));
}
cv.addEventListener('pointerup', soltar);
cv.addEventListener('pointercancel', e => { dedos.delete(e.pointerId); stick = null; pinca = null; $('#stick').hidden = true; });
cv.addEventListener('wheel', e => { if (api.editando) return; e.preventDefault(); cam.zoomUser = Math.max(.45, Math.min(2.5, cam.zoomUser * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); }, {passive: false});
mini.addEventListener('click', e => {
  const r = mini.getBoundingClientRect(), d = mini.dataset;
  const wx = +d.x0 + (e.clientX - r.left) / r.width * +d.w, wy = +d.y0 + (e.clientY - r.top) / r.height * +d.h;
  if (api.editando) { cam.x = wx; cam.y = wy; return; }
  irPara(Math.floor(wx / T), Math.floor(wy / T));
});

// ---------- chat ----------
function linhaChat(de, txt) {
  const p = document.createElement('p'), b = document.createElement('b');
  b.textContent = de + ': '; p.append(b, document.createTextNode(txt));
  const log = $('#log'); log.append(p); while (log.children.length > 40) log.firstChild.remove(); log.scrollTop = 1e9;
}
$('#chatForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#msg').value.trim(); if (!v) return;
  mandar({t: 'falar', txt: v}); $('#msg').value = '';
  if (matchMedia('(max-width:760px)').matches) { $('#msg').blur(); $('#app').classList.remove('chat-aberto'); }
});

// ---------- painéis: gente e avatar ----------
const ATIV = e => { const s = e.site; if (!s) return 'na casa'; const t = s.titulo && !String(s.acao || '').toLowerCase().includes(String(s.titulo).toLowerCase()) ? ' ' + String(s.titulo).slice(0, 28) : ''; return (s.icone || '') + ' ' + (s.acao || 'no site') + t; };
function listaGente() {
  const l = $('#genteLista'); l.innerHTML = '';
  const linha = (nome, txt, ir) => {
    const d = document.createElement('div'); d.className = 'pessoa';
    const t = document.createElement('div'); t.innerHTML = '<b></b><small></small>'; t.querySelector('b').textContent = nome; t.querySelector('small').textContent = txt;
    d.append(t);
    if (ir) { const b = document.createElement('button'); b.textContent = 'Ir até'; b.onclick = () => { ir(); $('#gentePainel').hidden = true; }; d.append(b); }
    l.append(d);
  };
  linha(eu.nome + ' (você)', zonaAtual || '', null);
  for (const e of ents.values()) linha(e.nome, ATIV(e) + ' · ' + (zonaDe(D, e.x, e.y)?.n || 'casa'), () => irPara(Math.floor(e.x), Math.floor(e.y) + 1));
}
$('#btnGente').onclick = () => { const p = $('#gentePainel'); p.hidden = !p.hidden; if (!p.hidden) listaGente(); };
$('#gentePainel .fechar').onclick = () => $('#gentePainel').hidden = true;
$('#btnAvatar').onclick = () => {
  const p = $('#avatares'); p.hidden = !p.hidden; if (p.hidden) return;
  const gr = $('#avataresGrade'); gr.innerHTML = '';
  AVATARES.forEach((a, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'); c.width = 48; c.height = 72;
    b.append(c, 'Pessoa ' + (i + 1)); if (a === eu.look) b.classList.add('on');
    b.onclick = () => { eu.look = a; mandar({t: 'personagem', personagem: a}); p.hidden = true; };
    gr.append(b);
  });
};
$('#avatares .fechar').onclick = () => $('#avatares').hidden = true;
setInterval(() => {
  if ($('#avatares').hidden) return;
  const col = Math.floor(performance.now() / 160) % 4;
  [...$('#avataresGrade').querySelectorAll('canvas')].forEach((c, i) => { const x = c.getContext('2d'); x.clearRect(0, 0, 48, 72); if (img[AVATARES[i]]) x.drawImage(img[AVATARES[i]], col * 48, 0, 48, 72, 0, 0, 48, 72); });
}, 160);
$('#btnEditar').onclick = async () => {
  const m = await import('./editor.js?v=3');
  m.abrir(api);
};

// ---------- desenho ----------
function escala() {
  const r = cv.getBoundingClientRect(), base = Math.max(1, Math.min(3, Math.min(r.width / (13 * T), r.height / (11 * T))));
  return base * cam.zoomUser * devicePixelRatio;
}
function tamanho() {
  const r = cv.getBoundingClientRect(), w = Math.round(r.width * devicePixelRatio), h = Math.round(r.height * devicePixelRatio);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}
const linhaSprite = d => [3, 2, 0, 1][d ?? 2];
function quadro(look, d, col, x, y, sy = 0, sh = 72, dw = 48, dh = sh) {
  const im = img[look] || img.Pessoa01; if (!im) return;
  g.drawImage(im, col * 48, linhaSprite(d) * 72 + sy, 48, sh, Math.round(x), Math.round(y), dw, dh);
}
function sombra(x, y, w = 13) { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, y, w, 5, 0, 0, Math.PI * 2); g.fill(); }
function livro(cx, cy, t) {
  g.fillStyle = '#3b1d0e'; g.fillRect(cx - 11, cy - 2, 22, 13); g.fillStyle = '#b8452f'; g.fillRect(cx - 10, cy - 1, 20, 11);
  g.fillStyle = '#fffbea'; g.fillRect(cx - 9, cy - 1, 8, 9); g.fillRect(cx + 1, cy - 1, 8, 9);
  g.fillStyle = '#9aa0b4'; for (let i = 0; i < 3; i++) { g.fillRect(cx - 8, cy + 1 + i * 2, 6, 1); g.fillRect(cx + 2, cy + 1 + i * 2, 6, 1); }
  if (Math.floor(t * .7) % 4 === 0) { g.fillStyle = '#fff'; g.fillRect(cx + 1 - ((t * 20) % 8), cy - 3, 3, 10); }
}
function lapis(x, y, t) {
  g.save(); g.translate(x + Math.round(Math.sin(t * 7) * 4), y + Math.round(Math.cos(t * 11) * 1.5)); g.rotate(-.6);
  g.fillStyle = '#ffcf3a'; g.fillRect(-2, -10, 4, 12); g.fillStyle = '#f2a0a0'; g.fillRect(-2, -12, 4, 2); g.fillStyle = '#3b2a1a'; g.fillRect(-1, 2, 2, 2); g.restore();
}
function telefone(x, y, t) {
  g.fillStyle = '#1b1530'; g.fillRect(x - 5, y - 9, 10, 15);
  g.fillStyle = 'rgba(120,220,255,' + (.6 + .4 * Math.sin(t * 4)) + ')'; g.fillRect(x - 4, y - 8, 8, 12);
  if (Math.floor(t * 3) % 2) { g.fillStyle = '#fff'; g.fillRect(x - 2, y - 5 + (Math.floor(t * 3) % 3) * 3, 4, 1); }
}
function telaFliper(r, t, k) {
  const [x, y, w, h] = r, cx = x + w / 2, cy = y + h / 2;
  g.save(); g.globalAlpha = .55 + .35 * Math.abs(Math.sin(t * 6 + k));
  g.fillStyle = ['#40ffb0', '#ff5edb', '#5ec8ff', '#ffe15b'][Math.floor(t * 2 + k) % 4]; g.fillRect(cx - 15, cy - 11, 30, 22);
  g.globalAlpha = 1; g.fillStyle = '#14102a'; g.fillRect(cx - 12 + ((t * 18 + k * 5) % 22), cy - 3 + Math.round(Math.sin(t * 10) * 3), 4, 4); g.fillRect(cx - 12, cy + 6, 24, 2);
  g.restore();
}
function telaCinema(r, t, titulo) {
  const [x, y, w, h] = r;
  g.save();
  g.globalAlpha = .3 + .15 * Math.sin(t * 7) * Math.sin(t * 3.1); g.fillStyle = 'hsl(' + Math.floor((t * 40) % 360) + ',80%,60%)'; g.fillRect(x, y, w, h);
  g.globalAlpha = .08 + .04 * Math.sin(t * 5); g.fillStyle = '#fff6c8'; g.beginPath(); g.moveTo(x + w / 2 - 14, y + h + 170); g.lineTo(x + 10, y + h); g.lineTo(x + w - 10, y + h); g.closePath(); g.fill();
  g.globalAlpha = .85; g.fillStyle = '#000'; g.fillRect(x, y, w, 18);
  g.globalAlpha = 1; g.font = '900 12px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.fillText('▶ ' + String(titulo || 'BalituFlix').slice(0, 32), x + w / 2, y + 9);
  g.restore();
}
const rotulos = [];
function rotulo(x, y, txt, cor = '#fff7d1', tam = 13, peso = 800) { rotulos.push({x, y, txt, cor, tam, peso}); }

// desenha uma pessoa (jogador ou boneco do site) com pose do lugar
function pessoa(e, t, souEu) {
  const fx = e.x * T, fy = e.y * T + 12, tp = t + (hash(e.id || 'eu') % 50) / 7;
  const lugar = e.site?.lugar, a = e.sen ? casa.assento.get(e.sen) : null;
  const parado = !e.mov && (!a || Math.hypot(e.x - (a.tx + .5), e.y - (a.ty + .5)) < .15);
  if (a && parado && a.pose !== 'maquina') {
    if (a.pose === 'costas') {
      quadro(e.look, 0, 1, a.px - 24, a.py - 52);
      const m = moveis.find(q => q.id === a.movel) || (api.moveisVisiveis || []).find(q => q.id === a.movel);
      if (a.capa && m) desenharPeca(g, m, a.capa[4]);
      if (lugar === 'escola') lapis(a.px + 12, a.py - 50, tp);
      rotulo(a.px, a.py - 58, e.nome);
    } else {
      quadro(e.look, 2, 1, a.px - 24, a.py - 48, 0, 48);
      quadro(e.look, 2, 1, a.px - 26, a.py, 48, 24, 52, 13);
      if (lugar === 'biblioteca') livro(a.px, a.py - 8, tp);
      else if (lugar === 'sala' || (!lugar && souEu)) { if (e.site) telefone(a.px + 10, a.py - 14, tp); }
      rotulo(a.px, a.py - 54, e.nome);
    }
    return;
  }
  sombra(fx, fy - 1);
  if (a && a.pose === 'maquina' && parado) {
    quadro(e.look, 0, 1, fx - 24 + Math.round(Math.sin(tp * 9)), fy - 70 + (Math.sin(tp * 5) > .6 ? 1 : 0));
    if (a.tela && (lugar === 'fliperama' || souEu || e.site)) telaFliper(a.tela, tp, a.tx);
  } else {
    const col = e.mov ? Math.floor(e.passo * 4.2) % 4 : 1;
    quadro(e.look, e.dir, col, fx - 24, fy - 70);
    if (parado && e.site) {
      if (lugar === 'biblioteca' && e.dir === 2) livro(fx, fy - 28, tp);
      else if ((lugar === 'sala' || lugar === 'corredor') && e.dir === 2) telefone(fx + 9, fy - 30, tp);
      else if (lugar === 'galeria' && Math.sin(tp * 2) > .4) rotulo(fx + 14, fy - 66, '✨', '#fff', 14);
    }
  }
  rotulo(fx, fy - 76, e.nome + (souEu ? '' : ''), souEu ? '#ffe05a' : '#fff7d1');
  if (e.site) rotulo(fx, fy - 91, ATIV(e), '#bfe3ff', 11, 700);
}

let ultimo = performance.now();
function quadroDoJogo(agora) {
  const dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora;
  tamanho();
  if (conectado) atualizarEu(dt);
  for (const e of ents.values()) interpolar(e, agora);
  // câmera segue suave
  if (!api.editando) {
    const k = 1 - Math.exp(-dt * 9);
    cam.x += (eu.x * T - cam.x) * k; cam.y += (eu.y * T - 20 - cam.y) * k;
  }
  const z = escala(), vw = cv.width / z, vh = cv.height / z;
  if (!api.editando) {
    cam.x = vw >= WPX ? WPX / 2 : Math.max(vw / 2, Math.min(WPX - vw / 2, cam.x));
    cam.y = vh >= HPX ? HPX / 2 : Math.max(vh / 2, Math.min(HPX - vh / 2, cam.y));
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
  g.fillStyle = '#4f9d3a'; g.fillRect(0, 0, cv.width, cv.height);
  const ox = Math.round(cv.width / 2 - cam.x * z), oy = Math.round(cv.height / 2 - cam.y * z);
  g.setTransform(z, 0, 0, z, ox, oy);
  const lista = api.moveisVisiveis || moveis;
  if (api.fundoVisivel) g.drawImage(api.fundoVisivel, 0, 0); else if (fundo) g.drawImage(fundo, 0, 0);
  const t = agora / 1000;
  if (marca && agora - marca.t < 900) { const k = (agora - marca.t) / 900; g.strokeStyle = `rgba(255,240,140,${1 - k})`; g.lineWidth = 3; g.beginPath(); g.ellipse(marca.x * T + 16, marca.y * T + 26, 10 + k * 8, 5 + k * 4, 0, 0, 7); g.stroke(); }
  // móveis e pessoas, do fundo para a frente
  const cenas = [];
  const sentadoEm = new Map();
  const todos = [...ents.values()];
  if (meuId) todos.push(Object.assign(eu, {id: meuId, site: eu.siteServ, eu: true}));
  for (const e of todos) { const a = e.sen && casa.assento.get(e.sen); if (a && a.pose !== 'maquina' && !e.mov) sentadoEm.set(e, a); }
  let cinema = null;
  for (const e of todos) if (e.site?.lugar === 'cinema' && e.sen) { cinema = e.site.titulo; break; }
  for (const m of lista) {
    if (!D.PECAS[m.p] || noChao(D, m)) continue;
    const [x, y, w, h] = caixa(D, m), base = solido(D, m) ? pegada(D, m)[3] : y + h;
    if (x > cam.x + vw / 2 + 50 || x + w < cam.x - vw / 2 - 50 || y > cam.y + vh / 2 + 50 || y + h < cam.y - vh / 2 - 50) continue;
    cenas.push({y: base, f: () => { desenharPeca(g, m); if (cinema && D.PECAS[m.p].tela) { const p = D.PECAS[m.p], s = m.s || 1; telaCinema([m.x + p.tela[0] * s, m.y + p.tela[1] * s, p.tela[2] * s, p.tela[3] * s], t, cinema); } }});
  }
  for (const e of todos) {
    const a = sentadoEm.get(e);
    let y = e.y * T + 12;
    if (a) { const m = lista.find(q => q.id === a.movel); y = m ? (solido(D, m) ? pegada(D, m)[3] : caixa(D, m)[1] + caixa(D, m)[3]) + .5 : a.py; }
    cenas.push({y, f: () => pessoa(e, t, e.eu)});
  }
  cenas.sort((a, b) => a.y - b.y);
  for (const c of cenas) c.f();
  if (api.desenharEditor) api.desenharEditor(g, z);
  // textos (nomes, atividades, balões) por cima de tudo, em pixels da tela
  g.setTransform(1, 0, 0, 1, 0, 0);
  const dpr = devicePixelRatio, zt = Math.max(.75, Math.min(1.3, z / dpr / 1.6)) * dpr;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (!api.editando) for (const r of rotulos) {
    const sx = ox + r.x * z, sy = oy + r.y * z;
    g.font = `${r.peso} ${Math.round(r.tam * zt)}px system-ui`; g.lineWidth = 3.5 * dpr; g.strokeStyle = 'rgba(10,12,30,.85)';
    g.strokeText(r.txt, sx, sy); g.fillStyle = r.cor; g.fillText(r.txt, sx, sy);
  }
  rotulos.length = 0;
  if (!api.editando) for (const e of todos) {
    const f = falas.get(e.id); if (!f) continue;
    if (agora > f.ate) { falas.delete(e.id); continue; }
    balao(ox + e.x * T * z, oy + (e.y * T - 100) * z, f.txt, dpr);
  }
  desenharMini(todos);
  requestAnimationFrame(quadroDoJogo);
}
function balao(x, y, txt, dpr) {
  const linhas = []; let l = '';
  for (const p of String(txt).split(/\s+/)) { if ((l + ' ' + p).trim().length > 24) { if (l) linhas.push(l); l = p.slice(0, 24); } else l = (l + ' ' + p).trim(); if (linhas.length >= 3) break; }
  if (l && linhas.length < 3) linhas.push(l);
  g.font = `600 ${13 * dpr}px system-ui`;
  const w = Math.max(...linhas.map(s => g.measureText(s).width)) + 16 * dpr, h = linhas.length * 16 * dpr + 10 * dpr;
  g.fillStyle = '#fffef4'; g.strokeStyle = '#1b1530'; g.lineWidth = 2 * dpr;
  g.beginPath(); g.roundRect(x - w / 2, y - h, w, h, 8 * dpr); g.moveTo(x - 6 * dpr, y); g.lineTo(x, y + 8 * dpr); g.lineTo(x + 6 * dpr, y); g.fill(); g.stroke();
  g.fillStyle = '#1b1530'; linhas.forEach((s, i) => g.fillText(s, x, y - h + 13 * dpr + i * 16 * dpr));
}
function desenharMini(todos) {
  if (!miniFundo) return;
  const d = mini.dataset;
  mg.drawImage(api.miniVisivel || miniFundo, 0, 0);
  const px = x => (x * T - d.x0) * mini.width / d.w, py = y => (y * T - d.y0) * mini.height / d.h;
  for (const e of todos) { mg.fillStyle = e.eu ? '#ffe05a' : e.bot ? '#7fd3ff' : '#ff6b9e'; mg.fillRect(px(e.x) - 2.5, py(e.y) - 2.5, 5, 5); }
  const z = escala(), vw = cv.width / z, vh = cv.height / z;
  mg.strokeStyle = '#fff'; mg.lineWidth = 1; mg.strokeRect((cam.x - vw / 2 - d.x0) * mini.width / d.w, (cam.y - vh / 2 - d.y0) * mini.height / d.h, vw * mini.width / d.w, vh * mini.height / d.h);
}

// ---------- API para o editor e os testes ----------
Object.assign(api, {
  D, img, cam, mandar, toast, desenharPeca, montar, mundoDeTela, escala, reconstruir,
  get moveis() { return moveis; }, set moveis(v) { moveis = v; },
  get casa() { return casa; }, get editor() { return editor; }, get canvas() { return cv; },
  fundoDe: camadas,
});
window.__balituOnline = {
  get conectado() { return conectado; }, get eu() { return {x: eu.x, y: eu.y, dir: eu.dir, sen: eu.sen, look: eu.look, zona: zonaAtual}; },
  ents, get casa() { return casa; }, get moveis() { return moveis; }, mandar, irPara, api,
};

carregar().then(() => { reconstruir(); window.__balituAbertura?.pronta?.(); conectar(); requestAnimationFrame(quadroDoJogo); });
setInterval(() => mandar({t: 'ping', at: performance.now()}), 4000);
