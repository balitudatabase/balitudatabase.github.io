// Jogar junto (Balitu Database: site da nuvem e site do PC).
// - Em todas as páginas: fica conectado ao "saguão" (Cloudflare, porteiro) para aparecer como online
//   e receber convites ("Fulano chamou você para jogar …").
// - Na página de Jogos: mostra quem está online e o botão "Chamar para jogar".
// A partida: quem chama roda o jogo (jogador 1) e manda a imagem e o som direto para o aparelho
// do amigo (WebRTC); os botões do amigo voltam pelo mesmo caminho e entram no emulador como o
// controle 2. Funciona com qualquer videogame e com o PC desligado (o saguão é o porteiro).
(function () {
  'use strict';
  if (window.__jogarJunto) return; window.__jogarJunto = true;
  var WS = 'wss://balitu-porteiro.alaorfrangullysjunior.workers.dev';
  var ICE = [{urls: 'stun:stun.cloudflare.com:3478'}, {urls: 'stun:stun.l.google.com:19302'}];
  var ws = null, eu = '', meuCid = '', meuNome = '', pessoas = [], tentativas = 0, pingT = 0, painelAberto = false;
  var convitePendente = null;   // convite que eu mandei: {id, para, jogo}
  var partida = null;           // {id, papel: 'p1'|'p2', outro: {email, cid, nome}, pc, dc, jogo, ...}
  var naPaginaDeJogos = /\/jogos(\.html)?$/.test(location.pathname);

  // ---------- Som do jogo (para mandar ao amigo) ----------
  // O emulador liga o som na saída do aparelho; aqui cada ligação também vai para uma "saída de transmissão".
  if (naPaginaDeJogos && window.AudioNode && !AudioNode.prototype.__jj) {
    var liga0 = AudioNode.prototype.connect;
    window.__jjSaidas = [];
    AudioNode.prototype.connect = function (destino) {
      var r = liga0.apply(this, arguments);
      try {
        if (window.AudioDestinationNode && destino instanceof AudioDestinationNode) {
          var ctx = destino.context;
          if (!ctx.__jjSaida) { ctx.__jjSaida = ctx.createMediaStreamDestination(); window.__jjSaidas.push(ctx.__jjSaida); }
          liga0.call(this, ctx.__jjSaida);
        }
      } catch (e) {}
      return r;
    };
    AudioNode.prototype.__jj = true;
  }

  // ---------- Login do site ----------
  function token() {
    return fetch('/api/nuvem/meu-token', {cache: 'no-store', credentials: 'same-origin'}).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.token ? j.token : null; }).catch(function () { return null; });
  }
  function dadosDoToken(t) {
    try { var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(p + '==='.slice((p.length + 3) % 4))))); } catch (e) { return {}; }
  }

  // ---------- Saguão ----------
  // Convidado por link (convidado.html): entra só com o código do link e o nome, sem conta no site.
  var CONV = window.__jjConvidado || null, convAnfitriao = null, convAbriu = false, convFalhas = 0;
  function convStatus(txt, tipo) { try { if (CONV && CONV.status) CONV.status(txt, tipo || ''); } catch (e) {} }
  function conectarConvidado() {
    convAbriu = false;
    try { ws = new WebSocket(WS + '/saguao?convite=' + encodeURIComponent(CONV.codigo) + '&nome=' + encodeURIComponent(CONV.nome)); } catch (e) { setTimeout(conectarConvidado, 10000); return; }
    ws.onopen = function () { convAbriu = true; convFalhas = 0; tentativas = 0; clearInterval(pingT); pingT = setInterval(function () { mandar('ping'); }, 30000); };
    ws.onmessage = function (e) { if (e.data === 'pong') return; var m; try { m = JSON.parse(e.data); } catch (x) { return; } receber(m); };
    ws.onclose = function () {
      clearInterval(pingT); ws = null;
      if (CONV.fim) return;
      if (!convAbriu && ++convFalhas >= 2) { convStatus('Não consegui entrar com este link. Ele vale 24 horas e aceita até 4 pessoas: peça um link novo para quem convidou você.', 'erro'); setTimeout(conectarConvidado, 60000); return; }
      if (!partida) convStatus('Reconectando…');
      setTimeout(conectarConvidado, Math.min(20000, 2000 * (++tentativas)));
    };
  }
  function conectar() {
    if (CONV) { conectarConvidado(); return; }
    token().then(function (t) {
      if (!t) { setTimeout(conectar, 60000); return; }
      var d = dadosDoToken(t); eu = String(d.email || '').toLowerCase(); meuNome = primeiroNome(d.name || eu.split('@')[0]);
      try { ws = new WebSocket(WS + '/saguao?t=' + encodeURIComponent(t)); } catch (e) { setTimeout(conectar, 30000); return; }
      ws.onopen = function () { tentativas = 0; contarOnde(); clearInterval(pingT); pingT = setInterval(function () { mandar('ping'); }, 30000); };
      ws.onmessage = function (e) { if (e.data === 'pong') return; var m; try { m = JSON.parse(e.data); } catch (x) { return; } receber(m); };
      ws.onclose = function () { clearInterval(pingT); ws = null; setTimeout(conectar, Math.min(30000, 2000 * (++tentativas))); };
    });
  }
  function mandar(m) { if (ws && ws.readyState === 1) { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); return true; } return false; }
  function jogoDe(g) { return g ? {id: g.id, name: g.name, console: g.console || '', core: g.core || ''} : null; }
  function jogandoAgora() { try { return !document.getElementById('player').hidden && typeof currentGame !== 'undefined' ? currentGame : null; } catch (e) { return null; } }
  function contarOnde() { mandar({t: 'onde', pagina: location.pathname, jogo: jogoDe(partida ? partida.jogo : jogandoAgora())}); }
  setInterval(contarOnde, 60000);

  function receber(m) {
    if (m.t === 'eu') {
      meuCid = m.cid;
      if (CONV && m.email) { eu = m.email; meuNome = primeiroNome(m.nome); convAnfitriao = m.anfitriao || null; convStatus('Pronto, ' + primeiroNome(m.nome) + '! Esperando ' + primeiroNome(convAnfitriao && convAnfitriao.nome) + ' começar' + (m.jogo && m.jogo.name ? ' o ' + limpo(m.jogo.name) : ' o jogo') + '…', 'ok'); }
    }
    else if (m.t === 'online') {
      pessoas = (m.pessoas || []).filter(function (p) { return p.email !== eu; }); desenharOnline();
      if (CONV && convAnfitriao && !partida) { var la = pessoas.some(function (p) { return p.email === convAnfitriao.email; }); convStatus(la ? primeiroNome(convAnfitriao.nome) + ' já sabe que você chegou. Esperando ' + (primeiroNome(convAnfitriao.nome)) + ' começar…' : primeiroNome(convAnfitriao.nome) + ' não está com o site aberto agora. Assim que entrar, recebe o aviso de que você está esperando.', la ? 'ok' : ''); }
    }
    else if (m.t === 'convite') { if (CONV) aceitarConvite(m); else mostrarConvite(m); }
    else if (m.t === 'convidado') chegouConvidado(m);
    else if (m.t === 'link') mostrarLink(m);
    else if (m.t === 'link-apagado') { if (CONV) { CONV.fim = true; convStatus('Este convite foi cancelado por quem enviou.', 'erro'); } }
    else if (m.t === 'enviado') { if (convitePendente && !convitePendente.id) convitePendente.id = m.id; aviso('Convite enviado. Esperando a resposta…'); }
    else if (m.t === 'ausente') { convitePendente = null; aviso('Essa pessoa saiu do site agora.'); }
    else if (m.t === 'resposta') {
      if (!convitePendente || convitePendente.id !== m.id) return;
      var c = convitePendente; convitePendente = null;
      if (m.aceito) { aviso(primeiroNome(m.de.nome) + ' aceitou! Ligando o controle 2…'); comecarComoJogador1(m.id, m.de, c.jogo); }
      else aviso(primeiroNome(m.de.nome) + ' não pode jogar agora.');
    }
    else if (m.t === 'cancelar') fecharConvite(m.id);
    else if (m.t === 'sinal') sinal(m);
  }

  // ---------- Visual ----------
  function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0] || 'Alguém'; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function limpo(nome) { return String(nome || '').replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/, '').replace(/\s*[\[(][^\])]*[\])]/g, '').trim() || nome; }
  function onde(p) {
    if (p.convidado) return 'convidado pelo seu link';
    if (p.jogo && p.jogo.name) return 'jogando ' + limpo(p.jogo.name);
    var mapa = {'/jogos.html': 'nos Jogos', '/jogos': 'nos Jogos', '/balito-leitor/': 'no Reader', '/fotos.html': 'nas Fotos', '/balituflix/': 'no Flix', '/xadrez.html': 'no Xadrez', '/': 'no início'};
    return mapa[p.pagina] || 'no site';
  }
  var css = '' +
    '.jj-fab{position:fixed;right:14px;bottom:84px;z-index:2147483000;border:0;border-radius:999px;padding:10px 15px;background:#12172e;color:#c9f7de;font:700 14px system-ui,sans-serif;box-shadow:0 6px 22px #0008;border:1px solid #2ad1a155;cursor:pointer}' +
    '.jj-fab i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#2ad17a;margin-right:7px;box-shadow:0 0 8px #2ad17a}' +
    '.jj-painel{position:fixed;right:14px;bottom:134px;z-index:2147483000;width:min(340px,calc(100vw - 28px));max-height:60vh;overflow:auto;background:#0f1428f7;color:#eef1ff;border:1px solid #ffffff22;border-radius:18px;padding:14px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 12px 40px #000a}' +
    '.jj-painel h3{margin:0 0 4px;font-size:16px}.jj-painel .jj-sub{margin:0 0 10px;color:#aab3d6;font-size:12.5px}' +
    '.jj-p{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #ffffff12}.jj-p img,.jj-p .jj-av{width:38px;height:38px;border-radius:50%;object-fit:cover;background:#2a3157;display:grid;place-items:center;font-weight:700;flex:none}' +
    '.jj-p div{flex:1;min-width:0}.jj-p b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jj-p small{color:#9fb0e8}' +
    '.jj-p button,.jj-conv button,.jj-tv-sair{border:0;border-radius:999px;padding:8px 13px;font:700 13px system-ui,sans-serif;cursor:pointer;background:linear-gradient(135deg,#2ad17a,#1aa0c8);color:#06121a}' +
    '.jj-p button:disabled{opacity:.45;cursor:default}' +
    '.jj-conv{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483600;width:min(380px,calc(100vw - 24px));background:#101631fa;color:#fff;border:1px solid #2ad1a166;border-radius:18px;padding:16px;font:15px/1.45 system-ui,sans-serif;box-shadow:0 14px 50px #000c;display:flex;gap:12px;align-items:flex-start}' +
    '.jj-conv img{width:46px;height:46px;border-radius:50%;object-fit:cover;flex:none}.jj-conv p{margin:0 0 10px}.jj-conv .jj-acts{display:flex;gap:8px}.jj-conv .jj-nao{background:#ffffff1c;color:#fff}' +
    '.jj-aviso{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483646;background:#0b0f22f2;color:#9ff0d4;border:1px solid #2ad1a155;border-radius:99px;padding:9px 16px;font:600 13px system-ui,sans-serif;max-width:calc(100vw - 30px);text-align:center}' +
    '.jj-dois{margin-left:8px}' +
    '.jj-selo{position:fixed;left:12px;top:12px;z-index:2147483500;background:#0b0f22e6;color:#c9f7de;border:1px solid #2ad1a155;border-radius:99px;padding:7px 8px 7px 13px;font:700 13px system-ui,sans-serif;display:flex;gap:9px;align-items:center}' +
    '.jj-selo button{border:0;border-radius:99px;padding:5px 10px;background:#ff5b6e;color:#fff;font:700 12px system-ui,sans-serif;cursor:pointer}' +
    '.jj-tv{position:fixed;inset:0;z-index:2147483400;background:#000;display:flex;flex-direction:column;color:#fff;font:14px system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}' +
    '.jj-tv-top{display:flex;align-items:center;gap:10px;padding:8px 12px;background:#0b0f22}.jj-tv-top b{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jj-tv-sair{background:#ff5b6e;color:#fff}' +
    '.jj-tv video{flex:1;min-height:0;width:100%;object-fit:contain;background:#000}' +
    '.jj-tv-msg{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);text-align:center;background:#0b0f22e6;padding:14px 18px;border-radius:14px;max-width:85vw}' +
    '.jj-som{position:absolute;right:12px;top:52px;border:0;border-radius:99px;padding:8px 12px;background:#ffd54a;color:#201600;font:700 13px system-ui,sans-serif}' +
    '.jj-pad{display:none;position:relative;height:min(42vh,260px);flex:none}.jj-tv.toque .jj-pad{display:block}' +
    '.jj-pad button{position:absolute;border:0;background:#ffffff26;color:#fff;font:800 17px system-ui,sans-serif;border-radius:50%;width:62px;height:62px;touch-action:none}.jj-pad button.on{background:#2ad17a99}' +
    '.jj-pad .q{border-radius:12px}.jj-pad .m{border-radius:99px;width:76px;height:34px;font-size:12px}.jj-pad .o{border-radius:12px;width:76px;height:38px;font-size:14px}' +
    '.gx-player-top .jj-fab{position:static;margin-left:auto;padding:6px 11px;font:700 12.5px system-ui,sans-serif;box-shadow:none;background:#12172e;color:#c9f7de;border:1px solid #2ad1a155;border-radius:999px;white-space:nowrap}' +
    '.gx-player-top .jj-fab i{width:8px;height:8px;margin-right:6px}' +
    '.gx-player-top .jj-selo{position:static;margin-left:auto;padding:4px 5px 4px 10px;font-size:12px;white-space:nowrap}.gx-player-top .jj-selo+.jj-fab{margin-left:0}' +
    '.gx-player-top .jj-selo button{background:#ff5b6e;color:#fff;padding:4px 9px;border-radius:99px}' +
    '@media (max-width:560px){.gx-player-top{flex-wrap:wrap}.gx-player-top>strong{flex:1 1 100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gx-player-top .jj-selo span{max-width:34vw;overflow:hidden;text-overflow:ellipsis}}' +
    '.jj-painel.jj-alto{top:56px;bottom:auto;max-height:calc(100vh - 80px)}' +
    'html.jj-jogando .jj-aviso{top:58px;bottom:auto}' +
    '.jj-link-btn{display:block;width:100%;margin:0 0 12px;border:1px dashed #2ad1a199;border-radius:12px;padding:10px;background:#2ad17a1a;color:#c9f7de;font:700 13.5px system-ui,sans-serif;cursor:pointer}.jj-link-btn:disabled{opacity:.45;cursor:default}' +
    '.jj-linkbox small{color:#aab3d6}.jj-link-url{width:100%;box-sizing:border-box;border:1px solid #ffffff2a;border-radius:10px;background:#070a1a;color:#9ff0d4;padding:8px 10px;font:13px ui-monospace,monospace}' +
    '.jj-zap{border-radius:999px;padding:8px 13px;font:700 13px system-ui,sans-serif;background:#25d366;color:#04140a;text-decoration:none}.jj-conv .jj-share{background:#ffffff1c;color:#fff}' +
    '.jj-dica{padding:6px 12px;background:#0b0f22;color:#9fb0e8;font-size:12px;text-align:center}.jj-tv.toque .jj-dica{display:none}';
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
      // Com o jogo aberto, o botão vai para a barra de cima do jogo (não fica por cima dos controles da tela).
      var barra = barraDoJogo();
      if (barra) { if (fab.parentNode !== barra) barra.insertBefore(fab, document.getElementById('exitGame')); fab.classList.add('jj-na-barra'); }
      else { if (fab.parentNode !== document.body) document.body.appendChild(fab); fab.classList.remove('jj-na-barra'); }
      fab.innerHTML = '<i></i>' + (barra ? '' : 'Online agora · ') + pessoas.length + (barra ? ' online' : '');
      var painel = document.querySelector('.jj-painel');
      if (!painelAberto) { if (painel) painel.remove(); return; }
      if (!painel) { painel = document.createElement('div'); painel.className = 'jj-painel'; document.body.appendChild(painel); }
      painel.classList.toggle('jj-alto', !!barra);
      var g = jogoEscolhido();
      painel.innerHTML = '<button type="button" class="jj-link-btn"' + (g && !partida ? '' : ' disabled') + '>🔗 Convidar qualquer pessoa por link</button><h3>Quem está online</h3><p class="jj-sub">' + (g ? 'Toque em <b>Chamar</b> para jogar <b>' + esc(limpo(g.name)) + '</b> a 2. Você é o jogador 1 e o jogo roda no seu aparelho.' : 'Escolha um jogo na lista e toque em <b>Chamar</b> para jogar a 2.') + '</p>' +
        (pessoas.length ? pessoas.map(function (p) { return '<div class="jj-p">' + avatar(p) + '<div><b>' + esc(p.nome) + '</b><small>' + esc(onde(p)) + '</small></div><button type="button" data-chamar="' + esc(p.email) + '"' + (g && !partida ? '' : ' disabled') + '>Chamar</button></div>'; }).join('') : '<p class="jj-sub">Ninguém mais está com o site aberto agora.</p>');
      painel.querySelector('.jj-link-btn').onclick = function () { var j = jogoEscolhido(); if (!j) { aviso('Escolha um jogo primeiro.'); return; } if (!mandar({t: 'criar-link', jogo: jogoDe(j)})) aviso('Sem conexão com o saguão agora. Tente de novo em instantes.'); else aviso('Criando o link…'); };
      painel.querySelectorAll('[data-chamar]').forEach(function (b) { b.onclick = function () { var p = pessoas.filter(function (x) { return x.email === b.dataset.chamar; })[0]; if (p) chamar(p); }; });
    });
  }
  function barraDoJogo() { var pl = document.getElementById('player'); return pl && !pl.hidden ? pl.querySelector('.gx-player-top') : null; }
  // Quando o jogo abre ou fecha, reposiciona o botão de quem está online e o selo da partida.
  if (naPaginaDeJogos) pronto(function () {
    var pl = document.getElementById('player'); if (!pl || !window.MutationObserver) return;
    new MutationObserver(function () { desenharOnline(); if (partida && partida.papel === 'p1' && partida.ligado) selo(partida); document.documentElement.classList.toggle('jj-jogando', !pl.hidden); })
      .observe(pl, {attributes: true, attributeFilter: ['hidden']});
  });
  function jogoEscolhido() { try { return partida ? partida.jogo : (jogandoAgora() || (typeof selected !== 'undefined' ? selected : null)); } catch (e) { return null; } }
  // Botão "Jogar a 2" ao lado do "Jogar".
  if (naPaginaDeJogos) pronto(function () {
    var jogar = document.getElementById('play'); if (!jogar || document.querySelector('.jj-dois')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = jogar.className + ' jj-dois'; b.textContent = '👥 Jogar a 2';
    b.onclick = function () { painelAberto = true; desenharOnline(); };
    jogar.insertAdjacentElement('afterend', b);
  });

  // ---------- Convite por link ----------
  var SITE_NUVEM = 'https://balitudatabase.github.io';
  function mostrarLink(m) {
    pronto(function () {
      painelAberto = false; desenharOnline();
      var av = document.querySelector('.jj-aviso'); if (av) av.remove();
      var url = SITE_NUVEM + '/convidado.html#' + m.codigo, jogo = limpo(m.jogo && m.jogo.name) || 'um jogo';
      var texto = meuNome + ' chamou você para jogar ' + jogo + ' comigo no Balitu Games! Abra o link e escreva seu nome: ' + url;
      var n = document.querySelector('.jj-linkbox'); if (n) n.remove();
      n = document.createElement('div'); n.className = 'jj-conv jj-linkbox';
      n.innerHTML = '<div style="flex:1;min-width:0"><p><b>🔗 Link para jogar ' + esc(jogo) + '</b><br><small>Quem abrir escreve só o nome e entra como jogador 2. Vale 24 horas. Quando a pessoa chegar, aparece um aviso aqui.</small></p>' +
        '<input class="jj-link-url" readonly value="' + esc(url) + '">' +
        '<div class="jj-acts" style="flex-wrap:wrap;margin-top:8px"><button type="button" class="jj-copiar">Copiar</button><a class="jj-zap" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(texto) + '">WhatsApp</a>' +
        (navigator.share ? '<button type="button" class="jj-share">Enviar…</button>' : '') + '<button type="button" class="jj-nao">Fechar</button></div></div>';
      document.body.appendChild(n);
      var campo = n.querySelector('.jj-link-url'); campo.onclick = function () { campo.select(); };
      n.querySelector('.jj-copiar').onclick = function () {
        var ok = function () { aviso('Link copiado. Cole no WhatsApp ou onde quiser.'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { campo.select(); try { document.execCommand('copy'); ok(); } catch (e) {} });
        else { campo.select(); try { document.execCommand('copy'); ok(); } catch (e) {} }
      };
      var sh = n.querySelector('.jj-share'); if (sh) sh.onclick = function () { navigator.share({title: 'Jogar ' + jogo, text: meuNome + ' chamou você para jogar ' + jogo + '!', url: url}).catch(function () {}); };
      n.querySelector('.jj-nao').onclick = function () { n.remove(); };
    });
  }
  // Alguém abriu o meu link: mostra o aviso para começar (ou, se eu tinha pedido, começa sozinho).
  var convidadosAvisados = {};
  function chegouConvidado(m) {
    var de = m.de || {}; if (!de.email || convidadosAvisados[de.cid]) return; convidadosAvisados[de.cid] = 1;
    var auto = false; try { auto = sessionStorage.getItem('jj-iniciar-convidado') === de.email; if (auto) sessionStorage.removeItem('jj-iniciar-convidado'); } catch (e) {}
    var comecar = function () {
      if (partida) { aviso('Termine a partida atual antes de chamar ' + primeiroNome(de.nome) + '.'); return; }
      if (!naPaginaDeJogos) { try { sessionStorage.setItem('jj-iniciar-convidado', de.email); } catch (e) {} location.href = '/jogos.html'; return; }
      if (!jogandoAgora() && m.jogo) { try { var g = (typeof games !== 'undefined' && games.get && games.get(m.jogo.id)) || m.jogo; selected = g; } catch (e) {} }
      chamar({email: de.email, nome: de.nome, foto: '', cid: de.cid});
    };
    if (auto && naPaginaDeJogos) { setTimeout(comecar, 600); return; }
    pronto(function () {
      var n = document.createElement('div'); n.className = 'jj-conv'; n.dataset.id = 'link-' + de.cid;
      n.innerHTML = '<div><p><b>' + esc(primeiroNome(de.nome)) + '</b> abriu o seu link e está esperando para jogar' + (m.jogo && m.jogo.name ? ' <b>' + esc(limpo(m.jogo.name)) + '</b>' : '') + ' (convidado, jogador 2).</p>' +
        '<div class="jj-acts"><button type="button" class="jj-sim">🎮 Jogar agora</button><button type="button" class="jj-nao">Agora não</button></div></div>';
      document.body.appendChild(n);
      try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {}
      n.querySelector('.jj-nao').onclick = function () { n.remove(); delete convidadosAvisados[de.cid]; };
      n.querySelector('.jj-sim').onclick = function () { n.remove(); comecar(); };
    });
  }

  // ---------- Chamar (jogador 1) ----------
  function chamar(p) {
    var g = jogoEscolhido(); if (!g) { aviso('Escolha um jogo primeiro.'); return; }
    if (partida) { aviso('Você já está jogando com alguém.'); return; }
    painelAberto = false; desenharOnline();
    var jaJogando = jogandoAgora();
    if (!(jaJogando && jaJogando.id === g.id) && typeof play === 'function') { try { selected = g; } catch (e) {} play(false); }
    convitePendente = {id: '', para: p.email, jogo: jogoDe(g)};
    if (!mandar({t: 'convidar', para: p.email, jogo: jogoDe(g)})) { convitePendente = null; aviso('Sem conexão com o saguão agora. Tente de novo em instantes.'); return; }
    aviso('Chamando ' + primeiroNome(p.nome) + '…');
  }
  function esperar(cond, ms) {
    return new Promise(function (ok, falha) { var fim = Date.now() + ms; (function olha() { var v; try { v = cond(); } catch (e) {} if (v) ok(v); else if (Date.now() > fim) falha(new Error('tempo')); else setTimeout(olha, 300); })(); });
  }
  function telaDoJogo() { var e = window.EJS_emulator; return e && e.started && e.gameManager && (e.canvas || document.querySelector('#game canvas')) ? e : null; }

  // Imagem que vai para o amigo: uma cópia pequena da tela do jogo (no máximo 480 linhas, 60 quadros/s).
  // Antes ia a tela inteira do monitor (até 2560×1440), o que pesava o aparelho e travava o jogo e o som.
  var ALTURA_MAX = 480;
  function transmissao(p, emu) {
    var c = document.createElement('canvas'), g = c.getContext('2d', {alpha: false});
    var origem = function () { return emu.canvas || document.querySelector('#game canvas'); };
    function medir() {
      var o = origem(), w = (o && o.width) || 512, h = (o && o.height) || 448;
      var alt = Math.min(ALTURA_MAX, h), larg = Math.max(2, Math.round(alt * w / h / 2) * 2);
      alt = Math.round(alt / 2) * 2;
      if (c.width !== larg || c.height !== alt) { c.width = larg; c.height = alt; }
    }
    medir();
    var stream = c.captureStream(0), track = stream.getVideoTracks()[0], ultimo = 0;
    try { track.contentHint = 'motion'; } catch (e) {}
    (function quadro(agora) {
      if (partida !== p) return;
      // Monitores de 120/144 Hz: manda no máximo 60 quadros por segundo.
      if (!agora || agora - ultimo >= 15) {
        ultimo = agora || 0;
        var o = origem();
        if (o && o.width) { medir(); try { g.drawImage(o, 0, 0, c.width, c.height); if (track.requestFrame) track.requestFrame(); } catch (e) {} }
      }
      p.quadroT = requestAnimationFrame(quadro);
    })();
    // Se o requestFrame não existir (navegador antigo), usa a captura automática.
    if (!track.requestFrame) { stream = c.captureStream(60); track = stream.getVideoTracks()[0]; try { track.contentHint = 'motion'; } catch (e) {} }
    p.paraTransmissao = function () { cancelAnimationFrame(p.quadroT); try { track.stop(); } catch (e) {} };
    return stream;
  }
  // Codec com ajuda da placa de vídeo (H.264) primeiro, quando o aparelho tiver; os outros ficam de reserva.
  function preferirH264(tr) {
    try {
      var caps = RTCRtpSender.getCapabilities && RTCRtpSender.getCapabilities('video');
      if (!caps || !tr.setCodecPreferences) return;
      var h = caps.codecs.filter(function (c) { return /h264/i.test(c.mimeType); }), resto = caps.codecs.filter(function (c) { return !/h264/i.test(c.mimeType); });
      if (h.length) tr.setCodecPreferences(h.concat(resto));
    } catch (e) {}
  }

  function comecarComoJogador1(id, outro, jogo) {
    var p = novaPartida(id, 'p1', outro, jogo);
    esperar(telaDoJogo, 90000).then(function (emu) {
      if (partida !== p) return;
      var imagem = transmissao(p, emu);
      var tv = p.pc.addTransceiver(imagem.getVideoTracks()[0], {direction: 'sendonly', streams: [imagem]});
      preferirH264(tv);
      // O som vai separado da imagem: assim a imagem não espera o som (menos atraso) e um não trava o outro.
      var som = new MediaStream();
      (window.__jjSaidas || []).forEach(function (s) { s.stream.getAudioTracks().forEach(function (t) { som.addTrack(t); }); });
      som.getAudioTracks().forEach(function (t) { p.pc.addTransceiver(t, {direction: 'sendonly', streams: [som]}); });
      // Botões do amigo: sem fila e sem reenvio (um aperto atrasado não serve mais); o amigo manda o estado
      // de todos os botões várias vezes por segundo, então nada fica "preso".
      p.dc = p.pc.createDataChannel('controle', {ordered: false, maxRetransmits: 0});
      p.ultimoSeq = -1;
      p.dc.onmessage = function (e) {
        var m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (typeof m.s !== 'number' || typeof m.k !== 'number' || m.s <= p.ultimoSeq) return;
        p.ultimoSeq = m.s;
        for (var b = 0; b < 12; b++) {
          var v = (m.k >> b) & 1;
          if ((p.apertados[b] || 0) === v) continue;
          try { emu.gameManager.functions.simulateInput(1, b, v); } catch (x) {}
          if (v) p.apertados[b] = 1; else delete p.apertados[b];
        }
      };
      p.dc.onopen = function () { aviso(primeiroNome(outro.nome) + ' está no controle 2. Bom jogo!'); };
      return p.pc.createOffer().then(function (o) { return p.pc.setLocalDescription(o); }).then(function () {
        p.pc.getSenders().forEach(function (s) {
          if (!s.track) return;
          try {
            var pr = s.getParameters(); if (!pr.encodings || !pr.encodings[0]) pr.encodings = [{}];
            if (s.track.kind === 'video') { pr.degradationPreference = 'maintain-framerate'; pr.encodings[0].maxBitrate = 2500000; pr.encodings[0].maxFramerate = 60; pr.encodings[0].networkPriority = 'high'; pr.encodings[0].priority = 'high'; }
            else { pr.encodings[0].maxBitrate = 96000; pr.encodings[0].networkPriority = 'high'; }
            s.setParameters(pr).catch(function () {});
          } catch (e) {}
        });
        enviarSinal(p, {sdp: p.pc.localDescription});
      });
    }).catch(function () { if (partida === p) { aviso('O jogo não abriu a tempo. Tente chamar de novo.'); encerrar(true); } });
  }

  // ---------- Convite recebido (jogador 2) ----------
  var conviteAberto = null;
  function mostrarConvite(m) {
    pronto(function () {
      if (partida) { mandar({t: 'resposta', id: m.id, para: m.de.email, cid: m.de.cid, aceito: false}); return; }
      fecharConvite();
      var n = document.createElement('div'); n.className = 'jj-conv'; n.dataset.id = m.id;
      n.innerHTML = (m.de.foto ? '<img src="' + esc(m.de.foto) + '" alt="" referrerpolicy="no-referrer">' : '') +
        '<div><p><b>' + esc(primeiroNome(m.de.nome)) + '</b> chamou você para jogar <b>' + esc(limpo(m.jogo && m.jogo.name)) + '</b>' + (m.jogo && m.jogo.console ? ' (' + esc(m.jogo.console) + ')' : '') + '. Você será o jogador 2.</p>' +
        '<div class="jj-acts"><button type="button" class="jj-sim">🎮 Jogar</button><button type="button" class="jj-nao">Agora não</button></div></div>';
      document.body.appendChild(n); conviteAberto = n;
      try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {}
      n.querySelector('.jj-nao').onclick = function () { mandar({t: 'resposta', id: m.id, para: m.de.email, cid: m.de.cid, aceito: false}); fecharConvite(); };
      n.querySelector('.jj-sim').onclick = function () { fecharConvite(); aceitarConvite(m); };
      setTimeout(function () { if (conviteAberto === n) fecharConvite(); }, 120000);
    });
  }
  function aceitarConvite(m) {
    if (partida) { mandar({t: 'resposta', id: m.id, para: m.de.email, cid: m.de.cid, aceito: false}); return; }
    if (!mandar({t: 'resposta', id: m.id, para: m.de.email, cid: m.de.cid, aceito: true})) { aviso('Sem conexão agora. Peça para chamarem de novo.'); return; }
    var p = novaPartida(m.id, 'p2', m.de, m.jogo);
    abrirTela(p);
    convStatus('Jogando com ' + primeiroNome(m.de.nome) + '.', 'ok');
    p.esperaT = setTimeout(function () { if (partida === p && !p.ligado) { mensagemTela(p, 'Não consegui ligar com ' + primeiroNome(m.de.nome) + '. Peça para chamarem de novo.'); } }, 100000);
  }
  function fecharConvite(id) { if (conviteAberto && (!id || conviteAberto.dataset.id === id)) { conviteAberto.remove(); conviteAberto = null; } }

  // ---------- Ligação direta entre os dois aparelhos ----------
  function novaPartida(id, papel, outro, jogo) {
    if (partida) encerrar(true);
    var p = {id: id, papel: papel, outro: outro, jogo: jogo, pc: new RTCPeerConnection({iceServers: ICE, bundlePolicy: 'max-bundle'}), dc: null, fila: [], remotoOk: false, apertados: {}, ligado: false};
    partida = p; contarOnde();
    p.pc.onicecandidate = function (e) { if (e.candidate) enviarSinal(p, {cand: e.candidate}); };
    p.pc.onconnectionstatechange = function () {
      var st = p.pc.connectionState;
      if (st === 'connected') { p.ligado = true; if (papel === 'p1') selo(p); else mensagemTela(p, ''); }
      if (st === 'failed') { if (papel === 'p2') mensagemTela(p, 'A ligação caiu. Peça para chamarem de novo.'); else { aviso('A ligação com ' + primeiroNome(outro.nome) + ' caiu.'); encerrar(false); } }
      if (st === 'disconnected' && papel === 'p2' && p.ligado) mensagemTela(p, 'Sinal fraco… tentando continuar.');
    };
    if (papel === 'p2') {
      p.pc.ontrack = function (e) {
        // Imagem: mostra o quadro assim que chega (sem "colchão" de espera). Som: um colchão curto para não picotar.
        try { if (e.track.kind === 'video') { e.receiver.playoutDelayHint = 0; if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 0; } } catch (x) {}
        var v = p.tela && p.tela.querySelector('video'); if (!v) return;
        if (!v.srcObject) v.srcObject = new MediaStream();
        if (v.srcObject.getTracks().indexOf(e.track) < 0) v.srcObject.addTrack(e.track);
        tocar(p);
      };
      p.pc.ondatachannel = function (e) { p.dc = e.channel; };
    }
    return p;
  }
  function enviarSinal(p, dados) { mandar({t: 'sinal', id: p.id, para: p.outro.email, cid: p.outro.cid, dados: dados}); }
  function sinal(m) {
    var p = partida, d = m.dados || {};
    if (!p || p.id !== m.id || m.de.email !== p.outro.email) return;
    if (m.de.cid) p.outro.cid = m.de.cid;
    if (d.fim) {
      if (p.papel === 'p2') { mensagemTela(p, 'A partida terminou.'); if (CONV) setTimeout(function () { fecharTela(p); convStatus('A partida terminou. Se ' + primeiroNome(p.outro.nome) + ' chamar de novo, o jogo abre sozinho aqui.', 'ok'); }, 2500); }
      else aviso(primeiroNome(p.outro.nome) + ' saiu da partida.');
      encerrar(false); return;
    }
    if (d.sdp) {
      p.pc.setRemoteDescription(d.sdp).then(function () {
        p.remotoOk = true; p.fila.splice(0).forEach(function (c) { p.pc.addIceCandidate(c).catch(function () {}); });
        if (d.sdp.type === 'offer') return p.pc.createAnswer().then(function (a) { return p.pc.setLocalDescription(a); }).then(function () { enviarSinal(p, {sdp: p.pc.localDescription}); });
      }).catch(function () {});
    }
    if (d.cand) { if (p.remotoOk) p.pc.addIceCandidate(d.cand).catch(function () {}); else p.fila.push(d.cand); }
  }
  function encerrar(avisarOutro) {
    var p = partida; if (!p) return; partida = null;
    if (avisarOutro) enviarSinal(p, {fim: true});
    clearTimeout(p.esperaT);
    if (p.papel === 'p1') {
      var emu = window.EJS_emulator; Object.keys(p.apertados).forEach(function (b) { try { emu.gameManager.functions.simulateInput(1, Number(b), 0); } catch (e) {} });
      if (p.paraTransmissao) p.paraTransmissao();
      // Fim da partida a 2: guarda o jogo na conta (para continuar de onde pararam).
      try { if (typeof window.balituSalvarJogo === 'function') window.balituSalvarJogo(true); } catch (e) {}
    }
    try { p.pc.close(); } catch (e) {}
    var s = document.querySelector('.jj-selo'); if (s) s.remove();
    pararControles();
    contarOnde(); desenharOnline();
  }
  addEventListener('pagehide', function () { if (partida) encerrar(true); });

  // Selo do jogador 1: com quem está jogando e o botão para encerrar.
  function selo(p) {
    pronto(function () {
      var s = document.querySelector('.jj-selo'); if (!s) { s = document.createElement('div'); s.className = 'jj-selo'; }
      var barra = barraDoJogo();
      if (barra) { if (s.parentNode !== barra) barra.insertBefore(s, barra.querySelector('.jj-fab') || document.getElementById('exitGame')); }
      else if (s.parentNode !== document.body) document.body.appendChild(s);
      s.innerHTML = '<span>🎮 Jogando com ' + esc(primeiroNome(p.outro.nome)) + '</span><button type="button">Encerrar</button>';
      s.querySelector('button').onclick = function () { encerrar(true); aviso('Partida a 2 encerrada. Você continua jogando sozinho.'); };
    });
  }

  // ---------- Tela do jogador 2 ----------
  function abrirTela(p) {
    var t = document.createElement('div'); t.className = 'jj-tv' + (matchMedia('(pointer: coarse)').matches ? ' toque' : '');
    t.innerHTML = '<div class="jj-tv-top"><b>🎮 ' + esc(limpo(p.jogo && p.jogo.name)) + ' · com ' + esc(primeiroNome(p.outro.nome)) + ' (você é o jogador 2)</b><button type="button" class="jj-tv-sair">Sair</button></div>' +
      '<video playsinline autoplay></video><div class="jj-tv-msg">Ligando com ' + esc(primeiroNome(p.outro.nome)) + '… o jogo abre no aparelho dele e aparece aqui.</div>' +
      '<div class="jj-dica">Teclado: setas · Z = A · X = B · A = X · S = Y · Q/E = L/R · Enter = Start · V = Select · ou um controle ligado no aparelho</div>' +
      '<div class="jj-pad">' +
        '<button class="q" data-b="4" style="left:68px;top:14px">▲</button><button class="q" data-b="6" style="left:8px;top:74px">◀</button><button class="q" data-b="7" style="left:128px;top:74px">▶</button><button class="q" data-b="5" style="left:68px;top:134px">▼</button>' +
        '<button data-b="9" style="right:76px;top:10px">X</button><button data-b="1" style="right:142px;top:72px">Y</button><button data-b="8" style="right:10px;top:72px">A</button><button data-b="0" style="right:76px;top:134px">B</button>' +
        '<button class="o" data-b="10" style="left:8px;bottom:12px">L</button><button class="o" data-b="11" style="right:10px;bottom:12px">R</button>' +
        '<button class="m" data-b="2" style="left:calc(50% - 82px);bottom:16px">SELECT</button><button class="m" data-b="3" style="left:calc(50% + 6px);bottom:16px">START</button>' +
      '</div>';
    document.body.appendChild(t); p.tela = t; document.documentElement.classList.add('jj-jogando');
    t.querySelector('.jj-tv-sair').onclick = function () { if (partida === p) encerrar(true); fecharTela(p); if (CONV) convStatus('Você saiu da partida. Quando ' + primeiroNome(p.outro.nome) + ' chamar de novo, o jogo abre sozinho aqui.', 'ok'); };
    t.querySelectorAll('.jj-pad button').forEach(function (b) {
      var n = Number(b.dataset.b);
      var on = function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} b.classList.add('on'); botao(n, 1); try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} };
      var off = function (e) { e.preventDefault(); b.classList.remove('on'); botao(n, 0); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    ligarControles();
  }
  function fecharTela(p) { if (p.tela) { p.tela.remove(); p.tela = null; } pararControles(); var pl = document.getElementById('player'); document.documentElement.classList.toggle('jj-jogando', !!(pl && !pl.hidden)); }
  function mensagemTela(p, txt) { var m = p.tela && p.tela.querySelector('.jj-tv-msg'); if (!m) return; m.textContent = txt; m.hidden = !txt; }
  function tocar(p) {
    var v = p.tela && p.tela.querySelector('video'); if (!v) return;
    v.play().catch(function () {
      v.muted = true; v.play().catch(function () {});
      if (!p.tela.querySelector('.jj-som')) { var b = document.createElement('button'); b.className = 'jj-som'; b.textContent = '🔊 Ligar o som'; b.onclick = function () { v.muted = false; v.play().catch(function () {}); b.remove(); }; p.tela.appendChild(b); }
    });
  }

  // Botões do jogador 2 -> aparelho do jogador 1 (números do controle do RetroArch, como o emulador usa).
  // Manda o estado de TODOS os botões (um número com um bit por botão) na hora em que muda e, enquanto
  // algo estiver apertado ou acabou de soltar, repete a cada 40 ms: se um pacote se perder, o próximo corrige.
  var mascara = 0, seq = 0, ultimaMudanca = 0, repeteT = 0;
  function enviarBotoes() {
    var p = partida; if (!(p && p.papel === 'p2' && p.dc && p.dc.readyState === 'open')) return;
    try { p.dc.send('{"s":' + (++seq) + ',"k":' + mascara + '}'); } catch (e) {}
  }
  function botao(n, v) {
    var antes = mascara;
    if (v) mascara |= (1 << n); else mascara &= ~(1 << n);
    if (mascara === antes) return;
    ultimaMudanca = Date.now(); enviarBotoes();
  }
  function repetirBotoes() { if (mascara || Date.now() - ultimaMudanca < 400) enviarBotoes(); }
  var teclas = {ArrowUp: 4, ArrowDown: 5, ArrowLeft: 6, ArrowRight: 7, x: 0, z: 8, s: 1, a: 9, q: 10, e: 11, Enter: 3, v: 2};
  function tecla(e, v) {
    if (!partida || partida.papel !== 'p2' || !partida.tela) return;
    var n = teclas[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (n === undefined) return;
    e.preventDefault(); e.stopPropagation(); botao(n, v);
  }
  var desce = function (e) { tecla(e, 1); }, sobe = function (e) { tecla(e, 0); };
  var controleT = 0;
  // Controle (Xbox/PlayStation) ligado no aparelho do jogador 2: botões no padrão do navegador.
  var mapaControle = {0: 0, 1: 8, 2: 1, 3: 9, 4: 10, 5: 11, 8: 2, 9: 3, 12: 4, 13: 5, 14: 6, 15: 7};
  function lerControle() {
    var gps = navigator.getGamepads ? navigator.getGamepads() : [];
    var pad = null; for (var i = 0; i < gps.length; i++) if (gps[i] && gps[i].connected) { pad = gps[i]; break; }
    if (pad) {
      var agora = {};
      Object.keys(mapaControle).forEach(function (k) { var b = pad.buttons[k]; if (b && b.pressed) agora[mapaControle[k]] = 1; });
      var x = pad.axes[0] || 0, y = pad.axes[1] || 0;
      if (y < -0.5) agora[4] = 1; if (y > 0.5) agora[5] = 1; if (x < -0.5) agora[6] = 1; if (x > 0.5) agora[7] = 1;
      for (var n = 0; n < 12; n++) botao(n, agora[n] ? 1 : 0);
    }
    controleT = requestAnimationFrame(lerControle);
  }
  function ligarControles() { mascara = 0; seq = 0; addEventListener('keydown', desce, true); addEventListener('keyup', sobe, true); cancelAnimationFrame(controleT); controleT = requestAnimationFrame(lerControle); clearInterval(repeteT); repeteT = setInterval(repetirBotoes, 40); }
  function pararControles() { removeEventListener('keydown', desce, true); removeEventListener('keyup', sobe, true); cancelAnimationFrame(controleT); clearInterval(repeteT); mascara = 0; }

  // Teste com uma conta só em duas abas (liga com localStorage 'balitu-jj-teste' = '1').
  try { if (localStorage.getItem('balitu-jj-teste') === '1') window.__jjTeste = {receber: receber, info: function () { return {eu: eu, cid: meuCid, partida: partida && {papel: partida.papel, estado: partida.pc.connectionState, dc: partida.dc && partida.dc.readyState}}; }, pendente: function (c) { convitePendente = c; }}; } catch (e) {}

  conectar();
})();
