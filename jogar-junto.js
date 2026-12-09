// Jogar junto (Balitu Database, site da nuvem).
// - Em todas as páginas: fica conectado ao "saguão" (Cloudflare, porteiro) para aparecer como online
//   e receber convites ("Fulano chamou você para jogar …").
// - Na página de Jogos: mostra quem está online e o botão "Chamar para jogar".
// Quem chama abre o jogo e uma sala de jogo em rede do emulador; quem aceita entra na mesma sala
// como jogador 2. O servidor da partida também é o porteiro, então funciona com o PC desligado.
(function () {
  'use strict';
  if (window.__jogarJunto) return; window.__jogarJunto = true;
  var HTTP = 'https://balitu-porteiro.alaorfrangullysjunior.workers.dev';
  var WS = HTTP.replace(/^https/, 'wss');
  var CHAVE_ENTRAR = 'balitu-rede-entrar';
  var ws = null, eu = '', meuNome = '', pessoas = [], tentativas = 0, pingT = 0, painelAberto = false, emPartida = null;
  var naPaginaDeJogos = /\/jogos\.html$/.test(location.pathname);

  // ---------- Login do site ----------
  function token() {
    return fetch('/api/nuvem/meu-token', {cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.token ? j.token : null; }).catch(function () { return null; });
  }
  function dadosDoToken(t) {
    try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return {}; }
  }

  // ---------- Saguão ----------
  function conectar() {
    token().then(function (t) {
      if (!t) { setTimeout(conectar, 60000); return; }
      var d = dadosDoToken(t); eu = String(d.email || '').toLowerCase(); meuNome = primeiroNome(d.name || eu.split('@')[0]);
      try { ws = new WebSocket(WS + '/saguao?t=' + encodeURIComponent(t)); } catch (e) { setTimeout(conectar, 30000); return; }
      ws.onopen = function () { tentativas = 0; contarOnde(); clearInterval(pingT); pingT = setInterval(function () { mandar('ping'); }, 30000); };
      ws.onmessage = function (e) { if (e.data === 'pong') return; var m; try { m = JSON.parse(e.data); } catch (x) { return; } receber(m); };
      ws.onclose = function () { clearInterval(pingT); ws = null; setTimeout(conectar, Math.min(30000, 2000 * (++tentativas))); };
    });
  }
  function mandar(m) { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  function jogoDe(g) { return g ? {id: g.id, name: g.name, console: g.console || '', core: g.core || ''} : null; }
  function jogandoAgora() { try { return !document.getElementById('player').hidden && typeof currentGame !== 'undefined' ? currentGame : null; } catch (e) { return null; } }
  function contarOnde() { mandar({t: 'onde', pagina: location.pathname, jogo: jogoDe(emPartida ? emPartida.jogo : jogandoAgora())}); }
  setInterval(function () { contarOnde(); }, 60000);

  function receber(m) {
    if (m.t === 'online') { pessoas = (m.pessoas || []).filter(function (p) { return p.email !== eu; }); desenharOnline(); }
    else if (m.t === 'convite') mostrarConvite(m);
    else if (m.t === 'enviado') aviso('Convite enviado. Esperando a resposta…');
    else if (m.t === 'ausente') aviso('Essa pessoa saiu do site agora.');
    else if (m.t === 'resposta') aviso(m.aceito ? primeiroNome(m.de.nome) + ' aceitou e está entrando no jogo!' : primeiroNome(m.de.nome) + ' não pode jogar agora.');
    else if (m.t === 'cancelar') fecharConvite(m.id);
  }

  // ---------- Visual ----------
  function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0] || 'Alguém'; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function limpo(nome) { return String(nome || '').replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/, '').replace(/\s*[\[(][^\])]*[\])]/g, '').trim() || nome; }
  function onde(p) {
    if (p.jogo && p.jogo.name) return 'jogando ' + limpo(p.jogo.name);
    var mapa = {'/jogos.html': 'nos Jogos', '/balito-leitor/': 'no Reader', '/fotos.html': 'nas Fotos', '/balituflix/': 'no Flix', '/xadrez.html': 'no Xadrez', '/': 'no início'};
    return mapa[p.pagina] || 'no site';
  }
  var css = '' +
    '.jj-fab{position:fixed;right:14px;bottom:84px;z-index:2147483000;border:0;border-radius:999px;padding:10px 15px;background:#12172e;color:#c9f7de;font:700 14px system-ui,sans-serif;box-shadow:0 6px 22px #0008;border:1px solid #2ad1a155;cursor:pointer}' +
    '.jj-fab i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#2ad17a;margin-right:7px;box-shadow:0 0 8px #2ad17a}' +
    '.jj-painel{position:fixed;right:14px;bottom:134px;z-index:2147483000;width:min(340px,calc(100vw - 28px));max-height:60vh;overflow:auto;background:#0f1428f7;color:#eef1ff;border:1px solid #ffffff22;border-radius:18px;padding:14px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 12px 40px #000a}' +
    '.jj-painel h3{margin:0 0 4px;font-size:16px}.jj-painel .jj-sub{margin:0 0 10px;color:#aab3d6;font-size:12.5px}' +
    '.jj-p{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #ffffff12}.jj-p img,.jj-p .jj-av{width:38px;height:38px;border-radius:50%;object-fit:cover;background:#2a3157;display:grid;place-items:center;font-weight:700;flex:none}' +
    '.jj-p div{flex:1;min-width:0}.jj-p b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jj-p small{color:#9fb0e8}' +
    '.jj-p button,.jj-conv button{border:0;border-radius:999px;padding:8px 13px;font:700 13px system-ui,sans-serif;cursor:pointer;background:linear-gradient(135deg,#2ad17a,#1aa0c8);color:#06121a}' +
    '.jj-p button:disabled{opacity:.45;cursor:default}' +
    '.jj-conv{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483600;width:min(380px,calc(100vw - 24px));background:#101631fa;color:#fff;border:1px solid #2ad1a166;border-radius:18px;padding:16px;font:15px/1.45 system-ui,sans-serif;box-shadow:0 14px 50px #000c;display:flex;gap:12px;align-items:flex-start}' +
    '.jj-conv img{width:46px;height:46px;border-radius:50%;object-fit:cover;flex:none}.jj-conv p{margin:0 0 10px}.jj-conv .jj-acts{display:flex;gap:8px}.jj-conv .jj-nao{background:#ffffff1c;color:#fff}' +
    '.jj-aviso{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483600;background:#0b0f22f2;color:#9ff0d4;border:1px solid #2ad1a155;border-radius:99px;padding:9px 16px;font:600 13px system-ui,sans-serif;max-width:calc(100vw - 30px);text-align:center}' +
    '.jj-dois{margin-left:8px}';
  function pronto(f) { if (document.body) f(); else addEventListener('DOMContentLoaded', f); }
  pronto(function () { var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); });
  var avisoT = 0;
  function aviso(txt) {
    pronto(function () {
      var n = document.querySelector('.jj-aviso'); if (!n) { n = document.createElement('div'); n.className = 'jj-aviso'; document.body.appendChild(n); }
      n.textContent = txt; clearTimeout(avisoT); avisoT = setTimeout(function () { n.remove(); }, 6000);
    });
  }
  function avatar(p) { return p.foto ? '<img src="' + esc(p.foto) + '" alt="" referrerpolicy="no-referrer">' : '<span class="jj-av">' + esc(primeiroNome(p.nome)[0]) + '</span>'; }

  // Lista de quem está online (só na página de Jogos).
  function desenharOnline() {
    if (!naPaginaDeJogos) return;
    pronto(function () {
      var fab = document.querySelector('.jj-fab');
      if (!fab) { fab = document.createElement('button'); fab.type = 'button'; fab.className = 'jj-fab'; fab.onclick = function () { painelAberto = !painelAberto; desenharOnline(); }; document.body.appendChild(fab); }
      fab.innerHTML = '<i></i>Online agora · ' + pessoas.length;
      var painel = document.querySelector('.jj-painel');
      if (!painelAberto) { if (painel) painel.remove(); return; }
      if (!painel) { painel = document.createElement('div'); painel.className = 'jj-painel'; document.body.appendChild(painel); }
      var g = jogoEscolhido();
      painel.innerHTML = '<h3>Quem está online</h3><p class="jj-sub">' + (g ? 'Toque em <b>Chamar</b> para jogar <b>' + esc(limpo(g.name)) + '</b> a 2 (você é o jogador 1).' : 'Escolha um jogo na lista e toque em <b>Chamar</b> para jogar a 2.') + '</p>' +
        (pessoas.length ? pessoas.map(function (p) { return '<div class="jj-p">' + avatar(p) + '<div><b>' + esc(p.nome) + '</b><small>' + esc(onde(p)) + '</small></div><button type="button" data-chamar="' + esc(p.email) + '"' + (g ? '' : ' disabled') + '>Chamar</button></div>'; }).join('') : '<p class="jj-sub">Ninguém mais está com o site aberto agora.</p>');
      painel.querySelectorAll('[data-chamar]').forEach(function (b) { b.onclick = function () { var p = pessoas.filter(function (x) { return x.email === b.dataset.chamar; })[0]; if (p) chamar(p); }; });
    });
  }
  function jogoEscolhido() { try { return emPartida ? emPartida.jogo : (jogandoAgora() || (typeof selected !== 'undefined' ? selected : null)); } catch (e) { return null; } }
  // Botão "Jogar a 2" ao lado do "Jogar".
  if (naPaginaDeJogos) pronto(function () {
    var jogar = document.getElementById('play'); if (!jogar || document.querySelector('.jj-dois')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = jogar.className + ' jj-dois'; b.textContent = '👥 Jogar a 2';
    b.onclick = function () { painelAberto = true; desenharOnline(); };
    jogar.insertAdjacentElement('afterend', b);
  });

  // ---------- Convite recebido ----------
  var conviteAberto = null;
  function mostrarConvite(m) {
    pronto(function () {
      fecharConvite();
      var n = document.createElement('div'); n.className = 'jj-conv'; n.dataset.id = m.id;
      n.innerHTML = (m.de.foto ? '<img src="' + esc(m.de.foto) + '" alt="" referrerpolicy="no-referrer">' : '') +
        '<div><p><b>' + esc(primeiroNome(m.de.nome)) + '</b> chamou você para jogar <b>' + esc(limpo(m.jogo && m.jogo.name)) + '</b>' + (m.jogo && m.jogo.console ? ' (' + esc(m.jogo.console) + ')' : '') + '. Você será o jogador 2.</p>' +
        '<div class="jj-acts"><button type="button" class="jj-sim">🎮 Jogar</button><button type="button" class="jj-nao">Agora não</button></div></div>';
      document.body.appendChild(n); conviteAberto = n;
      try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {}
      n.querySelector('.jj-nao').onclick = function () { mandar({t: 'resposta', id: m.id, para: m.de.email, aceito: false}); fecharConvite(); };
      n.querySelector('.jj-sim').onclick = function () {
        mandar({t: 'resposta', id: m.id, para: m.de.email, aceito: true}); fecharConvite();
        var entrar = {jogo: m.jogo, sessao: m.sessao, nomeSala: m.nomeSala, de: m.de, at: Date.now()};
        if (naPaginaDeJogos && typeof play === 'function') entrarNaPartida(entrar);
        else { try { sessionStorage.setItem(CHAVE_ENTRAR, JSON.stringify(entrar)); } catch (e) {} location.href = '/jogos.html'; }
      };
      setTimeout(function () { if (conviteAberto === n) fecharConvite(); }, 120000);
    });
  }
  function fecharConvite(id) { if (conviteAberto && (!id || conviteAberto.dataset.id === id)) { conviteAberto.remove(); conviteAberto = null; } }

  // ---------- Partida em rede (EmulatorJS) ----------
  window.EJS_netplayServer = HTTP;
  function esperar(cond, ms) {
    return new Promise(function (ok, falha) { var fim = Date.now() + ms; (function olha() { var v; try { v = cond(); } catch (e) {} if (v) ok(v); else if (Date.now() > fim) falha(new Error('tempo')); else setTimeout(olha, 300); })(); });
  }
  // Prepara o jogo em rede do emulador sem mostrar o menu dele: nome do jogador e conexão só por WebSocket com o login do site.
  function prepararRede(emu, t) {
    if (!window.__jjIo && typeof window.io === 'function') {
      var io0 = window.io; window.__jjIo = true;
      window.io = function (u, o) { o = Object.assign({}, o || {}, {transports: ['websocket'], query: Object.assign({}, (o && o.query) || {}, {t: window.__jjToken || ''})}); return io0(u, o); };
    }
    window.__jjToken = t;
    emu.openNetplayMenu();
    emu.netplay.name = meuNome || 'Jogador';
    if (emu.netplay.updateList) emu.netplay.updateList.stop();
    if (emu.netplayMenu) emu.netplayMenu.style.display = 'none';
  }
  function jogoComoNaLista(j) { var g = (typeof games !== 'undefined' && games.get && games.get(j.id)) || null; return g || {id: j.id, name: j.name, console: j.console, core: j.core}; }

  // Quem chama: abre o jogo, cria a sala e manda o convite com o endereço da sala.
  function chamar(p) {
    var g = jogoEscolhido(); if (!g) { aviso('Escolha um jogo primeiro.'); return; }
    if (typeof play !== 'function') return;
    painelAberto = false; desenharOnline();
    aviso('Abrindo o jogo e chamando ' + primeiroNome(p.nome) + '…');
    var jaJogando = jogandoAgora();
    var abrir = jaJogando && jaJogando.id === g.id ? Promise.resolve() : (selected = g, play(false));
    Promise.resolve(abrir).then(function () {
      return esperar(function () { var e = window.EJS_emulator; return e && e.started && e.gameManager && typeof e.openNetplayMenu === 'function' && typeof window.io === 'function' ? e : null; }, 90000);
    }).then(function (emu) {
      return token().then(function (t) {
        if (!t) throw new Error('login');
        if (!emu.isNetplay) { prepararRede(emu, t); emu.netplay.openRoom('Balitu ' + (meuNome || '') + ' ' + Date.now().toString(36), 2, ''); }
        return esperar(function () { return emu.netplay && emu.netplay.extra && emu.netplay.extra.sessionid; }, 10000).then(function (sessao) {
          emPartida = {jogo: jogoDe(g), dono: true}; contarOnde();
          mandar({t: 'convidar', para: p.email, jogo: jogoDe(g), sessao: sessao, nomeSala: emu.netplay.extra.room_name});
        });
      });
    }).catch(function () { aviso('Não consegui abrir a sala de jogo. Tente de novo.'); });
  }

  // Quem aceita: abre o mesmo jogo (sem o save próprio) e entra na sala como jogador 2.
  function entrarNaPartida(e) {
    if (!e || !e.jogo || !e.sessao) return;
    var g = jogoComoNaLista(e.jogo);
    aviso('Entrando no jogo de ' + primeiroNome(e.de && e.de.nome) + '…');
    try { if (typeof games !== 'undefined' && games.set) games.set(g.id, g); } catch (x) {}
    selected = g;
    Promise.resolve(play(false)).then(function () {
      window.EJS_loadStateURL = '';          // o jogo vem do estado de quem chamou
      try { currentGame = null; } catch (x) {} // e não grava por cima do seu save desse jogo
      return esperar(function () { var em = window.EJS_emulator; return em && em.started && em.gameManager && typeof em.openNetplayMenu === 'function' && typeof window.io === 'function' ? em : null; }, 90000);
    }).then(function (emu) {
      return token().then(function (t) {
        if (!t) throw new Error('login');
        prepararRede(emu, t);
        emPartida = {jogo: jogoDe(g), dono: false}; contarOnde();
        emu.netplay.joinRoom(e.sessao, e.nomeSala || 'Balitu');
        setTimeout(function () { if (!emu.isNetplay) aviso('A sala já fechou. Peça para chamarem de novo.'); }, 15000);
      });
    }).catch(function () { aviso('Não consegui entrar no jogo. Peça para chamarem de novo.'); });
  }

  // Chegou na página de Jogos vindo de um convite aceito em outra página.
  if (naPaginaDeJogos) {
    var pend = null; try { pend = JSON.parse(sessionStorage.getItem(CHAVE_ENTRAR) || 'null'); sessionStorage.removeItem(CHAVE_ENTRAR); } catch (e) {}
    if (pend && Date.now() - pend.at < 120000) esperar(function () { return typeof play === 'function' && document.getElementById('game'); }, 20000).then(function () { entrarNaPartida(pend); }).catch(function () {});
  }

  conectar();
})();
