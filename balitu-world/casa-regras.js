// Balitu World's (2026-12-15): regras da casa, iguais no servidor (porteiro) e no jogo/editor (public/balitu-world).
// A casa = base (paredes e chãos, de casa-dados.js) + móveis. Cada móvel: {id, p: peça, x, y (px do canto), s: escala,
// sol: sólido (0/1, padrão da peça), pe: pegada [x0,y0,x1,y1] relativa à peça sem escala, chao: desenha embaixo de todos}.
// Grade: '.' anda, 'F' parede/móvel, 'A' assento (bonecos do site sentam; quem joga não passa por cima).
export const LUGAR_DO_TIPO = {fileira: 'cinema', maquina: 'fliperama', carteira: 'escola', poltrona: 'biblioteca', sofa: 'sala'};
// Posições das duas casas no mapa. A planta de cada casa continua usando coordenadas locais.
export const CASA_PRINCIPAL_OFFSET = [338, 224];
export const CASA_PESSOAL_OFFSET = [108, 8];
const VIZ = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function zonaDe(D, x, y) {
  x = Math.floor(x); y = Math.floor(y);
  return D.ZONAS.find(z => x >= z.r[0] && y >= z.r[1] && x <= z.r[2] && y <= z.r[3]) || null;
}

export function limparMoveis(D, lista) {
  if (!Array.isArray(lista)) return null;
  const r = [], ids = new Set();
  for (const m of lista.slice(0, 600)) {
    if (!m || typeof m !== 'object' || !D.PECAS[m.p]) continue;
    const x = Math.round(+m.x), y = Math.round(+m.y), s = Math.round((+m.s || 1) * 100) / 100;
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < -300 || y < -300 || x > D.W * D.T + 300 || y > D.H * D.T + 300) continue;
    let id = Math.floor(+m.id) || 0; if (!id || ids.has(id)) id = 0;
    const n = {id, p: String(m.p), x, y};
    if (s !== 1) n.s = Math.max(.3, Math.min(3, s));
    if (m.sol === 0 || m.sol === 1) n.sol = m.sol;
    if (m.chao === 0 || m.chao === 1) n.chao = m.chao;
    if (m.fl === 1) n.fl = 1;
    if (Array.isArray(m.pe) && m.pe.length === 4 && m.pe.every(v => Number.isFinite(+v))) n.pe = m.pe.map(v => Math.round(+v));
    r.push(n); if (id) ids.add(id);
  }
  let max = Math.max(0, ...r.map(m => m.id));
  for (const m of r) if (!m.id) m.id = ++max;
  return r;
}

export const solido = (D, m) => (m.sol ?? D.PECAS[m.p].sol) === 1;
export const noChao = (D, m) => (m.chao ?? D.PECAS[m.p].chao ?? 0) === 1;
const lerCelula = (D, grade, k) => grade && typeof grade === 'object' && grade.base
  ? (grade.bloqueios.get(k) || grade.base[k]) : grade[k];

// Acrescenta os móveis particulares sem duplicar a grade inteira de 720×500 para cada pessoa.
export function combinarCasaPessoal(D, casa, moveis) {
  if (!Array.isArray(moveis) || !moveis.length) return casa;
  const bloqueios = new Map(), assento = new Map(casa.assento), K = (x, y) => y * D.W + x;
  for (const m of moveis) {
    const p = D.PECAS[m.p]; if (!p || noChao(D, m) || !solido(D, m)) continue;
    const [x0, y0, x1, y1] = pegada(D, m);
    for (let ty = Math.max(0, Math.floor(y0 / D.T)); ty <= Math.min(D.H - 1, Math.floor(y1 / D.T)); ty++)
      for (let tx = Math.max(0, Math.floor(x0 / D.T)); tx <= Math.min(D.W - 1, Math.floor(x1 / D.T)); tx++) {
        const cx = tx * D.T + D.T / 2, cy = ty * D.T + D.T / 2, k = K(tx, ty);
        if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1 && casa.grade[k] === '.') bloqueios.set(k, 'F');
      }
  }
  const grade = {base: casa.grade, bloqueios};
  for (const m of moveis) {
    const p = D.PECAS[m.p]; if (!p) continue;
    for (const a of assentos(D, m)) {
      const tx = Math.floor(a.px / D.T), ty = Math.floor((a.py - 2) / D.T);
      if (tx < 0 || ty < 0 || tx >= D.W || ty >= D.H || casa.grade[K(tx, ty)] !== '.') continue;
      const k = K(tx, ty);
      if (a.bloq) bloqueios.set(k, 'A');
      else if (lerCelula(D, grade, k) !== '.') continue;
      assento.set(tx + ',' + ty, {...a, tx, ty, movel: m.id, lugar: null});
    }
  }
  return {...casa, grade, assento, moveis: [...casa.moveis, ...moveis]};
}
// retângulo da peça no mundo (px) e da pegada
export function caixa(D, m) {
  const p = D.PECAS[m.p], s = m.s || 1;
  return [m.x, m.y, p.r[2] * s, p.r[3] * s];
}
export function pegada(D, m) {
  const p = D.PECAS[m.p], s = m.s || 1, pe = m.pe || p.pe;
  if (m.fl) return [m.x + (p.r[2] - pe[2]) * s, m.y + pe[1] * s, m.x + (p.r[2] - pe[0]) * s, m.y + pe[3] * s];
  return [m.x + pe[0] * s, m.y + pe[1] * s, m.x + pe[2] * s, m.y + pe[3] * s];
}
// assentos/pontos de pose de um móvel, em px do mundo
export function assentos(D, m) {
  const p = D.PECAS[m.p], s = m.s || 1, w = p.r[2];
  const fx = v => m.fl ? (w - v) : v;
  return (p.as || []).map((a, i) => ({
    i, pose: a.pose, bloq: !!a.bloq, tipo: p.tipo,
    px: m.x + fx(a.x) * s, py: m.y + a.y * s,
    capa: a.capa ? [m.x + (m.fl ? w - a.capa[0] - a.capa[2] : a.capa[0]) * s, m.y + a.capa[1] * s, a.capa[2] * s, a.capa[3] * s, a.capa] : null,
    tela: a.tela ? [m.x + (m.fl ? w - a.tela[0] - a.tela[2] : a.tela[0]) * s, m.y + a.tela[1] * s, a.tela[2] * s, a.tela[3] * s] : null,
  }));
}

// Monta a casa: grade, assentos (por casa da grade) e lugares de cada cômodo para os bonecos do site.
export function montar(D, moveis) {
  const {W, H, T} = D, g = D.BASE.split(''), K = (x, y) => y * W + x;
  for (const m of moveis) {
    if (!D.PECAS[m.p] || noChao(D, m) || !solido(D, m)) continue;
    const [x0, y0, x1, y1] = pegada(D, m);
    for (let ty = Math.max(0, Math.floor(y0 / T)); ty <= Math.min(H - 1, Math.floor(y1 / T)); ty++)
      for (let tx = Math.max(0, Math.floor(x0 / T)); tx <= Math.min(W - 1, Math.floor(x1 / T)); tx++) {
        const cx = tx * T + T / 2, cy = ty * T + T / 2;
        if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1 && g[K(tx, ty)] === '.') g[K(tx, ty)] = 'F';
      }
  }
  const assento = new Map(), telas = [];
  for (const m of moveis) {
    if (!D.PECAS[m.p]) continue;
    const p = D.PECAS[m.p];
    if (p.tela) { const s = m.s || 1; telas.push({id: m.id, r: [m.x + p.tela[0] * s, m.y + p.tela[1] * s, p.tela[2] * s, p.tela[3] * s]}); }
    for (const a of assentos(D, m)) {
      const tx = Math.floor(a.px / T), ty = Math.floor((a.py - 2) / T);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H || D.BASE[K(tx, ty)] !== '.') continue;
      if (a.bloq) g[K(tx, ty)] = 'A';
      else if (g[K(tx, ty)] !== '.') continue;
      const z = zonaDe(D, tx, ty);
      assento.set(tx + ',' + ty, {...a, tx, ty, movel: m.id, lugar: z?.l || null});
    }
  }
  const grade = g.join('');
  // alcance a pé a partir da entrada
  const visto = new Uint8Array(W * H), fila = [D.INICIO];
  if (grade[K(...D.INICIO)] === '.') visto[K(...D.INICIO)] = 1; else fila.length = 0;
  for (let i = 0; i < fila.length; i++) {
    const [x, y] = fila[i];
    for (const [dx, dy] of VIZ) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && !visto[K(nx, ny)] && grade[K(nx, ny)] === '.') { visto[K(nx, ny)] = 1; fila.push([nx, ny]); }
    }
  }
  const chega = (x, y) => visto[K(x, y)] || VIZ.some(([dx, dy]) => visto[K(x + dx, y + dy)]);
  const lugares = {};
  for (const z of D.ZONAS) {
    const [x0, y0, x1, y1] = z.r, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const sentar = [...assento.values()].filter(a => a.lugar === z.l && LUGAR_DO_TIPO[a.tipo] === z.l && chega(a.tx, a.ty))
      .sort((a, b) => a.ty - b.ty || a.tx - b.tx).map(a => [a.tx, a.ty]);
    const livres = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
      if ((x + y) % 2 === 0 && visto[K(x, y)] && !assento.has(x + ',' + y) && grade[K(x, y - 1)] !== undefined) livres.push([x, y]);
    livres.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    lugares[z.l] = [...sentar, ...livres.slice(0, 24)];
  }
  return {grade, assento, telas, lugares, visto, moveis};
}

// Problemas que impedem salvar a casa (cômodo sem passagem, entrada fechada).
export function problemas(D, casa) {
  const r = [], K = (x, y) => y * D.W + x;
  if (!casa.visto[K(...D.INICIO)]) r.push('O corredor (entrada) ficou fechado.');
  for (const z of D.ZONAS) {
    let livres = 0, chega = 0;
    for (let y = z.r[1]; y <= z.r[3]; y++) for (let x = z.r[0]; x <= z.r[2]; x++) if (casa.grade[K(x, y)] === '.') { livres++; if (casa.visto[K(x, y)]) chega++; }
    if (!livres) r.push('O cômodo ' + z.n + ' ficou sem chão livre.');
    else if (chega < livres * .6) r.push('O cômodo ' + z.n + ' ficou fechado (algum móvel tapando a porta?).');
  }
  return r;
}

// Caminho em casas da grade (4 direções). andavel(x,y) decide; o destino pode ser um assento se aceitarAssento.
export function rota(D, grade, sx, sy, tx, ty, aceitarAssento = false) {
  const {W, H} = D, K = (x, y) => y * W + x;
  if (tx < 0 || ty < 0 || tx >= W || ty >= H) return null;
  const fim = K(tx, ty), ini = K(sx, sy);
  if (ini === fim) return [];
  const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (lerCelula(D, grade, K(x, y)) === '.' || (aceitarAssento && K(x, y) === fim && lerCelula(D, grade, fim) === 'A'));
  if (!ok(tx, ty)) return null;
  const veio = new Int32Array(W * H).fill(-2); veio[ini] = -1;
  const fila = [ini];
  for (let i = 0; i < fila.length; i++) {
    const k = fila[i]; if (k === fim) break;
    const x = k % W, y = (k - x) / W;
    for (const [dx, dy] of VIZ) {
      const nx = x + dx, ny = y + dy, nk = K(nx, ny);
      if (ok(nx, ny) && veio[nk] === -2) { veio[nk] = k; fila.push(nk); }
    }
  }
  if (veio[fim] === -2) return null;
  const r = [];
  for (let k = fim; k !== ini; k = veio[k]) r.unshift([k % W, Math.floor(k / W)]);
  return r;
}

// O boneco ocupa um retângulo pequeno em volta dos pés (x, y em casas; o centro de uma casa é n + 0.5).
export const RAIO_X = 0.3, RAIO_Y = 0.16;
export function livrePos(D, grade, x, y) {
  for (const [ax, ay] of [[x - RAIO_X, y - RAIO_Y], [x + RAIO_X, y - RAIO_Y], [x - RAIO_X, y + RAIO_Y], [x + RAIO_X, y + RAIO_Y]]) {
    const tx = Math.floor(ax), ty = Math.floor(ay);
    if (tx < 0 || ty < 0 || tx >= D.W || ty >= D.H || lerCelula(D, grade, ty * D.W + tx) !== '.') return false;
  }
  return true;
}
// casa livre e alcançável mais perto de (x, y)
export function perto(D, casa, x, y) {
  const fx = Math.floor(x), fy = Math.floor(y);
  for (let r = 0; r < 50; r++)
    for (let yy = fy - r; yy <= fy + r; yy++) for (let xx = fx - r; xx <= fx + r; xx++) {
      if (Math.max(Math.abs(xx - fx), Math.abs(yy - fy)) !== r || xx < 0 || yy < 0 || xx >= D.W || yy >= D.H) continue;
      if (casa.visto[yy * D.W + xx] && livrePos(D, casa.grade, xx + .5, yy + .5)) return [xx + .5, yy + .5];
    }
  return [D.INICIO[0] + .5, D.INICIO[1] + .5];
}

// ---------- chão e paredes de cada cômodo (2026-12-15) ----------
// Pisos: l = ladrilho [base, linha, claro], m = madeira [base, linha, claro], x = xadrez [cor1, cor2], c = carpete [base, ponto], g = grama.
export const PISOS = {
  roxo: ['Roxo', 'l', '#8e40c4', '#482680', '#aa60dc'], vermelho: ['Vermelho', 'l', '#aa2028', '#6e0e16', '#c43c42'],
  azul: ['Azul', 'l', '#2668ce', '#143c8c', '#4688e6'], amarelo: ['Amarelo', 'l', '#f6c830', '#c89614', '#fcde6e'],
  verde: ['Verde-água', 'l', '#36b6a4', '#1c786c', '#5acebe'], pedra: ['Pedra', 'l', '#d6c4b2', '#aa9686', '#ecdece'],
  rosa: ['Rosa', 'l', '#f08cbc', '#b4507e', '#f8b4d4'], branco: ['Branco', 'l', '#ecebe6', '#b8b6ae', '#ffffff'],
  preto: ['Preto', 'l', '#3a3848', '#1c1a26', '#55526a'], laranja: ['Laranja', 'l', '#f08a3a', '#b4561c', '#f8aa66'],
  madeira: ['Madeira', 'm', '#b06834', '#7a421e', '#c68046'], madeiraClara: ['Madeira clara', 'm', '#d8a868', '#a87a40', '#ecc488'],
  madeiraEscura: ['Madeira escura', 'm', '#6e3e22', '#45240f', '#8a5232'],
  xadrez: ['Xadrez', 'x', '#f2f0ea', '#2a2a34'], xadrezVermelho: ['Xadrez vermelho', 'x', '#f2f0ea', '#b8222e'],
  carpeteVerde: ['Carpete verde', 'c', '#3e8e4a', '#2c6c36'], carpeteAzul: ['Carpete azul', 'c', '#3a5ca8', '#28427c'],
  carpeteVinho: ['Carpete vinho', 'c', '#7a2234', '#561624'], carpeteCinza: ['Carpete cinza', 'c', '#8a8a92', '#6a6a74'], grama: ['Grama', 'g'],
};
export const PAREDES = {
  bege: ['Bege', '#f0d6a8'], branco: ['Branco', '#f4f2ec'], rosa: ['Rosa', '#f6c4d4'], azul: ['Azul', '#b8d4f0'], verde: ['Verde', '#c4e4b8'],
  amarelo: ['Amarelo', '#f6e49c'], lilas: ['Lilás', '#d8c4ec'], cinza: ['Cinza', '#c8c8cc'], vermelho: ['Vermelho', '#d06a6a'],
  marrom: ['Marrom', '#b88a64'], verdeEscuro: ['Verde-escuro', '#5f8f6a'], azulEscuro: ['Azul-escuro', '#4f6a9a'], preto: ['Preto', '#4a4656'],
};
export const ESTILO_PADRAO = {fliperama: {c: 'roxo', p: 'bege'}, cinema: {c: 'vermelho', p: 'bege'}, biblioteca: {c: 'azul', p: 'bege'},
  corredor: {c: 'pedra', p: 'bege'}, escola: {c: 'amarelo', p: 'bege'}, galeria: {c: 'verde', p: 'bege'}, sala: {c: 'madeira', p: 'bege'}};
export function limparEstilo(e) {
  const r = {};
  for (const [z, pad] of Object.entries(ESTILO_PADRAO)) {
    const v = e && typeof e === 'object' ? e[z] : null;
    r[z] = {c: v && PISOS[v.c] ? v.c : pad.c, p: v && PAREDES[v.p] ? v.p : pad.p};
  }
  return r;
}
// aparência do avatar: 'Pessoa03' ou 'Pessoa03~abc' (a = cabelo, b = pele, c = roupa; '-' = cor original)
export const LOOK_RE = /^Pessoa0[1-8](~[0-9a-z-]{3})?$/;
