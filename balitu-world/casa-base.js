// Balitu World's (2026-12-15): desenha a base da casa (grama, paredes, chãos, batentes e tapetinhos das portas) no
// próprio aparelho, com o chão e a cor da parede que o Alaor escolher para cada cômodo no editor.
// Mesmo desenho que montar-casa3.py fazia na imagem base.webp, agora com cores trocáveis.
import {PISOS, PAREDES, limparEstilo, CASA_PRINCIPAL_OFFSET, CASA_PESSOAL_OFFSET} from './casa-regras.js?v=10';

const SALAS_CIMA = [['fliperama', 3, 14], ['cinema', 16, 27], ['biblioteca', 29, 40]];
const SALAS_BAIXO = [['escola', 3, 14], ['galeria', 16, 27], ['sala', 29, 40]];
// portas: x, y, largura, altura (em casas), cômodo do chão, lado
export const PORTAS = [
  {x: 8, y: 14, w: 2, h: 1, z: 'fliperama', lado: 'cima'}, {x: 21, y: 14, w: 2, h: 1, z: 'cinema', lado: 'cima'}, {x: 34, y: 14, w: 2, h: 1, z: 'biblioteca', lado: 'cima'},
  {x: 12, y: 19, w: 2, h: 3, z: 'escola', lado: 'baixo'}, {x: 26, y: 19, w: 2, h: 3, z: 'galeria', lado: 'baixo'}, {x: 29, y: 19, w: 2, h: 3, z: 'sala', lado: 'baixo'},
];
export const PORTA_SAIDA = {x: 20, y: 30, w: 4, h: 5};
export const PORTAS_MUNDO = [
  ...PORTAS.map(p => ({...p, x: p.x + CASA_PRINCIPAL_OFFSET[0], y: p.y + CASA_PRINCIPAL_OFFSET[1]})),
  {...PORTA_SAIDA, x: PORTA_SAIDA.x + CASA_PRINCIPAL_OFFSET[0], y: PORTA_SAIDA.y + CASA_PRINCIPAL_OFFSET[1], z: null, lado: 'baixo'},
];
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mais = (h, k) => { const c = rgb(h).map(v => Math.max(0, Math.min(255, Math.round(v + k)))); return `rgb(${c})`; };
function aleatorio(semente) { let s = semente >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function grama(c, T, x0, y0, x1, y1, semente = 7) {
  const r = aleatorio(semente);
  c.fillStyle = '#60b03a'; c.fillRect(x0 * T, y0 * T, (x1 - x0 + 1) * T, (y1 - y0 + 1) * T);
  for (let i = 0; i < (x1 - x0 + 1) * (y1 - y0 + 1) * 5; i++) {
    const x = x0 * T + Math.floor(r() * (x1 - x0 + 1) * T), y = y0 * T + Math.floor(r() * (y1 - y0 + 1) * T);
    c.fillStyle = r() < .6 ? '#46922c' : '#84ce50'; c.fillRect(x, y - 3, 1, 3); c.fillRect(x + 1, y - 3, 1, 1);
  }
}
function pintarTerra(c, T, x, y, r) {
  const px = x * T, py = y * T;
  c.fillStyle = ['#96613d', '#a36c44', '#8b5736', '#a9744b'][Math.floor(r() * 4)];
  c.fillRect(px, py, T, T);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = r() < .5 ? '#bd895a' : '#75472e';
    c.fillRect(px + Math.floor(r() * (T - 2)), py + Math.floor(r() * (T - 2)), 1 + Math.floor(r() * 3), 1 + Math.floor(r() * 2));
  }
}
function terra(c, T, x0, y0, x1, y1, semente = 19) {
  const r = aleatorio(semente);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pintarTerra(c, T, x, y, r);
}
function manchasTerra(c, D, limites = null) {
  const {W, H, T} = D, [mx, my] = CASA_PRINCIPAL_OFFSET, [px, py] = CASA_PESSOAL_OFFSET;
  const [lx0, ly0, lx1, ly1] = limites || [0, 0, W - 1, H - 1];
  const r = aleatorio(20261217 + lx0 * 7919 + ly0 * 104729);
  const area = (lx1 - lx0 + 1) * (ly1 - ly0 + 1);
  const protegido = (x, y) => {
    const casa = (x >= mx - 3 && x <= mx + 46 && y >= my - 3 && y <= my + 52) ||
      (x >= px - 3 && x <= px + 46 && y >= py - 3 && y <= py + 41);
    const trilha = (Math.abs(y - (my + 49)) <= 3 && x >= Math.min(mx + 22, px + 22) - 3 && x <= Math.max(mx + 22, px + 22) + 3) ||
      (Math.abs(x - (px + 22)) <= 3 && y >= py + 35 && y <= my + 52);
    return casa || trilha;
  };
  const nManchas = Math.round(area * 36 / (160 * 112));
  for (let n = 0; n < nManchas; n++) {
    const cx = lx0 + Math.floor(r() * (lx1 - lx0 + 1)), cy = ly0 + Math.floor(r() * (ly1 - ly0 + 1));
    const rx = 2 + Math.floor(r() * 4), ry = 1 + Math.floor(r() * 3);
    if (protegido(cx, cy) || (limites && (cx + rx < limites[0] || cx - rx > limites[2] || cy + ry < limites[1] || cy - ry > limites[3]))) continue;
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const oval = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || oval > .78 + r() * .3 || protegido(x, y) || (limites && (x < limites[0] || x > limites[2] || y < limites[1] || y > limites[3]))) continue;
      pintarTerra(c, T, x, y, r);
    }
  }
}
export function piso(c, T, chave, x0, y0, x1, y1) {
  const p = PISOS[chave] || PISOS.pedra, tipo = p[1];
  const px0 = x0 * T, py0 = y0 * T, pw = (x1 - x0 + 1) * T, ph = (y1 - y0 + 1) * T;
  if (tipo === 'g') return grama(c, T, x0, y0, x1, y1, x0 * 31 + y0);
  if (tipo === 'l') {
    c.fillStyle = p[2]; c.fillRect(px0, py0, pw, ph);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x * T, py = y * T;
      c.fillStyle = p[4]; c.fillRect(px + 1, py + 1, T - 3, 1); c.fillRect(px + 1, py + 1, 1, T - 3);
      c.fillStyle = p[3]; c.fillRect(px, py + T - 1, T, 1); c.fillRect(px + T - 1, py, 1, T);
    }
  } else if (tipo === 'm') {
    c.fillStyle = p[2]; c.fillRect(px0, py0, pw, ph);
    for (let k = 0, y = py0; y < py0 + ph; k++, y += 16) {
      c.fillStyle = p[3]; c.fillRect(px0, y, pw, 1); c.fillStyle = p[4]; c.fillRect(px0, y + 1, pw, 1);
      c.fillStyle = p[3]; for (let x = px0 + (k * 37) % 96; x < px0 + pw; x += 96) c.fillRect(x, y, 1, 16);
    }
  } else if (tipo === 'x') {
    for (let y = py0; y < py0 + ph; y += 16) for (let x = px0; x < px0 + pw; x += 16) { c.fillStyle = ((x + y) / 16) % 2 ? p[3] : p[2]; c.fillRect(x, y, 16, 16); }
  } else if (tipo === 'c') {
    c.fillStyle = p[2]; c.fillRect(px0, py0, pw, ph);
    const r = aleatorio(x0 * 97 + y0 * 13); c.fillStyle = p[3];
    for (let i = 0; i < pw * ph / 14; i++) c.fillRect(px0 + Math.floor(r() * pw), py0 + Math.floor(r() * ph), 1, 1);
  }
}
function paredeTopo(c, T, x0, y0, x1, y1) {
  c.fillStyle = '#4a3f52'; c.fillRect(x0 * T, y0 * T, (x1 - x0 + 1) * T, (y1 - y0 + 1) * T);
  c.strokeStyle = '#62566c'; c.lineWidth = 1; c.strokeRect(x0 * T + 3.5, y0 * T + 3.5, (x1 - x0 + 1) * T - 7, (y1 - y0 + 1) * T - 7);
}
export function paredeFace(c, T, cor, x0, y0, x1, y1) {
  const px0 = x0 * T, py0 = y0 * T, pw = (x1 - x0 + 1) * T, py1 = (y1 + 1) * T;
  c.fillStyle = cor; c.fillRect(px0, py0, pw, py1 - py0);
  c.fillStyle = '#4a3f52'; c.fillRect(px0, py0, pw, 10); c.fillStyle = '#342c3a'; c.fillRect(px0, py0 + 10, pw, 1);
  c.fillStyle = mais(cor, -72); c.fillRect(px0, py1 - 9, pw, 9);
  c.fillStyle = mais(cor, -110); for (let x = px0; x < px0 + pw; x += 24) c.fillRect(x, py1 - 9, 1, 9);
  c.fillStyle = mais(cor, -130); c.fillRect(px0, py1 - 10, pw, 1);
}
function batente(c, T, x, y0, y1) {
  c.fillStyle = '#6e4628'; c.fillRect(x * T - 6, y0 * T, 6, (y1 - y0 + 1) * T); c.fillRect((x + 2) * T, y0 * T, 6, (y1 - y0 + 1) * T);
  c.fillStyle = '#8c5c34'; c.fillRect(x * T - 6, y0 * T, 2 * T + 12, 6);
}
function tapetinho(c, x, y, w, h) {
  c.fillStyle = '#3a2416'; c.fillRect(x - 1, y - 1, w + 2, h + 2);
  c.fillStyle = '#8a5a34'; c.fillRect(x, y, w, h);
  c.fillStyle = '#b07a48'; for (let i = x + 3; i < x + w - 2; i += 4) c.fillRect(i, y + 2, 2, h - 4);
  c.fillStyle = '#d6a868'; c.fillRect(x, y, w, 1); c.fillRect(x, y + h - 1, w, 1);
}
function casaLocal(c, T, e) {
  const corP = z => (PAREDES[e[z].p] || PAREDES.bege)[1];
  paredeTopo(c, T, 2, 2, 41, 2); paredeTopo(c, T, 2, 2, 2, 31); paredeTopo(c, T, 41, 2, 41, 31);
  for (const [z, a, b] of SALAS_CIMA) paredeFace(c, T, corP(z), a, 2, b, 3);
  for (const x of [15, 28]) { paredeTopo(c, T, x, 2, x, 13); paredeTopo(c, T, x, 19, x, 29); }
  paredeFace(c, T, corP('corredor'), 3, 14, 40, 14);
  for (const [z, a, b] of SALAS_BAIXO) paredeFace(c, T, corP(z), a, 19, b, 21);
  for (const x of [15, 28]) paredeTopo(c, T, x, 19, x, 21);
  for (const [z, a, b] of SALAS_CIMA) piso(c, T, e[z].c, a, 4, b, 13);
  piso(c, T, e.corredor.c, 3, 15, 40, 18);
  for (const [z, a, b] of SALAS_BAIXO) piso(c, T, e[z].c, a, 22, b, 29);
  c.fillStyle = '#b22830'; c.fillRect(4 * T, 16 * T + 6, 36 * T, 2 * T - 12);
  c.strokeStyle = '#ecbe50'; c.lineWidth = 3; c.strokeRect(4 * T + 1.5, 16 * T + 7.5, 36 * T - 3, 2 * T - 15);
  for (const p of PORTAS) {
    piso(c, T, e[p.z].c, p.x, p.y, p.x + 1, p.y + p.h - 1);
    batente(c, T, p.x, p.y, p.y + p.h - 1);
    if (p.lado === 'cima') tapetinho(c, p.x * T + 6, 15 * T + 3, 2 * T - 12, 12); else tapetinho(c, p.x * T + 6, 18 * T + 16, 2 * T - 12, 12);
  }
  // A porta principal fica aberta e leva a uma trilha de terra.
  paredeFace(c, T, '#f0d6a8', 2, 30, 19, 34);
  paredeFace(c, T, '#f0d6a8', 24, 30, 41, 34);
  paredeTopo(c, T, 2, 30, 2, 34); paredeTopo(c, T, 41, 30, 41, 34);
  terra(c, T, 20, 30, 23, 34, 431);
  c.fillStyle = '#6e4628'; c.fillRect(20 * T, 30 * T, 6, 5 * T); c.fillRect(24 * T - 6, 30 * T, 6, 5 * T);
  c.fillStyle = '#8c5c34'; c.fillRect(20 * T, 30 * T, 2, 5 * T); c.fillRect(24 * T - 2, 30 * T, 2, 5 * T);
  c.fillStyle = '#ba8452'; c.fillRect(20 * T + 5, 30 * T, 4 * T - 10, 3);
  // O terreno depois da porta fica livre para exploração e construção dos usuários.
}
const cacheBase = new Map();
// Desenha a casa em qualquer ponto do mapa, sem alterar as coordenadas locais dos cômodos.
export function base(D, estilo, deslocamento = CASA_PRINCIPAL_OFFSET, comManchas = true) {
  const e = limparEstilo(estilo), [dx, dy] = deslocamento;
  const chave = `${D.W}x${D.H}:${JSON.stringify(e)}:${dx},${dy}:${comManchas}`;
  if (cacheBase.has(chave)) return cacheBase.get(chave);
  const {W, H, T} = D, cv = document.createElement('canvas'); cv.width = W * T; cv.height = H * T;
  const c = cv.getContext('2d');
  grama(c, T, 0, 0, W - 1, H - 1);
  if (comManchas) manchasTerra(c, D);
  c.save(); c.translate(dx * T, dy * T); casaLocal(c, T, e); c.restore();
  if (cacheBase.size > 4) cacheBase.clear();
  cacheBase.set(chave, cv);
  return cv;
}
// A casa pessoal usa a mesma planta de 44×38 casas, em um lote separado no mapa.
export function baseCasa(D, estilo) {
  return base({...D, W: 44, H: 38}, estilo, [0, 0], false);
}

// O mapa usa trechos sob demanda: assim a área de 720×500 funciona sem um canvas gigante no celular.
const TAM_TRECHO = 32, cacheTrechos = new Map();
function trechoBase(D, estilo, cx, cy) {
  const {W, H, T} = D, x0 = cx * TAM_TRECHO, y0 = cy * TAM_TRECHO;
  const w = Math.min(TAM_TRECHO, W - x0), h = Math.min(TAM_TRECHO, H - y0);
  const chave = `${W}x${H}:${JSON.stringify(estilo)}:${cx},${cy}`;
  if (cacheTrechos.has(chave)) { const cv = cacheTrechos.get(chave); cacheTrechos.delete(chave); cacheTrechos.set(chave, cv); return cv; }
  const cv = document.createElement('canvas'); cv.width = w * T; cv.height = h * T;
  const c = cv.getContext('2d'); c.save(); c.translate(-x0 * T, -y0 * T);
  grama(c, T, x0, y0, x0 + w - 1, y0 + h - 1, 20261217 + cx * 97 + cy * 193);
  manchasTerra(c, D, [x0, y0, x0 + w - 1, y0 + h - 1]);
  const [mx, my] = CASA_PRINCIPAL_OFFSET;
  if (x0 < mx + 44 && x0 + w > mx && y0 < my + 52 && y0 + h > my) {
    c.save(); c.translate(mx * T, my * T); casaLocal(c, T, limparEstilo(estilo)); c.restore();
  }
  c.restore();
  cacheTrechos.set(chave, cv);
  while (cacheTrechos.size > 8) cacheTrechos.delete(cacheTrechos.keys().next().value);
  return cv;
}
export function desenharTrechos(c, D, estilo, camX, camY, vw, vh) {
  const tamPx = TAM_TRECHO * D.T, cols = Math.ceil(D.W / TAM_TRECHO), rows = Math.ceil(D.H / TAM_TRECHO);
  const x0 = Math.max(0, Math.floor((camX - vw / 2) / tamPx)), x1 = Math.min(cols - 1, Math.floor((camX + vw / 2) / tamPx));
  const y0 = Math.max(0, Math.floor((camY - vh / 2) / tamPx)), y1 = Math.min(rows - 1, Math.floor((camY + vh / 2) / tamPx));
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) c.drawImage(trechoBase(D, estilo, cx, cy), cx * tamPx, cy * tamPx);
}
// Trilha de terra entre a porta da casa principal e a casa pessoal.
export function caminhoCasas(c, T) {
  const [mx, my] = CASA_PRINCIPAL_OFFSET, [px, py] = CASA_PESSOAL_OFFSET;
  const x1 = mx + 22, y1 = my + 49, x2 = px + 22, y2 = py + 38;
  terra(c, T, Math.min(x1, x2) - 1, y1 - 1, Math.max(x1, x2) + 1, y1 + 1, 912);
  terra(c, T, x2 - 1, y2, x2 + 1, y1, 913);
}
// Converte as posições em casas da grade para os pixels do atlas de móveis.
export function itensNatureza(D) {
  return (D.NATUREZA || []).filter(m => D.PECAS[m.p]).map((m, i) => {
    const p = D.PECAS[m.p];
    return {id: -1000 - i, p: m.p, x: Math.round((m.x + .5) * D.T - p.r[2] / 2), y: Math.round((m.y + .5) * D.T - p.r[3])};
  }).sort((a, b) => a.y + D.PECAS[a.p].r[3] - (b.y + D.PECAS[b.p].r[3]));
}
// que chão está embaixo (para o som dos passos)
export function chaoEm(D, estilo, x, y) {
  const [mx, my] = CASA_PRINCIPAL_OFFSET, lx = x - mx, ly = y - my;
  if (ly >= 16.2 && ly <= 17.8 && lx >= 4 && lx <= 40) return 'c';
  const e = limparEstilo(estilo), tx = Math.floor(x), ty = Math.floor(y);
  const porta = PORTAS_MUNDO.find(p => tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h);
  const z = porta ? porta.z : D.ZONAS.find(q => tx >= q.r[0] && ty >= q.r[1] && tx <= q.r[2] && ty <= q.r[3])?.l;
  return z && e[z] ? (PISOS[e[z].c] || PISOS.pedra)[1] : 'g';
}
