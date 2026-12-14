// Status > Gráficos: o bonequinho constrói um castelo com os tijolos já prontos.
// Castelo 1: refino dos audiolivros. Castelo 2: envio dos filmes, animes e séries para o Drive da Ulbra.
(() => {
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const CORES = ['#1565c0', '#1a7f4b', '#b25e09', '#7b3fbf', '#c5221f', '#00838f', '#6d4c41', '#ad1457'];
  const fmt = n => Number(n || 0).toLocaleString('pt-BR');
  const gb = b => (Number(b || 0) / 1073741824).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + ' GB';
  const dur = m => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h ${String(r).padStart(2, '0')} min` : `${r} min`; };
  const hora = ms => new Date(ms).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});

  // Planta do castelo (coluna c, linha r a partir do chão), construída de baixo para cima. Tijolos grandes.
  const COLS = 12, ROWS = 9;
  const PLANTA = (() => {
    const on = (c, r) => ((c <= 2 || c >= 9) && r <= 6) || ((c <= 2 || c >= 9) && r === 7 && [0, 2, 9, 11].includes(c)) ||
      (c >= 3 && c <= 8 && r <= 3 && !((c === 5 || c === 6) && r <= 1)) || (r === 4 && (c === 3 || c === 8)) ||
      (c >= 4 && c <= 7 && r >= 4 && r <= 7) || (r === 8 && (c === 4 || c === 7));
    const out = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (on(c, r)) out.push({c, r}); return out;
  })();
  const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (parent) parent.appendChild(n); return n; };

  // partes: [{nome, total, pronto, legenda, cor?}] na ordem de construção. Devolve a função que para a animação.
  // Ao abrir, o bonequinho empilha depressa os tijolos já prontos; depois trabalha no próximo, que fica no lugar.
  function castelo(box, partes, opts = {}) {
    box.replaceChildren();
    const soma = partes.reduce((s, p) => s + p.total, 0);
    if (!soma) { box.innerHTML = '<p class="vazio">Ainda sem dados.</p>'; return () => {}; }
    const N = PLANTA.length, dono = [];
    let usados = 0;
    partes.forEach((p, i) => {
      const n = i === partes.length - 1 ? N - usados : Math.round(p.total / soma * N);
      const prontos = p.total ? Math.min(n, Math.floor(n * p.pronto / p.total + 1e-9)) : 0;
      for (let k = 0; k < n; k++) dono.push({i, p, pronto: k < prontos});
      usados += n;
    });
    const corDe = d => CORES[(d.p.cor ?? d.i) % CORES.length];
    const W = Math.max(300, box.clientWidth || 640);
    const pileW = Math.min(120, W * 0.22), s = Math.max(14, Math.min(40, (W - pileW - 16) / COLS));
    // Castelo centralizado na largura disponível (a pilha de tijolos fica à esquerda); pouco espaço vazio em cima.
    const cx0 = Math.max(pileW + 8, (W - COLS * s) / 2), chao = (ROWS + 2) * s + 10, H = chao + 22;
    const svg = el('svg', {viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': 'Castelo em construção'}, box);
    el('rect', {x: 0, y: chao, width: W, height: H - chao, fill: '#1a7f4b', opacity: 0.15}, svg);
    el('line', {x1: 0, x2: W, y1: chao, y2: chao, stroke: '#aab6dc'}, svg);
    const pos = k => ({x: cx0 + PLANTA[k].c * s, y: chao - (PLANTA[k].r + 1) * s});
    const tip = document.createElement('div'); tip.className = 'gf-tip'; tip.hidden = true; box.appendChild(tip);
    const tijolos = PLANTA.map((cell, k) => {
      const d = dono[k], p = pos(k);
      const r = el('rect', {x: p.x + 1.5, y: p.y + 1.5, width: s - 3, height: s - 3, rx: Math.max(2, s / 7), fill: 'none', stroke: '#aab6dc', 'stroke-dasharray': '3 3', class: 'gf-tijolo'}, svg);
      r.addEventListener('pointermove', ev => {
        const b = box.getBoundingClientRect();
        tip.hidden = false; tip.replaceChildren();
        const t = document.createElement('b'); t.textContent = d.p.nome; tip.appendChild(t);
        const l = document.createElement('div'); l.textContent = (d.pronto ? 'Tijolo pronto · ' : 'Falta construir · ') + d.p.legenda; tip.appendChild(l);
        tip.style.left = Math.max(0, Math.min(ev.clientX - b.left + 12, b.width - tip.offsetWidth)) + 'px';
        tip.style.top = (ev.clientY - b.top + 14) + 'px';
      });
      r.addEventListener('pointerleave', () => { tip.hidden = true; });
      return r;
    });
    const assentar = (k, obra) => { const r = tijolos[k]; r.setAttribute('fill', corDe(dono[k])); r.setAttribute('stroke', obra ? corDe(dono[k]) : 'none'); r.setAttribute('stroke-dasharray', ''); r.style.opacity = obra ? 0.45 : 1; };
    const prontos = dono.filter(d => d.pronto).length, proximo = dono.findIndex(d => !d.pronto);
    const corProx = proximo >= 0 ? corDe(dono[proximo]) : '#1a7f4b';
    for (let k = 0; k < 6; k++) { const row = k < 3 ? 0 : k < 5 ? 1 : 2, col = k < 3 ? k : k < 5 ? k - 2.5 : 1;
      el('rect', {x: 8 + col * s * 0.75, y: chao - (row + 1) * s * 0.6, width: s * 0.7, height: s * 0.55, rx: 2, fill: corProx, opacity: 0.85}, svg); }
    const bandeira = () => { const x = cx0 + 6 * s, y = chao - ROWS * s;
      el('line', {x1: x, x2: x, y1: y, y2: y - 2 * s, stroke: '#101828', 'stroke-width': 2}, svg);
      el('path', {d: `M${x},${y - 2 * s} l${1.2 * s},${0.4 * s} l${-1.2 * s},${0.4 * s} z`, fill: '#c5221f'}, svg); };
    // Dois bonequinhos: o de chapéu trabalha na RTX 5080 (PC do irmão); o de capacete amarelo, na RTX 3070 (este PC).
    const u = Math.max(0.8, s / 22), guy = el('g', {}, svg), tinta = '#101828';
    el('circle', {cx: 0, cy: -30 * u, r: 6 * u, fill: tinta}, guy);
    if (opts.chapeu) {
      el('path', {d: `M${-13 * u},${-34 * u} Q0,${-31.5 * u} ${13 * u},${-34 * u} Q${11 * u},${-36.5 * u} 0,${-36.5 * u} Q${-11 * u},${-36.5 * u} ${-13 * u},${-34 * u} z`, fill: '#5d3a1a'}, guy);
      el('path', {d: `M${-7.5 * u},${-35.5 * u} L${-5.5 * u},${-43.5 * u} Q0,${-41.8 * u} ${5.5 * u},${-43.5 * u} L${7.5 * u},${-35.5 * u} z`, fill: '#6d4522'}, guy);
      el('rect', {x: -7.1 * u, y: -37.2 * u, width: 14.2 * u, height: 2.2 * u, rx: 0.8 * u, fill: '#e11d48'}, guy);
    } else {
      el('path', {d: `M${-7 * u},${-32 * u} a${7 * u},${7 * u} 0 0 1 ${14 * u},0 z`, fill: '#f2b400'}, guy);
    }
    el('line', {x1: 0, y1: -24 * u, x2: 0, y2: -10 * u, stroke: tinta, 'stroke-width': 3 * u, 'stroke-linecap': 'round'}, guy);
    const pernaA = el('line', {stroke: tinta, 'stroke-width': 3 * u, 'stroke-linecap': 'round'}, guy);
    const pernaB = el('line', {stroke: tinta, 'stroke-width': 3 * u, 'stroke-linecap': 'round'}, guy);
    const bracos = el('path', {fill: 'none', stroke: tinta, 'stroke-width': 3 * u, 'stroke-linecap': 'round'}, guy);
    const carga = el('rect', {width: s * 0.7, height: s * 0.55, rx: 2, fill: corProx}, svg);
    const voo = el('rect', {width: s - 3, height: s - 3, rx: Math.max(2, s / 7), fill: corProx}, svg);
    voo.style.display = 'none';
    const pileX = 8 + 1.2 * s;
    const pose = (x, passo, segurando, bracosCima) => {
      guy.setAttribute('transform', `translate(${x},${chao})`);
      const a = Math.sin(passo) * 6 * u;
      pernaA.setAttribute('x1', 0); pernaA.setAttribute('y1', -10 * u); pernaA.setAttribute('x2', a); pernaA.setAttribute('y2', 0);
      pernaB.setAttribute('x1', 0); pernaB.setAttribute('y1', -10 * u); pernaB.setAttribute('x2', -a); pernaB.setAttribute('y2', 0);
      bracos.setAttribute('d', bracosCima ? `M${-9 * u},${-34 * u} L0,${-20 * u} L${9 * u},${-34 * u}` : `M${-8 * u},${-18 * u} L0,${-21 * u} L${8 * u},${-18 * u}`);
      carga.style.display = segurando ? '' : 'none'; carga.setAttribute('x', x - s * 0.35); carga.setAttribute('y', chao - 44 * u - s * 0.55);
    };
    const voar = (k, frac, deX) => { const a = pos(k), sx = deX - s / 2, sy = chao - 44 * u - s * 0.6;
      voo.style.display = ''; voo.setAttribute('fill', corDe(dono[k]));
      voo.setAttribute('x', sx + (a.x + 1.5 - sx) * frac); voo.setAttribute('y', sy + (a.y + 1.5 - sy) * frac - Math.sin(Math.PI * frac) * 2 * s); };
    for (let k = 0; k < prontos; k++) assentar(k, false);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || proximo < 0) {
      if (proximo >= 0) assentar(proximo, true); else bandeira();
      pose(pileX + s, 0, false, false); return () => {};
    }
    const alvo = proximo >= 0 ? pos(proximo) : null;
    const standX = alvo ? Math.max(cx0, Math.min(alvo.x + s / 2, cx0 + COLS * s)) : cx0 + 6 * s;
    const andar = Math.max(1400, Math.abs(standX - pileX) * 8), subir = 700, ciclo = andar * 2 + subir + 400;
    let raf = 0, tObra = performance.now(), obraPosta = false;
    const quadro = agora => {
      if (!box.isConnected) return;
        const t = (agora - tObra) % ciclo;
        if (t < andar) { pose(pileX + (standX - pileX) * t / andar, t / 90, true, false); voo.style.display = 'none'; }
        else if (t < andar + subir) { pose(standX, 0, false, true); voar(proximo, (t - andar) / subir, standX); }
        else { if (!obraPosta) { assentar(proximo, true); obraPosta = true; } voo.style.display = 'none';
          if (t < andar * 2 + subir) pose(standX + (pileX - standX) * (t - andar - subir) / andar, t / 90, false, false); else pose(pileX, 0, false, false); }
      raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(raf);
  }

  window.balituDesenharCastelo = castelo;

  function legenda(box, partes) {
    box.replaceChildren();
    partes.forEach((p, i) => { const s = document.createElement('span'), b = document.createElement('i'); b.style.background = CORES[(p.cor ?? i) % CORES.length]; s.append(b, p.nome); box.appendChild(s); });
    const s = document.createElement('span'), b = document.createElement('i'); b.className = 'falta'; s.append(b, 'Falta construir'); box.appendChild(s);
  }
  function tabela(box, cab, linhas) {
    const t = document.createElement('table'); t.className = 'tabela';
    const h = t.createTHead().insertRow(); cab.forEach((c, i) => { const th = document.createElement('th'); th.textContent = c; if (i) th.className = 'direita'; h.appendChild(th); });
    const b = t.createTBody(); for (const l of linhas) { const tr = b.insertRow(); l.forEach((c, i) => { const td = tr.insertCell(); td.textContent = c; if (i) td.className = 'direita'; }); }
    box.replaceChildren(t);
  }

  // Só aparece trabalho pesado acontecendo agora (audiolivro sendo criado, rostos nos vídeos…): quem não dá sinal há
  // 20 minutos some, mesmo que tenha ficado marcado como "em andamento". Vale também para a cópia da nuvem com o PC desligado.
  const SINAL = 20 * 60000, vivo = ms => Number(ms) > 0 && Date.now() - Number(ms) < SINAL;

  let parar1 = () => {}, parar2 = () => {}, parar3 = () => {}, pararT = [], chaveT = '', ultimo = null, chave1 = '', chave2 = '', chave3 = '';
  function desenhar() {
    if (!ultimo) return;
    const {refino, ulbra, videosIA, tarefas} = ultimo;
    // Tarefas: só as que estão sendo feitas agora, cada uma com o castelo e o bonequinho. Fila e concluídas não aparecem.
    const tb = $('gf-tarefas-bloco');
    const ativas = (tarefas || []).filter(t => t.estado === 'andamento' && vivo(t.atualizadoEm));
    if (tb && ativas.length) {
      tb.hidden = false;
      $('gf-tarefas-selo').textContent = `${ativas.length} em andamento`;
      $('gf-tarefas-selo').className = 'gf-selo ativo';
      const box = $('gf-tarefas-ativas');
      // Qual placa está fazendo a tarefa agora: vale primeiro o andamento ("detalhe"), depois o nome. O código da tarefa
      // não conta, porque várias nasceram com "5080" no código e acabaram rodando na 3070.
      const placaDe = txt => /5080|irm[aã]o|david|remot/i.test(txt) ? '5080' : /3070|local|este pc/i.test(txt) ? '3070' : '';
      const temChapeu = t => (placaDe(String(t.detalhe || '')) || placaDe(String(t.nome || '')) || (t.chapeu ? '5080' : '3070')) === '5080';
      const chave = JSON.stringify(ativas.map(t => [t.id, t.detalhe, temChapeu(t), Math.floor(70 * (Number(t.feito) || 0) / Math.max(1, Number(t.total) || 1))])) + box.clientWidth;
      if (chave !== chaveT) {
        chaveT = chave; pararT.forEach(f => f()); pararT = []; box.replaceChildren();
        for (const t of ativas) {
          const total = Math.max(1, Number(t.total) || 1), feito = Math.min(total, Number(t.feito) || 0), pct = Math.floor(100 * feito / total);
          const card = document.createElement('div'); card.className = 'gf-tarefa';
          const cab = document.createElement('div'); cab.className = 'gf-tarefa-cab';
          const nome = document.createElement('b'); nome.textContent = t.nome; const p = document.createElement('span'); p.textContent = pct + '%';
          cab.append(nome, p);
          const barra = document.createElement('div'); barra.className = 'gf-barra'; const fill = document.createElement('i'); fill.style.width = pct + '%'; barra.appendChild(fill);
          const cast = document.createElement('div'); cast.className = 'gf-castelo';
          const det = document.createElement('small'); det.textContent = t.detalhe || '';
          card.append(cab, barra, cast, det); box.appendChild(card);
          pararT.push(castelo(cast, [{nome: t.nome, total, pronto: feito, legenda: t.detalhe || `${pct}%`}], {chapeu: temChapeu(t)}));
        }
      }
    } else if (tb) { tb.hidden = true; pararT.forEach(f => f()); pararT = []; chaveT = ''; $('gf-tarefas-ativas').replaceChildren(); }
    // Treinamento da IA nos vídeos: aparece só enquanto os vídeos estão sendo analisados.
    const vb = $('gf-videos-bloco');
    if (vb) {
      const v = videosIA && videosIA.trabalhando && vivo(ultimo.geradoEm) ? videosIA : null;
      const fimV = Boolean(v && (v.concluido || (v.total > 0 && v.feitos >= v.total)));
      vb.hidden = !(v && v.ativo) || fimV;
      if (vb.hidden) { parar3(); chave3 = ''; $('gf-videos').replaceChildren(); }
      if (v && v.ativo && !fimV) {
        const fim = false;
        $('gf-videos-fim').hidden = !fim; $('gf-videos').hidden = fim;
        $('gf-videos-resumo').textContent = fim ? '' : `${v.total ? Math.round(100 * v.feitos / v.total) : 0}% · ${fmt(v.feitos)} de ${fmt(v.total)} vídeos analisados`;
        $('gf-videos-resumo').hidden = fim;
        if (fim) { parar3(); chave3 = 'fim'; $('gf-videos').replaceChildren(); }
        else {
          const partes = [{nome: 'Vídeos', total: Math.max(1, v.total), pronto: v.feitos, legenda: `${fmt(v.feitos)} de ${fmt(v.total)} vídeos analisados`}];
          const k3 = JSON.stringify([v.total, v.feitos]) + $('gf-videos').clientWidth;
          if (k3 !== chave3) { chave3 = k3; parar3(); parar3 = castelo($('gf-videos'), partes); }
        }
      }
    }
    // Refino dos audiolivros
    const rb = $('gf-refino-bloco');
    const refinando = Boolean(refino && refino.livros && vivo(refino.atualizado) && refino.livros.some(b => !b.pronto && b.etapa !== 'fila'));
    if (!refinando) {
      parar1(); chave1 = ''; if (rb) rb.hidden = true; if ($('gf-refino')) $('gf-refino').replaceChildren();
    } else if (refino && refino.livros && $('gf-refino')) {
      if (rb) rb.hidden = false;
      const L = refino.livros, partes = L.map(b => ({nome: b.titulo, total: b.suspeitas, pronto: b.conferidas,
        legenda: `${fmt(b.conferidas)} de ${fmt(b.suspeitas)} falas conferidas`}));
      const susp = L.reduce((s, b) => s + b.suspeitas, 0), conf = L.reduce((s, b) => s + b.conferidas, 0), pct = susp ? Math.round(100 * conf / susp) : 0;
      const prontos = L.filter(b => b.pronto).length, agora = L.find(b => !b.pronto && b.etapa !== 'fila'), tudo = prontos === L.length;
      const ativo = !!agora && refino.atualizado && Date.now() - refino.atualizado < 20 * 60000;
      $('gf-refino-pct').textContent = pct + '%';
      $('gf-refino-barra').style.width = pct + '%';
      $('gf-refino-livros').textContent = `${prontos} de ${L.length}`;
      const selo = $('gf-refino-selo');
      selo.textContent = tudo ? 'Concluído' : ativo ? 'Em andamento' : 'Parado';
      selo.className = 'gf-selo' + (tudo ? ' pronto' : ativo ? ' ativo' : '');
      if (refino.minutosRestantes && !tudo) {
        $('gf-refino-fim').textContent = (refino.minutosRestantes > 18 * 60 ? new Date(Date.now() + refino.minutosRestantes * 60000).toLocaleDateString('pt-BR', {weekday: 'short'}) + ' ' : '') + hora(Date.now() + refino.minutosRestantes * 60000);
        $('gf-refino-falta').textContent = `faltam cerca de ${dur(refino.minutosRestantes)}`;
      } else { $('gf-refino-fim').textContent = tudo ? 'Pronto 🏰' : '–'; $('gf-refino-falta').textContent = ''; }
      const ag = $('gf-refino-agora'); ag.hidden = false; ag.className = 'gf-agora' + (ativo ? '' : ' parado');
      ag.textContent = tudo ? 'Todos os livros refinados.' : agora
        ? `Agora: ${agora.titulo} · ${agora.etapa === 'escutando' ? `escutando as falas (${fmt(agora.escutadas)} de ${fmt(agora.rodada || agora.suspeitas)})` : 'gerando de novo as falas com problema'}`
        : 'Refino parado no momento.';
      const k1 = JSON.stringify(partes.map(p => [p.total, p.pronto])) + $('gf-refino').clientWidth;
      if (k1 !== chave1) { chave1 = k1; parar1(); parar1 = castelo($('gf-refino'), partes); }
      const lista = $('gf-refino-lista'); lista.replaceChildren();
      L.forEach((b, i) => {
        if (b.pronto) return;                                   // livro pronto não aparece mais na lista
        const p = b.suspeitas ? Math.min(100, 100 * b.conferidas / b.suspeitas) : (b.pronto ? 100 : 0);
        const item = document.createElement('div'); item.className = 'gf-livro';
        const cor = document.createElement('i'); cor.className = 'cor'; cor.style.background = CORES[i % CORES.length];
        const nome = document.createElement('span'); nome.className = 'nome'; nome.textContent = b.titulo;
        const chip = document.createElement('span'); const st = b.pronto ? 'pronto' : b.etapa === 'fila' ? 'fila' : 'ativo';
        chip.className = 'gf-selo' + (st === 'fila' ? '' : ' ' + st);
        chip.textContent = b.pronto ? 'Pronto' : b.etapa === 'fila' ? 'Na fila' : b.etapa === 'escutando' ? 'Escutando' : 'Gerando de novo';
        const barra = document.createElement('div'); barra.className = 'gf-barra'; const fill = document.createElement('i'); fill.style.width = p.toFixed(1) + '%'; fill.style.background = CORES[i % CORES.length]; barra.appendChild(fill);
        const det = document.createElement('small');
        const pb = document.createElement('b'); pb.textContent = p.toLocaleString('pt-BR', {maximumFractionDigits: 1}) + '%';
        det.append(pb, ` · ${fmt(b.conferidas)} de ${fmt(b.suspeitas)} falas conferidas` + (b.refeitas || b.cortadas ? ` · ${fmt(b.refeitas)} geradas de novo · ${fmt(b.cortadas)} cortadas` : ''));
        item.append(cor, nome, chip, barra, det); lista.appendChild(item);
      });
    }
    // Envio para a Ulbra
    if (ulbra && ulbra.fases && $('gf-ulbra')) {
      const titulos = ulbra.fases.flatMap(f => f.titulos.length ? f.titulos.map(t => ({...t, fase: f.nome})) : []);
      const partes = (titulos.length ? titulos : ulbra.fases.map(f => ({titulo: f.nome, bytes: f.bytes, enviadosBytes: f.enviadosBytes, arquivos: f.arquivos, enviados: f.enviados, fase: f.nome})))
        .filter(t => t.bytes).map(t => ({cor: ulbra.fases.findIndex(f => f.nome === t.fase), nome: t.titulo, total: t.bytes, pronto: t.enviadosBytes, legenda: `${gb(t.enviadosBytes)} de ${gb(t.bytes)} · ${fmt(t.enviados)} de ${fmt(t.arquivos)} arquivos (${t.fase})`}));
      const tot = ulbra.fases.reduce((s, f) => s + f.bytes, 0), env = ulbra.fases.reduce((s, f) => s + f.enviadosBytes, 0);
      $('gf-ulbra-resumo').textContent = tot ? `${Math.round(100 * env / tot)}% do castelo pronto · ${gb(env)} de ${gb(tot)} enviados · hoje: ${gb(ulbra.enviadoHoje)}` : 'Calculando o tamanho da biblioteca…';
      $('gf-ulbra-agora').textContent = ulbra.agora ? `Agora: ${ulbra.agora}.` : '';
      const k2 = JSON.stringify(partes.map(p => [p.total, p.pronto])) + $('gf-ulbra').clientWidth;
      if (k2 !== chave2) { chave2 = k2; parar2(); parar2 = castelo($('gf-ulbra'), partes); }
      legenda($('gf-ulbra-legenda'), ulbra.fases.map((f, i) => ({nome: f.nome, cor: i})));
      tabela($('gf-ulbra-tabela'), ['Parte', 'Arquivos', 'Enviados', 'Tamanho', 'Enviado'],
        ulbra.fases.map(f => [f.nome, fmt(f.arquivos), fmt(f.enviados), gb(f.bytes), gb(f.enviadosBytes)]));
    }
  }
  function vazio() {
    const area = $('graficos'); if (!area) return;
    let p = $('gf-vazio');
    if (!p) { p = document.createElement('p'); p.id = 'gf-vazio'; p.className = 'vazio'; p.textContent = 'Nenhum projeto em andamento agora.'; area.appendChild(p); }
    p.hidden = [...area.querySelectorAll('article.bloco')].some(a => !a.hidden);
  }
  window.balituGraficosRedesenhar = () => { chaveT = chave1 = chave2 = chave3 = ''; desenhar(); vazio(); };
  async function carregar() {
    try { const r = await fetch('/api/status?graficos=1', {cache: 'no-store'}); if (r.ok) ultimo = await r.json(); } catch {}
    if (ultimo) { desenhar(); vazio(); }   // mesmo sem resposta nova, o que ficou sem sinal sai da tela
  }
  if (!$('graficos')) return;
  carregar(); setInterval(carregar, 30000);
  let w = 0; addEventListener('resize', () => { const n = ($('gf-refino') || {}).clientWidth || 0; if (Math.abs(n - w) > 20) { w = n; desenhar(); } });
})();
