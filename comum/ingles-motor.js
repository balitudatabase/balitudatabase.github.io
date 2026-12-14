// Motor de memória do Treino de Inglês (só contas, sem tela). Usado pela página e pelo teste ingles/motor.test.mjs.
// Registro de cada frase, um por método: [acertos, erros, nível, intervalo em dias, próximo teste (min), último teste (min)].
// nível = acertos seguidos feitos na hora certa (acertar de novo antes da hora soma acerto, mas não sobe o nível).
(function (g) {
  const DIA = 1440, INTERVALOS = [1, 3, 7, 16, 35, 75, 150, 300];
  const agoraMin = () => Math.floor(Date.now() / 60000);
  // Quem erra mais uma frase vê essa frase mais cedo e precisa de mais acertos para ela contar como sabida.
  const precisa = r => 4 + Math.min(2, Math.floor(r[1] / 3));
  function estado(r) {
    if (!r || !(r[0] + r[1])) return 'falta';
    if (r[2] < 1) return 'naosei';
    return r[2] >= precisa(r) ? 'sei' : 'talvez';
  }
  const venceu = (r, agora) => r[2] < 1 || r[4] <= agora;
  function responder(r, acertou, agora) {
    r = r ? r.slice() : [0, 0, 0, 0, 0, 0];
    const naHora = venceu(r, agora);
    if (!acertou) { r[1]++; r[2] = 0; r[3] = 0; r[4] = agora + 10; }
    else {
      r[0]++;
      if (naHora) {
        r[2]++;
        const fator = 0.6 + 0.5 * r[0] / (r[0] + r[1]);
        // O primeiro intervalo é de umas 20 horas, para a frase já valer no dia seguinte, mesmo treinando um pouco mais cedo.
        r[3] = Math.max(0.83, Math.round(INTERVALOS[Math.min(r[2], INTERVALOS.length) - 1] * (r[2] === 1 ? 0.83 : fator) * 100) / 100);
        r[4] = agora + Math.round(r[3] * DIA);
      }
    }
    r[5] = agora;
    return r;
  }
  function contar(frases, m, agora) {
    const c = {falta: 0, naosei: 0, talvez: 0, sei: 0, vencidas: 0, proximo: 0};
    for (const f of frases) {
      const r = m[f[0]], e = estado(r); c[e]++;
      if (e !== 'falta') { if (venceu(r, agora)) c.vencidas++; else if (!c.proximo || r[4] < c.proximo) c.proximo = r[4]; }
    }
    return c;
  }
  // Monta uma rodada: primeiro o que errou, depois o que está na hora de repetir, e completa com frases novas (na ordem de uso).
  function rodada(frases, m, agora, tamanho, sorte) {
    sorte = sorte || Math.random;
    const errei = [], repetir = [], novas = [], resto = [];
    for (const f of frases) {
      const r = m[f[0]], e = estado(r);
      if (e === 'falta') { if (novas.length < tamanho) novas.push(f); }
      else if (e === 'naosei') errei.push(f);
      else if (venceu(r, agora)) repetir.push(f);
      else resto.push(f);
    }
    const por = i => (a, b) => m[a[0]][i] - m[b[0]][i];
    errei.sort(por(5)); repetir.sort(por(4)); resto.sort(por(4));
    const velhas = errei.concat(repetir);
    // Com pouca coisa atrasada, sempre entram algumas novas; com muita, primeiro põe a memória em dia.
    const vagas = velhas.length > tamanho * 4 ? 0 : Math.ceil(tamanho / 3);
    let lista = velhas.slice(0, Math.max(0, tamanho - Math.min(vagas, novas.length)));
    lista = lista.concat(novas.slice(0, tamanho - lista.length));
    const livre = !lista.length;
    if (livre) lista = resto.slice(0, tamanho);
    for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]]; }
    return {lista, livre};
  }
  const limpa = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const traducoes = f => [f[2]].concat(f[3] || []).map(limpa);
  // Três significados errados, mas parecidos (tamanho e palavras), sem nenhum que também seja tradução certa.
  function opcoes(frases, f, sorte) {
    sorte = sorte || Math.random;
    // Alternativas revisadas uma a uma (f[6], ingles/revisao-opcoes): nenhuma delas também é um significado certo.
    if (Array.isArray(f[6]) && f[6].length >= 3) {
      const p = f[6].slice();
      for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      const todas = p.slice(0, 3).concat(f[2]);
      for (let i = todas.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [todas[i], todas[j]] = [todas[j], todas[i]]; }
      return todas;
    }
    const certas = new Set(traducoes(f)), ingles = new Set(limpa(f[1]).split(' ')), alvo = limpa(f[2]), pal = new Set(alvo.split(' ')), fim = f[2].slice(-1) === '?';
    const notas = [];
    for (const x of frases) {
      if (x === f || (x[2].slice(-1) === '?') !== fim) continue;
      const tx = traducoes(x); if (tx.some(t => certas.has(t))) continue;
      const px = tx[0].split(' '), ix = limpa(x[1]).split(' ');
      const iguais = px.filter(p => pal.has(p)).length / Math.max(px.length, pal.size), iguaisEn = ix.filter(p => ingles.has(p)).length / Math.max(ix.length, ingles.size);
      if (iguais > 0.8 || iguaisEn > 0.8) continue;
      notas.push([iguais * 1.2 + iguaisEn - Math.abs(tx[0].length - alvo.length) / 14 + sorte() * 0.9, x]);
    }
    notas.sort((a, b) => b[0] - a[0]);
    const fora = [], ja = new Set();
    for (const [, x] of notas) { const t = limpa(x[2]); if (ja.has(t)) continue; ja.add(t); fora.push(x[2]); if (fora.length === 3) break; }
    const todas = fora.concat(f[2]);
    for (let i = todas.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [todas[i], todas[j]] = [todas[j], todas[i]]; }
    return todas;
  }
  // Método 2: "I'm" e "I am" valem o mesmo; maiúsculas, acentos e pontuação não contam.
  const CONTR = [[/\bcan't\b|\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/\bshan't\b/g, 'shall not'], [/\bain't\b/g, 'is not'], [/n't\b/g, ' not'], [/\blet's\b/g, 'let us'], [/\bi'm\b/g, 'i am'], [/'re\b/g, ' are'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have'],
    [/\bgonna\b/g, 'going to'], [/\bwanna\b/g, 'want to'], [/\bgotta\b/g, 'got to'], [/\bok\b/g, 'okay'], [/\b(it|that|he|she|what|who|where|there|here|how|when|this|everything|everyone|everybody|something|nothing|someone|name|why)'s\b/g, '$1 is']];
  function normal(t) { t = ' ' + String(t).toLowerCase().replace(/[\u2018\u2019`´]/g, "'") + ' '; for (const [a, b] of CONTR) t = t.replace(a, b); return t.replace(/'/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function distancia(a, b) {
    let p = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
    return p[b.length];
  }
  // 'certo', 'quase' (uma letra de diferença: deixa tentar mais uma vez) ou 'errado'.
  // No celular muita gente escreve sem apóstrofo ("dont", "im"): conta como certo, e a resposta mostra a forma correta.
  const semApostrofo = t => String(t).toLowerCase().replace(/[\u2018\u2019`´']/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  function corrigir(f, texto) {
    const lista = [f[1]].concat(f[5] || []), t = normal(texto), aceitas = lista.map(normal);
    if (lista.some(x => semApostrofo(x) === semApostrofo(texto))) return 'certo';
    // "he's" escrito por extenso também pode ser "he has".
    if (aceitas.includes(t) || aceitas.includes(t.replace(/\b(it|he|she|that|who|what) has\b/g, '$1 is')) || aceitas.includes(normal(String(texto).replace(/\b(\w+) would\b/gi, "$1'd")))) return 'certo';
    return t.length >= 4 && aceitas.some(a => distancia(a, t) === 1) ? 'quase' : 'errado';
  }
  // Junta o progresso de dois aparelhos: em cada frase vale o teste mais recente.
  function juntar(a, b) {
    const s = {m1: {}, m2: {}, d2: 0};
    for (const k of ['m1', 'm2']) for (const x of [a, b]) for (const id in (x && x[k]) || {}) {
      const n = x[k][id], v = s[k][id];
      if (!v || n[5] > v[5] || (n[5] === v[5] && n[0] + n[1] > v[0] + v[1])) s[k][id] = n;
    }
    const ds = [a && a.d2, b && b.d2].filter(Boolean); s.d2 = ds.length ? Math.min(...ds) : 0;
    return s;
  }
  const api = {estado, precisa, venceu, responder, contar, rodada, opcoes, corrigir, normal, juntar, agoraMin};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.InglesMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
