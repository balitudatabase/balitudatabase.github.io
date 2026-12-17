// Balitu World's (2026-12-15): desenha a base da casa (grama, paredes, chãos, batentes e tapetinhos das portas) no
// próprio aparelho, com o chão e a cor da parede que o Alaor escolher para cada cômodo no editor.
// Mesmo desenho que montar-casa3.py fazia na imagem base.webp, agora com cores trocáveis.
import {PISOS, PAREDES, limparEstilo, CASA_PESSOAL_OFFSET} from './casa-regras.js?v=7';

const SALAS_CIMA = [['fliperama', 3, 14], ['cinema', 16, 27], ['biblioteca', 29, 40]];
const SALAS_BAIXO = [['escola', 3, 14], ['galeria', 16, 27], ['sala', 29, 40]];
// portas: x, y, largura, altura (em casas), cômodo do chão, lado
export const PORTAS = [
  {x: 8, y: 14, w: 2, h: 1, z: 'fliperama', lado: 'cima'}, {x: 21, y: 14, w: 2, h: 1, z: 'cinema', lado: 'cima'}, {x: 34, y: 14, w: 2, h: 1, z: 'biblioteca', lado: 'cima'},
  {x: 12, y: 19, w: 2, h: 3, z: 'escola', lado: 'baixo'}, {x: 26, y: 19, w: 2, h: 3, z: 'galeria', lado: 'baixo'}, {x: 29, y: 19, w: 2, h: 3, z: 'sala', lado: 'baixo'},
];
export const PORTA_SAIDA = {x: 20, y: 30, w: 4, h: 5};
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
const cacheBase = new Map();
// desenha a base inteira numa tela nova (guardada por estilo, para o editor não redesenhar à toa)
export function base(D, estilo) {
  const e = limparEstilo(estilo), chave = `${D.W}x${D.H}:${JSON.stringify(e)}`;
  if (cacheBase.has(chave)) return cacheBase.get(chave);
  const {W, H, T} = D, cv = document.createElement('canvas'); cv.width = W * T; cv.height = H * T;
  const c = cv.getContext('2d');
  const corP = z => (PAREDES[e[z].p] || PAREDES.bege)[1];
  grama(c, T, 0, 0, W - 1, H - 1);
  paredeTopo(c, T, 2, 2, 41, 2); paredeTopo(c, T, 2, 2, 2, 31); paredeTopo(c, T, 41, 2, 41, 31);
  for (const [z, a, b] of SALAS_CIMA) paredeFace(c, T, corP(z), a, 2, b, 3);
  for (const x of [15, 28]) { paredeTopo(c, T, x, 2, x, 13); paredeTopo(c, T, x, 19, x, 29); }
  paredeFace(c, T, corP('corredor'), 3, 14, 40, 14);
  for (const [z, a, b] of SALAS_BAIXO) paredeFace(c, T, corP(z), a, 19, b, 21);
  for (const x of [15, 28]) paredeTopo(c, T, x, 19, x, 21);
  for (const [z, a, b] of SALAS_CIMA) piso(c, T, e[z].c, a, 4, b, 13);
  piso(c, T, e.corredor.c, 3, 15, 40, 18);
  for (const [z, a, b] of SALAS_BAIXO) piso(c, T, e[z].c, a, 22, b, 29);
  // tapete comprido do corredor
  c.fillStyle = '#b22830'; c.fillRect(4 * T, 16 * T + 6, 36 * T, 2 * T - 12);
  c.strokeStyle = '#ecbe50'; c.lineWidth = 3; c.strokeRect(4 * T + 1.5, 16 * T + 7.5, 36 * T - 3, 2 * T - 15);
  for (const p of PORTAS) {
    piso(c, T, e[p.z].c, p.x, p.y, p.x + 1, p.y + p.h - 1);
    batente(c, T, p.x, p.y, p.y + p.h - 1);
    // tapetinho na frente da porta, do lado do corredor
    if (p.lado === 'cima') tapetinho(c, p.x * T + 6, 15 * T + 3, 2 * T - 12, 12); else tapetinho(c, p.x * T + 6, 18 * T + 16, 2 * T - 12, 12);
  }
  // A porta principal fica aberta para o quintal novo.
  paredeFace(c, T, '#f0d6a8', 2, 30, 19, 34);
  paredeFace(c, T, '#f0d6a8', 24, 30, 41, 34);
  paredeTopo(c, T, 2, 30, 2, 34); paredeTopo(c, T, 41, 30, 41, 34);
  piso(c, T, 'pedra', 20, 30, 23, 34);
  c.fillStyle = '#6e4628'; c.fillRect(20 * T, 30 * T, 6, 5 * T); c.fillRect(24 * T - 6, 30 * T, 6, 5 * T);
  c.fillStyle = '#8c5c34'; c.fillRect(20 * T, 30 * T, 2, 5 * T); c.fillRect(24 * T - 2, 30 * T, 2, 5 * T);
  c.fillStyle = '#ba8452'; c.fillRect(20 * T + 5, 30 * T, 4 * T - 10, 3);
  // Caminho do Balitu World para o quintal aberto.
  piso(c, T, 'pedra', 20, 35, 23, 49);
  piso(c, T, 'pedra', 16, 47, 27, 49);
  if (cacheBase.size > 12) cacheBase.clear();
  cacheBase.set(chave, cv);
  return cv;
}
// A casa pessoal usa a mesma planta de 44×38 casas, em um lote separado no mapa.
export function baseCasa(D, estilo) {
  return base({...D, W: 44, H: 38}, estilo);
}
// Rua que sai da porta central e chega ao lote de cada jogador.
export function caminhoCasas(c, T) {
  const [x] = CASA_PESSOAL_OFFSET;
  piso(c, T, 'pedra', 20, 45, x + 23, 47);
  piso(c, T, 'pedra', x + 20, 35, x + 23, 47);
}
// que chão está embaixo (para o som dos passos)
export function chaoEm(D, estilo, x, y) {
  if (y >= 16.2 && y <= 17.8 && x >= 4 && x <= 40) return 'c';
  const e = limparEstilo(estilo), tx = Math.floor(x), ty = Math.floor(y);
  const porta = PORTAS.find(p => tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h);
  const z = porta ? porta.z : D.ZONAS.find(q => tx >= q.r[0] && ty >= q.r[1] && tx <= q.r[2] && ty <= q.r[3])?.l;
  return z && e[z] ? (PISOS[e[z].c] || PISOS.pedra)[1] : 'l';
}
