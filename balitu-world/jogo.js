// Balitu World's 2 (2026-12-15) — refeito do zero para rodar como jogo de verdade.
// • Seu boneco anda na hora (no aparelho) e o servidor só confere; os outros andam suaves (interpolação).
// • A casa é desenhada em camadas: chão/paredes + tapetes embaixo, e móveis e pessoas ordenados pela altura
//   (quem está atrás do sofá fica atrás do sofá).
// • Quem está no site aparece sentado/usando o móvel da atividade (cinema, fliperama, carteira, poltrona, sofá).
// • A conta principal mobília a casa pelo editor (editor.js).
import {DADOS as D} from './casa-dados.js?v=12';
import {montar, rota, livrePos, assentos, caixa, pegada, solido, noChao, zonaDe, perto, limparEstilo, LOOK_RE, CASA_PRINCIPAL_OFFSET, CASA_PESSOAL_OFFSET} from './casa-regras.js?v=10';
import {baseCasa, desenharTrechos, PORTAS_MUNDO, chaoEm, itensNatureza} from './casa-base.js?v=12';

const $ = s => document.querySelector(s);
const T = D.T, WPX = D.W * T, HPX = D.H * T, ART = '/balitu-online-arte/';
const CASA_X = CASA_PESSOAL_OFFSET[0], CASA_Y = CASA_PESSOAL_OFFSET[1], CASA_DX = CASA_X * T, CASA_DY = CASA_Y * T;
const CASA_PRINCIPAL_X = CASA_PRINCIPAL_OFFSET[0], CASA_PRINCIPAL_Y = CASA_PRINCIPAL_OFFSET[1], ID_CASA = 1_000_000;
const url = new URL(location.href);
const SERV = (/^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url.searchParams.get('servidor') || '') ? url.searchParams.get('servidor') : 'wss://balitu-porteiro.alaorfrangullysjunior.workers.dev').replace(/\/$/, '');
const AVATARES = ['Pessoa01', 'Pessoa02', 'Pessoa03', 'Pessoa04', 'Pessoa05', 'Pessoa06', 'Pessoa07', 'Pessoa08'];
const ANDA = 4.3, CORRE = 6.6, ATRASO = 130, PASSOS_POR_CASA = 1.25;
const cv = $('#tela'), g = cv.getContext('2d'), mini = $('#mini'), mg = mini.getContext('2d');
const hash = s => { let n = 2166136261; for (const c of String(s)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; };
// Avisos da construção ficam em uma janela pequena que pode ser movida.
const avisosEd = document.createElement('aside');
avisosEd.id = 'avisosEd';
avisosEd.setAttribute('aria-label', 'Mensagens da construção');
avisosEd.innerHTML = '<div class="cabAvisos"><div class="arrastarAvisos" tabindex="0" title="Arraste para mover. Use as setas pelo teclado."><span aria-hidden="true">⠿</span> Mensagens <span id="avisosEdCont"></span></div><button type="button" aria-label="Expandir mensagens" aria-expanded="false" aria-controls="avisosEdLista">+</button></div><div id="avisosEdLista" role="log" aria-live="polite"></div>';
$('#palco').append(avisosEd);
const alcaAvisos = avisosEd.querySelector('.arrastarAvisos');
const botaoAvisos = avisosEd.querySelector('button');
const listaAvisos = $('#avisosEdLista');
let avisosNovos = 0, arrastoAvisos = null;
function posicionarAvisos(x, y) {
  const palco = $('#palco');
  const margem = 4;
  x = Math.max(margem, Math.min(x, palco.clientWidth - avisosEd.offsetWidth - margem));
  y = Math.max(margem, Math.min(y, palco.clientHeight - avisosEd.offsetHeight - margem));
  Object.assign(avisosEd.style, {left: x + 'px', top: y + 'px', right: 'auto'});
}
function ajustarAvisos() {
  if (avisosEd.offsetWidth) posicionarAvisos(avisosEd.offsetLeft, avisosEd.offsetTop);
}
function atualizarContagemAvisos() {
  $('#avisosEdCont').textContent = avisosNovos ? '(' + avisosNovos + ')' : '';
}
function abrirAvisos(aberto) {
  avisosEd.classList.toggle('aberto', aberto);
  botaoAvisos.textContent = aberto ? '−' : '+';
  botaoAvisos.setAttribute('aria-expanded', String(aberto));
  botaoAvisos.setAttribute('aria-label', aberto ? 'Minimizar mensagens' : 'Expandir mensagens');
  if (aberto) { avisosNovos = 0; listaAvisos.scrollTop = listaAvisos.scrollHeight; }
  atualizarContagemAvisos();
  ajustarAvisos();
}
function adicionarAvisoEd(txt) {
  const p = document.createElement('p'); p.textContent = txt; listaAvisos.append(p);
  while (listaAvisos.children.length > 40) listaAvisos.firstChild.remove();
  if (!avisosEd.classList.contains('aberto')) avisosNovos++;
  else listaAvisos.scrollTop = listaAvisos.scrollHeight;
  atualizarContagemAvisos();
  ajustarAvisos();
}
botaoAvisos.addEventListener('click', () => abrirAvisos(!avisosEd.classList.contains('aberto')));
alcaAvisos.addEventListener('pointerdown', e => {
  if (e.button !== 0 || arrastoAvisos) return;
  e.preventDefault();
  arrastoAvisos = {id: e.pointerId, x: e.clientX, y: e.clientY, left: avisosEd.offsetLeft, top: avisosEd.offsetTop};
  alcaAvisos.setPointerCapture(e.pointerId);
});
alcaAvisos.addEventListener('pointermove', e => {
  if (!arrastoAvisos || arrastoAvisos.id !== e.pointerId) return;
  posicionarAvisos(arrastoAvisos.left + e.clientX - arrastoAvisos.x, arrastoAvisos.top + e.clientY - arrastoAvisos.y);
});
for (const evento of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  alcaAvisos.addEventListener(evento, e => { if (arrastoAvisos?.id === e.pointerId) arrastoAvisos = null; });
}
avisosEd.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.target !== alcaAvisos) return;
  const direcao = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
  if (!direcao) return;
  e.preventDefault();
  posicionarAvisos(avisosEd.offsetLeft + direcao[0] * 12, avisosEd.offsetTop + direcao[1] * 12);
});
addEventListener('resize', ajustarAvisos);
function iniciarAvisosEd() {
  listaAvisos.replaceChildren(); avisosNovos = 0; abrirAvisos(false);
  if (matchMedia('(max-width: 760px)').matches) {
    const palco = $('#palco');
    posicionarAvisos(palco.clientWidth - avisosEd.offsetWidth - 8, 112);
  }
}
const toast = (txt, ms = 2600) => {
  const t = $('#toast');
  if (api.editando) { clearTimeout(toast.t); t.style.display = 'none'; adicionarAvisoEd(txt); return; }
  t.textContent = txt; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', ms);
};

// ---------- sons (feitos na hora, sem arquivos) ----------
const som = (() => {
  let ctx = null, master = null, ruido = null, mudo = localStorage.getItem('bw-mudo') === '1';
  const ligar = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    try { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = mudo ? 0 : .22; master.connect(ctx.destination); } catch {}
  };
  addEventListener('pointerdown', ligar, true); addEventListener('keydown', ligar, true);
  const barulho = () => { if (ruido) return ruido; const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .4), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return ruido = b; };
  function tom(f, dur, tipo = 'sine', vol = .2, quando = 0, f2 = 0) {
    const t = ctx.currentTime + quando, o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(vol, t + .008); gn.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(gn).connect(master); o.start(t); o.stop(t + dur + .03);
  }
  function chiado(dur, filtro, freq, vol, quando = 0, q = 1) {
    const t = ctx.currentTime + quando, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), gn = ctx.createGain();
    src.buffer = barulho(); fl.type = filtro; fl.frequency.value = freq; fl.Q.value = q;
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(.0008, t + dur);
    src.connect(fl).connect(gn).connect(master); src.start(t, Math.random() * .3); src.stop(t + dur + .03);
  }
  const tocar = (nome, vol = 1) => {
    if (!ctx || mudo || ctx.state !== 'running' || vol < .04) return;
    try {
      switch (nome) {
        case 'passo-l': chiado(.045, 'highpass', 2300, .09 * vol); tom(190, .035, 'sine', .05 * vol); break;
        case 'passo-x': chiado(.045, 'highpass', 2700, .09 * vol); tom(210, .035, 'sine', .05 * vol); break;
        case 'passo-m': chiado(.07, 'lowpass', 750, .22 * vol); tom(115, .06, 'sine', .1 * vol); break;
        case 'passo-c': chiado(.09, 'lowpass', 400, .12 * vol); break;
        case 'passo-g': chiado(.08, 'bandpass', 1600, .09 * vol, 0, .8); break;
        case 'porta': chiado(.32, 'bandpass', 520, .09 * vol, 0, 5); tom(160, .26, 'triangle', .045 * vol, 0, 100); break;
        case 'sentar': chiado(.18, 'lowpass', 260, .3 * vol); tom(95, .15, 'sine', .12 * vol, 0, 60); break;
        case 'plim': tom(988, .35, 'sine', .14 * vol); tom(1319, .5, 'sine', .12 * vol, .12); break;
        case 'chat': tom(660, .08, 'sine', .09 * vol); tom(880, .1, 'sine', .07 * vol, .06); break;
        case 'bip': tom([523, 659, 784, 988, 1175][Math.floor(Math.random() * 5)], .07, 'square', .035 * vol); break;
      }
    } catch {}
  };
  tocar.alternar = () => { mudo = !mudo; localStorage.setItem('bw-mudo', mudo ? '1' : '0'); if (master) master.gain.value = mudo ? 0 : .22; ligar(); return mudo; };
  Object.defineProperty(tocar, 'mudo', {get: () => mudo});
  return tocar;
})();

// ---------- arte ----------
const img = {};
function carregar() {
  const lista = [['pecas', '/balitu-world/pecas.webp?v=7'], ...AVATARES.map(a => [a, ART + 'Actor/Character/' + a + '/SpriteSheet.png?v=3']),
    ...AVATARES.map(a => ['m' + a, ART + 'Actor/Character/' + a + '/Mascara.png?v=1'])];
  let feitos = 0;
  return Promise.all(lista.map(([k, src]) => new Promise(ok => {
    const im = new Image();
    im.onload = () => { img[k] = im; ok(); };
    im.onerror = () => { console.warn('arte não carregou', src); ok(); };
    im.src = src;
  }).then(() => { feitos++; $('#loadBar').style.width = Math.round(feitos * 100 / lista.length) + '%'; $('#capaTxt').textContent = 'Carregando a casa… ' + Math.round(feitos * 100 / lista.length) + '%'; })));
}

// ---------- estado ----------
let ws = null, conectado = false, meuId = null, editor = false, ping = 0, online = 0, visitante = false, primeiroS = true;
const VISITA = url.searchParams.get('visita') === '1';
let moveis = D.MOVEIS, casa = montar(D, moveis), estilo = limparEstilo({}), decs = [], decAtual = '';
let minhaCasa = {moveis: [], estilo: limparEstilo({})}, casaPessoal = false, estadoCentral = null;
const ents = new Map(), falas = new Map(), natureza = itensNatureza(D);
const eu = {x: D.INICIO[0] + .5, y: D.INICIO[1] + .5, dir: 2, mov: 0, passo: 0, look: 'Pessoa01', nome: '', sen: null, caminho: [], alvoSentar: null, enviado: 0, ultEnvio: {x: 0, y: 0, dir: 2, mov: 0, sen: null}};
const cam = {x: eu.x * T, y: eu.y * T, zoomUser: 1};
let fundo = null, miniFundo = null, zonaAtual = null, estiloMapaCentro = null, estiloMapaPessoal = null;
const api = {editando: false, desenharEditor: null, aoReceber: null, iniciarAvisosEd};

// ---------- camadas da casa ----------
function moverMoveisPessoais(lista) {
  return (lista || []).map((m, i) => ({...m, id: ID_CASA + i + 1, x: +m.x + CASA_DX, y: +m.y + CASA_DY}));
}
function listaDoMapa(centro = moveis, pessoal = minhaCasa.moveis) {
  return [...centro, ...moverMoveisPessoais(pessoal)];
}
function reconstruir(lista = moveis) {
  const centro = casaPessoal && estadoCentral ? estadoCentral.moveis : lista;
  const estiloCentro = casaPessoal && estadoCentral ? estadoCentral.estilo : estilo;
  casa = montar(D, listaDoMapa(centro, minhaCasa.moveis));
  [fundo, miniFundo] = camadas(centro, estiloCentro, minhaCasa.moveis, minhaCasa.estilo);
  if (eu.sen && !casa.assento.has(eu.sen)) eu.sen = null;
  if (!livrePos(D, casa.grade, eu.x, eu.y) && !eu.sen) { [eu.x, eu.y] = perto(D, casa, eu.x, eu.y); eu.caminho = []; }
}
function camadas(listaCentro = moveis, estCentro = estilo, listaPessoal = minhaCasa.moveis, estPessoal = minhaCasa.estilo) {
  estiloMapaCentro = estCentro; estiloMapaPessoal = estPessoal;
  const miniFundo = document.createElement('canvas'); miniFundo.width = mini.width; miniFundo.height = mini.height;
  const mf = miniFundo.getContext('2d'), sx = mini.width / D.W, sy = mini.height / D.H;
  mf.fillStyle = '#60b03a'; mf.fillRect(0, 0, mini.width, mini.height);
  // manchas e trilhas do mapa em miniatura
  for (let i = 0; i < 720; i++) {
    const h = hash('terra:' + i), x = (h % D.W) * sx, y = (Math.floor(h / D.W) % D.H) * sy;
    mf.fillStyle = i % 2 ? '#96613d' : '#a36c44'; mf.fillRect(x, y, Math.max(1, 2 * sx), Math.max(1, 2 * sy));
  }
  const mx = CASA_PRINCIPAL_X, my = CASA_PRINCIPAL_Y, x1 = mx + 22, y1 = my + 49, x2 = CASA_X + 22, y2 = CASA_Y + 38;
  mf.fillStyle = '#93603d'; mf.fillRect(Math.min(x1, x2) * sx, (y1 - 1) * sy, (Math.abs(x1 - x2) + 1) * sx, 3 * sy);
  mf.fillRect((x2 - 1) * sx, Math.min(y1, y2) * sy, 3 * sx, (Math.abs(y1 - y2) + 1) * sy);
  mf.fillStyle = '#523e35'; mf.fillRect((mx + 2) * sx, (my + 2) * sy, 40 * sx, 32 * sy);
  mf.fillStyle = '#bd303b'; mf.fillRect((mx + 4) * sx, (my + 14) * sy, 36 * sx, 2 * sy);
  for (const m of natureza) {
    const tree = ['82', '94', '80a', '80b'].includes(m.p);
    mf.fillStyle = tree ? '#234f2b' : m.p === '100' ? '#b4df5a' : '#397a32';
    mf.fillRect((m.x + .5) * sx, (m.y + .5) * sy, Math.max(1, tree ? 2 : 1), Math.max(1, tree ? 2 : 1));
  }
  const lista = listaDoMapa(listaCentro, listaPessoal);
  const x0 = 0, y0 = 0, w = WPX, h = HPX;
  for (const m of lista) if (D.PECAS[m.p]) {
    const p = D.PECAS[m.p];
    mf.drawImage(img.pecas, p.r[0], p.r[1], p.r[2], p.r[3], (m.x - x0) * mini.width / w, (m.y - y0) * mini.height / h, p.r[2] * (m.s || 1) * mini.width / w, p.r[3] * (m.s || 1) * mini.height / h);
  }
  mini.dataset.x0 = x0; mini.dataset.y0 = y0; mini.dataset.w = w; mini.dataset.h = h;
  return [null, miniFundo];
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
    const w = c.measureText(txt).width + 16, px = (x + CASA_PRINCIPAL_X) * T, py = (y + CASA_PRINCIPAL_Y) * T - 2;
    c.fillStyle = '#3b2414'; c.fillRect(px - w / 2 - 2, py - 11, w + 4, 22);
    c.fillStyle = '#6b4226'; c.fillRect(px - w / 2, py - 9, w, 18);
    c.fillStyle = cor; c.fillText(txt, px, py + 1);
  }
  c.restore();
}
function placaCasa(c) {
  const x = (CASA_X + 22) * T, y = (CASA_Y + 1.5) * T, txt = 'CASA PESSOAL';
  c.save(); c.font = '900 12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(txt).width + 18;
  c.fillStyle = '#3b2414'; c.fillRect(x - w / 2 - 2, y - 11, w + 4, 22);
  c.fillStyle = '#6b4226'; c.fillRect(x - w / 2, y - 9, w, 18);
  c.fillStyle = '#ffe05a'; c.fillText(txt, x, y + 1); c.restore();
}

// ---------- rede ----------
async function token() {
  try { const r = await fetch('/api/nuvem/meu-token', {cache: 'no-store'}); return r.ok ? (await r.json()).token : null; } catch { return null; }
}
async function conectar() {
  if (ws) return;
  $('#capaTxt').textContent = 'Conectando à casa…';
  const t = VISITA ? null : await token();
  if (!t && !VISITA) { $('#capaTxt').innerHTML = 'Entre com sua conta Google no site para jogar.<br><a href="?visita=1" style="color:#ffe05a">👀 Ou só olhar a casa como visitante</a>'; return; }
  const meu = ws = new WebSocket(SERV + '/mundo?' + (t ? 't=' + encodeURIComponent(t) : 'visita=1'));
  meu.onmessage = e => { try { receber(JSON.parse(e.data)); } catch (err) { console.error('Balitu World’s:', err); } };
  meu.onclose = () => { if (ws !== meu) return; ws = null; conectado = false; if (!foraDeVez) setTimeout(conectar, 1500); };
}
let foraDeVez = false;
const mandar = m => { if (visitante && m.t !== 'ping') return; if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
function receber(m) {
  if (api.aoReceber && api.aoReceber(m)) return;
  switch (m.t) {
    case 's': return snapshot(m);
    case 'oi':
      meuId = m.eu; editor = !!m.editor; conectado = true; visitante = !!m.visitante; primeiroS = true;
      Object.assign(eu, {x: m.x, y: m.y, look: m.look, nome: visitante ? 'Você (visitante)' : m.nome, caminho: [], alvoSentar: null, sen: null, mov: 0});
      cam.x = eu.x * T; cam.y = eu.y * T;
      minhaCasa = {moveis: Array.isArray(m.minhaCasa?.moveis) ? m.minhaCasa.moveis : [], estilo: limparEstilo(m.minhaCasa?.estilo)};
      moveis = m.moveis; estilo = limparEstilo(m.estilo); decs = m.decs || []; decAtual = m.dec || ''; reconstruir();
      $('#btnEditar').hidden = !editor;
      $('#btnMinhaCasa').hidden = visitante;
      if (visitante) modoVisitante();
      $('#log').innerHTML = ''; for (const f of m.falas || []) linhaChat(f.de, f.txt);
      $('#capa').classList.add('sumir'); setTimeout(() => $('#capa').style.display = 'none', 400);
      return;
    case 'casa':
      if (casaPessoal) {
        if (estadoCentral) { estadoCentral.moveis = m.moveis; if (m.estilo) estadoCentral.estilo = limparEstilo(m.estilo); estadoCentral.decAtual = m.dec || ''; }
      } else {
        moveis = m.moveis; if (m.estilo) estilo = limparEstilo(m.estilo); decAtual = m.dec || ''; if (!api.editando) reconstruir();
      }
      if (m.por && m.por !== eu.nome) toast('🛋️ ' + m.por + ' mudou os móveis da casa');
      return;
    case 'minhaCasaOk':
      minhaCasa = {moveis: m.moveis || [], estilo: limparEstilo(m.estilo)};
      if (!api.editando && casaPessoal) { moveis = minhaCasa.moveis; estilo = minhaCasa.estilo; reconstruir(); }
      return;
    case 'corr': {
      const destino = eu.alvoSentar ? eu.alvoSentar.split(',').map(Number) : eu.caminho.at(-1);
      eu.x = m.x; eu.y = m.y; eu.mov = 0; eu.caminho = []; eu.alvoSentar = null;
      const banco = Math.floor(m.x) + ',' + Math.floor(m.y);
      eu.sen = casa.assento.has(banco) && !livrePos(D, casa.grade, m.x, m.y) ? banco : null;
      if (destino && !seguindo && !eu.sen) irPara(...destino);
      return;
    }
    case 'chat': linhaChat(m.de, m.txt); falas.set(m.id, {txt: m.txt, ate: performance.now() + 6000}); if (m.id !== meuId) som('chat'); return;
    case 'decs': decs = m.lista || []; decAtual = m.atual || ''; return;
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
    if (!e) {
      e = {id, buf: [], x: x100 / 100, y: y100 / 100, passo: 0, bot: id[0] === 'b'}; ents.set(id, e);
      if (!primeiroS && !e.bot) { som('plim'); toast('👋 ' + nome + ' entrou na casa'); }
    }
    const anterior = e.buf.at(-1);
    if (anterior && (agora - anterior[0] > 750 || Math.hypot(x100 / 100 - anterior[1], y100 / 100 - anterior[2]) > 3)) e.buf.length = 0;
    e.buf.push([agora, x100 / 100, y100 / 100, dir, mov, sen || null]); if (e.buf.length > 12) e.buf.shift();
    e.look = look; e.nome = nome; e.site = site || null;
  }
  for (const id of ents.keys()) if (!vistos.has(id)) ents.delete(id);
  primeiroS = false;
  $('#nGente').textContent = String(m.e.length) + (m.v ? ' · 👀' + m.v : '');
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
  e.x = nx; e.y = ny;
  e.sen = (k < 1 ? a : c)[5];
  e.mov = d > .0001 && d <= 3;
  e.dir = (k < .5 ? a : c)[3];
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
  else [eu.x, eu.y] = perto(D, casa, tx, ty);
}
function mover(dx, dy) {
  const x = eu.x, y = eu.y;
  // Verifica cada eixo e deixa o personagem deslizar junto à parede.
  if (dx && livrePos(D, casa.grade, x + dx, y)) eu.x += dx;
  if (dy && livrePos(D, casa.grade, eu.x, y + dy)) eu.y += dy;
  const mx = eu.x - x, my = eu.y - y, d = Math.hypot(mx, my);
  if (d > 1e-8) {
    eu.mov = 1; eu.passo += d;
    // Evita alternar a direção do sprite com pequenas oscilações do dedo.
    const horizontal = Math.abs(mx) > Math.abs(my) * (eu.dir % 2 ? .85 : 1.15);
    eu.dir = horizontal ? (mx > 0 ? 1 : 3) : (my > 0 ? 2 : 0);
  }
  return d;
}
function andarRota(restante) {
  // O tempo que sobra ao atingir uma casa é usado no próximo trecho, inclusive nas curvas.
  while (eu.caminho.length && restante > 1e-8) {
    const [tx, ty] = eu.caminho[0], dx = tx + .5 - eu.x, dy = ty + .5 - eu.y;
    const d = Math.hypot(dx, dy);
    if (d > 1e-8) {
      const k = Math.min(1, restante / d, .1 / d);
      const andou = mover(dx * k, dy * k);
      if (andou < 1e-8) {
        // A decoração pode mudar com o personagem já em movimento.
        const destino = eu.caminho.at(-1);
        eu.caminho = rota(D, casa.grade, Math.floor(eu.x), Math.floor(eu.y), ...destino) || [];
        if (!eu.caminho.length) eu.alvoSentar = null;
        return;
      }
      restante -= andou;
      if (Math.hypot(tx + .5 - eu.x, ty + .5 - eu.y) > 1e-8) continue;
    }
    eu.caminho.shift();
    if (!eu.caminho.length) chegou();
  }
}
function atualizarEu(dt) {
  if (api.editando) { eu.mov = 0; if (stick || dedos.size || teclas.size) limparControles(); return; }
  const [dx, dy] = entrada();
  const correndo = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || (stick?.ativo && Math.hypot(stick.vx, stick.vy) > .95);
  if (dx || dy) { eu.caminho = []; eu.alvoSentar = null; if (eu.sen) levantar(); if (seguindo) pararSeguir(); }
  else if (seguindo) seguirPasso();
  const vel = (correndo ? CORRE : ANDA) * dt;
  eu.mov = 0;
  if (dx || dy) {
    const partes = Math.max(1, Math.ceil(vel / .1));
    for (let i = 0; i < partes; i++) mover(dx * vel / partes, dy * vel / partes);
  } else andarRota(vel);
  // envia a posição (até ~12 vezes por segundo, e um "estou aqui" a cada segundo)
  const agora = performance.now(), u = eu.ultEnvio;
  const mudou = Math.abs(u.x - eu.x) > .01 || Math.abs(u.y - eu.y) > .01 || u.dir !== eu.dir || u.mov !== eu.mov || u.sen !== eu.sen;
  if ((mudou && agora - eu.enviado > 80) || agora - eu.enviado > 1000) {
    // Arredondar junto a uma parede pode pôr os pés dentro dela no servidor.
    const x = Math.round(eu.x * 100) / 100, y = Math.round(eu.y * 100) / 100;
    const seguro = eu.sen || livrePos(D, casa.grade, x, y);
    mandar({t: 'pos', x: seguro ? x : eu.x, y: seguro ? y : eu.y, d: eu.dir, m: eu.mov, sen: eu.sen || undefined});
    eu.enviado = agora; Object.assign(u, {x: eu.x, y: eu.y, dir: eu.dir, mov: eu.mov, sen: eu.sen});
  }
  const z = zonaDe(D, eu.x, eu.y);
  if (z?.n !== zonaAtual) { zonaAtual = z?.n; if (z) { const c = $('#comodo'); c.textContent = z.n.toUpperCase(); c.classList.add('on'); clearTimeout(c.t); c.t = setTimeout(() => c.classList.remove('on'), 1600); } }
}
function chegou() {
  if (!eu.alvoSentar) return;
  const k = eu.alvoSentar, a = casa.assento.get(k); eu.alvoSentar = null;
  if (!a || Math.hypot(eu.x - a.tx - .5, eu.y - a.ty - .5) > 1.7) return;
  eu.mov = 0; eu.sen = k; eu.x = a.tx + .5; eu.y = a.ty + .5; eu.dir = a.pose === 'frente' ? 2 : 0;
  if (a.pose === 'maquina') { if (!visitante) toast('🎮 Toque em “Jogar” para abrir um jogo nesta máquina.'); }
  else som('sentar');
}
// ---------- seguir alguém ----------
let seguindo = null, segT = 0;
function seguir(id) {
  const o = ents.get(id); if (!o) return;
  levantar(); eu.caminho = []; eu.alvoSentar = null;
  seguindo = id; segT = -Infinity;
  let chip = $('#seguindo');
  if (!chip) {
    chip = document.createElement('button'); chip.id = 'seguindo'; chip.className = 'janela';
    chip.style.cssText = 'position:absolute;z-index:5;left:50%;top:52px;transform:translateX(-50%);padding:6px 12px;font:800 14px system-ui;color:#fff;cursor:pointer';
    chip.onclick = pararSeguir; $('#palco').append(chip);
  }
  chip.textContent = '👣 Seguindo ' + o.nome + '  ✖'; chip.hidden = false;
  toast('👣 Seguindo ' + o.nome + '. Ande ou toque no ✖ para parar.');
}
function pararSeguir() { if (seguindo) eu.caminho = []; seguindo = null; const c = $('#seguindo'); if (c) c.hidden = true; }
function seguirPasso() {
  const o = ents.get(seguindo), agora = performance.now();
  if (!o) return pararSeguir();
  if (agora - segT < 450) return;
  segT = agora;
  if (Math.hypot(o.x - eu.x, o.y - eu.y) < 1.7) { eu.caminho = []; return; }
  const tx = Math.floor(o.x), ty = Math.floor(o.y), sx = Math.floor(eu.x), sy = Math.floor(eu.y);
  const opcoes = [[0, 1], [-1, 0], [1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => [tx + dx, ty + dy])
    .filter(([x, y]) => casa.grade[y * D.W + x] === '.').sort((a, b) => Math.hypot(a[0] - sx, a[1] - sy) - Math.hypot(b[0] - sx, b[1] - sy));
  for (const [x, y] of opcoes.slice(0, 3)) { const r = rota(D, casa.grade, sx, sy, x, y); if (r) { eu.caminho = r; eu.alvoSentar = null; return; } }
}
function irPara(tx, ty) {
  pararSeguir();
  if (eu.sen) levantar();
  eu.alvoSentar = null; eu.caminho = [];
  const sx = Math.floor(eu.x), sy = Math.floor(eu.y);
  const a = casa.assento.get(tx + ',' + ty) || casa.assento.get(tx + ',' + (ty + 1));
  if (a && !casa.assento.get(tx + ',' + ty)) { tx = a.tx; ty = a.ty; }
  if (a && a.bloq) { // sentar: vai até uma casa do lado e senta
    const vizinhos = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => casa.grade[y * D.W + x] === '.');
    let melhor = null;
    for (const [x, y] of vizinhos) { const r = rota(D, casa.grade, Math.floor(eu.x), Math.floor(eu.y), x, y); if (r && (!melhor || r.length < melhor.length)) melhor = r; }
    if (!melhor) return toast('Não tem como chegar nesse lugar.');
    eu.caminho = melhor; eu.alvoSentar = tx + ',' + ty;
    if (!melhor.length) chegou();
    return;
  }
  let alvo = [tx, ty];
  if (casa.grade[ty * D.W + tx] !== '.') alvo = perto(D, casa, tx + .5, ty + .5).map(Math.floor);
  const r = rota(D, casa.grade, sx, sy, alvo[0], alvo[1]);
  if (!r) return;
  eu.caminho = r; eu.alvoSentar = a && alvo[0] === tx && alvo[1] === ty ? tx + ',' + ty : null;
  if (!r.length && eu.alvoSentar) chegou();
}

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
  if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = {d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), z: cam.zoomUser}; stick = null; $('#stick').hidden = true; }
});
cv.addEventListener('pointermove', e => {
  const d = dedos.get(e.pointerId); if (!d || api.editando) return;
  d.x = e.clientX; d.y = e.clientY;
  if (pinca && dedos.size !== 2) return;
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
  for (const o of ents.values()) if (Math.abs(o.x * T - wx) < 18 && wy < o.y * T + 14 && wy > o.y * T - 60) return seguir(o.id);
  // tocou na máquina em que já está: abre o jogo
  if (naMaquina()) { const a = casa.assento.get(eu.sen); if (a?.tela && wx > a.tela[0] - 20 && wx < a.tela[0] + a.tela[2] + 20 && wy > a.tela[1] - 40 && wy < a.tela[1] + a.tela[3] + 60) return abrirFliperama(); }
  irPara(Math.floor(wx / T), Math.floor((wy - 6) / T));
}
cv.addEventListener('pointerup', soltar);
function limparControles() {
  dedos.clear(); teclas.clear(); stick = null; pinca = null; $('#stick').hidden = true;
}
for (const evento of ['pointercancel', 'lostpointercapture']) {
  cv.addEventListener(evento, e => { if (dedos.has(e.pointerId)) limparControles(); });
}
addEventListener('blur', limparControles);
$('#msg').addEventListener('focus', limparControles);
document.addEventListener('visibilitychange', () => { if (document.hidden) limparControles(); });
cv.addEventListener('wheel', e => { if (api.editando) return; e.preventDefault(); cam.zoomUser = Math.max(.45, Math.min(2.5, cam.zoomUser * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); }, {passive: false});
mini.addEventListener('click', e => {
  const r = mini.getBoundingClientRect(), d = mini.dataset;
  const wx = +d.x0 + (e.clientX - r.left) / r.width * +d.w, wy = +d.y0 + (e.clientY - r.top) / r.height * +d.h;
  if (api.editando) { cam.x = wx; cam.y = wy; return; }
  irPara(Math.floor(wx / T), Math.floor(wy / T));
});

// ---------- chat ----------
function linhaChat(de, txt) {
  if (api.editando) adicionarAvisoEd(de + ': ' + txt);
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
  for (const e of ents.values()) linha(e.nome, ATIV(e) + ' · ' + (zonaDe(D, e.x, e.y)?.n || 'casa'), () => seguir(e.id));
  for (const b of l.querySelectorAll('.pessoa button')) b.textContent = '👣 Seguir';
  if (!visitante) {
    const d = document.createElement('div'); d.className = 'pessoa';
    d.innerHTML = '<div><b>👀 Mostrar a casa para alguém</b><small>Quem abrir o link só olha: não fala e não vê o que cada um assiste.</small></div><button>🔗 Copiar link</button>';
    d.querySelector('button').onclick = async () => { const u = 'https://balitudatabase.github.io/balitu-online.html?visita=1'; try { await navigator.clipboard.writeText(u); toast('🔗 Link copiado! Mande para quem você quiser mostrar a casa.'); } catch { prompt('Copie o link:', u); } };
    l.append(d);
  }
}
$('#btnGente').onclick = () => { const p = $('#gentePainel'); p.hidden = !p.hidden; if (!p.hidden) listaGente(); };
$('#gentePainel .fechar').onclick = () => $('#gentePainel').hidden = true;
// ---------- avatar: modelo + cores (cabelo, pele, roupa) ----------
const CAB = ['#2a1d16', '#5a3418', '#8a5428', '#c98a3c', '#f2cf62', '#e8e4da', '#9a9aa4', '#c8402e', '#e86a1e', '#3a6ad8', '#d04ca8', '#3aa866'];
const PELE = ['#ffe0c4', '#f6c8a0', '#e8b088', '#d09468', '#b07448', '#8c5634', '#6a3e24', '#4a2a18'];
const ROUPA = ['#d83a3a', '#e8862a', '#f0c830', '#5aa83a', '#2a9a8a', '#3a8ad8', '#3a4ab0', '#8a4ad0', '#d84aa0', '#f2f2f2', '#3a3a44', '#8a5a3a', '#f08aa0', '#7acbe8'];
const PAL = [CAB, PELE, ROUPA], CLASSE = [2, 1, 3]; // máscara: 1 pele, 2 cabelo, 3 roupa
$('#btnAvatar').onclick = () => {
  const p = $('#avatares'); p.hidden = !p.hidden; if (p.hidden) return;
  const [n0, c0] = String(eu.look).split('~');
  const esc = {nome: AVATARES.includes(n0) ? n0 : 'Pessoa01', cod: (c0 || '---').split('')};
  const gr = $('#avataresGrade'); gr.innerHTML = '';
  gr.style.cssText = 'display:flex;flex-direction:column;gap:8px;align-items:stretch';
  const topo = document.createElement('div'); topo.style.cssText = 'display:flex;gap:10px;align-items:center';
  const prev = document.createElement('canvas'); prev.width = 96; prev.height = 144; prev.style.cssText = 'width:96px;height:144px;image-rendering:pixelated;background:#0d1838;border-radius:8px;flex:0 0 auto';
  const mods = document.createElement('div'); mods.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;flex:1';
  topo.append(prev, mods); gr.append(topo);
  AVATARES.forEach((a, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'); c.width = 48; c.height = 72; c.style.cssText = 'width:32px;height:48px;image-rendering:pixelated';
    b.append(c); b.title = 'Pessoa ' + (i + 1); b.dataset.a = a; b.style.cssText = 'padding:2px;min-height:0';
    b.onclick = () => { esc.nome = a; marcarMods(); };
    mods.append(b);
  });
  const marcarMods = () => mods.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.a === esc.nome));
  marcarMods();
  ['Cabelo', 'Pele', 'Roupa'].forEach((nome, k) => {
    const linha = document.createElement('div'); linha.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;align-items:center';
    const t = document.createElement('b'); t.textContent = nome; t.style.cssText = 'width:52px;font-size:13px'; linha.append(t);
    ['-', ...PAL[k].map((_, i) => i.toString(36))].forEach(ch => {
      const b = document.createElement('button'); b.dataset.ch = ch;
      b.style.cssText = 'width:26px;height:26px;min-height:0;padding:0;border-radius:50%;border:2px solid #0006;font-size:12px;' + (ch === '-' ? 'background:#fff3;color:#fff' : 'background:' + PAL[k][parseInt(ch, 36)]);
      if (ch === '-') { b.textContent = '↺'; b.title = 'Cor original'; }
      b.onclick = () => { esc.cod[k] = ch; marcar(); };
      linha.append(b);
    });
    linha.dataset.k = k; gr.append(linha);
  });
  const marcar = () => gr.querySelectorAll('[data-k]').forEach(l => l.querySelectorAll('button').forEach(b => b.style.outline = esc.cod[+l.dataset.k] === b.dataset.ch ? '3px solid #ffe05a' : ''));
  marcar();
  const ok = document.createElement('button'); ok.textContent = '✅ Pronto'; ok.style.cssText = 'min-height:40px;font-weight:900';
  ok.onclick = () => {
    const cod = esc.cod.join(''), look = esc.nome + (cod === '---' ? '' : '~' + cod);
    if (!LOOK_RE.test(look)) return;
    eu.look = look; mandar({t: 'personagem', personagem: look}); p.hidden = true;
  };
  gr.append(ok);
  avatarPrev = () => {
    const col = Math.floor(performance.now() / 160) % 4, cod = esc.cod.join(''), look = esc.nome + (cod === '---' ? '' : '~' + cod);
    const x = prev.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 96, 144);
    const f = folha(look); if (f) x.drawImage(f.cv, col * 48, 0, 48, 72, 0, 0, 96, 144);
    mods.querySelectorAll('canvas').forEach((c, i) => { const xx = c.getContext('2d'); xx.clearRect(0, 0, 48, 72); const ff = folha(AVATARES[i] + (cod === '---' ? '' : '~' + cod)); if (ff) xx.drawImage(ff.cv, 48, 0, 48, 72, 0, 0, 48, 72); });
  };
};
let avatarPrev = null;
$('#avatares .fechar').onclick = () => $('#avatares').hidden = true;
setInterval(() => { if (!$('#avatares').hidden && avatarPrev) avatarPrev(); }, 160);
$('#btnEditar').onclick = async () => {
  const m = await import('./editor.js?v=12');
  m.abrir(api);
};
function sairMinhaCasa() {
  if (!casaPessoal || !estadoCentral) return;
  casaPessoal = false; api.minhaCasaMode = false;
  moveis = estadoCentral.moveis; estilo = estadoCentral.estilo; decs = estadoCentral.decs; decAtual = estadoCentral.decAtual;
  cam.x = estadoCentral.camX; cam.y = estadoCentral.camY; cam.zoomUser = estadoCentral.zoom;
  Object.assign(eu, estadoCentral.eu);
  estadoCentral = null; reconstruir();
}
async function abrirMinhaCasa() {
  if (!conectado || visitante || casaPessoal || api.editando) return;
  estadoCentral = {moveis, estilo, decs, decAtual, camX: cam.x, camY: cam.y, zoom: cam.zoomUser,
    eu: {x: eu.x, y: eu.y, dir: eu.dir, mov: eu.mov, sen: eu.sen, caminho: [...eu.caminho]}};
  casaPessoal = true; api.minhaCasaMode = true;
  cam.x = (CASA_X + 21.5) * T;
  cam.y = (CASA_Y + 16.5) * T; cam.zoomUser = .8;
  reconstruir();
  const m = await import('./editor.js?v=12'); m.abrir(api);
}
$('#btnMinhaCasa').onclick = abrirMinhaCasa;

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
const lum = (d, i) => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
const rgbDe = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const dadosBase = {}, folhas = new Map();
function prepararBase(nome) {
  if (dadosBase[nome]) return dadosBase[nome];
  const im = img[nome]; if (!im) return null;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0);
  const px = x.getImageData(0, 0, c.width, c.height), W = c.width, d = px.data;
  let mk = null;
  if (img['m' + nome]) { x.clearRect(0, 0, W, c.height); x.drawImage(img['m' + nome], 0, 0); mk = x.getImageData(0, 0, W, c.height).data; }
  const cls = i => mk && mk[i + 3] ? Math.round(mk[i] / 60) : 0;
  const ref = [0, 128, 128, 128];
  if (mk) for (let k = 1; k <= 3; k++) { const v = []; for (let i = 0; i < d.length; i += 4) if (cls(i) === k) v.push(lum(d, i)); v.sort((a, b) => a - b); ref[k] = v[v.length >> 1] || 128; }
  const topo = [];
  for (let r = 0; r < 4; r++) { topo[r] = []; for (let col = 0; col < 4; col++) {
    let ty = -1; for (let y = 0; y < 72 && ty < 0; y++) for (let xx = 0; xx < 48; xx++) if (d[((r * 72 + y) * W + col * 48 + xx) * 4 + 3] > 100) { ty = y; break; }
    let sx = 0, n = 0; if (ty >= 0) for (let y = ty; y < ty + 8; y++) for (let xx = 0; xx < 48; xx++) if (d[((r * 72 + y) * W + col * 48 + xx) * 4 + 3] > 100) { sx += xx; n++; }
    // testa: primeira linha com pele (onde o gorro encaixa); largura da cabeça logo acima
    let testa = -1;
    for (let y = Math.max(0, ty); y < 50 && testa < 0; y++) for (let xx = 0; xx < 48; xx++) if (cls(((r * 72 + y) * W + col * 48 + xx) * 4) === 1) { testa = y; break; }
    topo[r][col] = [Math.max(0, ty), n ? sx / n : 24, testa, 0];
  } }
  for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
    const t = topo[r][col];
    if (t[2] < 0) t[2] = topo[0][col][2] >= 0 ? topo[0][col][2] - topo[0][col][0] + t[0] : t[0] + 12; // de costas: igual ao de frente
    let a = 99, b = -1; const y = Math.max(t[0], t[2] - 3);
    for (let xx = 0; xx < 48; xx++) if (d[((r * 72 + y) * W + col * 48 + xx) * 4 + 3] > 100) { a = Math.min(a, xx); b = Math.max(b, xx); }
    t[3] = b > a ? b - a + 1 : 26;
  }
  const olhos = [];
  if (mk && nome !== 'Pessoa04') for (let y = 18; y < 46; y++) for (let xx = 0; xx < 48; xx++) {
    const i = (y * W + 48 + xx) * 4; if (d[i + 3] < 100 || lum(d, i) > 45) continue;
    let cima = false, baixo = false;
    for (let k = 1; k <= 3; k++) { if (cls(((y - k) * W + 48 + xx) * 4) === 1) cima = true; if (cls(((y + k) * W + 48 + xx) * 4) === 1) baixo = true; }
    if (cima && baixo) olhos.push([xx, y]);
  }
  return dadosBase[nome] = {d, cls, ref, topo, olhos, W, H: c.height};
}
// folha do avatar já com as cores escolhidas (e o quadro de olhos fechados)
function folha(look) {
  if (folhas.has(look)) return folhas.get(look);
  const [n0, cod] = String(look || '').split('~'), nome = AVATARES.includes(n0) ? n0 : 'Pessoa01', b = prepararBase(nome);
  if (!b) return null;
  const c = document.createElement('canvas'); c.width = b.W; c.height = b.H;
  const x = c.getContext('2d'), out = new ImageData(new Uint8ClampedArray(b.d), b.W, b.H), d = out.data;
  if (cod && cod.length === 3) {
    const alvo = {}; CLASSE.forEach((cl, k) => { const ch = cod[k], i = parseInt(ch, 36); if (ch !== '-' && PAL[k][i]) alvo[cl] = rgbDe(PAL[k][i]); });
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const cl = b.cls(i), a = alvo[cl]; if (!a) continue;
      const r = Math.max(.22, Math.min(1.7, lum(b.d, i) / b.ref[cl]));
      for (let k = 0; k < 3; k++) { let v = a[k] * Math.min(1, r); if (r > 1) v += (255 - v) * (r - 1) * .75; d[i + k] = v; }
    }
  }
  x.putImageData(out, 0, 0);
  let pisca = null;
  if (b.olhos.length) {
    pisca = document.createElement('canvas'); pisca.width = 48; pisca.height = 72;
    const px = pisca.getContext('2d'); px.drawImage(c, 48, 0, 48, 72, 0, 0, 48, 72);
    const fd = px.getImageData(0, 0, 48, 72), q = fd.data, eh = new Set(b.olhos.map(([xx, y]) => xx + ',' + y));
    for (const [xx, y] of b.olhos) {
      if (!eh.has(xx + ',' + (y + 1))) continue; // a linha de baixo do olho fica (pálpebra fechada)
      for (let k = 1; k <= 4; k++) if (b.cls(((y - k) * b.W + 48 + xx) * 4) === 1) { const j = ((y - k) * 48 + xx) * 4, i = (y * 48 + xx) * 4; q[i] = q[j]; q[i + 1] = q[j + 1]; q[i + 2] = q[j + 2]; break; }
    }
    px.putImageData(fd, 0, 0);
  }
  const f = {cv: c, pisca, topo: b.topo};
  if (folhas.size > 60) folhas.clear();
  folhas.set(look, f); return f;
}
function quadro(look, d, col, x, y, sy = 0, sh = 72, dw = 48, dh = sh, o = {}) {
  const f = folha(look) || folha('Pessoa01'); if (!f) return;
  const lin = linhaSprite(d), X = Math.round(x), Y = Math.round(y);
  const src = o.pisca && f.pisca && lin === 0 && col === 1 ? [f.pisca, 0, 0] : [f.cv, col * 48, lin * 72];
  if (o.resp && sy === 0 && sh === 72) { // respirando: o tronco sobe 1 pixel
    g.drawImage(src[0], src[1], src[2], 48, 46, X, Y - 1, 48, 46);
    g.drawImage(src[0], src[1], src[2] + 45, 48, 27, X, Y + 45, 48, 27);
  } else g.drawImage(src[0], src[1], src[2] + sy, 48, sh, X, Y, dw, dh);
  if (o.chapeu !== false && EPOCA) { const [ty, cx, testa, larg] = f.topo[lin][col], r = o.resp ? 1 : 0; chapeu(X + cx, Y + ty - r, d, Y + testa - r, larg); }
}
// roupa da época: gorro de Natal (dez até 6/jan), chapéu de palha (junho), de bruxa (fim de outubro), de festa (fevereiro)
const EPOCA = (() => { const h = new Date(), m = h.getMonth(), dia = h.getDate(); return m === 11 || (m === 0 && dia <= 6) ? 'natal' : m === 5 ? 'junina' : m === 9 && dia >= 20 ? 'bruxa' : m === 1 ? 'festa' : ''; })();
function chapeu(cx, top, d, testa = top + 12, larg = 26) {
  const lado = d === 1 ? 1 : d === 3 ? -1 : 0;
  g.save(); g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = '#1a1018';
  const forma = (pts, cor) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath(); g.fillStyle = cor; g.stroke(); g.fill(); };
  if (EPOCA === 'natal') {
    // gorro encaixado na testa: corpo vermelho cobrindo o cabelo, ponta caindo para o lado, faixa branca e pompom
    const L = Math.max(10, Math.min(17, larg / 2)), by = testa - 1, ap = Math.min(top - 4, by - 15), cai = lado || 1;
    const P = (dx, y) => [cx + dx * cai, y];
    g.beginPath(); g.moveTo(...P(-L, by));
    g.quadraticCurveTo(...P(-L + 1, ap + 3), ...P(2, ap));
    g.quadraticCurveTo(...P(L + 1, ap - 2), ...P(L + 5, ap + 9));
    g.lineTo(...P(L + 2, ap + 10));
    g.quadraticCurveTo(...P(L - 1, ap + 4), ...P(L - 3, ap + 6));
    g.lineTo(...P(L, by)); g.closePath();
    g.fillStyle = '#d8283a'; g.stroke(); g.fill();
    g.fillStyle = '#f04a5a'; g.fillRect(...P(-L + 4, ap + 6), 3 * cai, Math.max(3, by - ap - 10));
    g.beginPath(); g.roundRect(cx - L - 2, by - 3, 2 * L + 4, 7, 3); g.fillStyle = '#f6f6fa'; g.stroke(); g.fill();
    g.fillStyle = '#d6dbe8'; g.fillRect(cx - L, by + 2, 2 * L, 1);
    g.beginPath(); g.arc(...P(L + 4, ap + 11), 3.6, 0, 7); g.fillStyle = '#f6f6fa'; g.stroke(); g.fill();
  } else if (EPOCA === 'junina') {
    const by = Math.min(testa - 2, top + 8);
    g.beginPath(); g.ellipse(cx, by, 19, 5, 0, 0, 7); g.fillStyle = '#e8c870'; g.stroke(); g.fill();
    forma([[cx - 10, by], [cx - 8, top - 6], [cx + 8, top - 6], [cx + 10, by]], '#f0d684');
    g.fillStyle = '#c8402e'; g.fillRect(cx - 10, by - 4, 20, 3);
  } else if (EPOCA === 'bruxa') {
    const by = Math.min(testa - 2, top + 8);
    g.beginPath(); g.ellipse(cx, by, 18, 4, 0, 0, 7); g.fillStyle = '#3a2a5a'; g.stroke(); g.fill();
    forma([[cx - 10, by], [cx + 10, by], [cx + 4 + lado * 6, top - 18]], '#4a3270');
    g.fillStyle = '#f0a030'; g.fillRect(cx - 9, by - 4, 18, 3);
  } else if (EPOCA === 'festa') {
    forma([[cx - 8, top + 6], [cx + 8, top + 6], [cx + lado * 4, top - 14]], '#ff5ec8');
    g.fillStyle = '#ffe05a'; g.fillRect(cx - 5, top - 1, 10, 2); g.fillStyle = '#5ec8ff'; g.fillRect(cx - 3, top - 7, 6, 2);
    g.beginPath(); g.arc(cx + lado * 4, top - 15, 3, 0, 7); g.fillStyle = '#ffe05a'; g.stroke(); g.fill();
  }
  g.restore();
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
const piscando = tp => (tp % 3.7) < .13;
const rotulos = [];
function rotulo(x, y, txt, cor = '#fff7d1', tam = 13, peso = 800) { rotulos.push({x, y, txt, cor, tam, peso}); }

// desenha uma pessoa (jogador ou boneco do site) com pose do lugar
function pessoa(e, t, souEu) {
  const fx = e.x * T, fy = e.y * T + 12, tp = t + (hash(e.id || 'eu') % 50) / 7;
  const lugar = e.site?.lugar, a = e.sen ? casa.assento.get(e.sen) : null;
  const parado = !e.mov && (!a || Math.hypot(e.x - (a.tx + .5), e.y - (a.ty + .5)) < .15);
  if (a && parado && a.pose !== 'maquina') {
    if (a.pose === 'costas') {
      quadro(e.look, 0, 1, a.px - 24, a.py - 52, 0, 72, 48, 72, {resp: Math.sin(tp * 2.1) > .3});
      const m = moveis.find(q => q.id === a.movel) || (api.moveisVisiveis || []).find(q => q.id === a.movel);
      if (a.capa && m) desenharPeca(g, m, a.capa[4]);
      if (lugar === 'escola') lapis(a.px + 12, a.py - 50, tp);
      rotulo(a.px, a.py - 58, e.nome);
    } else {
      quadro(e.look, 2, 1, a.px - 24, a.py - 48, 0, 48, 48, 48, {pisca: piscando(tp)});
      quadro(e.look, 2, 1, a.px - 26, a.py, 48, 24, 52, 13, {chapeu: false});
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
    const col = e.mov ? Math.floor(e.passo * PASSOS_POR_CASA * 2) % 4 : 1;
    // parado há um tempo: olha para os lados de vez em quando
    if (e.mov) e.paradoDesde = t; else if (!e.paradoDesde) e.paradoDesde = t;
    let dir = e.dir;
    if (!e.mov && !e.site && dir === 2 && t - e.paradoDesde > 4) { const fase = (t + hash(e.id || 'eu') % 7) % 6; if (fase < .9) dir = 1; else if (fase > 3 && fase < 3.8) dir = 3; }
    quadro(e.look, dir, col, fx - 24, fy - 70, 0, 72, 48, 72, {pisca: !e.mov && piscando(tp), resp: !e.mov && Math.sin(tp * 2.1) > .3});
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
  if (!api.editando && !casaPessoal) {
    const k = 1 - Math.exp(-dt * 9);
    cam.x += (eu.x * T - cam.x) * k; cam.y += (eu.y * T - 20 - cam.y) * k;
  }
  const z = escala(), vw = cv.width / z, vh = cv.height / z;
  if (!api.editando && !casaPessoal) {
    cam.x = vw >= WPX ? WPX / 2 : Math.max(vw / 2, Math.min(WPX - vw / 2, cam.x));
    cam.y = vh >= HPX ? HPX / 2 : Math.max(vh / 2, Math.min(HPX - vh / 2, cam.y));
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
  g.fillStyle = '#4f9d3a'; g.fillRect(0, 0, cv.width, cv.height);
  const ox = Math.round(cv.width / 2 - cam.x * z), oy = Math.round(cv.height / 2 - cam.y * z);
  g.setTransform(z, 0, 0, z, ox, oy);
  const centro = casaPessoal && estadoCentral ? estadoCentral.moveis : moveis;
  const lista = api.moveisVisiveis || listaDoMapa(centro, minhaCasa.moveis);
  desenharTrechos(g, D, estiloMapaCentro || estilo, cam.x, cam.y, vw, vh);
  if (casaPessoal) g.drawImage(baseCasa(D, estiloMapaPessoal || minhaCasa.estilo), CASA_DX, CASA_DY);
  placas(g); if (casaPessoal) placaCasa(g);
  const t = agora / 1000;
  // natureza, móveis e pessoas, do fundo para a frente
  const cenas = [];
  const sentadoEm = new Map();
  const todos = casaPessoal ? [] : [...ents.values()];
  if (!casaPessoal && meuId) todos.push(Object.assign(eu, {id: meuId, site: eu.siteServ, eu: true}));
  for (const e of todos) { const a = e.sen && casa.assento.get(e.sen); if (a && a.pose !== 'maquina' && !e.mov) sentadoEm.set(e, a); }
  let cinema = null;
  for (const e of todos) if (e.site?.lugar === 'cinema' && e.sen) { cinema = e.site.titulo; break; }
  for (const m of natureza) {
    if (!D.PECAS[m.p]) continue;
    const [x, y, w, h] = caixa(D, m);
    if (x > cam.x + vw / 2 + 50 || x + w < cam.x - vw / 2 - 50 || y > cam.y + vh / 2 + 50 || y + h < cam.y - vh / 2 - 50) continue;
    cenas.push({y: noChao(D, m) ? -1 : y + h, f: () => desenharPeca(g, m)});
  }
  for (const m of lista) if (D.PECAS[m.p] && noChao(D, m)) cenas.push({y: -1, f: () => desenharPeca(g, m)});
  for (const m of lista) {
    if (!D.PECAS[m.p] || noChao(D, m)) continue;
    const [x, y, w, h] = caixa(D, m);
    if (x > cam.x + vw / 2 + 50 || x + w < cam.x - vw / 2 - 50 || y > cam.y + vh / 2 + 50 || y + h < cam.y - vh / 2 - 50) continue;
    let base = solido(D, m) ? pegada(D, m)[3] : y + h;
    // enfeite de parede (festão, guirlanda, meia): fica na frente dos móveis que encostam na parede onde ele está pendurado
    if (D.PECAS[m.p].parede) for (const o of lista) {
      if (o === m || !D.PECAS[o.p] || noChao(D, o) || D.PECAS[o.p].parede) continue;
      const [ox, oy, ow, oh] = caixa(D, o);
      if (ox < x + w && ox + ow > x && oy < y + h && oy + oh > y) base = Math.max(base, (solido(D, o) ? pegada(D, o)[3] : oy + oh) + .1);
    }
    cenas.push({y: base, f: () => { desenharPeca(g, m); luzes(m, t); if (cinema && D.PECAS[m.p].tela) { const p = D.PECAS[m.p], s = m.s || 1; telaCinema([m.x + p.tela[0] * s, m.y + p.tela[1] * s, p.tela[2] * s, p.tela[3] * s], t, cinema); } }});
  }
  for (const m of lista) if (noChao(D, m) && D.PECAS[m.p]?.luzes) cenas.push({y: -1, f: () => luzes(m, t)});
  if (!api.editando) { atualizarPortas(dt, todos); for (const p of portas) cenas.push({y: (p.y + p.h) * T - .5, f: () => desenharPorta(p)}); }
  for (const e of todos) {
    const a = sentadoEm.get(e);
    let y = e.y * T + 12;
    if (a) { const m = lista.find(q => q.id === a.movel); y = m ? (solido(D, m) ? pegada(D, m)[3] : caixa(D, m)[1] + caixa(D, m)[3]) + .5 : a.py; }
    cenas.push({y, f: () => pessoa(e, t, e.eu)});
  }
  cenas.sort((a, b) => a.y - b.y);
  for (const c of cenas) c.f();
  if (!api.editando) sonsDoQuadro(todos, agora);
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
// luzinhas das peças de Natal piscando
function luzes(m, t) {
  const p = D.PECAS[m.p]; if (!p?.luzes) return;
  const s = m.s || 1;
  g.save(); g.globalCompositeOperation = 'lighter';
  p.luzes.forEach(([lx, ly, cor], i) => {
    const a = .18 + .32 * (.5 + .5 * Math.sin(t * 2.6 + i * 1.9));
    g.globalAlpha = a; g.fillStyle = cor;
    g.beginPath(); g.arc(m.x + (m.fl ? p.r[2] - lx : lx) * s, m.y + ly * s, 5 * s, 0, 7); g.fill();
  });
  g.restore();
}
// ---------- portas animadas; a entrada principal espera o personagem passar ----------
const portas = PORTAS_MUNDO.map(p => ({...p, k: 0, esperaFechar: 0}));
function atualizarPortas(dt, todos) {
  for (const p of portas) {
    const perto = todos.some(e => e.x > p.x - .7 && e.x < p.x + p.w + .7 && e.y > p.y - 1.3 && e.y < p.y + p.h + 1.4);
    // A porta grande fica aberta por um instante depois que o personagem sai do vão,
    // para não fechar enquanto ele ainda está cruzando o batente.
    if (p.z === null) p.esperaFechar = perto ? .7 : Math.max(0, p.esperaFechar - dt);
    const aberta = perto || (p.z === null && p.esperaFechar > 0);
    const antes = p.k;
    p.k = Math.max(0, Math.min(1, p.k + (aberta ? 1 : -1) * dt * 4.5));
    if ((antes === 0 && p.k > 0) || (antes === 1 && p.k < 1)) som('porta', Math.max(0, 1 - Math.hypot(eu.x - p.x - 1, eu.y - p.y - p.h / 2) / 8));
  }
}
function desenharPorta(p) {
  const x0 = p.x * T, w = p.w * T, y1 = (p.y + p.h) * T, h = p.lado === 'cima' ? 30 : 3 * T - 12, y0 = y1 - h;
  const abreTotal = p.z === null ? .96 : .86;
  const larg = Math.max(p.z === null ? 2 : 3, Math.round((w / 2) * (1 - abreTotal * p.k)));
  for (const dir of [0, 1]) {
    const fx = dir ? x0 + w - larg : x0;
    g.fillStyle = '#2e1c10'; g.fillRect(fx, y0, larg, h);
    g.fillStyle = '#9a6638'; g.fillRect(fx + 1, y0 + 1, larg - 2, h - 2);
    g.fillStyle = '#ba8452'; g.fillRect(fx + 1, y0 + 1, larg - 2, 2);
    if (larg > 12) {
      g.fillStyle = '#7a4a26';
      g.fillRect(fx + 4, y0 + 6, larg - 8, 1); g.fillRect(fx + 4, y0 + 6, 1, h * .4 - 6); g.fillRect(fx + larg - 5, y0 + 6, 1, h * .4 - 6); g.fillRect(fx + 4, y0 + h * .4, larg - 8, 1);
      if (h > 40) { g.fillRect(fx + 4, y0 + h * .5, larg - 8, 1); g.fillRect(fx + 4, y0 + h - 8, larg - 8, 1); g.fillRect(fx + 4, y0 + h * .5, 1, h * .5 - 8); g.fillRect(fx + larg - 5, y0 + h * .5, 1, h * .5 - 8); }
      g.fillStyle = '#ffd34a'; g.fillRect(dir ? fx + 3 : fx + larg - 5, y0 + h * .45, 2, 3);
    }
  }
}
// passos de quem anda (os seus e os de quem está perto), bipes do fliperama
function sonsDoQuadro(todos, agora) {
  for (const e of todos) {
    if (!e.mov) continue;
    const k = Math.floor(e.passo * PASSOS_POR_CASA);
    if (k === e.kSom) continue;
    e.kSom = k;
    const vol = e.eu ? 1 : .55 * Math.max(0, 1 - Math.hypot(e.x - eu.x, e.y - eu.y) / 7);
    som('passo-' + chaoEm(D, estilo, e.x, e.y), vol);
  }
  if (naMaquina() && !$('#fliper') && agora > (sonsDoQuadro.bip || 0)) { sonsDoQuadro.bip = agora + 180 + Math.random() * 420; som('bip', .8); }
  const b = $('#bJogar'); if (b) b.hidden = !naMaquina() || visitante;
}
// ---------- fliperama: abre os Jogos do Balitu sem sair da casa ----------
function naMaquina() { const a = eu.sen && casa.assento.get(eu.sen); return !!a && a.pose === 'maquina'; }
function abrirFliperama() {
  if ($('#fliper') || visitante) return;
  const d = document.createElement('div'); d.id = 'fliper';
  d.style.cssText = 'position:fixed;inset:0;z-index:50;background:#070b1c;display:flex;flex-direction:column';
  d.innerHTML = '<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:#1b2b50;border-bottom:3px solid #f3d389"><b style="flex:1;color:#ffe05a;font:900 16px system-ui">🎮 Fliperama do Balitu</b><button style="min-height:38px;padding:4px 12px">✖ Voltar para a casa</button></div><iframe src="/jogos.html" style="flex:1;border:0;width:100%" allow="fullscreen; gamepad; autoplay"></iframe>';
  d.querySelector('button').onclick = () => { d.remove(); cv.focus?.(); };
  document.body.append(d);
}
{
  const b = document.createElement('button'); b.id = 'bJogar'; b.className = 'janela'; b.hidden = true; b.textContent = '🎮 Jogar';
  b.style.cssText = 'position:absolute;z-index:5;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);padding:10px 22px;font:900 18px system-ui;color:#fff;cursor:pointer;animation:bwPulsa 1.2s infinite';
  b.onclick = abrirFliperama;
  document.head.insertAdjacentHTML('beforeend', '<style>@keyframes bwPulsa{50%{transform:translateX(-50%) scale(1.07)}}</style>');
  $('#palco').append(b);
  const m = document.createElement('button'); m.id = 'btnSom'; m.title = 'Ligar/desligar os sons'; m.textContent = som.mudo ? '🔇' : '🔊';
  m.onclick = () => { m.textContent = som.alternar() ? '🔇' : '🔊'; };
  $('#btnMusica').before(m);
}
// ---------- visitante: só olha ----------
function modoVisitante() {
  for (const id of ['#chat', '#acoes', '#btnAvatar', '#btnEditar', '#btnMinhaCasa']) { const e = $(id); if (e) e.style.display = 'none'; }
  let f = $('#faixaVisita');
  if (!f) { f = document.createElement('div'); f.id = 'faixaVisita'; f.className = 'janela'; f.style.cssText = 'position:absolute;z-index:4;left:8px;bottom:8px;padding:8px 12px;font:700 13px system-ui;color:#fff;max-width:330px'; f.innerHTML = '👀 <b>Você está visitando a casa do Balitu.</b><br>Ande à vontade para conhecer. Ninguém vê você e não dá para falar.'; $('#palco').append(f); }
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
// defineProperties (não Object.assign): assim moveis/estilo/casa são sempre os de agora, não uma cópia da hora que o jogo abriu
Object.defineProperties(api, Object.getOwnPropertyDescriptors({
  D, img, cam, mandar, toast, desenharPeca, montar, mundoDeTela, escala, reconstruir,
  CASA_X, CASA_Y, CASA_DX, CASA_DY, CASA_PRINCIPAL_X, CASA_PRINCIPAL_Y, mapaComMoveis: listaDoMapa,
  listaCasaPessoal: lista => listaDoMapa(casaPessoal && estadoCentral ? estadoCentral.moveis : moveis, lista), moverMoveisPessoais,
  get moveis() { return moveis; }, set moveis(v) { moveis = v; },
  get moveisCentrais() { return casaPessoal && estadoCentral ? estadoCentral.moveis : moveis; },
  get estiloCentral() { return casaPessoal && estadoCentral ? estadoCentral.estilo : estilo; },
  get casa() { return casa; }, get editor() { return editor; }, get canvas() { return cv; },
  get minhaCasa() { return minhaCasa; }, set minhaCasa(v) { minhaCasa = {moveis: Array.isArray(v?.moveis) ? v.moveis : [], estilo: limparEstilo(v?.estilo)}; },
  get minhaCasaMode() { return casaPessoal; }, set minhaCasaMode(v) { casaPessoal = !!v; }, sairMinhaCasa,
  get estilo() { return estilo; }, set estilo(v) { estilo = limparEstilo(v); }, get decs() { return decs; }, get decAtual() { return decAtual; },
  fundoDe: camadas,
}));
window.__balituOnline = {
  get conectado() { return conectado; }, get eu() { return {x: eu.x, y: eu.y, dir: eu.dir, sen: eu.sen, look: eu.look, zona: zonaAtual, seguindo}; },
  get visitante() { return visitante; }, get estilo() { return estilo; }, get portas() { return portas; }, seguir, abrirFliperama,
  ents, get casa() { return casa; }, get moveis() { return moveis; }, mandar, irPara, api,
};

carregar().then(() => { reconstruir(); window.__balituAbertura?.pronta?.(); conectar(); requestAnimationFrame(quadroDoJogo); });
setInterval(() => mandar({t: 'ping', at: performance.now()}), 4000);
