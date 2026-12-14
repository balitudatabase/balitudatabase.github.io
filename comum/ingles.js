// Treino de Inglês: tela. As contas de memória ficam em ingles-motor.js e o progresso na conta (/api/ingles/progresso).
(function () {
  const M = window.InglesMotor, $ = id => document.getElementById(id), fmt = n => Number(n).toLocaleString('pt-BR'), TAM = 15;
  const ls = {get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} }};
  // Cada conta do aparelho tem a sua cópia (balitu-ls-dono é a conta que está usando agora, ver lib/nav-html.mjs).
  const CHAVE = 'balitu-ingles:' + (ls.get('balitu-ls-dono') || (window.BALITU_ME || {}).user || 'conta');
  let frases = [], P = {m1: {}, m2: {}, d2: 0}, pend = {m1: {}, m2: {}}, metodo = 1, jogo = null, enviando = false, carregou = false;
  const m = () => P['m' + metodo], el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  function guardar() { ls.set(CHAVE, JSON.stringify({p: P, pend})); }
  function aviso(t) { $('aviso').hidden = !t; $('aviso').textContent = t || ''; }

  // ---------- Progresso na conta ----------
  const temPend = () => Object.keys(pend.m1).length + Object.keys(pend.m2).length > 0 || pend.d2;
  async function enviar(ultimo) {
    if (enviando || !carregou || !temPend()) return;
    enviando = true;
    const lote = {m1: {}, m2: {}}; let n = 0;
    for (const k of ['m1', 'm2']) for (const id in pend[k]) { if (n++ >= 150) break; lote[k][id] = pend[k][id]; }
    if (pend.d2) lote.d2 = pend.d2;
    let foi = false;
    try {
      const r = await fetch('/api/ingles/progresso', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(lote), keepalive: !!ultimo});
      foi = r.ok;
    } catch {}
    enviando = false;
    if (!foi) { aviso('Sem conexão com a sua conta agora. O progresso está guardado neste aparelho e vai para a conta depois.'); return; }
    for (const k of ['m1', 'm2']) for (const id in lote[k]) if (pend[k][id] === lote[k][id]) delete pend[k][id];
    if (pend.d2 === lote.d2) delete pend.d2;
    guardar(); aviso(''); if (temPend() && !ultimo) return enviar();
  }
  async function carregar() {
    try { const g = JSON.parse(ls.get(CHAVE)); if (g && g.p) { P = M.juntar(g.p, null); pend = {m1: {}, m2: {}, ...g.pend}; } } catch {}
    const [f, p] = await Promise.all([fetch('/ingles-frases.json?v=2').then(r => { if (!r.ok) throw 0; return r.json(); }), fetch('/api/ingles/progresso', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null)]);
    frases = f.frases;
    if (p) {
      const novo = M.juntar(P, p);
      for (const k of ['m1', 'm2']) for (const id in novo[k]) if (String((p[k] || {})[id]) !== String(novo[k][id])) pend[k][id] = novo[k][id];
      P = novo;
    } else aviso('Não consegui ler o progresso da sua conta agora. Uso o que está guardado neste aparelho e junto depois.');
    carregou = true; guardar(); liberar(); enviar();
    $('sub').textContent = 'As ' + fmt(frases.length) + ' frases mais ditas em filmes e séries';
    metodo = P.d2 && ls.get('balitu-ingles-metodo') === '2' ? 2 : 1; inicio();
  }
  // O método 2 abre quando todas as frases estiverem em "Já sei" no método 1, e depois disso não fecha mais.
  function liberar() { if (!P.d2 && frases.length && M.contar(frases, P.m1, M.agoraMin()).sei === frases.length) { P.d2 = pend.d2 = Date.now(); guardar(); return true; } return false; }

  // ---------- Placar ----------
  function placar() {
    const c = M.contar(frases, m(), M.agoraMin()), b = $('barra'); b.replaceChildren();
    for (const e of ['sei', 'talvez', 'naosei', 'falta']) { $('n-' + e).textContent = fmt(c[e]); if (e !== 'falta') { const i = el('i', e); i.style.cssText = 'width:' + 100 * c[e] / frases.length + '%;background:var(--c)'; b.append(i); } }
    for (const x of document.querySelectorAll('[data-metodo]')) { const on = Number(x.dataset.metodo) === metodo; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); if (x.dataset.metodo === '2') x.textContent = (P.d2 ? '' : '🔒 ') + '2 · Escrever'; }
    return c;
  }
  const quando = min => { const h = Math.max(1, Math.round((min - M.agoraMin()) / 60)); return h < 24 ? 'em ' + h + (h > 1 ? ' horas' : ' hora') : 'em ' + Math.round(h / 24) + (Math.round(h / 24) > 1 ? ' dias' : ' dia'); };
  function tela(id) { for (const x of ['inicio', 'jogo', 'fim', 'lista']) $(x).hidden = x !== id; document.body.classList.toggle('jogando', id === 'jogo'); pararTempo(); if (id !== 'jogo') $('painel').hidden = true; else scrollTo(0, 0); }
  function inicio() {
    jogo = null; tela('inicio'); const c = placar(), b = $('comecar'); b.disabled = false;
    if (c.vencidas) { $('hoje').textContent = c.vencidas === 1 ? '1 frase está na hora de testar de novo.' : fmt(c.vencidas) + ' frases estão na hora de testar de novo.'; b.textContent = 'Treinar agora'; }
    else if (c.falta) { $('hoje').textContent = c.falta === frases.length ? 'Vamos começar pelas frases mais usadas.' : 'Nenhuma frase para repetir agora. Dá para conhecer frases novas.'; b.textContent = c.falta === frases.length ? 'Começar' : 'Frases novas'; }
    else { $('hoje').textContent = 'Tudo em dia. O próximo teste é ' + quando(c.proximo) + '.'; b.textContent = 'Treinar assim mesmo'; }
  }

  // ---------- Som (voz em inglês do próprio aparelho) ----------
  const voz = 'speechSynthesis' in window;
  function falar(t) { if (!voz) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t), v = speechSynthesis.getVoices().filter(x => /^en[-_]/i.test(x.lang)); u.lang = 'en-US'; u.voice = v.find(x => /en[-_]US/i.test(x.lang) && /natural|google/i.test(x.name)) || v.find(x => /en[-_]US/i.test(x.lang)) || v[0] || null; u.rate = 0.95; speechSynthesis.speak(u); } catch {} }
  $('som').checked = ls.get('balitu-ingles-som') !== '0'; $('som').onchange = () => mudarSom($('som').checked);
  // Mudo durante o treino: vale para a frase nova que fala sozinha; o 🔊 ao lado da frase continua falando quando é tocado.
  function mudarSom(liga) { $('som').checked = liga; ls.set('balitu-ingles-som', liga ? '1' : '0'); const b = $('mudo'); b.textContent = liga ? '🔊 Voz' : '🔇 Mudo'; b.setAttribute('aria-pressed', !liga); b.setAttribute('aria-label', liga ? 'Voz ligada. Toque para deixar muda' : 'Voz muda. Toque para ligar'); if (!liga && voz) speechSynthesis.cancel(); }
  mudarSom($('som').checked); $('mudo').onclick = () => mudarSom(!$('som').checked);
  if (!voz) { $('ouvir').hidden = true; document.querySelector('.som').hidden = $('mudo').hidden = true; }

  // ---------- Próxima frase sozinha em 5 segundos ----------
  const ESPERA = 5; let relogio = null, falta = 0;
  function pararTempo() { clearInterval(relogio); relogio = null; $('painel').classList.remove('andando'); $('proxima-t').textContent = 'Continuar'; }
  function contarTempo() {
    pararTempo(); falta = ESPERA; $('pausa').hidden = false; $('pausa').textContent = '⏸ Pausar'; $('pausa').disabled = false;
    const t = $('tempo'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; $('painel').classList.add('andando'); $('proxima-t').textContent = 'Continuar (' + falta + ')';
    relogio = setInterval(() => { if (--falta > 0) { $('proxima-t').textContent = 'Continuar (' + falta + ')'; return; } pararTempo(); if (jogo && jogo.ok !== null) mostrar(); }, 1000);
  }
  function pausar() { if (!relogio) return; pararTempo(); $('pausa').textContent = '⏸ Pausado'; $('pausa').disabled = true; $('proxima').focus({preventScroll: true}); }
  $('pausa').onclick = pausar;

  // ---------- Rodada ----------
  function comecar() {
    const r = M.rodada(frases, m(), M.agoraMin(), TAM); if (!r.lista.length) return inicio();
    jogo = {fila: r.lista.slice(), total: r.lista.length, feitas: 0, certas: 0, erros: new Map(), volta: new Map(), livre: r.livre}; tela('jogo'); mostrar();
  }
  const NOMES = {falta: 'Frase nova', naosei: 'Você errou da última vez', talvez: 'Será que você lembra?', sei: 'Conferindo se não esqueceu'};
  function mostrar() {
    const f = jogo.f = jogo.fila.shift(); if (!f) return acabar();
    jogo.ok = null; jogo.tentou = false; pararTempo(); placar();
    $('prog').style.width = 100 * jogo.feitas / (jogo.feitas + jogo.fila.length + 1) + '%';
    $('selo').textContent = NOMES[M.estado(m()[f[0]])] + (metodo === 2 ? ' · Como se diz em inglês?' : ' · O que significa?');
    $('painel').hidden = $('quase').hidden = true; $('naosei').hidden = false; $('opcoes').replaceChildren(); $('escrever').hidden = metodo !== 2; $('opcoes').hidden = metodo === 2;
    $('ouvir').hidden = !voz || metodo === 2;
    if (metodo === 2) { $('frase').textContent = f[2]; $('frase').lang = 'pt-BR'; $('texto').value = ''; $('texto').disabled = false; $('escrever').querySelector('button').hidden = false; $('texto').focus(); return; }
    $('frase').textContent = f[1]; $('frase').lang = 'en';
    M.opcoes(frases, f).forEach((t, i) => { const b = el('button', 'op'); b.type = 'button'; b.append(el('kbd', '', i + 1), el('span', '', t)); b.dataset.t = t; b.onclick = () => responder(t === f[2], b); $('opcoes').append(b); });
    if ($('som').checked) falar(f[1]);
  }
  function responder(ok, botao) {
    if (!jogo || jogo.ok !== null) return;
    const f = jogo.f, antes = M.estado(m()[f[0]]), r = M.responder(m()[f[0]], ok, M.agoraMin()); jogo.ok = ok; jogo.feitas++;
    m()[f[0]] = pend['m' + metodo][f[0]] = r; guardar();
    if (ok) jogo.certas++;
    else {
      jogo.erros.set(f[0], f); const v = (jogo.volta.get(f[0]) || 0) + 1; jogo.volta.set(f[0], v);
      if (v <= 2) jogo.fila.splice(Math.min(5, jogo.fila.length), 0, f);      // errou: a mesma frase volta umas 5 cartas depois
    }
    for (const b of $('opcoes').children) { b.disabled = true; if (b.dataset.t === f[2]) b.classList.add('certa'); else if (b === botao) b.classList.add('errada'); else b.hidden = true; }
    $('texto').disabled = true; $('escrever').querySelector('button').hidden = true; $('naosei').hidden = $('quase').hidden = true;
    const c = $('resposta'), e = M.estado(r); c.className = ok ? 'sei' : 'naosei'; c.replaceChildren(el('b', '', ok ? (e === 'sei' && antes !== 'sei' ? 'Certo! Essa você já sabe.' : 'Certo!') : 'Ainda não.'));
    const l = el('p'), en = el('strong', '', f[1]); en.lang = 'en'; l.append(en, ' ' + f[2]); c.append(l);
    if ((f[3] || []).length) c.append(el('small', '', 'Também pode ser: ' + f[3].slice(0, 2).join(' · ')));
    c.append(el('small', '', r[0] + (r[0] === 1 ? ' acerto' : ' acertos') + ' · ' + r[1] + (r[1] === 1 ? ' erro' : ' erros') + (ok ? ' · volta ' + quando(r[4]) : ' · volta daqui a pouco')));
    $('painel').hidden = false; $('ouvir').hidden = !voz; placar(); $('proxima').focus({preventScroll: true}); contarTempo();
    if (metodo === 2 && $('som').checked) falar(f[1]);
    if (jogo.feitas % 5 === 0) enviar();
  }
  function acabar() {
    const abriu = metodo === 1 && liberar(), n = jogo.feitas, erros = [...jogo.erros.values()]; enviar(); tela('fim'); placar();
    $('fim-t').textContent = abriu ? 'Você sabe todas! O método 2 está aberto.' : erros.length ? 'Rodada completa' : 'Rodada perfeita!';
    $('fim-p').textContent = 'Você acertou ' + jogo.certas + ' de ' + n + (n === 1 ? ' teste.' : ' testes.') + (jogo.livre ? ' Foi um treino antes da hora: os acertos contam, mas não adiantam a frase.' : '') + (erros.length ? ' Estas merecem atenção:' : '');
    $('fim-erros').replaceChildren(...erros.map(f => { const p = el('p'), b = el('strong', '', f[1]); p.append(b, el('span', '', f[2])); return p; })); jogo = null;
  }
  $('escrever').onsubmit = e => {
    e.preventDefault(); if (!jogo || jogo.ok !== null) return; const t = $('texto').value; if (!t.trim()) return;
    const r = M.corrigir(jogo.f, t);
    if (r === 'quase' && !jogo.tentou) { jogo.tentou = true; $('quase').hidden = false; $('texto').focus(); return; }
    responder(r === 'certo');
  };
  $('naosei').onclick = () => responder(false); $('proxima').onclick = () => jogo && jogo.ok !== null && mostrar(); $('ouvir').onclick = () => jogo && falar(jogo.f[1]);
  $('comecar').onclick = $('outra').onclick = comecar; $('chega').onclick = inicio; $('sair').onclick = () => { if (voz) speechSynthesis.cancel(); enviar(); inicio(); };
  document.addEventListener('keydown', e => { if (!jogo || metodo !== 1 || jogo.ok !== null || e.ctrlKey || e.altKey || e.metaKey) return; const b = /^[1-4]$/.test(e.key) && $('opcoes').children[e.key - 1]; if (b) b.click(); });
  for (const b of document.querySelectorAll('[data-metodo]')) b.onclick = () => {
    const n = Number(b.dataset.metodo); if (!frases.length) return;
    if (n === 2 && !P.d2) { const c = M.contar(frases, P.m1, M.agoraMin()); aviso('O método 2 abre quando as ' + fmt(frases.length) + ' frases estiverem em “Já sei” no método 1. Faltam ' + fmt(frases.length - c.sei) + '.'); return; }
    aviso(''); metodo = n; ls.set('balitu-ingles-metodo', String(n)); enviar(); inicio();
  };

  // ---------- Listas ----------
  const TIT = {falta: 'Falta testar', naosei: 'Não sei', talvez: 'Talvez eu saiba', sei: 'Já sei'}; let qual = '', ate = 50;
  function listar() {
    const q = M.normal($('busca').value), bate = f => !q || M.normal(f[1]).includes(q) || f[2].toLowerCase().includes($('busca').value.trim().toLowerCase());
    const l = frases.filter(f => M.estado(m()[f[0]]) === qual && bate(f)); $('lista-t').textContent = TIT[qual] + ' (' + fmt(l.length) + ')';
    $('itens').replaceChildren(...l.slice(0, ate).map(f => { const r = m()[f[0]], li = el('li'), d = el('div'), en = el('strong', '', f[1]); en.lang = 'en'; d.append(en, el('span', '', f[2])); if (r) d.append(el('small', '', r[0] + ' certas · ' + r[1] + ' erradas · ' + (M.venceu(r, M.agoraMin()) ? 'testar agora' : 'testar ' + quando(r[4])))); li.append(d); if (voz) { const b = el('button', '', '🔊'); b.type = 'button'; b.setAttribute('aria-label', 'Ouvir: ' + f[1]); b.onclick = () => falar(f[1]); li.append(b); } return li; }));
    if (!l.length) $('itens').append(el('li', '', 'Nenhuma frase aqui.')); $('mais').hidden = l.length <= ate;
  }
  for (const b of document.querySelectorAll('[data-lista]')) b.onclick = () => { if (!frases.length) return; if (jogo) enviar(); jogo = null; qual = b.dataset.lista; ate = 50; $('busca').value = ''; tela('lista'); listar(); };
  $('busca').oninput = () => { ate = 50; listar(); }; $('mais').onclick = () => { ate += 100; listar(); }; $('lista-x').onclick = inicio;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); enviar(true); } }); addEventListener('online', () => enviar());
  carregar().catch(() => { $('comecar').textContent = 'Tentar de novo'; $('comecar').disabled = false; $('comecar').onclick = () => location.reload(); aviso('Não consegui carregar as frases. Verifique a conexão e tente de novo.'); });
})();
