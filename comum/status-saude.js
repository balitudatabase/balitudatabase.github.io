// Saúde do site (2026-12-14): de onde vêm as páginas, versão do motor em cada aparelho, catálogos, cópia da nuvem
// e problemas dos jogos mandados pelos aparelhos. Só o administrador vê (o PC responde 403 para os outros).
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => { const e = document.createElement('span'); e.textContent = String(v ?? ''); return e.innerHTML; };
  const haQuanto = t => { if (!t) return 'nunca'; const s = Math.max(0, (Date.now() - t) / 1000);
    return s < 90 ? 'agora' : s < 5400 ? 'há ' + Math.round(s / 60) + ' min' : s < 172800 ? 'há ' + Math.round(s / 3600) + ' h' : 'há ' + Math.round(s / 86400) + ' dias'; };
  const bola = c => '<span class="estado ' + c + '"></span>';
  const linha = (cor, nome, valor, detalhe) => '<div class="linha"><div class="linha-topo"><span class="nome">' + bola(cor) + nome + '</span><span class="num">' + valor + '</span></div>' + (detalhe ? '<div class="detalhe">' + detalhe + '</div>' : '') + '</div>';
  const MOTIVOS = { 'nao-chegou-na-regra-do-pc': 'a página não pôde vir do PC', 'pc-fora': 'PC fora do ar', 'sem-sessao': 'sem login no PC', 'lento': 'PC demorou', 'sem-resposta': 'PC não respondeu a tempo' };
  const TIPOS = { erro: 'Erro do emulador', 'nao-comecou': 'Não começou', parado: 'Começou parado', teste: 'Teste' };
  async function carregar() {
    const caixa = $('saude-site'); if (!caixa) return;
    let d; try { const r = await fetch('/api/saude', { cache: 'no-store' }); if (r.status === 403) { $('saude-site-panel').hidden = true; return; } d = await r.json(); } catch { return; }
    $('saude-site-panel').hidden = false;
    const p = d.paginas || {}, total = (p.doPc || 0) + (p.copiaVelha || 0), parte = total ? Math.round(100 * (p.doPc || 0) / total) : 100;
    const motivos = Object.entries(p.motivos || {}).sort((a, b) => b[1] - a[1]).map(([m, n]) => esc(MOTIVOS[m] || m) + ' ' + n).join(' · ');
    let h = linha(parte >= 90 ? 'ok' : parte >= 60 ? 'atencao' : 'falha', 'Páginas vindas do PC (24 h)', parte + '%', (p.doPc || 0) + ' do PC, ' + (p.copiaVelha || 0) + ' da cópia guardada' + (motivos ? ' — ' + motivos : ''));
    const c = d.copia || {}, parada = Date.now() - (c.mexeuEm || 0) > 3 * 3600e3;
    h += linha(c.rodando ? 'atencao' : parada ? 'falha' : 'ok', 'Cópia da nuvem (plano B)', c.rodando ? 'copiando' : 'pronta', c.rodando ? esc(c.ultima) : 'Última volta completa ' + haQuanto(c.mexeuEm) + (parada ? ' — parada há muito tempo' : ''));
    const k = d.catalogos || {};
    h += linha(k.jogosAt ? 'ok' : 'atencao', 'Catálogo de jogos na nuvem', haQuanto(k.jogosAt), 'Atualizado em ' + (k.jogosAt ? new Date(k.jogosAt).toLocaleString('pt-BR') : '—'));
    h += linha(k.filmesAt ? 'ok' : 'atencao', 'Catálogo da BalituFlix na nuvem', haQuanto(k.filmesAt), 'Atualizado em ' + (k.filmesAt ? new Date(k.filmesAt).toLocaleString('pt-BR') : '—'));
    const contas = d.contas || [], velhos = contas.filter(x => x.como === 'nuvem' && x.sw && x.sw !== d.swAtual);
    h += linha(velhos.length ? 'atencao' : 'ok', 'Motor do site nos aparelhos', velhos.length ? velhos.length + ' desatualizado' + (velhos.length > 1 ? 's' : '') : 'todos em dia',
      'Versão atual ' + esc(d.swAtual) + '<table class="tabela" style="margin-top:6px"><tbody>' + contas.map(x => '<tr><td>' + bola(x.como !== 'nuvem' || x.sw === d.swAtual ? 'ok' : 'atencao') + esc(x.conta) + '</td><td>' + (x.como === 'nuvem' ? 'nuvem · ' + esc(x.sw) : esc(x.como)) + '</td><td class="direita">' + haQuanto(x.visto) + '</td></tr>').join('') + '</tbody></table>');
    const erros = d.erros || [], dia = erros.filter(e => Date.now() - Date.parse(String(e.quando).replace(' ', 'T')) < 864e5 && e.tipo !== 'teste');
    h += linha(dia.length ? 'falha' : 'ok', 'Problemas nos jogos (24 h)', dia.length ? String(dia.length) : 'nenhum',
      erros.length ? '<table class="tabela" style="margin-top:6px"><tbody>' + erros.slice(0, 12).map(e => '<tr><td>' + esc(String(e.quando).slice(5, 16)) + '<br><span class="pastas">' + esc(e.conta) + '</span></td><td><b>' + esc(e.jogo) + '</b> <span class="pastas">(' + esc(e.core) + ')</span><br>' + esc(TIPOS[e.tipo] || e.tipo) + ': ' + esc(e.detalhe) + '</td></tr>').join('') + '</tbody></table>' : 'Os aparelhos avisam sozinhos quando um jogo dá erro, não começa ou começa parado.');
    caixa.innerHTML = h;
    $('saude-site-note').textContent = 'Conferido ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  carregar(); setInterval(carregar, 60000);
})();
