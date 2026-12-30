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
  var ws = null, eu = '', meuCid = '', meuNome = '', pessoas = [], tentativas = 0, pingT = 0, painelAberto = false, onlineCarregado = false, falhasToken = 0;
  var convitePendente = null;   // convite que eu mandei: {id, para, jogo}
  var partida = null;           // {id, papel: 'p1'|'p2', outro: {email, cid, nome}, pc, dc, jogo, ...}
  var naPaginaDeJogos = /\/jogos(\.html)?$/.test(location.pathname);
  // Conserto (2026-12-11): a partida a 2 deixava o emulador gravado como "mudo" para todos os jogos. Desfaz uma vez.
  try {
    if (!localStorage.getItem('balitu-jj-somfix1')) {
      var cfgEjs = JSON.parse(localStorage.getItem('ejs-settings') || 'null');
      if (cfgEjs && (cfgEjs.muted || !cfgEjs.volume)) { cfgEjs.muted = false; if (!cfgEjs.volume) cfgEjs.volume = 0.5; localStorage.setItem('ejs-settings', JSON.stringify(cfgEjs)); }
      localStorage.setItem('balitu-jj-somfix1', '1');
    }
  } catch (e) {}
  // Celular deitado: Select/Start (e Rápido/Lento) do emulador vão para os cantos de baixo, fora da imagem do jogo.
  if (naPaginaDeJogos) {
    var estiloPad = document.createElement('style');
    // As 3 linhas do canto (menu do emulador) somem: no lugar fica o botão "☰ Menu" na barra de cima.
    // Jogando a 2, Rápido e Lento somem: mudar a velocidade de um lado só atrapalharia o outro.
    // Na área do jogo e do controle o navegador não faz zoom nem rola a página com os dedos (2026-12-13).
    estiloPad.textContent = '.ejs_virtualGamepad_button.jj-travado{box-shadow:0 0 0 3px #ffd54a,0 0 14px #ffd54a!important;background:#ffd54a55!important}.ejs_dpad_main.jj-dpad-up-travado .ejs_dpad_vertical:before{border-bottom-color:#ffd54a!important}.ejs_dpad_main.jj-dpad-down-travado .ejs_dpad_vertical:after{border-top-color:#ffd54a!important}.ejs_dpad_main.jj-dpad-left-travado .ejs_dpad_horizontal:before{border-right-color:#ffd54a!important}.ejs_dpad_main.jj-dpad-right-travado .ejs_dpad_horizontal:after{border-left-color:#ffd54a!important}#player,#player *,#game,#game *,.ejs_virtualGamepad_parent,.ejs_virtualGamepad_parent *{touch-action:none!important}.ejs_virtualGamepad_open{display:none!important}html.jj-partida .b_speed_fast,html.jj-partida .b_speed_slow{display:none!important}' +
      '@media (orientation:portrait){.ejs_virtualGamepad_left .b_l{top:-40px!important;bottom:auto!important;left:-6px!important;right:auto!important}.ejs_virtualGamepad_right .b_r{top:-40px!important;bottom:auto!important;right:-6px!important;left:auto!important}.ejs_virtualGamepad_bottom{bottom:34px!important}}@media (orientation:landscape){.ejs_virtualGamepad_left .b_l,.ejs_virtualGamepad_right .b_r{top:-44px!important}}.ejs_virtualGamepad_parent .b_l,.ejs_virtualGamepad_parent .b_r{font-size:17px!important;line-height:29px!important;text-align:center!important;font-weight:800!important}' +
      '@media (orientation:landscape){.ejs_virtualGamepad_bottom{left:0!important;width:100%!important;margin-left:0!important;bottom:-40px!important}' +
      '.ejs_virtualGamepad_bottom .b_select,.ejs_virtualGamepad_bottom .b_mode{left:12px!important;right:auto!important;top:0!important;width:64px!important}' +
      '.ejs_virtualGamepad_bottom .b_start{left:auto!important;right:12px!important;top:0!important;width:64px!important}' +
      '.ejs_virtualGamepad_bottom .b_speed_fast{left:12px!important;right:auto!important;top:-42px!important;width:64px!important}' +
      '.ejs_virtualGamepad_bottom .b_speed_slow{left:auto!important;right:12px!important;top:-42px!important;width:64px!important}' +
      '.ejs_virtualGamepad_bottom .b_speed_rewind{display:none!important}}';
    (document.head || document.documentElement).appendChild(estiloPad);
    botoesDeToque();
  }

  // Botões de jogar na tela do celular (2026-12-12, "não aparecem no iPhone"). O emulador os escondia em dois casos:
  // a tela mudar de tamanho bem na hora de o jogo abrir (barra do Safari) e o iPhone/iPad em "site para computador".
  // Aqui eles ligam sempre que o aparelho é de toque; só somem se a pessoa desligar no Menu. Também vale dentro da
  // janelinha da partida a 2 (a função é copiada para lá: não pode usar nada de fora dela).
  function botoesDeToque() {
    var n = navigator, ua = n.userAgent || '', toques = n.maxTouchPoints || 0;
    var celular = /iP(hone|od|ad)|Android/i.test(ua) || (/Macintosh/.test(ua) && toques > 1) || (toques > 0 && window.matchMedia && matchMedia('(pointer:coarse)').matches);
    if (!celular) return;
    var emu = null, quer = true;
    var contexto = function () { try { return emu.Module.AL.currentCtx.audioCtx; } catch (e) { return null; } };
    // Celular em pé: L e R ficam nos cantos de baixo da IMAGEM do jogo (que fica no alto, não da tela toda) e
    // Rápido e Lento na mesma linha, juntos, no centro. Vale para todos os videogames.
    var lugarLR = function (e, v) {
      var q = function (c) { return v.querySelector(c); }, l = q('.b_l'), d = q('.b_r'), rap = q('.b_speed_fast'), len = q('.b_speed_slow');
      var quatro = [l, d, rap, len].filter(Boolean), tira = ['top', 'bottom', 'left', 'right'];
      if (!quatro.length || !e.canvas) return;
      if (window.innerWidth >= window.innerHeight) { quatro.forEach(function (b) { if (b.__lugar) { b.__lugar = ''; tira.forEach(function (p) { b.style.removeProperty(p); }); if (b.__antes) b.style.cssText = b.__antes; } }); return; }
      var c = e.canvas.getBoundingClientRect(); if (!c.width || !c.height) return;
      var aspecto = 0; try { aspecto = e.gameManager.getVideoDimensions('aspect'); } catch (x) {} if (!(aspecto > 0.4 && aspecto < 3)) aspecto = 4 / 3;
      // Até onde dá para descer sem encostar no direcional e nos outros botões.
      var teto = Infinity, meio = c.left + c.width / 2;   // sem L e R, só importa o que está embaixo do centro
      v.querySelectorAll('.ejs_virtualGamepad_button,.ejs_dpad_main').forEach(function (b) { if (quatro.indexOf(b) >= 0) return; var t = b.getBoundingClientRect(); if (t.height && (l || d || (t.right > meio - 53 && t.left < meio + 53))) teto = Math.min(teto, t.top); });
      var alt = 31, y = Math.min(c.top + Math.min(c.height, c.width / aspecto) + 6, teto - alt - 6);
      [[l, c.left + 4], [d, c.right - 54], [rap, meio - 51], [len, meio + 1]].forEach(function (a) {
        var b = a[0]; if (!b || !b.offsetParent) return;
        var pai = b.offsetParent.getBoundingClientRect(), t = Math.round(y - pai.top) + 'px', x = Math.round(a[1] - pai.left) + 'px';
        if (b.__lugar === t + x) return;
        if (!b.__antes) b.__antes = b.style.cssText;
        b.__lugar = t + x;
        b.style.setProperty('top', t, 'important'); b.style.setProperty('bottom', 'auto', 'important');
        b.style.setProperty('left', x, 'important'); b.style.setProperty('right', 'auto', 'important');
      });
    };
    // Arcade: o controle do emulador não tinha L e R, que são o soco e o chute fortes nos jogos de luta.
    var porLR = function (e, v) {
      var nucleo = String(window.EJS_core || ''); if (!/arcade|fbalpha|fbneo|mame|cps/i.test(nucleo) || v.querySelector('.b_l')) return;
      [['l', 'L', 10, 'left'], ['r', 'R', 11, 'right']].forEach(function (k) {
        var lado = v.querySelector('.ejs_virtualGamepad_' + k[3]); if (!lado) return;
        var b = document.createElement('div'); b.className = 'ejs_virtualGamepad_button b_' + k[0]; b.textContent = k[1];
        b.style.cssText = 'height:31px;width:50px;line-height:31px;text-align:center;border:1px solid #ccc;border-radius:5px;font-weight:bold;top:-44px;' + k[3] + ':3px;';
        ['touchstart', 'touchend', 'touchcancel'].forEach(function (tp) {
          b.addEventListener(tp, function (ev) { ev.preventDefault(); var ap = tp === 'touchstart'; b.classList.toggle('ejs_virtualGamepad_button_down', ap); try { e.gameManager.simulateInput(0, k[2], ap ? 1 : 0); } catch (x) {} }, {passive: false});
        });
        lado.appendChild(b);
      });
    };
    // Vários botões ao mesmo tempo (2026-12-13). O emulador só deixava cada botão ouvir o dedo que começou nele:
    // escorregar o dedo para outro botão não apertava nada e não dava para apertar A+B com um dedo só.
    // Aqui todos os dedos que encostam no controle são lidos juntos a cada movimento: cada dedo aperta o botão
    // embaixo dele (ou os dois, se estiver no meio entre eles) e o direcional segue o dedo que está nele.
    // Quem aperta de fato continua sendo o próprio emulador (recebe um toque "de mentira" no botão certo).
    var multiToque = function (v) {
      if (!v || v.__multi) return; v.__multi = true;
      var PERTO = 34;   // até quantos pixels fora do botão o toque ainda conta para ele
      var SEL = '.ejs_virtualGamepad_button,.ejs_dpad_main', meus = {}, apertados = [], dpadDedo = false, dpadEl = null, dpadTravado = null, dpadFisico = null;
      var falso = function (el, tipo, x, y) {
        var ev = new Event(tipo, {bubbles: true, cancelable: true}); ev.__multi = true;
        var t = [{clientX: x, clientY: y, identifier: 0}];
        try { Object.defineProperty(ev, 'targetTouches', {value: t}); Object.defineProperty(ev, 'touches', {value: t}); Object.defineProperty(ev, 'changedTouches', {value: t}); } catch (e) {}
        el.dispatchEvent(ev);
      };
      var dist = function (r, x, y) { var dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom); return Math.sqrt(dx * dx + dy * dy); };
      // O que um dedo em (x, y) aperta: os botões embaixo dele (ou os dois vizinhos, se estiver no meio) ou o direcional.
      // Posição dos botões guardada por meio segundo (medir a cada movimento do dedo pesava no celular).
      var mapa = null, mapaEm = 0;
      var lerMapa = function () {
        var agora = Date.now(); if (mapa && agora - mapaEm < 500) return mapa;
        var botoes = Array.prototype.slice.call(v.querySelectorAll('.ejs_virtualGamepad_button')).filter(function (b) { return b.offsetParent && getComputedStyle(b).display !== 'none'; });
        var dp = v.querySelector('.ejs_dpad_main');
        mapa = {bs: botoes.map(function (b) { return {b: b, r: b.getBoundingClientRect()}; }), dp: dp, dpR: dp && dp.offsetParent ? dp.getBoundingClientRect() : null}; mapaEm = agora;
        return mapa;
      };
      var acerta = function (x, y) {
        var mp = lerMapa(), dp = mp.dp, dpR = mp.dpR;
        var ds = mp.bs.map(function (o) { return {b: o.b, d: dist(o.r, x, y)}; });
        var dentro = ds.some(function (o) { return o.d === 0; }), lim = dentro ? 3 : 16;
        if (!dentro && dpR) { var m = Math.max(40, dpR.width * 0.35); if (x >= dpR.left - m && x <= dpR.right + m && y >= dpR.top - m && y <= dpR.bottom + m) return {dpad: dp, botoes: []}; }
        var junto = ds.filter(function (o) { return o.d <= lim; });
        // Dedo PERTO de um botão, mas fora dele (2026-12-13, pedido do Alaor): vale como se tivesse acertado o mais próximo.
        if (!junto.length) { var perto = null; ds.forEach(function (o) { if (o.d <= PERTO && (!perto || o.d < perto.d)) perto = o; }); if (perto) junto = [perto]; }
        return {dpad: null, botoes: junto.map(function (o) { return o.b; })};
      };
      var direcaoDpad = function (dp, x, y) {
        if (!dp) return null; var r = dp.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var dx = (x - cx) / Math.max(1, r.width / 2), dy = (y - cy) / Math.max(1, r.height / 2);
        var sx = Math.abs(dx) > 0.32 ? (dx < 0 ? -1 : 1) : 0, sy = Math.abs(dy) > 0.32 ? (dy < 0 ? -1 : 1) : 0;
        if (!sx && !sy) return null;
        return {key: sx + ':' + sy, x: cx + sx * r.width * 0.36, y: cy + sy * r.height * 0.36};
      };
      var marcaDpadTravado = function (dp, key) {
        if (!dp) return;
        ['up', 'down', 'left', 'right'].forEach(function (d) { dp.classList.remove('jj-dpad-' + d + '-travado'); });
        if (!key) return;
        var xy = key.split(':').map(Number), x = xy[0] || 0, y = xy[1] || 0;
        if (y < 0) dp.classList.add('jj-dpad-up-travado'); if (y > 0) dp.classList.add('jj-dpad-down-travado');
        if (x < 0) dp.classList.add('jj-dpad-left-travado'); if (x > 0) dp.classList.add('jj-dpad-right-travado');
      };
      // Travar botão (2026-12-13, pedido do Alaor): segurando SELECT e tocando outro botão, esse botão fica apertado
      // sozinho (com um anel amarelo) até fazer SELECT + o mesmo botão de novo. O SELECT usado assim não chega ao jogo;
      // tocado sozinho, ele vai ao jogo quando o dedo sai (um toque rápido).
      var travados = [], fisicos = [], selPreso = false, selUsado = false;
      var podeTravar = function (b) { return !/b_select|b_speed|b_menu/.test(b.className); };
      var atualizar = function (lista) {
        var quer = [], dpadToque = null, dp = null, sel = v.querySelector('.b_select');
        lista.forEach(function (t) {
          var h = acerta(t.clientX, t.clientY);
          if (h.dpad) { if (!dpadToque) { dpadToque = t; dp = h.dpad; } return; }
          h.botoes.forEach(function (b) { if (quer.indexOf(b) < 0) quer.push(b); });
        });
        var comSel = !!sel && quer.indexOf(sel) >= 0;
        if (comSel) {
          if (!selPreso) { selPreso = true; selUsado = false; }
          quer.forEach(function (b) {
            if (b === sel || fisicos.indexOf(b) >= 0 || !podeTravar(b)) return;
            selUsado = true;
            var i = travados.indexOf(b);
            if (i >= 0) travados.splice(i, 1); else travados.push(b);
            b.classList.toggle('jj-travado', i < 0);
          });
          if (dpadToque) {
            var direcao = direcaoDpad(dp, dpadToque.clientX, dpadToque.clientY);
            if (direcao && direcao.key !== dpadFisico) {
              selUsado = true;
              if (dpadTravado && dpadTravado.dp === dp && dpadTravado.key === direcao.key) { marcaDpadTravado(dp, null); dpadTravado = null; }
              else { dpadTravado = {dp: dp, key: direcao.key, x: direcao.x, y: direcao.y}; marcaDpadTravado(dp, direcao.key); }
            }
            dpadFisico = direcao && direcao.key;
            dpadToque = null;
          } else dpadFisico = null;
          quer = quer.filter(function (b) { return b !== sel; });
        } else if (selPreso) {
          selPreso = false;
          if (!selUsado && sel) { falso(sel, 'touchstart', 0, 0); setTimeout(function () { falso(sel, 'touchend', 0, 0); }, 90); }
        }
        if (!comSel) dpadFisico = null;
        fisicos = quer.slice();
        travados = travados.filter(function (b) { return v.contains(b); });
        if (dpadTravado && !v.contains(dpadTravado.dp)) dpadTravado = null;
        var direcaoAtiva = dpadToque || (dpadTravado ? {clientX: dpadTravado.x, clientY: dpadTravado.y} : null);
        travados.forEach(function (b) { if (quer.indexOf(b) < 0) quer.push(b); });
        apertados.forEach(function (b) { if (quer.indexOf(b) < 0) falso(b, 'touchend', 0, 0); });
        quer.forEach(function (b) { if (apertados.indexOf(b) < 0) falso(b, 'touchstart', 0, 0); });
        apertados = quer;
        if (direcaoAtiva) { dpadEl = dp || dpadTravado && dpadTravado.dp; falso(dpadEl, dpadDedo ? 'touchmove' : 'touchstart', direcaoAtiva.clientX, direcaoAtiva.clientY); dpadDedo = true; }
        else if (dpadDedo) { dpadDedo = false; if (dpadEl) falso(dpadEl, 'touchend', 0, 0); }
      };
      var tratar = function (ev) {
        if (ev.__multi) return;
        var muda = ev.changedTouches || [], nossos = Array.prototype.some.call(muda, function (t) { return meus[t.identifier]; });
        var novos = [];
        // O toque pode começar fora do controle (no espaço vazio ao lado de um botão): se estiver perto de um, é dele.
        // Nunca rouba toque de botões do site, do menu do emulador ou da escolha do Retroceder.
        var alvo = ev.target, fora = !alvo || !alvo.closest || alvo.closest('button,input,select,textarea,a,.ejs_menu_bar,.ejs_popup_container,.ejs_settings_parent,.gx-retro-menu,.gx-continuar,.jj-tv-top,.jj-volta-pede');
        if (ev.type === 'touchstart' && alvo && !fora && (v.contains(alvo) || v.offsetParent)) {
          // Começou num botão, no direcional ou no espaço entre os botões (um dedo em cima de dois): é do controle.
          novos = Array.prototype.filter.call(muda, function (t) { var h = acerta(t.clientX, t.clientY); return h.dpad || h.botoes.length || (ev.target.closest && ev.target.closest(SEL)); });
        }
        if (!novos.length && !nossos) {
          // Outro dedo (o 3º, fora de um botão) com dedos já no controle: o navegador achava que era "zoom com
          // os dedos", largava todos os botões e o jogo parecia travado. Enquanto há dedo no controle, nada de gesto.
          if (Object.keys(meus).length && ev.cancelable) ev.preventDefault();
          return;
        }
        ev.preventDefault(); ev.stopImmediatePropagation();
        novos.forEach(function (t) { meus[t.identifier] = true; });
        if (ev.type === 'touchend' || ev.type === 'touchcancel') Array.prototype.forEach.call(muda, function (t) { delete meus[t.identifier]; });
        atualizar(Array.prototype.filter.call(ev.touches || [], function (t) { return meus[t.identifier]; }));
      };
      ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (tp) { window.addEventListener(tp, tratar, {capture: true, passive: false}); });
    };
    setInterval(function () {
      var e = window.EJS_emulator; if (!e || !e.started || !e.virtualGamepad) return;
      if (e !== emu) {
        emu = e; quer = true;
        multiToque(e.virtualGamepad);
        var troca = e.toggleVirtualGamepad;
        try { e.changeSettingOption('virtual-gamepad', 'enabled'); } catch (x) {}
        porLR(e, e.virtualGamepad);
        [['l', 'L'], ['r', 'R']].forEach(function (q) { var b = e.virtualGamepad.querySelector('.b_' + q[0]); if (b && /^(ESQ|DIR)$/i.test(b.textContent)) b.textContent = q[1]; });   // a tradução escrevia ESQ/DIR
        try { e.menu.close(); } catch (x) {}   // o menu abria por cima dos botões no começo do jogo
        e.toggleVirtualGamepad = function (mostra) { quer = !!mostra; return troca.call(this, mostra); };
      }
      var v = e.virtualGamepad;
      if (quer && (v.style.display === 'none' || v.style.opacity === '0')) { v.style.display = ''; v.style.opacity = ''; }
      if (quer) lugarLR(e, v);
      // iPhone: o aviso "Click to resume" cobre os botões; com o som já ligado ele não serve para nada.
      var c = contexto(), pop = e.currentPopup;
      if (pop && c && c.state === 'running' && pop.querySelectorAll('button').length === 1 && /resume/i.test(pop.textContent)) { try { e.closePopup(); } catch (x) {} }
    }, 300);
    // O iPhone só liga o som quando o dedo sai da tela: qualquer toque já serve.
    ['touchend', 'click'].forEach(function (tp) { window.addEventListener(tp, function () { var c = emu && contexto(); if (c && c.state !== 'running' && c.resume) { try { c.resume().catch(function () {}); } catch (e) {} } }, {capture: true, passive: true}); });
  }

  // ---------- Imagem do jogo (para mandar ao amigo) ----------
  // A tela do emulador usa a placa de vídeo (WebGL). No celular o navegador apaga essa tela logo depois de mostrar cada
  // quadro, e a cópia que vai para o amigo saía preta (ou ficava parada no último quadro bom, a "tela de início").
  // Pedir para o navegador GUARDAR o quadro (preserveDrawingBuffer) faz a cópia sempre pegar a imagem certa.
  // 2026-12-13 (som falhando e jogo travando no celular): guardar o quadro deixa a placa do celular bem mais lenta
  // em TODO jogo, mesmo sozinho. A cópia já é feita no instante do desenho (abaixo), quando o quadro ainda está lá,
  // e se sair preta usa o "vídeo da tela"; por isso agora só liga com localStorage 'balitu-jj-guardar' = '1'.
  var guardarQuadro = false; try { guardarQuadro = localStorage.getItem('balitu-jj-guardar') === '1'; } catch (e) {}
  if (naPaginaDeJogos && guardarQuadro && window.HTMLCanvasElement && !HTMLCanvasElement.prototype.__jjGuarda) {
    var pegaCtx0 = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (tipo, op) {
      if (/^(webgl2?|experimental-webgl)$/.test(String(tipo))) {
        var o = {}; if (op && typeof op === 'object') for (var k in op) o[k] = op[k];
        o.preserveDrawingBuffer = true;
        return pegaCtx0.call(this, tipo, o);
      }
      return pegaCtx0.apply(this, arguments);
    };
    HTMLCanvasElement.prototype.__jjGuarda = true;
  }

  // Quadro pronto: avisa no instante em que o emulador termina de desenhar um quadro (logo depois dos comandos de
  // desenho da placa de vídeo, ainda antes de o navegador mostrar e apagar a tela). Copiar NESSA hora pega a imagem
  // certa até no celular e manda exatamente um quadro por quadro do jogo — sem repetir nem pular (as "engasgadas").
  if (naPaginaDeJogos && !window.__jjDesenho) {
    window.__jjDesenho = {alvo: null, aviso: null, pendente: false};
    var marcarDesenho = function (gl) {
      var d = window.__jjDesenho; if (!d.aviso || d.pendente || gl.canvas !== d.alvo) return;
      d.pendente = true;
      Promise.resolve().then(function () { d.pendente = false; try { if (d.aviso) d.aviso(); } catch (e) {} });
    };
    [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(function (K) {
      if (!K || !K.prototype || K.prototype.__jjDes) return;
      ['drawArrays', 'drawElements'].forEach(function (nome) {
        var orig = K.prototype[nome]; if (typeof orig !== 'function') return;
        K.prototype[nome] = function () { var r = orig.apply(this, arguments); marcarDesenho(this); return r; };
      });
      K.prototype.__jjDes = true;
    });
  }

  // ---------- Som do jogo (para mandar ao amigo) ----------
  // O emulador liga o som na saída do aparelho; aqui cada ligação também vai para uma "saída de transmissão".
  if (naPaginaDeJogos && window.AudioNode && !AudioNode.prototype.__jj) {
    var liga0 = AudioNode.prototype.connect;
    window.__jjSaidas = [];
    var desliga0 = AudioNode.prototype.disconnect;
    window.__jjGanhos = [];
    // O som do jogo passa por um "volume do aparelho" (para abaixar enquanto vocês conversam) e também vai,
    // no volume normal, para a saída de transmissão (o amigo ouve o jogo igual).
    // 2026-12-13: as "saídas de transmissão" só são criadas quando alguém começa a assistir ou jogar junto
    // (__jjPedirSaidas / __jjPedirLaco). Antes ficavam ligadas o tempo todo e pesavam no som do celular.
    var ctxs = [];
    window.__jjPedirSaidas = function () {
      ctxs.forEach(function (ctx) { if (!ctx.__jjSaida) { ctx.__jjSaida = ctx.createMediaStreamDestination(); window.__jjSaidas.push(ctx.__jjSaida); liga0.call(ctx.__jjPre, ctx.__jjSaida); } });
      return window.__jjSaidas;
    };
    window.__jjPedirLaco = function (r) {
      var ctx = r.ctx; if (!ctx.__jjLaco) { ctx.__jjLaco = ctx.createMediaStreamDestination(); liga0.call(ctx.__jjGanho, ctx.__jjLaco); }
      return ctx.__jjLaco;
    };
    AudioNode.prototype.connect = function (destino) {
      try {
        if (window.AudioDestinationNode && destino instanceof AudioDestinationNode) {
          var ctx = destino.context;
          if (!ctx.__jjPre) {
            // jogo -> pre (volume normal, vai para o amigo) -> ganho (volume do aparelho) -> rota -> alto-falante
            ctx.__jjPre = ctx.createGain(); ctxs.push(ctx);
            ctx.__jjGanho = ctx.createGain(); window.__jjGanhos.push(ctx.__jjGanho); liga0.call(ctx.__jjPre, ctx.__jjGanho);
            ctx.__jjRota = ctx.createGain(); liga0.call(ctx.__jjGanho, ctx.__jjRota); liga0.call(ctx.__jjRota, destino);
            (window.__jjRotas = window.__jjRotas || []).push({rota: ctx.__jjRota, ctx: ctx});
          }
          var a = Array.prototype.slice.call(arguments); a[0] = ctx.__jjPre; liga0.apply(this, a);
          return destino;
        }
      } catch (e) {}
      return liga0.apply(this, arguments);
    };
    AudioNode.prototype.disconnect = function (destino) {
      try {
        if (window.AudioDestinationNode && destino instanceof AudioDestinationNode && destino.context.__jjPre) {
          return desliga0.call(this, destino.context.__jjPre);
        }
      } catch (e) {}
      return desliga0.apply(this, arguments);
    };
    AudioNode.prototype.__jj = true;
  }

  // ---------- Jogo sozinho igual à partida a 2 (2026-12-13) ----------
  // Alaor: "jogando de dois ficou perfeito, sem travar o som e a música; deixa igual jogando de 1 e assistindo".
  // A partida a 2 tem relógio próprio (um quadro a cada 1/60,1 s) e o emulador NÃO acerta o tempo pelo som
  // (audio_sync desligado). Sozinho, o emulador fazia isso pelo som do celular, e o som e o jogo engasgavam.
  // Aqui o jogo sozinho (mesmos videogames da partida a 2) passa a andar pelo mesmo relógio. E como os botões
  // de cada quadro ficam anotados, quem assiste roda o jogo no próprio aparelho (igual a assistir uma partida a 2):
  // tela inteira, som do próprio aparelho, sem vídeo pequeno. Desligar: localStorage 'balitu-jj-solo' = '0'.
  var solo = null;
  if (naPaginaDeJogos && !window.__jjSoloOn) (function () {
    var desligado = false; try { desligado = localStorage.getItem('balitu-jj-solo') === '0'; } catch (e) {}
    // Na TV, o modo leve usa o relogio proprio para os nucleos de 2D.
    var naTV = /(?:web0s|webos|hbbtv|smarttv|smart tv|netcast|lg browser)/i.test(navigator.userAgent || '');
    if (naTV) {
      try { if (localStorage.getItem('balitu-tv-modo-leve') === '0') desligado = true; } catch (e) {}
    }
    if (desligado) return;
    window.__jjSoloOn = true;
    var CORES = {snes: 1, nes: 1, segaMD: 1, segaMS: 1, segaGG: 1, gb: 1, gbc: 1, gba: 1};
    var serve = function () {
      if (naTV && /\b(PAL|Europe|European|EUR|50\s*Hz)\b/i.test(window.EJS_gameName || '')) return false;
      return !!CORES[String(window.EJS_core || '')];
    };
    var guardado;
    Object.defineProperty(window, 'EJS_GameManager', {configurable: true, get: function () { return guardado; }, set: function (K) {
      guardado = K;
      if (K && K.prototype && !K.prototype.__soloCfg) {
        var o = K.prototype.getRetroArchCfg;
        K.prototype.getRetroArchCfg = function () { var c = o.apply(this, arguments); return serve() ? c + 'audio_sync = "false"\n' : c; };
        K.prototype.__soloCfg = true;
      }
      if (window.balituConfigurarAudioTV) window.balituConfigurarAudioTV(K);
    }});
    var pend = null, raf0 = window.requestAnimationFrame.bind(window);
    var usando = function () { var e = window.EJS_emulator; return !!(e && solo && solo.emu === e && !solo.L.fim); };
    window.requestAnimationFrame = function (f) {
      if (f && f.name === 'MainLoop_runner' && usando()) { pend = f; return 0; }
      return raf0(f);
    };
    var vigia = setInterval(function () {
      var e = window.EJS_emulator;
      if (solo && solo.emu !== e) { solo.L.fim = true; solo = null; }
      if (!solo && e && e.started && e.gameManager && serve()) comecar(e);
    }, 250);
    function comecar(e) {
      var g = e.gameManager, sim0 = g.simulateInput.bind(g);
      var L = {F: 0, ins: [{}, {}], h: {}, fim: false, ocupado: false, t0: performance.now(), base: 0};
      var M = {
        estado: function () { var s = g.getState(); return s instanceof Uint8Array ? s.slice() : new Uint8Array(s); },
        hash: function () {
          var s = g.getState(), n, h = 0x811c9dc5, i = 0;
          if (!(s instanceof Uint8Array)) s = new Uint8Array(s);
          n = s.length >> 2;
          if ((s.byteOffset & 3) === 0) { var w = new Int32Array(s.buffer, s.byteOffset, n); for (i = 0; i < n; i++) { h ^= w[i]; h = Math.imul(h, 16777619); } i = n << 2; }
          for (; i < s.length; i++) { h ^= s[i]; h = Math.imul(h, 16777619); }
          return (h >>> 0).toString(16) + s.length;
        }
      };
      var S = solo = {emu: e, L: L, ls: L, M: M, passo: null, pedindoRom: false};
      // Botões dos controles 1 e 2 (tela, teclado, controle): entram no começo do próximo quadro e ficam anotados.
      var local = [0, 0], preso = [0, 0], aplicado = [0, 0], mascara = [0, 0];
      g.simulateInput = function (pl, idx, val) {
        if (usando() && (pl === 0 || pl === 1) && idx < 12) {
          if (val) { local[pl] |= 1 << idx; preso[pl] |= 1 << idx; } else local[pl] &= ~(1 << idx);
          return;
        }
        return sim0(pl, idx, val);
      };
      try { L.base = g.getFrameNum(); } catch (x) {}
      function quadro() {
        var m = mascara; m[0] = local[0] | preso[0]; m[1] = local[1] | preso[1]; preso[0] = preso[1] = 0;
        for (var p = 0; p < 2; p++) {
          if (m[p] === aplicado[p]) continue;
          for (var b = 0; b < 12; b++) { var v = (m[p] >> b) & 1; if (((aplicado[p] >> b) & 1) !== v) sim0(p, b, v); }
          aplicado[p] = m[p];
        }
        var f = L.F, n0 = 0; try { n0 = g.getFrameNum(); } catch (x) {}
        L.ins[0][f] = m[0]; L.ins[1][f] = m[1];
        // Uma volta do emulador às vezes não roda quadro nenhum: repete (no máximo 3) até andar 1.
        for (var k = 0; k < 3 && pend; k++) {
          var r = pend; pend = null; r();
          var n1 = n0; try { n1 = g.getFrameNum(); } catch (x) {}
          if (n1 !== n0) break;
        }
        L.F = f + 1;
        if (repAtivos) {
          if (f > 0 && f % 240 === 0) { try { L.h[f] = M.hash(); } catch (x) {} }
          repQuadro(S, L, f);
        }
        if (f > 900) { delete L.ins[0][f - 900]; delete L.ins[1][f - 900]; delete L.h[f - 900]; }
      }
      var ultimaTV = 0, cotaTV = 16;
      (function tick(agora) {
        if (L.fim) return;
        raf0(tick);
        if (naTV && agora) {
          var intervalo = agora - ultimaTV;
          if (ultimaTV && intervalo > 5 && intervalo < 60) cotaTV = Math.min(23, Math.max(10, intervalo * 0.85));
          ultimaTV = agora;
        }
        if (!pend) { L.t0 = performance.now() - L.F * velocidade(e); return; }
        var inicio = performance.now(), per = velocidade(e), alvo = Math.floor((inicio - L.t0) / per);
        if (alvo - L.F > 4) { L.t0 = inicio - L.F * per; alvo = L.F; }
        for (var n = 0; n < (per < PER ? 4 : 2) && L.F <= alvo && pend && !L.fim; n++) {
          if (naTV && n && performance.now() - inicio >= cotaTV) break;
          quadro();
        }
      })(performance.now());
    }
    // Rápido e Lento do emulador continuam valendo.
    function velocidade(e) {
      var r = PER;
      try {
        if (e.isFastForward) r = PER / Math.max(1, Number(e.getSettingValue && e.getSettingValue('ff-ratio')) || 3);
        else if (e.isSlowMotion) r = PER * Math.max(1, Number(e.getSettingValue && e.getSettingValue('sm-ratio')) || 1.5);
      } catch (x) {}
      return r;
    }
  })();
  // O jogo sozinho pode ser assistido rodando no aparelho de quem assiste (precisa do arquivo do jogo: pega na 1ª vez).
  function soloRep() {
    var S = solo; if (!S || S.L.fim || partida) return null;
    if (S.passo) return S;
    if (!S.pedindoRom && window.EJS_gameUrl) {
      S.pedindoRom = true;
      fetch(String(window.EJS_gameUrl), {credentials: 'include'}).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(function (ab) { if (ab.byteLength && ab.byteLength <= PASSO_MAX && solo === S) S.passo = {rom: new Uint8Array(ab), core: String(window.EJS_core), nome: window.EJS_gameName || ''}; })
        .catch(function () { setTimeout(function () { S.pedindoRom = false; }, 10000); });
    }
    return null;
  }

  // ---------- Login do site ----------
  function token() {
    var opcoes = {cache: 'no-store', credentials: 'same-origin'};
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') opcoes.signal = AbortSignal.timeout(15000);
    return fetch('/api/nuvem/meu-token', opcoes).then(function (r) { return r.ok ? r.json() : null; })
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
      if (!t) { onlineCarregado = false; desenharOnline(); var espera = [1000, 2500, 5000, 10000, 20000, 30000][Math.min(falhasToken++, 5)]; setTimeout(conectar, espera); return; }
      falhasToken = 0;
      var d = dadosDoToken(t); eu = String(d.email || '').toLowerCase(); meuNome = primeiroNome(d.name || eu.split('@')[0]);
      try { ws = new WebSocket(WS + '/saguao?t=' + encodeURIComponent(t)); } catch (e) { setTimeout(conectar, 5000); return; }
      var socket = ws, abrirTimer = setTimeout(function () { if (socket.readyState === WebSocket.CONNECTING) socket.close(); }, 9000);
      ws.onopen = function () { clearTimeout(abrirTimer); tentativas = 0; contarOnde(); clearInterval(pingT); pingT = setInterval(function () { mandar('ping'); }, 30000); };
      ws.onmessage = function (e) { if (e.data === 'pong') return; var m; try { m = JSON.parse(e.data); } catch (x) { return; } receber(m); };
      ws.onclose = function () { clearTimeout(abrirTimer); clearInterval(pingT); ws = null; onlineCarregado = false; pessoas = []; desenharOnline(); setTimeout(conectar, Math.min(12000, 2000 * (++tentativas))); };
    });
  }
  function mandar(m) { if (ws && ws.readyState === 1) { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); return true; } return false; }
  function jogoDe(g) { return g ? {id: g.id, name: g.name, console: g.console || '', core: g.core || ''} : null; }
  function jogandoAgora() { try { return !document.getElementById('player').hidden && typeof currentGame !== 'undefined' ? currentGame : null; } catch (e) { return null; } }
  function contarOnde() { document.documentElement.classList.toggle('jj-partida', !!partida); mandar({t: 'onde', pagina: location.pathname, jogo: jogoDe(partida ? partida.jogo : jogandoAgora()), vendo: assistindo ? assistindo.alvo.email : '', rabiscalitu: window.__rabiscalituOnlineRoom || ''}); }
  window.addEventListener('rabiscalitu-presence', contarOnde);
  setInterval(contarOnde, 60000);

  function receber(m) {
    if (m.t === 'eu') {
      meuCid = m.cid; setTimeout(foneVoltar, 300);
      if (CONV && m.email) { eu = m.email; meuNome = primeiroNome(m.nome); convAnfitriao = m.anfitriao || null; CONV.jogoLink = m.jogo || null; if (CONV.modo === 'jogar') convStatus('Pronto, ' + primeiroNome(m.nome) + '! Esperando ' + primeiroNome(convAnfitriao && convAnfitriao.nome) + ' começar' + (m.jogo && m.jogo.name ? ' o ' + limpo(m.jogo.name) : ' o jogo') + '…', 'ok'); else convPerguntar(); }
    }
    else if (m.t === 'online') {
      onlineCarregado = true; pessoas = (m.pessoas || []).filter(function (p) { return p.email !== eu; }); desenharOnline(); pontoJogos();
      if (CONV && convAnfitriao && !partida && CONV.modo === 'jogar') { var la = pessoas.some(function (p) { return p.email === convAnfitriao.email; }); convStatus(la ? primeiroNome(convAnfitriao.nome) + ' já sabe que você chegou. Esperando ' + (primeiroNome(convAnfitriao.nome)) + ' começar…' : primeiroNome(convAnfitriao.nome) + ' não está com o site aberto agora. Assim que entrar, recebe o aviso de que você está esperando.', la ? 'ok' : ''); }
    }
    else if (m.t === 'convite') { if (CONV || (pedidoJogar && pedidoJogar.email === (m.de && m.de.email) && Date.now() < pedidoJogar.ate)) { pedidoJogar = null; aceitarConvite(m); } else mostrarConvite(m); }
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
    if (p.rabiscalituRoom) return 'desenhando no Rabiscalitu';
    if (p.jogo && p.jogo.name) return 'jogando ' + limpo(p.jogo.name);
    var mapa = {'/jogos.html': 'nos Jogos', '/jogos': 'nos Jogos', '/balito-leitor/': 'no Reader', '/fotos.html': 'nas Fotos', '/balituflix/': 'no Flix', '/xadrez.html': 'no Xadrez', '/': 'no início'};
    return mapa[p.pagina] || 'no site';
  }
  var css = '' +
    'html.jj-folga body.has-bnav{padding-bottom:calc(126px + env(safe-area-inset-bottom))!important}.jj-fab{position:fixed;right:14px;bottom:var(--jj-base,84px);z-index:2147483000;border:0;border-radius:999px;padding:10px 15px;background:#12172e;color:#c9f7de;font:700 14px system-ui,sans-serif;box-shadow:0 6px 22px #0008;border:1px solid #2ad1a155;cursor:pointer}' +
    '.jj-fab:not(.jj-na-barra){touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}.jj-fab.jj-balao-movel{position:fixed!important;z-index:2147483000}.jj-fab:not(.jj-na-barra):active{cursor:grabbing}' +
    '.jj-fab i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#2ad17a;margin-right:7px;box-shadow:0 0 8px #2ad17a}' +
     '#bnav>.jj-fab.jj-na-nav{position:absolute!important;top:auto!important;right:8px!important;bottom:calc(100% + 5px)!important;left:auto!important;z-index:2147483001!important;display:inline-flex!important;flex:none!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:6px!important;width:auto!important;height:28px!important;min-height:28px!important;margin:0!important;padding:5px 9px!important;border:1px solid #2ad1a155!important;border-radius:999px!important;background:#12172e!important;color:#c9f7de!important;font:700 12px/1.1 system-ui,sans-serif!important;box-shadow:0 4px 14px #0007!important;transform:none!important;white-space:nowrap!important;touch-action:manipulation!important}' +
     '#bnav>.jj-fab.jj-na-nav i{width:7px!important;height:7px!important;margin-right:0!important;flex:none!important}@media(max-width:480px){#bnav>.jj-fab.jj-na-nav{right:7px!important;height:26px!important;min-height:26px!important;padding:4px 8px!important;font-size:11px!important;gap:5px!important}}' +
    '.jj-painel{position:fixed;right:14px;bottom:calc(var(--jj-base,84px) + 50px);z-index:2147483000;width:min(340px,calc(100vw - 28px));max-height:60vh;overflow:auto;background:#0f1428f7;color:#eef1ff;border:1px solid #ffffff22;border-radius:18px;padding:14px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 12px 40px #000a}' +
    '.jj-painel h3{margin:0 0 4px;font-size:16px}.jj-painel .jj-sub{margin:0 0 10px;color:#aab3d6;font-size:12.5px}' +
    '.jj-p{display:block;padding:11px;margin:0 0 9px;border:1px solid #ffffff14;border-radius:14px;background:#ffffff08}.jj-p.jj-joga,.jj-p.jj-rabisco{border-color:#2ad17a55;background:linear-gradient(160deg,#2ad17a14,#ffffff06)}.jj-p-top{display:flex;align-items:center;gap:11px}.jj-p img,.jj-p .jj-av{width:42px;height:42px;border-radius:50%;object-fit:cover;background:#2a3157;display:grid;place-items:center;font-weight:700;flex:none}' +
    '.jj-p .jj-p-tx{flex:1;min-width:0}.jj-p b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jj-p small{display:block;color:#9fb0e8;font-size:12.5px;line-height:1.35;margin-top:1px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.jj-p small em{font-style:normal;color:#d9f7e7;font-weight:600}.jj-vivo{display:inline-block;width:8px;height:8px;border-radius:50%;background:#2ad17a;box-shadow:0 0 0 3px #2ad17a33;margin-right:6px;vertical-align:1px}' +
    '.jj-grupo{border:1px solid #2ad17a55;border-radius:16px;padding:6px 6px 0;margin:0 0 9px;background:#2ad17a0c}.jj-grupo .jj-p{margin:0 0 6px;border:0;background:transparent}.jj-meu{padding:8px 10px}.jj-plateia{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0 0;font-size:12.5px;color:#bfe9d0}.jj-plateia b{font-weight:600;margin-right:6px}.jj-plateia img,.jj-plateia .jj-av{width:22px!important;height:22px!important;min-width:22px;border-radius:50%;object-fit:cover;font-size:11px!important;display:inline-grid;place-items:center}' +
    '.jj-p-acoes{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.jj-p-acoes .jj-larga{grid-column:1/-1}.jj-p .jj-p-acoes button:only-child{grid-column:1/-1}.jj-p .jj-p-acoes button{width:100%;margin:0;padding:10px 8px;border-radius:11px;font:700 13.5px system-ui,sans-serif;white-space:nowrap}.jj-p .jj-p-acoes .jj-b2{background:#ffffff17;color:#fff;border:1px solid #ffffff22}' +
    '.jj-cab{display:flex;align-items:center;gap:8px;margin:0 0 2px}.jj-cab h3{flex:1;margin:0}.jj-cab h3 span{display:inline-block;min-width:22px;padding:1px 7px;margin-left:4px;border-radius:99px;background:#2ad17a26;color:#7ff0b5;font-size:12.5px;text-align:center;vertical-align:2px}.jj-painel .jj-fechar{border:0;background:#ffffff14;color:#cfd6f5;width:30px;height:30px;border-radius:50%;font-size:14px;cursor:pointer;flex:none}.jj-vazio{margin:6px 0 12px;padding:14px;border-radius:12px;background:#ffffff08;color:#aab3d6;text-align:center;font-size:13px}' +
    '.jj-p button,.jj-conv button,.jj-tv-sair{border:0;border-radius:999px;padding:8px 13px;font:700 13px system-ui,sans-serif;cursor:pointer;background:linear-gradient(135deg,#2ad17a,#1aa0c8);color:#06121a}' +
    '.jj-p button:disabled{opacity:.45;cursor:default}' +
    '.jj-fone{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--jj-base,84px) + 50px);z-index:2147483450;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:7px 8px 7px 16px;border-radius:999px;background:#0f1428f2;color:#eef1ff;border:1px solid #2ad17a80;box-shadow:0 8px 28px #000a;font:14px/1.2 system-ui,sans-serif}.jj-fone span{min-width:0;margin-right:4px}.jj-fone b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:110px}.jj-fone small{display:block;color:#8ff0bb;font-size:12px;white-space:nowrap}.jj-fone .jj-vz{width:44px;height:44px}.jj-fone .jj-vz svg{width:21px;height:21px}.jj-fone-fim{border:0;border-radius:999px;min-height:44px;padding:0 16px;background:#e5384f;color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer}.jj-fone .jj-fone-fim b{display:inline;max-width:none}.jj-fone-fim i{display:none;font-style:normal}.jj-fone-jogo{left:auto;right:8px;transform:none;bottom:auto;gap:6px;padding:4px;background:#0f1428b3;border-color:#2ad17a55}.jj-fone-jogo span,.jj-fone-jogo .jj-fone-fim b{display:none!important}.jj-fone-jogo .jj-vz{width:36px;height:36px}.jj-fone-jogo .jj-fone-fim{min-height:36px;width:36px;padding:0}.jj-fone-jogo .jj-fone-fim i{display:inline}' +
    '.jj-conv{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483600;width:min(380px,calc(100vw - 24px));background:#101631fa;color:#fff;border:1px solid #2ad1a166;border-radius:18px;padding:16px;font:15px/1.45 system-ui,sans-serif;box-shadow:0 14px 50px #000c;display:flex;gap:12px;align-items:flex-start}' +
    '.jj-conv img{width:46px;height:46px;border-radius:50%;object-fit:cover;flex:none}.jj-conv p{margin:0 0 10px}.jj-conv .jj-acts{display:flex;gap:8px}.jj-conv .jj-nao{background:#ffffff1c;color:#fff}' +
    '.jj-aviso{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483646;background:#0b0f22f2;color:#9ff0d4;border:1px solid #2ad1a155;border-radius:99px;padding:9px 16px;font:600 13px system-ui,sans-serif;max-width:calc(100vw - 30px);text-align:center}' +
    '.jj-dois{margin-left:8px}' +
    '.jj-menu-ejs,.gx-player-top .jj-menu-ejs,.jj-tv-top .jj-menu-ejs{border:0!important;border-radius:999px!important;padding:7px 14px!important;background:linear-gradient(135deg,#ffd54a,#ff9f1a)!important;color:#241500!important;font:800 14px system-ui,sans-serif!important;cursor:pointer;box-shadow:0 0 0 2px #fff6,0 0 14px #ffb02e77!important;white-space:nowrap;flex:none;margin:0 6px}' +
    '.jj-p .jj-assistir-btn{background:#ffffff1c;color:#fff;margin-right:6px}.jj-espect{position:fixed;right:12px;top:12px;z-index:2147483500;background:#0b0f22e6;color:#ffd98a;border:1px solid #ffd54a55;border-radius:99px;padding:6px 6px 6px 12px;font:700 12.5px system-ui,sans-serif;display:flex;gap:8px;align-items:center}.jj-espect button{border:0;border-radius:99px;padding:4px 9px;background:#ffffff1f;color:#fff;font:700 12px system-ui,sans-serif;cursor:pointer}' +
    '.gx-player-top .jj-espect{position:static;padding:4px 5px 4px 10px;white-space:nowrap}' +
    '.jj-espect .jj-esp-qtd{background:transparent!important;color:#ffd98a!important;border:0;padding:0 6px 0 0!important;font:700 13px system-ui,sans-serif;cursor:pointer;white-space:nowrap}' +
    '.jj-esp-lista{position:fixed;right:12px;top:60px;z-index:2147483646;width:min(320px,calc(100vw - 24px));background:#101631f7;color:#fff;border:1px solid #ffd54a55;border-radius:16px;padding:12px;font:14px system-ui,sans-serif;box-shadow:0 12px 34px #000a}' +
    '.jj-esp-cab{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}.jj-esp-cab b{color:#ffd98a}.jj-esp-x{border:0;background:#ffffff1c;color:#fff;width:30px;height:30px;border-radius:99px;cursor:pointer;font-size:14px}' +
    '.jj-esp-item{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #ffffff14}.jj-esp-nome{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}' +
    '.jj-esp-mut{border:0;border-radius:99px;padding:7px 12px;font:700 13px system-ui,sans-serif;cursor:pointer;background:#2ad17a;color:#06121a;white-space:nowrap}.jj-esp-mut.mudo{background:#ff5b6e;color:#fff}' +
    '.jj-esp-lista small{display:block;margin-top:8px;color:#9aa3c7;font-size:12px}' +
    '.jj-selo{position:fixed;left:12px;top:12px;z-index:2147483500;background:#0b0f22e6;color:#c9f7de;border:1px solid #2ad1a155;border-radius:99px;padding:7px 8px 7px 13px;font:700 13px system-ui,sans-serif;display:flex;gap:9px;align-items:center}' +
    '.jj-selo button{border:0;border-radius:99px;padding:5px 10px;background:#ff5b6e;color:#fff;font:700 12px system-ui,sans-serif;cursor:pointer}' +
    '.jj-tv{position:fixed;inset:0;z-index:2147483400;background:#000;display:flex;flex-direction:column;color:#fff;font:14px system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}' +
    '.jj-ver{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:5;display:flex;flex-direction:column;align-items:center;gap:10px;padding:22px 28px;border:2px solid #2ad17a;border-radius:20px;background:#04121ae8;color:#9ff5c6;font:900 46px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 0 30px #2ad17a88}.jj-ver span{font:800 16px system-ui,sans-serif;color:#eaf2ff}' +
    '.jj-voz{display:inline-flex;gap:6px;align-items:center}.jj-vz{position:relative;width:34px;height:34px;padding:0!important;border:1px solid #ffffff2e!important;border-radius:50%!important;background:#141a36!important;color:#eaf2ff!important;display:inline-grid;place-items:center;cursor:pointer;flex:none}' +
    '.jj-vz svg{width:19px;height:19px}.jj-vz.on{background:#11402c!important;border-color:#2ad17a!important;color:#9ff5c6!important}.jj-vz-tela{background:#0f3340!important;border-color:#3de8ff88!important;color:#3de8ff!important}' +
    '.jj-vz.off{color:#c7cbe0!important}.jj-vz.off::after{content:"";position:absolute;inset:6px;background:linear-gradient(45deg,transparent 44%,#ff2d55 44%,#ff2d55 56%,transparent 56%),linear-gradient(-45deg,transparent 44%,#ff2d55 44%,#ff2d55 56%,transparent 56%);filter:drop-shadow(0 0 2px #000)}' +
    '.jj-vz.fala{box-shadow:0 0 0 3px #2ad17a88,0 0 14px #2ad17a;animation:jjFala .8s ease-in-out infinite alternate}@keyframes jjFala{to{box-shadow:0 0 0 5px #2ad17a44,0 0 20px #2ad17a}}' +
    '.gx-player-top .jj-selo .jj-voz{margin:0 2px}.gx-player-top .jj-selo .jj-vz{width:30px;height:30px}' +
    '.jj-chamado{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:2147483646;display:flex;gap:10px;align-items:center;max-width:min(560px,calc(100vw - 20px));padding:11px 12px 11px 16px;border-radius:14px;background:#3a0d16f5;border:1px solid #ff5b6e;color:#ffe1e5;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 10px 34px #000c;animation:jjPulo .4s ease-out}' +
    '.jj-chamado button{border:0;border-radius:99px;padding:8px 13px;font:800 13px system-ui,sans-serif;cursor:pointer;flex:none}.jj-chamado .jj-ouvir{background:#2ad17a;color:#04121a}.jj-chamado .jj-fechar{background:transparent;color:#ffb3bd;padding:6px}' +
    '@keyframes jjPulo{from{transform:translate(-50%,-14px);opacity:0}}.jj-tv.jj-cheia{position:fixed!important;inset:0!important;z-index:2147483600!important}' +
    '#jj-volume{position:fixed;z-index:2147483647;box-sizing:border-box;width:min(300px,calc(100vw - 16px));padding:14px 16px;border-radius:14px;border:1px solid #ffffff38;background:#0b0f22;color:#eaf2ff;box-shadow:0 14px 40px #000c;font:15px/1.35 system-ui,sans-serif}#jj-volume label{display:flex;justify-content:space-between;font-weight:700}#jj-volume div{display:flex;align-items:center;gap:10px}#jj-volume input{flex:1;min-width:0;height:44px;margin:0;accent-color:#ffb02e;touch-action:none}#jj-volume small{display:block;color:#b9c4e6;font-size:12.5px}' +
    '#jj-volume{max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}#jj-volume button{min-height:44px;touch-action:manipulation;-webkit-tap-highlight-color:transparent}#jj-volume input{touch-action:pan-x}' +
    '.jj-tv-top{display:flex;align-items:center;gap:10px;padding:8px 12px;background:#0b0f22}.jj-tv-top b{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jj-tv-sair{background:#ff5b6e;color:#fff}' +
    '.jj-tv video{flex:1;min-height:0;width:100%;object-fit:contain;background:#000}.jj-tv iframe.jj-motor{flex:1;min-height:0;width:100%;border:0;background:#000;display:block}' +
    '.jj-tv-msg{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);text-align:center;background:#0b0f22e6;padding:14px 18px;border-radius:14px;max-width:85vw}' +
    '.jj-som{position:absolute;right:12px;top:52px;border:0;border-radius:99px;padding:8px 12px;background:#ffd54a;color:#201600;font:700 13px system-ui,sans-serif}' +
    '.jj-pad{display:none;position:relative;height:min(42vh,260px);flex:none}.jj-tv.toque .jj-pad{display:block}' +
    '.jj-pad button{position:absolute;border:0;background:#ffffff26;color:#fff;font:800 17px system-ui,sans-serif;border-radius:50%;width:62px;height:62px;touch-action:none}.jj-pad button.on{background:#2ad17a99}' +
    '.jj-pad .q{border-radius:12px}.jj-pad .m{border-radius:99px;width:76px;height:34px;font-size:12px}.jj-pad .o{border-radius:12px;width:76px;height:38px;font-size:14px}' +
    '.gx-player-top .jj-fab{position:static;margin-left:auto;padding:6px 11px;font:700 12.5px system-ui,sans-serif;box-shadow:none;background:#12172e;color:#c9f7de;border:1px solid #2ad1a155;border-radius:999px;white-space:nowrap}' +
    '.gx-player-top>.jj-fab{background:#2ad17a!important;color:#04140a!important;border:0!important;flex:none}.jj-fab .jj-qtd{display:inline-block;min-width:18px;margin-left:6px;padding:0 5px;box-sizing:border-box;border-radius:99px;background:#04140a;color:#7ff0b5;font-size:11.5px;line-height:18px;text-align:center}' +
    '.gx-player-top>strong{min-width:0;flex:0 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gx-player-top>button{flex:none;white-space:nowrap}@media (max-width:950px){.gx-player-top>.gx-cheia-btn span{display:none}}' +
    '.jj-link-btn.jj-link-alto{margin:0 0 12px;border:0;background:#2ad17a;color:#04140a;padding:12px}' +
    '.gx-player-top .jj-selo{position:static;margin-left:auto;padding:4px 5px 4px 10px;font-size:12px;white-space:nowrap}.gx-player-top .jj-selo+.jj-fab{margin-left:0}' +
    '.gx-player-top .jj-selo button{background:#ff5b6e;color:#fff;padding:4px 9px;border-radius:99px}' +
    '@media (max-width:560px){.gx-player-top{flex-wrap:wrap!important;justify-content:flex-start!important;gap:6px!important;padding:8px 10px!important}' +
    '.gx-player-top>button,.gx-player-top>.jj-fab,.gx-player-top>.jj-selo,.gx-player-top>.jj-menu-ejs{flex:none!important;height:34px!important;box-sizing:border-box!important;margin:0!important;padding:0 11px!important;font-size:12.5px!important;display:inline-flex!important;align-items:center!important;border-radius:999px!important}' +
    '.gx-player-top>.gx-cheia-btn{order:1;width:34px!important;padding:0!important;justify-content:center}.gx-player-top>.gx-cheia-btn span{display:none}.gx-player-top>.jj-menu-ejs{order:2}.gx-player-top>.jj-selo{order:5}.gx-player-top>.jj-fab{order:3}.gx-player-top>#exitGame{order:4;margin-left:auto!important}}' +
    '@media (max-width:560px){.gx-player-top{flex-wrap:wrap}.gx-player-top>strong{flex:1 1 100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gx-player-top .jj-selo span{max-width:34vw;overflow:hidden;text-overflow:ellipsis}}' +
    '.jj-painel.jj-alto{top:56px;bottom:auto;max-height:calc(100vh - 80px)}' +
    'html.jj-jogando .jj-aviso{top:58px;bottom:auto}' +
    '.jj-link-btn{display:block;width:100%;margin:4px 0 0;border:1px dashed #2ad1a199;border-radius:12px;padding:10px;background:#2ad17a1a;color:#c9f7de;font:700 13.5px system-ui,sans-serif;cursor:pointer}.jj-link-btn:disabled{opacity:.45;cursor:default}' +
    '.jj-linkbox small{color:#aab3d6}.jj-link-url{width:100%;box-sizing:border-box;border:1px solid #ffffff2a;border-radius:10px;background:#070a1a;color:#9ff0d4;padding:8px 10px;font:13px ui-monospace,monospace}' +
    '.jj-zap{border-radius:999px;padding:8px 13px;font:700 13px system-ui,sans-serif;background:#25d366;color:#04140a;text-decoration:none}.jj-conv .jj-share{background:#ffffff1c;color:#fff}' +
    '.jj-dica{padding:6px 12px;background:#0b0f22;color:#9fb0e8;font-size:12px;text-align:center}.jj-tv.toque .jj-dica{display:none}';
  css += '#bnav>.jj-fab.jj-na-nav{background:#000!important;color:#fff!important;border-color:rgba(255,255,255,.22)!important}'+
    '#bnav>.jj-fab.jj-na-nav i{background:#898d94!important;box-shadow:none!important}'+
    '#bnav>.jj-fab.jj-na-nav.jj-online-ativo i{background:#2ad17a!important;box-shadow:0 0 5px rgba(42,209,122,.4)!important}'+
    '#bnav>.jj-fab.jj-na-nav.jj-online-ativo{animation:jj-online-botao-pulso 2.3s ease-in-out infinite}'+
    '@keyframes jj-online-botao-pulso{0%,100%{filter:drop-shadow(0 0 1px rgba(42,209,122,.12))}50%{filter:drop-shadow(0 0 7px rgba(42,209,122,.5))}}'+
    '@media(prefers-reduced-motion:reduce){#bnav>.jj-fab.jj-na-nav.jj-online-ativo{animation:none;filter:drop-shadow(0 0 3px rgba(42,209,122,.3))}}';
  function pronto(f) { if (document.body) f(); else addEventListener('DOMContentLoaded', f); }
  pronto(function () { var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); });
  var avisoT = 0;
  function aviso(txt) {
    pronto(function () {
      var n = document.querySelector('.jj-aviso'); if (!n) { n = document.createElement('div'); n.className = 'jj-aviso'; }
      var dono = document.fullscreenElement || document.webkitFullscreenElement || document.body; if (n.parentNode !== dono) dono.appendChild(n);   // em tela cheia o aviso aparece dentro dela
      n.textContent = txt; clearTimeout(avisoT); avisoT = setTimeout(function () { n.remove(); }, 6000);
    });
  }
  function avatar(p) { return p.foto ? '<img src="' + esc(p.foto) + '" alt="" referrerpolicy="no-referrer">' : '<span class="jj-av">' + esc(primeiroNome(p.nome)[0]) + '</span>'; }

  // Bolinha azul em "Jogos" quando há alguém jogando ou no saguão (na página de Jogos): na barrinha de baixo, em todas
  // as páginas, e na linha "Jogos" da página inicial (2026-12-12). Azul à esquerda do ícone; a vermelha de novidade fica à direita.
  function noSaguao(p) { return !!(p.jogo && p.jogo.name) || !!p.convidado || /^\/jogos(\.html)?$|^\/balitu-?b?trap/.test(p.pagina || ''); }
  function pontoJogos() {
    pronto(function () {
      var lugares = [], aba = document.querySelector('#bnav a[href="/jogos.html"]'), linha = document.querySelector('a.it[href="/jogos.html"]');
      if (aba) lugares.push([aba, aba]);
      if (linha && /^\/(index\.html)?$/.test(location.pathname)) lugares.push([linha, linha.querySelector('.ic') || linha]);
      if (!lugares.length) return;
      if (!document.getElementById('jj-ponto-css')) { var st = document.createElement('style'); st.id = 'jj-ponto-css'; st.textContent = '.jj-ponto-azul{position:absolute;bottom:-3px;right:-3px;width:14px;height:14px;border-radius:50%;background:#2196ff;box-shadow:0 0 0 2px #fff,0 0 10px #2196ffcc;z-index:6;pointer-events:none;animation:jjPontoAz 1.6s ease-in-out infinite}#bnav a>.jj-ponto-azul{top:4px;bottom:auto;right:calc(50% + 7px);width:10px;height:10px;box-shadow:0 0 0 1.5px #fff,0 0 8px #2196ffcc}@keyframes jjPontoAz{0%,100%{transform:scale(1)}50%{transform:scale(1.25)}}@media(prefers-reduced-motion:reduce){.jj-ponto-azul{animation:none}}'; document.head.appendChild(st); }
      var quem = pessoas.filter(noSaguao), texto = quem.map(function (p) { return primeiroNome(p.nome) + (p.jogo && p.jogo.name ? ' (jogando ' + limpo(p.jogo.name) + ')' : ' (no saguão)'); }).join(', ');
      lugares.forEach(function (l) {
        var a = l[0], ic = l[1], b = ic.querySelector(':scope>.jj-ponto-azul');
        if (!quem.length) { if (b) { b.remove(); a.removeAttribute('title'); } a.removeAttribute('data-jj-jogando'); return; }
        if (!b) { b = document.createElement('i'); b.className = 'jj-ponto-azul'; b.setAttribute('role', 'img'); ic.appendChild(b); if (getComputedStyle(ic).position === 'static') ic.style.position = 'relative'; }
        b.setAttribute('aria-label', 'Tem gente nos Jogos: ' + texto);
        a.setAttribute('data-jj-jogando', String(quem.length)); a.title = 'Nos Jogos agora: ' + texto;
      });
    });
  }

  // Balão "Online agora" e lista de quem está online: em todas as páginas do site desde 2026-12-12 (antes, só nos Jogos).
  // Fora dos Jogos a lista serve para conversar, assistir e pedir para jogar; para chamar alguém, leva aos Jogos.
  var comBalao = naPaginaDeJogos || (!CONV && window.top === window);
  // A posição é guardada como proporção da área livre para caber em telas diferentes.
  var chaveBalao = 'balitu-online-posicao', posBalao = null, arrastoBalao = null;
  try { var posSalva = JSON.parse(localStorage.getItem(chaveBalao) || 'null'); if (posSalva && Number.isFinite(posSalva.x) && Number.isFinite(posSalva.y)) posBalao = posSalva; } catch (e) {}
  function limitarBalao(x, y, largura, altura) {
    return {x: Math.max(8, Math.min(Math.max(8, innerWidth - largura - 8), x)), y: Math.max(8, Math.min(Math.max(8, innerHeight - altura - 8), y))};
  }
  function guardarBalao(x, y, largura, altura, apenasMemoria) {
    posBalao = {x: (x - 8) / Math.max(1, innerWidth - largura - 16), y: (y - 8) / Math.max(1, innerHeight - altura - 16)};
    if (!apenasMemoria) try { localStorage.setItem(chaveBalao, JSON.stringify(posBalao)); } catch (e) {}
  }
  function alvoBalaoMusica() { return document.getElementById('musicPresence'); }
  function posicionarPainelBalao(fab) {
    var painel = document.querySelector('.jj-painel');
    if (!painel) return;
    if (fab.parentNode === alvoBalaoMusica()) {
      var caixa = fab.getBoundingClientRect(), larguraMusica = Math.min(340, innerWidth - 16);
      var playerMusica = document.getElementById('player'), navMusica = document.getElementById('bnav');
      var limiteMusica = innerHeight;
      if (navMusica && getComputedStyle(navMusica).position === 'fixed') limiteMusica = Math.min(limiteMusica, navMusica.getBoundingClientRect().top);
      if (playerMusica && !playerMusica.hidden) limiteMusica = Math.min(limiteMusica, playerMusica.getBoundingClientRect().top);
      var topoMusica = Math.min(caixa.bottom + 8, Math.max(8, limiteMusica - 48));
      painel.style.width = larguraMusica + 'px';
      painel.style.left = Math.max(8, Math.min(innerWidth - larguraMusica - 8, caixa.right - larguraMusica)) + 'px';
      painel.style.top = topoMusica + 'px'; painel.style.right = 'auto'; painel.style.bottom = 'auto';
      painel.style.maxHeight = Math.max(40, Math.min(innerHeight * 0.6, limiteMusica - topoMusica - 8)) + 'px';
      return;
    }
    if (fab.parentNode !== document.body || !posBalao) return;
    var r = fab.getBoundingClientRect(), largura = Math.min(340, innerWidth - 16);
    painel.style.width = largura + 'px'; painel.style.right = 'auto'; painel.style.bottom = 'auto';
    var acima = Math.max(0, r.top - 16), abaixo = Math.max(0, innerHeight - r.bottom - 16), espaco = Math.max(acima, abaixo);
    painel.style.maxHeight = Math.max(80, Math.min(innerHeight * 0.6, espaco)) + 'px';
    var altura = painel.getBoundingClientRect().height;
    var p = limitarBalao(r.right - largura, acima >= abaixo ? r.top - altura - 8 : r.bottom + 8, largura, altura);
    painel.style.left = p.x + 'px'; painel.style.top = p.y + 'px';
  }
  function posicionarBalao(fab) {
    var movel = fab.parentNode === document.body && !!posBalao;
    fab.classList.toggle('jj-balao-movel', movel);
    if (!movel) { ['left', 'top', 'right', 'bottom'].forEach(function (k) { fab.style.removeProperty(k); }); return; }
    var r = fab.getBoundingClientRect(), p = limitarBalao(8 + posBalao.x * Math.max(1, innerWidth - r.width - 16), 8 + posBalao.y * Math.max(1, innerHeight - r.height - 16), r.width, r.height);
    fab.style.left = p.x + 'px'; fab.style.top = p.y + 'px'; fab.style.right = 'auto'; fab.style.bottom = 'auto';
    posicionarPainelBalao(fab);
  }
  function ativarArrastoBalao(fab) {
    if (fab.dataset.arrastoAtivo) return;
    fab.dataset.arrastoAtivo = '1';
    var ignorarClique = false;
    fab.addEventListener('pointerdown', function (e) {
      if (fab.parentNode !== document.body || e.button !== 0 || !e.isPrimary) return;
      var r = fab.getBoundingClientRect(); ignorarClique = false;
      arrastoBalao = {id: e.pointerId, x: e.clientX, y: e.clientY, left: r.left, top: r.top, largura: r.width, altura: r.height, moveu: false};
      try { fab.setPointerCapture(e.pointerId); } catch (x) {}
    });
    fab.addEventListener('pointermove', function (e) {
      var a = arrastoBalao; if (!a || a.id !== e.pointerId) return;
      var dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (!a.moveu && Math.hypot(dx, dy) < 6) return;
      a.moveu = true; e.preventDefault();
      var p = limitarBalao(a.left + dx, a.top + dy, a.largura, a.altura);
      fab.classList.add('jj-balao-movel'); fab.style.left = p.x + 'px'; fab.style.top = p.y + 'px'; fab.style.right = 'auto'; fab.style.bottom = 'auto';
      guardarBalao(p.x, p.y, a.largura, a.altura, true); posicionarPainelBalao(fab);
    });
    function terminar(e) { if (!arrastoBalao || arrastoBalao.id !== e.pointerId) return; ignorarClique = arrastoBalao.moveu; if (ignorarClique && posBalao) try { localStorage.setItem(chaveBalao, JSON.stringify(posBalao)); } catch (x) {} arrastoBalao = null; }
    fab.addEventListener('pointerup', terminar); fab.addEventListener('pointercancel', terminar); fab.addEventListener('lostpointercapture', terminar);
    fab.addEventListener('click', function (e) { if (ignorarClique && e.detail !== 0) { ignorarClique = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    fab.addEventListener('keydown', function (e) {
      if (fab.parentNode !== document.body || !e.altKey || !/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return;
      e.preventDefault(); var r = fab.getBoundingClientRect(), p = limitarBalao(r.left + (e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0), r.top + (e.key === 'ArrowDown' ? 16 : e.key === 'ArrowUp' ? -16 : 0), r.width, r.height);
      guardarBalao(p.x, p.y, r.width, r.height); posicionarBalao(fab);
    });
  }
  addEventListener('resize', function () { var fab = document.querySelector('.jj-fab'); if (fab && posBalao) posicionarBalao(fab); });
  // Fora dos Jogos: o balão sobe quando há um botão ou barra fixa no lugar dele e some com vídeo, janela ou foto em tela cheia.
  function lugarBalao() {
    var fab = document.querySelector('.jj-fab'); if (!fab || naPaginaDeJogos || document.hidden) return;
    if (fab.parentNode === alvoBalaoMusica()) { fab.style.display = ''; posicionarPainelBalao(fab); return; }
    if (posBalao) { if (!arrastoBalao) posicionarBalao(fab); fab.style.display = ''; return; }
     var H = innerHeight, W = innerWidth, nav = document.getElementById('bnav'), some = !!nav && !nav.offsetHeight, base = 84;
     if (nav && fab.parentNode !== nav) { nav.appendChild(fab); fab.classList.add('jj-na-barra', 'jj-na-nav'); }
    if (/^\/balitu-?b?trap/.test(location.pathname)) { var pt = document.getElementById('panel'); if (pt && pt.hidden) some = true; }   // jogando o Trap: os controles ficam nesse canto
    if (!some) for (var volta = 0; volta < 4; volta++) {
      var topo = H, pontos = [[W - 20, base + 4], [W - 20, base + 36], [W - 80, base + 20], [W - 150, base + 4], [W - 150, base + 36]];
      pontos.forEach(function (q) {
        document.elementsFromPoint(q[0], H - q[1]).forEach(function (el) {
          if (el.closest('.jj-fab,.jj-painel,.jj-fone,.jj-aviso,.jj-conv,.jj-selo,#bnav')) return;
          if (el.matches('video') && !el.paused) { some = true; return; }
          if (el.matches('textarea,input')) { topo = Math.min(topo, el.getBoundingClientRect().top); return; }
          for (var x = el; x && x !== document.body && x !== document.documentElement; x = x.parentElement) {
            var cs = getComputedStyle(x); if (cs.position !== 'fixed') continue;
            var b = x.getBoundingClientRect();
            if (b.height > H * 0.6) { if (b.width > W * 0.6 && (x.matches('dialog,[role=dialog],[aria-modal=true]') || x.querySelector('video,[role=dialog]') || Number(cs.zIndex) >= 50)) some = true; }
            else if (Number(cs.opacity) > 0.1) topo = Math.min(topo, b.top);
            break;
          }
        });
      });
      if (topo >= H || some) break;
      var novo = Math.ceil(H - topo) + 8; if (novo <= base || novo > H * 0.6) break; base = novo;
    }
    document.documentElement.style.setProperty('--jj-base', base + 'px');
    fab.style.display = some ? 'none' : ''; if (some && painelAberto) { painelAberto = false; desenharOnline(); }
    // Folga no fim da página para o balão não ficar em cima do último item.
    var alta = document.documentElement.scrollHeight > H + 160; document.documentElement.classList.toggle('jj-folga', alta && !some);
  }
  if (comBalao && !naPaginaDeJogos) { setInterval(lugarBalao, 1000); addEventListener('resize', lugarBalao); }
  function desenharOnline() {
    if (!comBalao) return;
    pronto(function () {
      var fab = document.querySelector('.jj-fab');
      if (!fab) { fab = document.createElement('button'); fab.type = 'button'; fab.className = 'jj-fab'; fab.onclick = function () { painelAberto = !painelAberto; desenharOnline(); }; document.body.appendChild(fab); }
      // Com o jogo aberto, o botão vai para a barra de cima do jogo (não fica por cima dos controles da tela).
      var barra = barraDoJogo(), nav = document.getElementById('bnav'), musica = alvoBalaoMusica();
      if (musica) {
        if (fab.parentNode !== musica) musica.appendChild(fab);
        fab.classList.add('jj-na-barra'); fab.classList.remove('jj-na-nav', 'jj-balao-movel');
      }
      else if (barra) { if (fab.parentNode !== barra) barra.insertBefore(fab, document.getElementById('exitGame')); fab.classList.add('jj-na-barra'); fab.classList.remove('jj-na-nav'); }
      else if (nav) { if (fab.parentNode !== nav) nav.appendChild(fab); fab.classList.add('jj-na-barra', 'jj-na-nav'); }
      else { if (fab.parentNode !== document.body) document.body.appendChild(fab); fab.classList.remove('jj-na-barra', 'jj-na-nav'); }
      ativarArrastoBalao(fab);
      fab.innerHTML = barra ? '👥 Convidar' + (pessoas.length ? '<b class="jj-qtd">' + pessoas.length + '</b>' : '') : '<i></i>Online agora · ' + pessoas.length;
      if (!barra && !onlineCarregado) fab.innerHTML = fab.innerHTML.replace(/\d+$/, '…');
      fab.classList.toggle('jj-online-ativo', !barra && onlineCarregado && pessoas.length > 0);
      fab.title = musica ? 'Ver pessoas online' : barra ? 'Convidar alguém para jogar com você' + (pessoas.length ? ' (' + pessoas.length + ' online agora)' : '') : 'Arraste para mover. Use Alt e as setas para mover pelo teclado.';
      if (!barra && !onlineCarregado) fab.title = 'Conectando para mostrar quem est\u00e1 online.';
      posicionarBalao(fab);
      var painel = document.querySelector('.jj-painel');
      fab.setAttribute('aria-expanded', String(painelAberto));
      if (!painelAberto) { if (painel) painel.remove(); lugarBalao(); return; }
      if (!painel) { painel = document.createElement('div'); painel.className = 'jj-painel'; document.body.appendChild(painel); }
      painel.classList.toggle('jj-alto', !!barra);
      if (barra || !posBalao) ['left', 'right', 'bottom', 'width'].forEach(function (k) { painel.style.removeProperty(k); });
      // Logo abaixo da barra do jogo, que no celular pode ter duas ou três linhas.
      var baixo = barra ? Math.round(barra.getBoundingClientRect().bottom) + 8 : 0;
      painel.style.top = barra ? baixo + 'px' : ''; painel.style.maxHeight = barra ? 'calc(100dvh - ' + (baixo + 12) + 'px)' : '';
      var g = jogoEscolhido();
      var podeChamar = g && !partida;
      var botaoLink = '<button type="button" class="jj-link-btn"' + (g ? '' : ' disabled') + '>🔗 ' + (!g ? 'Escolha um jogo para convidar por link' : partida ? 'Convidar por link para assistir' : 'Convidar qualquer pessoa por link') + '</button>';
      // Cartão por pessoa: foto + nome + onde está; embaixo, botões do mesmo tamanho (nada espremido ao lado do nome).
      var cartao = function (p) {
        var joga = !!(p.jogo && p.jogo.name && !p.convidado);
        var desenho = !!p.rabiscalituRoom;
        var comigo = conversa && conversa.com.email === p.email;
        var falar = '<button type="button" class="jj-b2" data-falar="' + esc(p.email) + '"' + (partida ? ' disabled' : '') + '>' + (comigo ? '📞 Desligar' : '🎤 Conversar') + '</button>';
        var acoes = desenho
          ? '<button type="button" class="jj-b1" data-assistir-rabiscalitu="' + esc(p.rabiscalituRoom) + '">👀 Assistir</button>' + falar
          : joga
          ? '<button type="button" class="jj-b2" data-ver="' + esc(p.email) + '"' + (partida || assistindo ? ' disabled' : '') + '>👀 Assistir</button>' +
            '<button type="button" class="jj-b1" data-pedir="' + esc(p.email) + '"' + (partida ? ' disabled' : '') + '>🎮 Pedir para jogar</button>' + falar.replace('jj-b2', 'jj-b2 jj-larga')
          : !naPaginaDeJogos ? falar.replace('jj-b2', 'jj-b1') + '<button type="button" class="jj-b2" data-jogos="1">🎮 Ir aos Jogos</button>'
          : falar + '<button type="button" class="jj-b1" data-chamar="' + esc(p.email) + '"' + (podeChamar ? '' : ' disabled') + '>🎮 Chamar para jogar</button>';
        return '<div class="jj-p' + (desenho ? ' jj-rabisco' : joga ? ' jj-joga' : '') + '"><div class="jj-p-top">' + avatar(p) + '<div class="jj-p-tx"><b>' + esc(p.nome) + '</b><small>' +
          (desenho ? '<i class="jj-vivo"></i>Desenhando <em>no Rabiscalitu</em>' : joga ? '<i class="jj-vivo"></i>Jogando <em>' + esc(limpo(p.jogo.name)) + '</em>' : esc(onde(p))) + '</small></div></div>' +
          '<div class="jj-p-acoes">' + acoes + '</div></div>';
      };
      // Grupo (2026-12-14, pedido do Alaor): quem joga e quem está assistindo ficam num balão só, com "Entrar no grupo".
      var plateia = function (email) { return pessoas.filter(function (x) { return x.vendo === email && x.email !== email; }); };
      var noGrupo = {}; pessoas.forEach(function (p) { if (p.vendo && pessoas.some(function (x) { return x.email === p.vendo && x.jogo && x.jogo.name; })) noGrupo[p.email] = 1; });
      var meus = pessoas.filter(function (p) { return p.vendo === eu; });
      meus.forEach(function (p) { noGrupo[p.email] = 1; });
      var grupoHtml = function (p) {
        var v = plateia(p.email); if (!v.length) return cartao(p);
        var euNele = assistindo && assistindo.alvo.email === p.email;
        var entrar = euNele ? '<button type="button" class="jj-b2 jj-larga" disabled>✅ Você está no grupo</button>'
          : '<button type="button" class="jj-b1 jj-larga" data-ver="' + esc(p.email) + '"' + (partida ? ' disabled' : '') + '>👥 Entrar no grupo</button>';
        return '<div class="jj-grupo">' + cartao(p).replace('<div class="jj-p-acoes">', '<div class="jj-plateia">👀 Assistindo: ' + v.map(function (x) { return avatar(x) + '<b>' + esc(x.nome) + '</b>'; }).join('') + '</div><div class="jj-p-acoes">' + entrar) + '</div>';
      };
      var lista = pessoas.filter(function (p) { return !noGrupo[p.email]; }).map(grupoHtml).join('') +
        (meus.length ? '<div class="jj-grupo jj-meu"><div class="jj-plateia">👀 Assistindo você: ' + meus.map(function (x) { return avatar(x) + '<b>' + esc(x.nome) + '</b>'; }).join('') + '</div></div>' : '');
      painel.innerHTML = '<div class="jj-cab"><h3>Quem está online <span>' + pessoas.length + '</span></h3><button type="button" class="jj-fechar" aria-label="Fechar">✕</button></div>' +
        '<p class="jj-sub">' + (partida ? 'Você já está jogando a 2. Quem abrir o link agora entra para assistir.' : g ? 'Chame alguém para jogar <b>' + esc(limpo(g.name)) + '</b> com você.' : naPaginaDeJogos ? 'Converse por voz com quem está online enquanto escolhem um jogo, ou assista quem está jogando.' : 'Converse por voz, assista aos jogos e veja desenhos no Rabiscalitu.') + '</p>' + (!naPaginaDeJogos ? '' : barra ? botaoLink.replace('jj-link-btn', 'jj-link-btn jj-link-alto') : '') +
        (pessoas.length ? '<div class="jj-lista">' + lista + '</div>' : '<p class="jj-vazio">Ninguém mais está com o site aberto agora.</p>') +
        (barra || !naPaginaDeJogos ? '' : botaoLink);
      posicionarPainelBalao(fab);
       if (!onlineCarregado) {
         var contagemOnline = painel.querySelector('.jj-cab h3 span');
         if (contagemOnline) contagemOnline.textContent = '…';
         var carregandoOnline = painel.querySelector('.jj-vazio');
         if (carregandoOnline) carregandoOnline.textContent = 'Conectando para mostrar quem est\u00e1 online…';
       }
       painel.querySelector('.jj-fechar').onclick = function () { painelAberto = false; desenharOnline(); };
      painel.querySelectorAll('[data-jogos]').forEach(function (b) { b.onclick = function () { location.href = '/jogos.html'; }; });
      if (painel.querySelector('.jj-link-btn')) painel.querySelector('.jj-link-btn').onclick = function () { var j = jogoEscolhido(); if (!j) { aviso('Escolha um jogo primeiro.'); return; } if (!mandar({t: 'criar-link', jogo: jogoDe(j)})) aviso('Sem conexão com o saguão agora. Tente de novo em instantes.'); else aviso('Criando o link…'); };
      painel.querySelectorAll('[data-falar]').forEach(function (b) { b.onclick = function () { var p = pessoas.filter(function (x) { return x.email === b.dataset.falar; })[0]; if (conversa && conversa.com.email === b.dataset.falar) foneDesligar(true); else if (p) conversar(p); }; });
      painel.querySelectorAll('[data-pedir]').forEach(function (b) { b.onclick = function () { var p = pessoas.filter(function (x) { return x.email === b.dataset.pedir; })[0]; if (p) pedirParaJogar(p); }; });
      painel.querySelectorAll('[data-ver]').forEach(function (b) { b.onclick = function () { var p = pessoas.filter(function (x) { return x.email === b.dataset.ver; })[0]; if (p) assistir(p); }; });
      painel.querySelectorAll('[data-assistir-rabiscalitu]').forEach(function (b) { b.onclick = function () { var room = String(b.dataset.assistirRabiscalitu || '').toUpperCase(); if (!/^[A-Z0-9_-]{12}$/.test(room)) return; try { sessionStorage.setItem('balitu-rabiscalitu-watch', room); location.href = '/rabiscalitu.html'; } catch (x) { aviso('Não consegui abrir o desenho neste aparelho.'); } }; });
      painel.querySelectorAll('[data-chamar]').forEach(function (b) { b.onclick = function () { var p = pessoas.filter(function (x) { return x.email === b.dataset.chamar; })[0]; if (p) chamar(p); }; });
    });
  }
  window.addEventListener('balitu-online-open', function () { painelAberto = true; desenharOnline(); });
  // Em tela cheia o navegador só mostra o que está DENTRO do jogo: o painel, o link e os avisos de convite vão para lá
  // (e voltam ao sair). Sem isso o botão de convidar parecia não fazer nada.
  function acompanharTelaCheia() {
    var cheia = document.fullscreenElement || document.webkitFullscreenElement;
    var dono = cheia && !cheia.contains(document.body) && !/^(VIDEO|IFRAME|CANVAS)$/.test(cheia.tagName) ? cheia : document.body;
    document.querySelectorAll('.jj-painel,.jj-conv,.jj-esp-lista,.jj-fone').forEach(function (n) { if (n.parentNode !== dono && (n.parentNode === document.body || dono === document.body)) dono.appendChild(n); });
  }
  if (naPaginaDeJogos) pronto(function () {
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (e) { document.addEventListener(e, acompanharTelaCheia); });
    if (window.MutationObserver) new MutationObserver(function () { if (document.fullscreenElement || document.webkitFullscreenElement) acompanharTelaCheia(); }).observe(document.body, {childList: true});
  });
  function barraDoJogo() { var pl = document.getElementById('player'); return pl && !pl.hidden ? pl.querySelector('.gx-player-top') : null; }
  // jj-vigia-barra (2026-12-13): quando o jogo abre/fecha, o balão 'Online agora' muda de lugar na hora (antes só mudava quando a lista de online mudava e ficava em cima dos botões do controle).
  setInterval(function () { var fab = document.querySelector('.jj-fab'); if (!fab) return; var b = alvoBalaoMusica() || barraDoJogo(); if (b ? fab.parentNode !== b : fab.parentNode !== document.body) desenharOnline(); }, document.documentElement.classList.contains('gx-tv') ? 3000 : 700);
  // Botão "☰ Menu" (abre o menu do emulador: som, controle na tela, opções) bem à vista na barra de cima.
  function botaoMenu(emu) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'jj-menu-ejs'; b.innerHTML = '☰ Menu'; b.title = 'Som do jogo e meus botões';
    b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var x = emu(); if (partida) { menuVolume(partida, x, b); return; } if (x && typeof x.setVolume === 'function') menuVolume(null, x, b); else aviso('O jogo ainda está abrindo.'); };   // 2026-12-15 (pedido do Alaor): o Menu abre só o som do jogo e o botão dos meus controles
    return b;
  }
  function menuNaBarra() {
    var barra = barraDoJogo(); if (!barra || barra.querySelector('.jj-menu-ejs')) return;
    barra.insertBefore(botaoMenu(function () { return window.EJS_emulator; }), barra.querySelector('.jj-fab') || document.getElementById('exitGame'));
  }
  // Quando o jogo abre ou fecha, reposiciona o botão de quem está online e o selo da partida.
  if (naPaginaDeJogos) pronto(function () {
    var pl = document.getElementById('player'); if (!pl || !window.MutationObserver) return;
    new MutationObserver(function () { menuNaBarra(); contarOnde(); setTimeout(contarOnde, 1500); desenharOnline(); foneLugar(); if (partida && partida.papel === 'p1' && partida.ligado) selo(partida); document.documentElement.classList.toggle('jj-jogando', !pl.hidden); })
      .observe(pl, {attributes: true, attributeFilter: ['hidden']});
    // Jogo aberto direto pelo link ("Continue de onde parou"): ele já estava na tela antes deste aviso começar.
    if (!pl.hidden) { menuNaBarra(); desenharOnline(); document.documentElement.classList.add('jj-jogando'); }
  });
  function jogoEscolhido() { if (!naPaginaDeJogos) return partida ? partida.jogo : null; try { return partida ? partida.jogo : (jogandoAgora() || (typeof selected !== 'undefined' ? selected : null)); } catch (e) { return null; } }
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
      n.innerHTML = '<div style="flex:1;min-width:0"><p><b>🔗 Link para jogar ' + esc(jogo) + '</b><br><small>' + (partida ? 'Quem abrir escreve só o nome e pode assistir agora.' : 'Quem abrir escreve só o nome e entra como jogador 2.') + ' Vale 24 horas. Quando a pessoa chegar, aparece um aviso aqui.</small></p>' +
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
  var convidadosAvisados = {}, convChegou = {}, convEscolhe = {};
  function chegouConvidado(m) {
    var de = m.de || {}; if (!de.email) return;
    convChegou[de.cid] = m;
    setTimeout(function () { if (!convEscolhe[de.cid]) avisoConvidado(m); }, 3000);
  }
  function avisoConvidado(m, pediu) {
    var de = m.de || {}; if (!de.email || convidadosAvisados[de.cid]) return;
    // Já estou jogando com essa pessoa (ela só reconectou) ou ela está assistindo: não pergunta de novo.
    // (O convidado ganha um endereço novo a cada vez que reconecta: compara também pelo nome.)
    var mesmo = function (q) { return q && (q.email === de.email || (/^convidado:/.test(q.email || '') && /^convidado:/.test(de.email) && q.nome === de.nome)); };
    if (partida && mesmo(partida.outro)) { partida.outro.email = de.email; partida.outro.cid = de.cid; return; }
    if (!pediu && Object.keys(espectadores).some(function (k) { return mesmo(espectadores[k].quem); })) return;   // assistindo: só se pedir para jogar
    convidadosAvisados[de.cid] = 1;
    var auto = false; try { auto = sessionStorage.getItem('jj-iniciar-convidado') === de.email; if (auto) sessionStorage.removeItem('jj-iniciar-convidado'); } catch (e) {}
    var comecar = function () {
      if (partida) { aviso('Termine a partida atual antes de chamar ' + primeiroNome(de.nome) + '.'); return; }
      if (!naPaginaDeJogos) { try { sessionStorage.setItem('jj-iniciar-convidado', de.email); } catch (e) {} location.href = '/jogos.html'; return; }
      if (!jogandoAgora() && m.jogo) { try { var g = (typeof games !== 'undefined' && games.get && games.get(m.jogo.id)) || m.jogo; selected = g; } catch (e) {} }
      chamar({email: de.email, nome: de.nome, foto: '', cid: de.cid});
    };
    if (auto && naPaginaDeJogos) { setTimeout(comecar, 600); return; }
    pronto(function () {
      var n = document.createElement('div'); n.className = 'jj-conv'; n.dataset.id = 'link-' + de.cid; n.dataset.email = de.email;
      n.innerHTML = '<div><p><b>' + esc(primeiroNome(de.nome)) + (/^convidado:/.test(de.email) ? '</b> abriu o seu link e está esperando para jogar' + (m.jogo && m.jogo.name ? ' <b>' + esc(limpo(m.jogo.name)) + '</b>' : '') + ' (convidado, jogador 2).' : '</b> quer jogar com você' + (jogandoAgora() ? ' <b>' + esc(limpo(jogandoAgora().name)) + '</b>' : '') + ' (jogador 2).') + '</p>' +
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
  function transmissao(p, emu, viva, semGancho, nitida) {
    viva = viva || function () { return partida === p; };
    var c = document.createElement('canvas'), g = c.getContext('2d', {alpha: false});
    var origem = function () { return emu.canvas || document.querySelector('#game canvas'); };
    // Tamanho FIXO durante a partida inteira: se a tela do jogo mudar de tamanho (girar o celular, tela cheia, barra do
    // navegador), a imagem enviada continua igual e só é encaixada dentro dela. Mudar o tamanho no meio trava o vídeo
    // em muitos celulares (era o "joga um tempo e depois a tela do convidado trava").
    // 576×432 (4:3, o formato das TVs dos videogames): com o celular deitado a imagem ia em 960×480, quase tudo faixa
    // preta, e o codificador do celular não dava conta (caía para ~30 quadros/s e soltava quadro pesado toda hora).
    // 448×336 já é quase o dobro da imagem do Super Nintendo (256×224): não perde detalhe e alivia o celular.
    c.width = 448; c.height = 336;
    // Para quem assiste: o dobro exato do Super Nintendo (256×224 → 512×448), com os pixels nítidos, sem borrar.
    if (nitida) { c.width = 512; c.height = 448; g.imageSmoothingEnabled = false; }
    function medir() {}
    // Recorta só a área do jogo: a tela do emulador tem faixas pretas em volta da imagem do videogame. De tempos em
    // tempos procura onde há imagem (numa cópia pequenina) e vai juntando: a área só cresce, então cena escura não corta nada.
    var mini = document.createElement('canvas'), mg = mini.getContext('2d', {willReadFrequently: true}), caixa = null, caixaDe = '', olhadoEm = 0;
    function procurarJogo(o, ow, oh) {
      var chave = ow + 'x' + oh; if (chave !== caixaDe) { caixa = null; caixaDe = chave; olhadoEm = 0; }
      var agora = Date.now(); if (agora - olhadoEm < (caixa ? 1500 : 300)) return; olhadoEm = agora;
      try {
        var mw = 96, mh = Math.max(8, Math.round(96 * oh / ow)); mini.width = mw; mini.height = mh;
        mg.drawImage(o, 0, 0, mw, mh); var d = mg.getImageData(0, 0, mw, mh).data;
        var x0 = mw, y0 = mh, x1 = -1, y1 = -1;
        for (var y = 0; y < mh; y++) for (var x = 0; x < mw; x++) { var i = (y * mw + x) * 4; if (d[i] + d[i + 1] + d[i + 2] > 36) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        if (x1 < 0) return;
        var nx = (x0 - 1) / mw * ow, ny = (y0 - 1) / mh * oh, nw = (x1 + 2) / mw * ow - nx, nh = (y1 + 2) / mh * oh - ny;
        if (caixa) { var ax = Math.min(caixa.x, nx), ay = Math.min(caixa.y, ny); nw = Math.max(caixa.x + caixa.w, nx + nw) - ax; nh = Math.max(caixa.y + caixa.h, ny + nh) - ay; nx = ax; ny = ay; }
        nx = Math.max(0, nx); ny = Math.max(0, ny); nw = Math.min(ow - nx, nw); nh = Math.min(oh - ny, nh);
        if (nw * nh > ow * oh * 0.12) caixa = {x: nx, y: ny, w: nw, h: nh};
      } catch (e) {}
    }
    var ultimaCaixa = '';
    function desenhar(o) {
      var ow = o.videoWidth || o.width, oh = o.videoHeight || o.height; if (!ow || !oh) return;
      procurarJogo(o, ow, oh);
      var sx = 0, sy = 0, sw = ow, sh = oh; if (caixa) { sx = caixa.x; sy = caixa.y; sw = caixa.w; sh = caixa.h; }
      var esc = Math.min(c.width / sw, c.height / sh), dw = Math.round(sw * esc), dh = Math.round(sh * esc), dx = (c.width - dw) >> 1, dy = (c.height - dh) >> 1;
      var k = [sx, sy, sw, sh].map(Math.round).join(',');
      if (k !== ultimaCaixa || dw !== c.width || dh !== c.height) { g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); ultimaCaixa = k; }
      g.drawImage(o, sx, sy, sw, sh, dx, dy, dw, dh);
    }
    // A imagem do emulador vem por um "vídeo da tela do jogo" feito pelo próprio navegador (captureStream): ele grava
    // cada quadro na hora em que aparece, então funciona também no celular, onde copiar a tela direto saía preto.
    var espelho = null;
    try {
      var o0 = origem();
      if (o0 && o0.captureStream) {
        espelho = document.createElement('video'); espelho.muted = true; espelho.playsInline = true; espelho.setAttribute('playsinline', '');
        espelho.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
        espelho.srcObject = o0.captureStream(60); document.body.appendChild(espelho); espelho.play().catch(function () {});
      }
    } catch (e) { espelho = null; }
    var stream = c.captureStream(0), track = stream.getVideoTracks()[0], ultimo = 0;
    try { track.contentHint = 'motion'; } catch (e) {}
    // Ritmo certo: com o "vídeo da tela do jogo", desenha e manda cada quadro NOVO do emulador assim que ele sai
    // (requestVideoFrameCallback), sem repetir nem pular quadro — quadro repetido/pulado era a "engasgada" do Pateta andando.
    var porQuadro = 0, porDesenho = 0, desenhoOk = null, ultimoDes = 0;
    // 1º jeito (o melhor): copia a tela do jogo no instante em que o emulador acaba de desenhar cada quadro.
    var D = semGancho ? null : window.__jjDesenho;
    if (D) {
      D.alvo = origem();
      D.aviso = function () {
        if (!viva()) { D.aviso = null; return; }
        var o = origem(); if (!o) return; if (D.alvo !== o) { D.alvo = o; desenhoOk = null; }
        var agora = performance.now(); if (agora - ultimoDes < 14) return; ultimoDes = agora;
        try {
          desenhar(o);
          // Confere uma vez se a cópia saiu com imagem (e não preta); se sair preta, fica com o "vídeo da tela".
          if (desenhoOk === null) { var px = g.getImageData(c.width >> 1, c.height >> 1, 8, 8).data, soma = 0; for (var k = 0; k < px.length; k += 4) soma += px[k] + px[k + 1] + px[k + 2]; if (soma > 0) desenhoOk = true; else if (espelho && espelho.videoWidth && !((D.pretos = (D.pretos || 0) + 1) % 30)) { try { mini.width = 16; mini.height = 16; mg.drawImage(espelho, 0, 0, 16, 16); var ep = mg.getImageData(4, 4, 8, 8).data, es = 0; for (var k2 = 0; k2 < ep.length; k2 += 4) es += ep[k2] + ep[k2 + 1] + ep[k2 + 2]; if (es > 300) desenhoOk = false; } catch (e) {} } }
          if (desenhoOk === false) return;
          porDesenho = agora; ultimo = agora; if (track.requestFrame) track.requestFrame();
        } catch (e) {}
      };
    }
    if (espelho && espelho.requestVideoFrameCallback) (function novo() {
      if (!viva()) return;
      espelho.requestVideoFrameCallback(function (agora) {
        if (!viva()) return;
        if (porDesenho && performance.now() - porDesenho < 250) { novo(); return; }
        if (agora - ultimo >= 14 && espelho.videoWidth) { ultimo = agora; porQuadro = performance.now(); try { desenhar(espelho); if (track.requestFrame) track.requestFrame(); } catch (e) {} }
        novo();
      });
    })();
    (function quadro(agora) {
      if (!viva()) return;
      // Se o "quadro novo" está chegando, ele cuida de tudo; este laço só entra quando ele não existe ou parou.
      if ((porDesenho && performance.now() - porDesenho < 250) || (porQuadro && performance.now() - porQuadro < 250)) { p.quadroT = requestAnimationFrame(quadro); return; }
      // Monitores de 120/144 Hz: manda no máximo 60 quadros por segundo.
      if (!agora || agora - ultimo >= 15) {
        ultimo = agora || 0;
        var o = origem();
        if (espelho && espelho.readyState >= 2 && espelho.videoWidth) { try { desenhar(espelho); if (track.requestFrame) track.requestFrame(); } catch (e) {} }
        else if (o && o.width) { try { desenhar(o); if (track.requestFrame) track.requestFrame(); } catch (e) {} }
      }
      p.quadroT = requestAnimationFrame(quadro);
    })();
    // Se o requestFrame não existir (navegador antigo), usa a captura automática.
    if (!track.requestFrame) { stream = c.captureStream(60); track = stream.getVideoTracks()[0]; try { track.contentHint = 'motion'; } catch (e) {} }
    p.paraTransmissao = function () {
      cancelAnimationFrame(p.quadroT); try { track.stop(); } catch (e) {}
      if (D && D.aviso) D.aviso = null;
      if (espelho) { try { espelho.srcObject.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} espelho.remove(); }
    };
    return stream;
  }
  // Codec com ajuda da placa de vídeo (H.264) primeiro, quando o aparelho tiver; os outros ficam de reserva.
  function preferirH264(tr) { preferir(tr, /h264/i); }
  function preferir(tr, re) {
    try {
      var caps = RTCRtpSender.getCapabilities && RTCRtpSender.getCapabilities('video');
      if (!caps || !tr.setCodecPreferences) return false;
      var h = caps.codecs.filter(function (c) { return re.test(c.mimeType); }), resto = caps.codecs.filter(function (c) { return !re.test(c.mimeType); });
      if (h.length) { tr.setCodecPreferences(h.concat(resto)); return true; }
    } catch (e) {}
    return false;
  }
  // O aparelho do amigo não consegue mostrar a imagem em H.264 (fica parado no primeiro quadro): troca para VP8,
  // que todo aparelho mostra, e combina de novo a ligação sem derrubar a partida.
  // Degraus de qualidade [bits por segundo, quadros por segundo]: cada vez que a imagem trava no amigo, desce um degrau.
  var QUALIDADE = [[1200000, 60], [850000, 60], [600000, 30], [400000, 30]];
  // Religa a imagem: desliga e liga o envio de vídeo (o aparelho manda uma imagem inteira nova, que destrava o vídeo
  // do amigo) e baixa um pouco a qualidade se a rede estiver fraca.
  function religarImagem(p) {
    var s = p.videoTr && p.videoTr.sender; if (!s || p.religando) return;
    p.religando = true; p.nivel = Math.min(QUALIDADE.length - 1, (p.nivel || 0) + 1); p.travouEm = Date.now();
    // Passou 1 minuto sem travar: sobe um degrau de qualidade de novo.
    if (!p.subirT) p.subirT = setInterval(function () {
      if (partida !== p) { clearInterval(p.subirT); return; }
      if (!p.nivel || Date.now() - p.travouEm < 60000) return;
      p.nivel--; p.travouEm = Date.now() - 30000;
      try { var pr = s.getParameters(); pr.encodings[0].maxBitrate = QUALIDADE[p.nivel][0]; pr.encodings[0].maxFramerate = QUALIDADE[p.nivel][1]; s.setParameters(pr).catch(function () {}); } catch (e) {}
    }, 10000);
    var q = QUALIDADE[p.nivel];
    var mudar = function (ativo) {
      var pr = s.getParameters(); if (!pr.encodings || !pr.encodings[0]) return Promise.resolve();
      pr.encodings[0].active = ativo; pr.encodings[0].maxBitrate = q[0]; pr.encodings[0].maxFramerate = q[1];
      return s.setParameters(pr);
    };
    mudar(false).then(function () { return new Promise(function (ok) { setTimeout(ok, 150); }); }).then(function () { return mudar(true); })
      .catch(function () {}).then(function () { setTimeout(function () { p.religando = false; }, 1500); });
  }
  function trocarParaVp8(p) {
    if (p.papel !== 'p1' || p.jaVp8 || !p.videoTr) return;
    p.jaVp8 = true;
    if (!preferir(p.videoTr, /vp8/i)) return;
    p.pc.createOffer().then(function (o) { return p.pc.setLocalDescription(o); }).then(function () {
      enviarSinal(p, {sdp: p.pc.localDescription, voz: p.vozId});
    }).catch(function () {});
  }

  function comecarComoJogador1(id, outro, jogo) {
    var p = novaPartida(id, 'p1', outro, jogo);
    esperar(telaDoJogo, 90000).then(function (emu) {
      if (partida !== p) return;
      return prepararPasso(p, emu).then(function (passo) {
        if (partida !== p) { voltarAoPrincipal(p); return; }
        if (passo) return comecarPasso1(p, emu);
        return comecarVideo(p, emu);
      });
    }).catch(function () { if (partida === p) { aviso('O jogo não abriu a tempo. Tente chamar de novo.'); encerrar(true); } });
  }
  // Modo "vídeo" (consoles maiores: o jogador 1 transmite a imagem e o som).
  function comecarVideo(p, emu) {
      var outro = p.outro;
      var imagem = transmissao(p, emu);
      var tv = p.pc.addTransceiver(imagem.getVideoTracks()[0], {direction: 'sendonly', streams: [imagem]});
      // VP8 primeiro: feito por programa, igual em todo aparelho. O H.264 do celular (peça de vídeo do aparelho) soltava
      // quadro pesado a cada segundo e mandava em ritmo irregular — era o tranco do Pateta andando. A imagem é pequena
      // (448×336), então o VP8 não pesa. Se o aparelho não tiver VP8, fica o que houver.
      if (!preferir(tv, /vp8/i)) preferirH264(tv);
      p.jaVp8 = true; p.videoTr = tv;
      // O som vai separado da imagem: assim a imagem não espera o som (menos atraso) e um não trava o outro.
      var som = new MediaStream();
      (window.__jjPedirSaidas ? window.__jjPedirSaidas() : []).forEach(function (s) { s.stream.getAudioTracks().forEach(function (t) { som.addTrack(t); }); });
      som.getAudioTracks().forEach(function (t) { p.pc.addTransceiver(t, {direction: 'sendonly', streams: [som]}); });
      // Voz: um canal de áudio de ida e volta, mudo até alguém ligar o microfone (troca a faixa sem renegociar).
      var vozMs = new MediaStream(); p.vozId = vozMs.id;
      p.voz.tr = p.pc.addTransceiver('audio', {direction: 'sendrecv', streams: [vozMs]}); micAuto(p);
      ligarEstado(p, p.pc.createDataChannel('estado'));
      // Botões do amigo: sem fila e sem reenvio (um aperto atrasado não serve mais); o amigo manda o estado
      // de todos os botões várias vezes por segundo, então nada fica "preso".
      p.dc = p.pc.createDataChannel('controle', {ordered: false, maxRetransmits: 0});
      p.ultimoSeq = -1;
      p.dc.onmessage = function (e) {
        var m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (typeof m.s !== 'number' || typeof m.k !== 'number' || m.s <= p.ultimoSeq) return;
        p.ultimoSeq = m.s;
        // Um toque rápido (aperta e solta em poucos milésimos) caía entre dois quadros do jogo e o jogo nem via:
        // todo aperto fica valendo pelo menos 70 ms (uns 4 quadros) antes de soltar.
        if (!p.apertouEm) p.apertouEm = {};
        if (!p.soltarT) p.soltarT = {};
        for (var b = 0; b < 12; b++) {
          var v = (m.k >> b) & 1;
          if (v && p.soltarT[b]) { clearTimeout(p.soltarT[b]); delete p.soltarT[b]; }
          if ((p.apertados[b] || 0) === v) continue;
          if (v) {
            try { emu.gameManager.functions.simulateInput(1, b, 1); } catch (x) {}
            p.apertados[b] = 1; p.apertouEm[b] = Date.now();
          } else {
            var falta = 70 - (Date.now() - (p.apertouEm[b] || 0));
            if (falta > 0) {
              if (!p.soltarT[b]) p.soltarT[b] = setTimeout((function (bb) { return function () {
                delete p.soltarT[bb];
                try { emu.gameManager.functions.simulateInput(1, bb, 0); } catch (x) {}
                delete p.apertados[bb];
              }; })(b), falta);
            } else {
              try { emu.gameManager.functions.simulateInput(1, b, 0); } catch (x) {}
              delete p.apertados[b];
            }
          }
        }
      };
      p.dc.onopen = function () { aviso(primeiroNome(outro.nome) + ' está no controle 2. Bom jogo!'); };
      // Saiu da tela do jogo (outro app, tela apagada): o navegador pausa o jogo. Avisa o amigo em vez de a imagem só congelar.
      p.visT = function () { mandarEstadoJa(p, {pausa: document.visibilityState === 'hidden'}); };
      document.addEventListener('visibilitychange', p.visT);
      return p.pc.createOffer().then(function (o) { return p.pc.setLocalDescription(o); }).then(function () {
        p.pc.getSenders().forEach(function (s) {
          if (!s.track) return;
          try {
            var pr = s.getParameters(); if (!pr.encodings || !pr.encodings[0]) pr.encodings = [{}];
            if (s.track.kind === 'video') { pr.degradationPreference = 'maintain-resolution'; pr.encodings[0].maxBitrate = QUALIDADE[0][0]; pr.encodings[0].maxFramerate = QUALIDADE[0][1]; pr.encodings[0].networkPriority = 'high'; pr.encodings[0].priority = 'high'; }
            else { pr.encodings[0].maxBitrate = 96000; pr.encodings[0].networkPriority = 'high'; }
            s.setParameters(pr).catch(function () {});
          } catch (e) {}
        });
        enviarSinal(p, {sdp: p.pc.localDescription, voz: p.vozId});
      });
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
    if (assistindo && assistindo.alvo.email === (m.de && m.de.email)) { assistindo.vaiJogar = true; pararAssistir(true); }   // estava assistindo e passou a jogar
    if (partida || assistindo) { mandar({t: 'resposta', id: m.id, para: m.de.email, cid: m.de.cid, aceito: false}); return; }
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
    var p = {id: id, papel: papel, outro: outro, jogo: jogo, pc: new RTCPeerConnection({iceServers: ICE, bundlePolicy: 'max-bundle'}), dc: null, fila: [], remotoOk: false, apertados: {}, ligado: false,
      voz: {tr: null, mic: null, micOn: false, ouvir: true, jogoOn: true, outroOuve: true, outroMic: false, outroFala: false, euFalo: false, eleFala: false, chamadoEm: 0}};
    partida = p; contarOnde(); foneFecharCartao();
    if (conversa && conversa.com.email !== outro.email) foneDesligar(true);
    if (conversa) { p.voz.ouvir = conversa.ouvir; p.voz.semAuto = !conversa.micOn; }   // quem estava mudo na conversa entra mudo na partida
    document.querySelectorAll('.jj-conv[data-email]').forEach(function (n) { if (n.dataset.email === outro.email) n.remove(); });   // o aviso "esperando para jogar" some quando a partida começa
    p.pc.onicecandidate = function (e) { if (e.candidate) enviarSinal(p, {cand: e.candidate}); };
    p.pc.onconnectionstatechange = function () {
      var st = p.pc.connectionState;
      if (st === 'connected') { p.ligado = true; foneEntregar(outro.email); if (papel === 'p1') selo(p); else mensagemTela(p, ''); }
      if (st === 'failed') { if (papel === 'p2') mensagemTela(p, 'A ligação caiu. Peça para chamarem de novo.'); else { aviso('A ligação com ' + primeiroNome(outro.nome) + ' caiu.'); encerrar(false); } }
      if (st === 'disconnected' && papel === 'p2' && p.ligado) mensagemTela(p, 'Sinal fraco… tentando continuar.');
    };
    if (papel === 'p1') p.pc.ontrack = function (e) { if (e.track.kind === 'audio') tocarVoz(p, e.track); };
    if (papel === 'p2') {
      p.pc.ontrack = function (e) {
        if (p.vozId && e.streams && e.streams[0] && e.streams[0].id === p.vozId) {
          try { e.transceiver.direction = 'sendrecv'; } catch (x) {}
          p.voz.tr = e.transceiver; tocarVoz(p, e.track); micAuto(p); return;
        }
        // Imagem: mostra o quadro assim que chega (sem "colchão" de espera). Som: um colchão curto para não picotar.
        try { if (e.track.kind === 'video') { 
          // Uma folguinha de 40 ms (o navegador aumenta sozinho se a rede oscilar): quadro que chega um pouco atrasado
          // ainda entra na hora certa, sem a imagem dar tranco, e o controle continua respondendo rápido.
          e.receiver.playoutDelayHint = 0.04; if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 40; } } catch (x) {}
        var v = p.tela && p.tela.querySelector('video'); if (!v) return;
        // Cada faixa nova monta o vídeo de novo (no iPhone o vídeo não percebe faixa acrescentada depois).
        var faixas = v.srcObject ? v.srcObject.getTracks() : [];
        if (faixas.indexOf(e.track) < 0) { v.srcObject = new MediaStream(faixas.concat([e.track])); }
        e.track.addEventListener('unmute', function () { tocar(p); });
        tocar(p); olharImagem(p, v);
      };
      p.pc.ondatachannel = function (e) { var l = e.channel.label; if (l === 'estado') ligarEstado(p, e.channel); else if (l === 'passo' || l === 'passo-k') ligarCanalPasso(p, e.channel); else p.dc = e.channel; };
    }
    return p;
  }
  function enviarSinal(p, dados) { mandar({t: 'sinal', id: p.id, para: p.outro.email, cid: p.outro.cid, dados: dados}); }
  function sinal(m) {
    if (String(m.id || '').indexOf('voz-') === 0) { foneSinalChegou(m); return; }
    if (String(m.id || '').indexOf('ver-info-') === 0) { sinalInfo(m); return; }
    if (String(m.id || '').indexOf('ver-') === 0) { sinalAssistir(m); return; }
    var p = partida, d = m.dados || {};
    if (!p || p.id !== m.id || m.de.email !== p.outro.email) return;
    if (m.de.cid) p.outro.cid = m.de.cid;
    if (d.fim) {
      if (p.papel === 'p2') { mensagemTela(p, 'A partida terminou.'); if (CONV) setTimeout(function () { fecharTela(p); convStatus('A partida terminou. Se ' + primeiroNome(p.outro.nome) + ' chamar de novo, o jogo abre sozinho aqui.', 'ok'); }, 2500); }
      else aviso(primeiroNome(p.outro.nome) + ' saiu da partida.');
      encerrar(false); return;
    }
    if (d.sdp) {
      if (d.voz) p.vozId = d.voz;
      p.pc.setRemoteDescription(d.sdp).then(function () {
        p.remotoOk = true; p.fila.splice(0).forEach(function (c) { p.pc.addIceCandidate(c).catch(function () {}); });
        if (d.sdp.type === 'offer') return p.pc.createAnswer().then(function (a) { return p.pc.setLocalDescription(a); }).then(function () { enviarSinal(p, {sdp: p.pc.localDescription}); });
      }).catch(function () {});
    }
    if (d.cand) { if (p.remotoOk) p.pc.addIceCandidate(d.cand).catch(function () {}); else p.fila.push(d.cand); }
  }
  function encerrar(avisarOutro) {
    var p = partida; if (!p) return; partida = null;
    p.micNoFim = p.voz.micOn;
    // Quem estava se falando continua se falando fora do jogo: o microfone já aberto passa direto para a conversa.
    p.vozSegue = !!(p.foneAntes || (p.ligado && (p.micNoFim || p.voz.outroMic)));
    if (p.vozSegue && p.voz.mic) { p.micGuardado = p.voz.mic; p.voz.mic = null; }
    if (avisarOutro && p.papel === 'p2') foneNaoVer = {email: p.outro.email, ate: Date.now() + 60000};   // saiu do jogo porque quis: não volta como espectador deste mesmo jogo
    ultimaPartida = p;
    if (avisarOutro) enviarSinal(p, {fim: true});
    clearTimeout(p.esperaT);
    if (p.papel === 'p1') {
      var emu = window.EJS_emulator; Object.keys(p.apertados).forEach(function (b) { try { emu.gameManager.functions.simulateInput(1, Number(b), 0); } catch (e) {} });
      if (p.paraTransmissao) p.paraTransmissao();
      // Fim da partida a 2: guarda o jogo na conta (para continuar de onde pararam).
      if (p.pausouPrincipal) voltarAoPrincipal(p);
      else try { if (typeof window.balituSalvarJogo === 'function') window.balituSalvarJogo(true); } catch (e) {}
      if (p.tela) fecharTela(p);
    }
    if (p.ls) { p.ls.fim = true; clearInterval(p.ls.reserva); clearInterval(p.ls.salvaT); }
    pararVoz(p); clearInterval(p.olhoT); clearInterval(p.subirT);
    if (p.visT) document.removeEventListener('visibilitychange', p.visT);
    try { p.pc.close(); } catch (e) {}
    var s = document.querySelector('.jj-selo'); if (s) s.remove();
    pararControles();
    contarOnde(); desenharOnline(); foneDepoisDaPartida(p);
  }
  addEventListener('pagehide', function () { if (partida) encerrar(true); });

  // Selo do jogador 1: com quem está jogando e o botão para encerrar.
  function selo(p) {
    pronto(function () {
      var s = document.querySelector('.jj-selo'); if (!s) { s = document.createElement('div'); s.className = 'jj-selo'; }
      var barra = barraDoJogo();
      if (barra) { if (s.parentNode !== barra) barra.insertBefore(s, barra.querySelector('.jj-fab') || document.getElementById('exitGame')); }
      else if (s.parentNode !== document.body) document.body.appendChild(s);
      s.innerHTML = '<span>🎮 Jogando com ' + esc(primeiroNome(p.outro.nome)) + '</span>' + botoesVoz(p, false) + '<button type="button" class="jj-encerrar">Encerrar</button>';
      s.querySelector('.jj-encerrar').onclick = function () { encerrar(true); aviso('Partida a 2 encerrada. Você continua jogando sozinho.'); };
    });
  }

  // ---------- Voz durante a partida (2026-12-11) ----------
  // 🎤 microfone: só manda a sua voz quando estiver ligado (na partida a 2 já começa ligado). 🔊 alto-falante: com o X vermelho você
  // não ouve o amigo. Se você falar e o amigo estiver com o alto-falante desligado, aparece um aviso para ele.
  var SVG_MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>';
  var SVG_SOM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z"/></svg>';
  var SVG_JOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 6h10a5 5 0 0 1 0 10c-1.3 0-2.4-.6-3.2-1.5h-3.6A4.3 4.3 0 0 1 7 16 5 5 0 0 1 7 6zm-.5 3v1.5H5v1h1.5V13h1v-1.5H9v-1H7.5V9h-1zm9.8.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></svg>';
  var SVG_TELA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>';
  function botoesVoz(p, comTela) {
    var v = p.voz, nome = esc(primeiroNome(p.outro.nome));
    return '<span class="jj-voz">' +
      '<button type="button" class="jj-vz jj-vz-mic' + (v.micOn ? ' on' : ' off') + (v.micOn && v.euFalo ? ' fala' : '') + '" data-a="mic" title="' + (v.micOn ? 'Microfone ligado: ' + nome + ' ouve você. Toque para desligar.' : 'Microfone desligado: toque para falar com ' + nome + '.') + '">' + SVG_MIC + '</button>' +
      '<button type="button" class="jj-vz jj-vz-som' + (v.ouvir ? ' on' : ' off') + (v.ouvir && v.eleFala ? ' fala' : '') + '" data-a="som" title="' + (v.ouvir ? 'Você está ouvindo ' + nome + '. Toque para não ouvir.' : 'Você não está ouvindo ' + nome + '. Toque para ouvir.') + '">' + SVG_SOM + '</button>' +
      '<button type="button" class="jj-vz jj-vz-jogo' + (v.jogoOn ? ' on' : ' off') + '" data-a="jogo" title="' + (v.jogoOn ? 'Som do jogo ligado. Toque para desligar.' : 'Som do jogo desligado. Toque para ligar.') + '">' + SVG_JOGO + '</button>' +
      (comTela ? '<button type="button" class="jj-vz jj-vz-tela" data-a="tela" title="Tela cheia">' + SVG_TELA + '</button>' : '') +
      (v.outroMic && !v.outroOuve ? '' : '') + '</span>';
  }
  function redesenharVoz(p) {
    if (partida !== p) return;
    document.querySelectorAll('.jj-voz').forEach(function (el) {
      var tmp = document.createElement('div'); tmp.innerHTML = botoesVoz(p, !!el.querySelector('.jj-vz-tela'));
      el.replaceWith(tmp.firstChild);
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.jj-vz'); if (!b) return;
    e.preventDefault(); var p = partida, a = b.dataset.a;
    if (a === 'tela') { var alvo = b.closest('.jj-tv') || document.getElementById('player'); if (window.balituTelaCheia) window.balituTelaCheia(alvo); else telaCheia(alvo); return; }
    if (!p) return;
    if (a === 'mic') { if (p.voz.micOn) desligarMic(p); else ligarMic(p); }
    else if (a === 'jogo') { p.voz.jogoOn = !p.voz.jogoOn; p.voz.volAtual = null; volumeDoJogo(p); redesenharVoz(p); }
    else if (a === 'som') { p.voz.ouvir = !p.voz.ouvir; aplicarOuvir(p); mandarEstado(p); redesenharVoz(p); if (p.voz.ouvir) fecharChamado(p); }
  }, true);
  function telaCheia(el) {
    var d = document; if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    if (el.classList.contains('jj-cheia')) { el.classList.remove('jj-cheia'); return; }
    var f = el.requestFullscreen || el.webkitRequestFullscreen, plano = function () { el.classList.add('jj-cheia'); };
    if (!f) return plano();
    try { Promise.resolve(f.call(el, {navigationUI: 'hide'})).then(function () { try { screen.orientation.lock('landscape').catch(function () {}); } catch (x) {} }).catch(plano); } catch (x) { plano(); }
  }
  function ctxVoz(p) {
    if (!p.voz.ctx) { try { p.voz.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (p.voz.ctx.state === 'suspended') p.voz.ctx.resume().catch(function () {});
    return p.voz.ctx;
  }
  function medidor(p, track) {
    var ctx = ctxVoz(p); if (!ctx) return null;
    try { var an = ctx.createAnalyser(); an.fftSize = 4096; ctx.createMediaStreamSource(new MediaStream([track])).connect(an); return {an: an, buf: new Float32Array(an.fftSize)}; } catch (e) { return null; }
  }
  // ---------- Reconhecer voz de verdade (2026-12-12) ----------
  // Antes bastava o volume passar de um limite por um instante: vento, sopro e ventilador calavam o jogo. Agora só conta
  // como fala o som com o tom da voz humana (que se repete 75 a 400 vezes por segundo), acima do barulho de fundo do
  // lugar, e por pelo menos uns 3 décimos de segundo.
  function medirVoz(x, taxa, st) {
    var D = Math.max(1, Math.round(taxa / 8000)), r = taxa / D, n = Math.floor(x.length / D), y = new Float32Array(n), i, k;
    for (i = 0; i < n; i++) { var s = 0; for (k = 0; k < D; k++) s += x[i * D + k]; y[i] = s / D; }
    // Tira o grave, onde mora o ronco do vento.
    var a = 1 / (1 + 2 * Math.PI * 280 / r);
    for (k = 0; k < 2; k++) { var ax = y[0], ay = 0; for (i = 0; i < n; i++) { var v = y[i]; ay = a * (ay + v - ax); ax = v; y[i] = ay; } }
    for (i = n - 1; i > 0; i--) y[i] -= 0.6 * y[i - 1];
    var ini = Math.round(r * 0.008), e = 0; for (i = ini; i < n; i++) e += y[i] * y[i];
    var nivel = Math.sqrt(e / (n - ini)), tom = 0, ant = 1, atual = 1;
    var min = Math.floor(r / 400), max = Math.ceil(r / 75);
    if (nivel > 0.0015) for (var L = min - 1; L <= max + 1; L++) {
      var c = 0, p = 0, q = 0; for (i = ini; i + L < n; i++) { c += y[i] * y[i + L]; p += y[i] * y[i]; q += y[i + L] * y[i + L]; }
      var z = c / (Math.sqrt(p * q) || 1); if (L > min && atual > ant && atual >= z && atual > tom) tom = atual; ant = atual; atual = z;
    }
    if (st.fundo === undefined) st.fundo = 0.002;
    var voz = tom > 0.38 && nivel > Math.max(0.004, st.fundo * 1.6);
    if (!voz) st.fundo += (nivel - st.fundo) * (nivel < st.fundo ? 0.3 : 0.05);
    st.hist = ((st.hist || 0) << 1 | (voz ? 1 : 0)) & 63;
    for (i = 0, k = st.hist; k; k >>= 1) i += k & 1;
    st.tom = tom; st.nivel = nivel;
    return i >= 3;
  }
  // Pergunta no máximo 1 vez a cada 80 ms por microfone; entre uma e outra devolve a última resposta.
  function ehVoz(m) {
    if (!m) return false; var agora = Date.now(); if (agora - (m.em || 0) < 80) return m.voz; m.em = agora;
    m.an.getFloatTimeDomainData(m.buf); m.voz = medirVoz(m.buf, m.an.context.sampleRate, m); return m.voz;
  }
  var OPC_MIC = {echoCancellation: true, noiseSuppression: true, autoGainControl: true, voiceIsolation: true};
  function tocarVoz(p, track) {
    if (!p.voz.audio) { var a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); a.style.display = 'none'; document.body.appendChild(a); p.voz.audio = a; }
    p.voz.audio.srcObject = new MediaStream([track]); aplicarOuvir(p);
    p.voz.audio.play().catch(function () {});
    p.voz.medeEle = medidor(p, track); vigiarFala(p);
  }
  function aplicarOuvir(p) { if (p.voz.audio) { p.voz.audio.muted = !p.voz.ouvir; if (p.voz.ouvir) p.voz.audio.play().catch(function () {}); } volumeDoJogo(p); }
  function ligarMic(p) {
    if (!p.voz.tr) { aviso('Espere a ligação com ' + primeiroNome(p.outro.nome) + ' terminar de conectar.'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { aviso('Este navegador não deixa usar o microfone.'); return; }
    ctxVoz(p);
    navigator.mediaDevices.getUserMedia({audio: OPC_MIC}).then(function (st) {
      if (partida !== p) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      var t = st.getAudioTracks()[0]; p.voz.mic = t; p.voz.micOn = true;
      return p.voz.tr.sender.replaceTrack(t).then(function () {
        try { var pr = p.voz.tr.sender.getParameters(); if (!pr.encodings || !pr.encodings[0]) pr.encodings = [{}]; pr.encodings[0].maxBitrate = 32000; pr.encodings[0].networkPriority = 'high'; p.voz.tr.sender.setParameters(pr).catch(function () {}); } catch (x) {}
        p.voz.medeEu = medidor(p, t); vigiarFala(p); mandarEstado(p); redesenharVoz(p);
        aviso('🎤 Microfone ligado: ' + primeiroNome(p.outro.nome) + ' ouve você.' + (p.voz.outroOuve ? '' : ' (o alto-falante dele está desligado agora)'));
      });
    }).catch(function () { aviso('Não consegui usar o microfone. Libere o microfone para este site (cadeado ao lado do endereço) e tente de novo.'); });
  }
  // Na partida a 2 o microfone já começa ligado (uma vez; se a pessoa desligar, fica desligado).
  function micAuto(p) { if (p.voz.autoMic) return; p.voz.autoMic = true; setTimeout(function () { if (partida === p && !p.voz.micOn && !p.voz.semAuto) ligarMic(p); }, 300); }
  function desligarMic(p) {
    var t = p.voz.mic; p.voz.mic = null; p.voz.micOn = false; p.voz.euFalo = false; p.voz.medeEu = null;
    try { if (p.voz.tr) p.voz.tr.sender.replaceTrack(null); } catch (e) {}
    if (t) t.stop();
    mandarEstado(p); volumeDoJogo(p); redesenharVoz(p);
  }
  function pararVoz(p) {
    clearInterval(p.voz.vigiaT); if (p.voz.mic) p.voz.mic.stop();
    if (p.voz.audio) { p.voz.audio.srcObject = null; p.voz.audio.remove(); }
    try { if (p.voz.ctx) p.voz.ctx.close(); } catch (e) {}
    fecharChamado(p); p.voz.euFalo = p.voz.eleFala = false; p.voz.micOn = false; volumeDoJogo(p, true);
  }
  // Olha 10 vezes por segundo quem está falando (com uma folga para não piscar entre as palavras).
  function vigiarFala(p) {
    if (p.voz.vigiaT) return;
    var euAte = 0, eleAte = 0;
    p.voz.vigiaT = setInterval(function () {
      if (partida !== p) { clearInterval(p.voz.vigiaT); return; }
      var agora = Date.now(), v = p.voz;
      if (v.micOn && ehVoz(v.medeEu)) euAte = agora + 700;
      if (ehVoz(v.medeEle)) eleAte = agora + 700;
      var eu = v.micOn && agora < euAte, ele = agora < eleAte;
      if (eu !== v.euFalo || ele !== v.eleFala) {
        if (eu && !v.euFalo) mandarEstadoJa(p, {fala: true});
        if (!eu && v.euFalo) mandarEstadoJa(p, {fala: false});
        v.euFalo = eu; v.eleFala = ele; volumeDoJogo(p); redesenharVoz(p);
      }
      // Estou falando e o amigo não está ouvindo: avisa ele (no máximo a cada 15 s).
      if (eu && !v.outroOuve && agora - v.chamadoEm > 15000) { v.chamadoEm = agora; mandarEstadoJa(p, {chamando: true}); aviso(primeiroNome(p.outro.nome) + ' está com o alto-falante desligado. Mandei um aviso para ele.'); }
    }, 100);
  }
  // Som do jogo no SEU aparelho: não é cortado durante a conversa (pedido do Alaor, 2026-12-12); só o 🎮 e o volume mandam.
  // Volume do jogo na partida a 2 (2026-12-12): começa bem baixinho, para a conversa aparecer, e cada aparelho escolhe o
  // seu no botão "☰ Menu". Fica guardado para as próximas partidas e não muda o volume de quem joga sozinho.
  function volEscolhido() { var n = NaN; try { n = parseInt(localStorage.getItem('jj-vol-jogo'), 10); } catch (e) {} return n >= 0 && n <= 100 ? n : 30; }
  function ganhoDoJogo() { var x = volEscolhido() / 100; return Math.round(x * x * 1000) / 1000; }
  // a = assistindo: o mesmo controle, aberto pelo botão de som do jogo.
  function menuVolume(p, emu, botao, a) {
    var velho = document.getElementById('jj-volume');
    if (velho) { velho.fechar(); return; }
    var so = !p && !a;   // jogando sozinho: mexe direto no volume do emulador
    var cx = document.createElement('div'), n = so ? Math.round((emu && !emu.muted ? Number(emu.volume) : 0) * 100) : volEscolhido(); if (!(n >= 0 && n <= 100)) n = 100; cx.id = 'jj-volume';
    cx.innerHTML = '<label for="jj-vol-barra">Volume do jogo <output>' + n + '%</output></label><div><span aria-hidden="true">🔈</span><input id="jj-vol-barra" type="range" min="0" max="100" step="5" value="' + n + '"><span aria-hidden="true">🔊</span></div><small>Só muda no seu aparelho.' + (so ? '' : ' A conversa continua no mesmo volume.') + '</small>';
    if (!a && typeof window.balituMeusBotoes === 'function') {
      var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'jj-vol-mb'; mb.textContent = '🎮 Meus botões';
      mb.style.cssText = 'display:block;width:100%;margin-top:10px;min-height:40px;border:0;border-radius:999px;background:linear-gradient(135deg,#ffd54a,#ff9f1a);color:#241500;font:800 14px system-ui,sans-serif;cursor:pointer';
      mb.onclick = function (e) { e.stopPropagation(); cx.fechar(); window.balituMeusBotoes(); };
      cx.appendChild(mb);
    }
    if (!a && typeof window.balituAlternarFps === 'function') {
      var linha = document.createElement('div');
      linha.className = 'jj-vol-acoes';
      linha.style.cssText = 'display:flex;gap:8px;margin-top:10px';
      var meus = cx.querySelector('.jj-vol-mb');
      if (meus) { meus.style.cssText += ';flex:1;width:auto;margin-top:0'; linha.appendChild(meus); }
      var fps = document.createElement('button'); fps.type = 'button'; fps.className = 'jj-vol-fps';
      function atualizarFps() {
        var ativo = !!window.balituFpsAtivo();
        fps.textContent = 'FPS · ' + (ativo ? 'ligado' : 'desligado');
        fps.setAttribute('aria-pressed', String(ativo));
      }
      fps.style.cssText = 'flex:1;min-height:40px;border:1px solid #ffb02e;border-radius:999px;background:#19223b;color:#fff;font:800 14px system-ui,sans-serif;cursor:pointer';
      fps.onclick = function (e) {
        e.stopPropagation(); window.balituAlternarFps(); atualizarFps(); cx.fechar();
        if (document.documentElement.classList.contains('gx-tv')) botao.focus();
      };
      atualizarFps(); linha.appendChild(fps); cx.appendChild(linha);
    }
    document.querySelectorAll('.jj-aviso').forEach(function (a) { a.remove(); });
    (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(cx);
    var viewport = window.visualViewport;
    function posicionar() {
      var b = botao.getBoundingClientRect(), vx = viewport ? viewport.offsetLeft : 0, vy = viewport ? viewport.offsetTop : 0;
      var vw = viewport ? viewport.width : window.innerWidth, vh = viewport ? viewport.height : window.innerHeight;
      cx.style.maxHeight = Math.max(120, vh - 16) + 'px'; cx.style.overflowY = 'auto';
      var w = cx.offsetWidth || Math.min(300, vw - 16), h = cx.offsetHeight || 160;
      var x = Math.max(vx + 8, Math.min(b.left + b.width / 2 - w / 2, vx + vw - w - 8));
      var abaixo = b.bottom + 8, y = abaixo + h <= vy + vh - 8 ? abaixo : b.top - h - 8;
      y = Math.max(vy + 8, Math.min(y, vy + vh - h - 8));
      cx.style.left = Math.round(x) + 'px'; cx.style.top = Math.round(y) + 'px';
    }
    posicionar();
    function fora(e) { if (!cx.contains(e.target) && !botao.contains(e.target)) cx.fechar(); }
    var vigia = setInterval(function () { var pl = document.getElementById('player'); if (a ? assistindo !== a : (partida !== p || (so && (!pl || pl.hidden)))) cx.fechar(); }, 500);
    // Tocou no jogo ou no menu do emulador (que ficam na janelinha): some o volume e o menu do emulador fecha sozinho em 3 s.
    function saiu() { tirar(); }
    function tirar() { clearInterval(vigia); document.removeEventListener('pointerdown', fora, true); window.removeEventListener('blur', saiu); window.removeEventListener('resize', posicionar); if (viewport && viewport.removeEventListener) { viewport.removeEventListener('resize', posicionar); viewport.removeEventListener('scroll', posicionar); } cx.remove(); }
    cx.fechar = function () { tirar(); try { emu.menu.close(); } catch (x) {} if (p && partida === p) try { focar(p); } catch (x) {} };
    cx.querySelector('input').oninput = function () {
      var x = Number(this.value); cx.querySelector('output').textContent = x + '%';
      if (so) { try { emu.volume = x / 100; emu.setVolume(emu.volume); } catch (e) {} return; }
      try { localStorage.setItem('jj-vol-jogo', String(x)); } catch (e) {}
      if (a) { a.somOn = x > 0; a.volAtual = null; volumeAssistir(a); var vv = a.tela && a.tela.querySelector('video'); if (a.somOn && vv) vv.play().catch(function () {}); botao.classList.toggle('on', a.somOn); botao.classList.toggle('off', !a.somOn); return; }
      if (!p.voz.jogoOn && x > 0) { p.voz.jogoOn = true; redesenharVoz(p); }
      p.voz.volAtual = null; volumeDoJogo(p);
    };
    document.addEventListener('pointerdown', fora, true); window.addEventListener('blur', saiu); window.addEventListener('resize', posicionar);
    if (viewport && viewport.addEventListener) { viewport.addEventListener('resize', posicionar); viewport.addEventListener('scroll', posicionar); }
    if (document.documentElement.classList.contains('gx-tv')) cx.querySelector('input').focus();
  }
  window.balituAbrirMenuCompartilhado = function (botao) {
    if (!partida) return false;
    menuVolume(partida, window.EJS_emulator, botao);
    return true;
  };
  function volumeDoJogo(p, normal) {
    var v = p.voz, alvo = normal ? 1 : (v.jogoOn ? ganhoDoJogo() : 0);   // o volume do celular nem sempre controla o jogo
    if (v.volAtual === alvo) return; v.volAtual = alvo;
    if (p.M) p.M.volume(alvo);
    else if (p.papel === 'p1') (window.__jjGanhos || []).forEach(function (g) { try { g.gain.setTargetAtTime(alvo, g.context.currentTime, alvo ? 0.25 : 0.05); } catch (e) {} });
    else { var vid = p.tela && p.tela.querySelector('video'); if (vid) vid.volume = alvo; }
  }
  function ligarEstado(p, ch) {
    p.est = ch;
    ch.onopen = function () { mandarEstado(p); if (p.papel === 'p1' && document.visibilityState === 'hidden') mandarEstadoJa(p, {pausa: true}); };
    ch.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      var v = p.voz;
      if (typeof m.ouve === 'boolean') v.outroOuve = m.ouve;
      if (typeof m.mic === 'boolean') { if (m.mic && !v.outroMic && v.ouvir) aviso('🎤 ' + primeiroNome(p.outro.nome) + ' ligou o microfone.'); v.outroMic = m.mic; }
      if (m.chamando && !v.ouvir) mostrarChamado(p);
      if (m.volta) { voltaMensagem(p, m); return; }
      if (m.codec === 'vp8' || m.religar) { if (p.papel === 'p1') { if (!p.jaVp8 && m.codec === 'vp8') trocarParaVp8(p); else religarImagem(p); } }
      if (typeof m.pausa === 'boolean' && p.papel === 'p2') {
        p.outroPausou = m.pausa;
        mensagemTela(p, m.pausa ? '⏸ ' + primeiroNome(p.outro.nome) + ' saiu da tela do jogo (abriu outro app ou apagou a tela). O jogo continua quando ele voltar.' : '');
      }
      redesenharVoz(p);
    };
  }
  function mandarEstadoJa(p, o) { try { if (p.est && p.est.readyState === 'open') p.est.send(JSON.stringify(o)); } catch (e) {} }
  function mandarEstado(p) { mandarEstadoJa(p, {ouve: p.voz.ouvir, mic: p.voz.micOn}); }
  function mostrarChamado(p) {
    fecharChamado(p);
    var n = document.createElement('div'); n.className = 'jj-chamado';
    n.innerHTML = '<span>🔇 <b>' + esc(primeiroNome(p.outro.nome)) + '</b> está falando com você, mas o seu alto-falante está desligado.</span><button type="button" class="jj-ouvir">🔊 Ouvir</button><button type="button" class="jj-fechar" aria-label="Fechar">✕</button>';
    (document.fullscreenElement || p.tela || document.body).appendChild(n); p.voz.chamado = n;
    n.querySelector('.jj-ouvir').onclick = function () { p.voz.ouvir = true; aplicarOuvir(p); mandarEstado(p); redesenharVoz(p); fecharChamado(p); };
    n.querySelector('.jj-fechar').onclick = function () { fecharChamado(p); };
    try { navigator.vibrate && navigator.vibrate([60, 60, 60]); } catch (e) {}
    clearTimeout(p.voz.chamadoT); p.voz.chamadoT = setTimeout(function () { fecharChamado(p); }, 12000);
  }
  function fecharChamado(p) { if (p.voz.chamado) { p.voz.chamado.remove(); p.voz.chamado = null; } }

  // ---------- Jogo a 2 "passo a passo" (2026-12-11) ----------
  // Os DOIS aparelhos rodam o mesmo jogo, quadro a quadro, juntos. Só os botões viajam pela internet (uns poucos bytes),
  // então a imagem fica lisa nos dois (é desenhada no próprio aparelho) e não depende da internet para não engasgar.
  // Como funciona: no começo o jogador 1 manda o arquivo do jogo e o ponto em que está; os dois carregam o mesmo ponto;
  // cada quadro só roda quando os botões dos dois para aquele quadro já chegaram (o botão vale uns quadros depois de
  // apertado: o tempo de chegar ao outro). A cada 2 s os dois comparam uma "impressão digital" do jogo; se algum dia
  // diferirem, o jogador 1 manda o ponto dele e o amigo se acerta sozinho.
  // Descoberta que fez isso funcionar: o emulador, com "audio_sync" ligado, mexe no tempo do jogo conforme o som do
  // aparelho e cada aparelho saía diferente; com ele desligado e o quadro controlado aqui, 3600 quadros saem idênticos.
  var PASSO_CORES = {snes: 1, nes: 1, segaMD: 1, segaMS: 1, segaGG: 1, gb: 1, gbc: 1, gba: 1};
  var PASSO_MAX = 16 * 1024 * 1024;
  var PER = 1000 / 60.0988;            // um quadro do videogame (SNES/NES: 60,1 por segundo)
  var PEDACO = 16 * 1024;
  var naoUsarPasso = false; try { naoUsarPasso = localStorage.getItem('balitu-jj-video') === '1'; } catch (e) {}

  // Roda DENTRO da janelinha do emulador (outra página: por isso não usa nada de fora daqui).
  function motorDentro() {
    var M = window.__passo = {hold: false, pend: null, acorda: null, aplicado: [0, 0], local: 0, analog: 0, eixos: {}};
    var guardado;
    Object.defineProperty(window, 'EJS_GameManager', {configurable: true, get: function () { return guardado; }, set: function (K) {
      guardado = K;
      if (K && K.prototype && !K.prototype.__passoCfg) {
        var o = K.prototype.getRetroArchCfg;
        K.prototype.getRetroArchCfg = function () { return o.apply(this, arguments) + 'audio_sync = "false"\n'; };
        K.prototype.__passoCfg = true;
      }
    }});
    var raf0 = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = function (f) {
      if (f && f.name === 'MainLoop_runner' && M.hold) { M.pend = f; var a = M.acorda; M.acorda = null; if (a) a(); return 0; }
      return raf0(f);
    };
    function gm() { return window.EJS_emulator.gameManager; }
    function esperaPend() {
      if (M.pend) return Promise.resolve();
      return new Promise(function (r) { var t = setTimeout(function () { M.acorda = null; r(); }, 400); M.acorda = function () { clearTimeout(t); r(); }; });
    }
    // Avança exatamente 1 quadro (o freio interno do emulador às vezes roda 0 quadros numa volta: repete até subir 1).
    M.avancar = function () {
      var g = gm(), f0 = g.getFrameNum(), voltas = 0;
      function volta() {
        if (g.getFrameNum() !== f0 || voltas++ > 50) return Promise.resolve(g.getFrameNum() - f0);
        return esperaPend().then(function () { var f = M.pend; if (f) { M.pend = null; f(); } return esperaPend(); }).then(volta);
      }
      return volta();
    };
    M.aplicar = function (m0, m1) {
      var sim = gm().functions.simulateInput, m = [m0 | 0, m1 | 0];
      for (var p = 0; p < 2; p++) {
        if (m[p] === M.aplicado[p]) continue;
        for (var b = 0; b < 12; b++) { var v = (m[p] >> b) & 1; if (((M.aplicado[p] >> b) & 1) !== v) sim(p, b, v); }
        M.aplicado[p] = m[p];
      }
    };
    M.passo = function (m0, m1) { M.aplicar(m0, m1); return M.avancar(); };
    M.estado = function () { var s = gm().getState(); return s instanceof Uint8Array ? s.slice() : new Uint8Array(s); };
    M.carregar = function (st) { gm().loadState(st); };
    // Carrega e já aplica: o emulador só troca o jogo na próxima volta (essa volta não roda quadro nenhum).
    M.carregarJa = function (st) { gm().loadState(st); return M.avancar(); };
    // Impressão digital do jogo (lida de 4 em 4 bytes: rápida até no celular).
    M.hash = function () {
      var s = gm().getState(), n = s.length >> 2, h = 0x811c9dc5, i = 0;
      if (!(s instanceof Uint8Array)) s = new Uint8Array(s);
      if ((s.byteOffset & 3) === 0) { var w = new Int32Array(s.buffer, s.byteOffset, n); for (i = 0; i < n; i++) { h ^= w[i]; h = Math.imul(h, 16777619); } i = n << 2; }
      for (; i < s.length; i++) { h ^= s[i]; h = Math.imul(h, 16777619); }
      return (h >>> 0).toString(16) + s.length;
    };
    // Volume da partida a 2: mexe só no som desta janelinha. NÃO usa setVolume do emulador, porque ele grava
    // "mudo" nas configurações gerais do aparelho e o jogo sozinho abria mudo depois.
    M.vol = null;
    function aplicaVol() {
      if (M.vol === null) return;
      try { var c = window.EJS_emulator.Module.AL.currentCtx; for (var k in c.sources) { var g = c.sources[k].gain.gain; if (g.value !== M.vol) g.value = M.vol; } } catch (e) {}
    }
    setInterval(aplicaVol, 400);
    M.volume = function (v) { M.vol = v; aplicaVol(); };
    // Som desta janelinha: alto-falante (pela "rota") e uma cópia para o laço do volume do celular.
    try {
      var lg0 = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (destino) {
        try {
          if (window.AudioDestinationNode && destino instanceof AudioDestinationNode) {
            var ctx = destino.context;
            if (!ctx.__rota) { ctx.__rota = ctx.createGain(); lg0.call(ctx.__rota, destino); ctx.__laco = ctx.createMediaStreamDestination(); M.ctxSom = ctx; }
            lg0.call(this, ctx.__laco);
            var a = Array.prototype.slice.call(arguments); a[0] = ctx.__rota; return lg0.apply(this, a);
          }
        } catch (e) {}
        return lg0.apply(this, arguments);
      };
    } catch (e) {}
    M.laco = function () { return M.ctxSom ? M.ctxSom.__laco.stream : null; };
    M.rota = function (v) { if (M.ctxSom) M.ctxSom.__rota.gain.value = v; };
    // Botões deste aparelho (teclado, controle, tela de toque): NÃO entram direto no jogo; viram o "meu" pedido,
    // que entra no quadro combinado com o outro aparelho.
    var mapaEixo = {16: 7, 17: 6, 18: 5, 19: 4};
    M.entrada = function (idx, val) {
      if (idx < 12) { if (val) { M.local |= 1 << idx; M.preso |= 1 << idx; } else M.local &= ~(1 << idx); return; }
      if (mapaEixo[idx] !== undefined) {
        M.eixos[idx] = Math.abs(val) > 16000 ? 1 : 0;
        M.analog = 0; for (var k in mapaEixo) if (M.eixos[k]) M.analog |= 1 << mapaEixo[k];
      }
      // 24 em diante: atalhos (salvar/carregar/acelerar) — desligados na partida a 2, senão os aparelhos se separam.
    };
    M.preso = 0; // toque mais curto que um quadro: guarda até o próximo quadro, senão some
    M.meus = function () { var v = M.local | M.analog | M.preso; M.preso = 0; return v; };
    M.iniciar = function (rom, core, nome) {
      return new Promise(function (ok, falha) {
        window.EJS_player = '#game'; window.EJS_core = core; window.EJS_gameUrl = URL.createObjectURL(new Blob([rom]));
        window.EJS_gameName = nome || 'jogo'; window.EJS_gameID = 'balitu-a2-' + core;
        window.EJS_pathtodata = 'https://cdn.emulatorjs.org/stable/data/'; window.EJS_startOnLoaded = true; window.EJS_language = 'pt-BR';
        window.EJS_Buttons = {playPause: false, play: false, pause: false, restart: false, settings: false, saveState: false, loadState: false,
          screenRecord: false, cheat: false, saveSavFiles: false, loadSavFiles: false, quickSave: false, quickLoad: false, cacheManager: false,
          exitEmulation: false, netplay: false, diskButton: false, contextMenu: false, fullscreen: false, mute: false, volume: false};
        window.EJS_onGameStart = function () {
          var g = gm();
          g.simulateInput = function (pl, idx, val) { M.entrada(idx, val); };
          // O emulador só ouve o teclado quando a área do jogo está em foco: tecla apertada em qualquer outro lugar
          // desta janelinha é repassada para ela.
          var alvo = (window.EJS_emulator.elements && window.EJS_emulator.elements.parent) || document.getElementById('game');
          M.focar = function () { try { if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '0'); alvo.focus({preventScroll: true}); } catch (e) {} };
          ['keydown', 'keyup'].forEach(function (tp) {
            document.addEventListener(tp, function (e) {
              if (alvo.contains(e.target)) return;
              alvo.dispatchEvent(new KeyboardEvent(tp, {key: e.key, code: e.code, keyCode: e.keyCode, which: e.which, repeat: e.repeat, bubbles: true}));
              e.preventDefault();
            });
          });
          M.focar();
          // No menu da partida fica só "Configurações do Controle" (o "Mudo" do emulador gravava mudo para todos os jogos).
          try { [].forEach.call(window.EJS_emulator.elements.menu.querySelectorAll('button'), function (bt) { var tx = (bt.querySelector('.ejs_menu_text') || bt).textContent || ''; if (!/control/i.test(tx)) bt.style.setProperty('display', 'none', 'important'); }); } catch (e) {}
          M.hold = true;
          var n = 0; (function espera() { if (M.pend || n++ > 40) ok(); else setTimeout(espera, 50); })();
        };
        var s = document.createElement('script'); s.src = 'https://cdn.emulatorjs.org/stable/data/loader.js';
        s.onerror = function () { falha(new Error('emulador')); };
        document.body.appendChild(s);
      });
    };
  }
  function paginaMotor() {
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">' +
      '<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}*{touch-action:none!important}.ejs_virtualGamepad_button.jj-travado{box-shadow:0 0 0 3px #ffd54a,0 0 14px #ffd54a!important;background:#ffd54a55!important}.ejs_dpad_main.jj-dpad-up-travado .ejs_dpad_vertical:before{border-bottom-color:#ffd54a!important}.ejs_dpad_main.jj-dpad-down-travado .ejs_dpad_vertical:after{border-top-color:#ffd54a!important}.ejs_dpad_main.jj-dpad-left-travado .ejs_dpad_horizontal:before{border-right-color:#ffd54a!important}.ejs_dpad_main.jj-dpad-right-travado .ejs_dpad_horizontal:after{border-left-color:#ffd54a!important}#game{width:100%;height:100%}' +
      '.b_speed_fast,.b_speed_slow,.b_speed_rewind{display:none!important}' +
      '.ejs_virtualGamepad_open,.ejs_volume_parent{display:none!important}' +   // o volume da partida fica no Menu da barra de cima
      '@media (orientation:portrait){.ejs_virtualGamepad_left .b_l{top:-40px!important;bottom:auto!important;left:-6px!important;right:auto!important}.ejs_virtualGamepad_right .b_r{top:-40px!important;bottom:auto!important;right:-6px!important;left:auto!important}.ejs_virtualGamepad_bottom{bottom:34px!important}}@media (orientation:landscape){.ejs_virtualGamepad_left .b_l,.ejs_virtualGamepad_right .b_r{top:-44px!important}}.ejs_virtualGamepad_parent .b_l,.ejs_virtualGamepad_parent .b_r{font-size:17px!important;line-height:29px!important;text-align:center!important;font-weight:800!important}' +
      '@media (orientation:landscape){.ejs_virtualGamepad_bottom{left:0!important;width:100%!important;margin-left:0!important;bottom:-40px!important}.ejs_virtualGamepad_bottom .b_select,.ejs_virtualGamepad_bottom .b_mode{left:12px!important;right:auto!important;width:64px!important}.ejs_virtualGamepad_bottom .b_start{left:auto!important;right:12px!important;width:64px!important}}</style></head><body><div id="game"></div>' +
      '<script>(' + botoesDeToque.toString() + ')();(' + motorDentro.toString() + ')();<\/script></body></html>';
  }
  function menuNaPartida(p) {
    var topo = p.tela && p.tela.querySelector('.jj-tv-top'); if (topo && !topo.querySelector('.jj-menu-ejs')) topo.insertBefore(botaoMenu(function () { try { return p.motorEl.contentWindow.EJS_emulator; } catch (e) { return null; } }), topo.querySelector('.jj-tv-sair'));
    botaoRetro(p, topo);
  }
  // Põe a janelinha do emulador na tela da partida e devolve o motor quando estiver pronta.
  function abrirMotor(p) {
    if (p.motorP) return p.motorP;
    var t = p.tela; if (!t) return Promise.reject(new Error('sem tela'));
    var v = t.querySelector('video'); if (v) v.remove();
    ['.jj-pad', '.jj-dica', '.jj-ver', '.jj-som'].forEach(function (s) { var e = t.querySelector(s); if (e) e.remove(); });
    t.classList.remove('toque');
    menuNaPartida(p);
    var f = document.createElement('iframe'); f.className = 'jj-motor'; f.setAttribute('allow', 'autoplay; fullscreen; gamepad');
    t.insertBefore(f, t.querySelector('.jj-tv-msg'));
    p.motorEl = f;
    p.motorP = new Promise(function (ok) { f.onload = function () { ok(f.contentWindow.__passo); }; f.srcdoc = paginaMotor(); });
    // Toque na tela da partida: o teclado volta para o jogo.
    t.addEventListener('pointerdown', function (e) { if (e.target === t || e.target.classList.contains('jj-tv-msg')) focar(p); });
    return p.motorP;
  }

  // Canais da partida passo a passo: 'passo' (seguro, em ordem: arquivo do jogo, avisos) e 'passo-k' (botões: rápido,
  // sem fila; cada mensagem repete os botões ainda não confirmados, então um pacote perdido é coberto pelo seguinte).
  function ligarCanalPasso(p, ch) {
    if (ch.label === 'passo') {
      p.cc = ch; ch.binaryType = 'arraybuffer';
      ch.onmessage = function (e) {
        if (typeof e.data !== 'string') { recebendoPedaco(p, new Uint8Array(e.data)); return; }
        var m; try { m = JSON.parse(e.data); } catch (x) { return; }
        mensagemPasso(p, m);
      };
    } else { p.kc = ch; ch.onmessage = function (e) { if (typeof e.data === 'string') chegaramBotoes(p, e.data); }; }
  }
  function mandarCtl(p, o) { try { if (p.cc && p.cc.readyState === 'open') { p.cc.send(JSON.stringify(o)); return true; } } catch (e) {} return false; }
  // Manda bytes grandes em pedaços, sem encher a fila do canal (celular fraco não aguenta tudo de uma vez).
  function mandarBytes(p, bytes, progresso) {
    var ch = p.cc, i = 0; ch.bufferedAmountLowThreshold = 256 * 1024;
    return new Promise(function (ok, falha) {
      function vai() {
        if (partida !== p || ch.readyState !== 'open') { falha(new Error('canal')); return; }
        while (i < bytes.length) {
          if (ch.bufferedAmount > 1024 * 1024) { ch.onbufferedamountlow = function () { ch.onbufferedamountlow = null; vai(); }; return; }
          ch.send(bytes.subarray(i, Math.min(i + PEDACO, bytes.length))); i += PEDACO;
          if (progresso) progresso(Math.min(1, i / bytes.length));
        }
        ok();
      }
      vai();
    });
  }
  function recebendoPedaco(p, b) {
    var r = p.recebe; if (!r) return;
    r.buf.set(b.subarray(0, Math.min(b.length, r.buf.length - r.n)), r.n); r.n += b.length;
    if (r.prog) r.prog(Math.min(1, r.n / r.buf.length));
    if (r.n >= r.buf.length) { p.recebe = null; r.fim(r.buf); }
  }
  function receberBytes(p, tam, prog) {
    return new Promise(function (ok) { p.recebe = {buf: new Uint8Array(tam), n: 0, prog: prog, fim: ok}; if (!tam) { p.recebe = null; ok(new Uint8Array(0)); } });
  }
  function focar(p) { try { p.motorEl.focus(); if (p.M && p.M.focar) p.M.focar(); } catch (e) {} }
  function pct(x) { return Math.round(x * 100) + '%'; }

  // ----- Jogador 1: prepara a partida passo a passo (ou devolve false para usar o modo "vídeo") -----
  function prepararPasso(p, emu) {
    var core = window.EJS_core;
    if (naoUsarPasso || !PASSO_CORES[core] || !window.EJS_gameUrl) return Promise.resolve(false);
    var url = String(window.EJS_gameUrl);
    return fetch(url, {credentials: 'include'}).then(function (r) {
      if (!r.ok) throw new Error('rom ' + r.status);
      return r.arrayBuffer();
    }).then(function (ab) {
      if (!ab.byteLength || ab.byteLength > PASSO_MAX) return false;
      var st0 = emu.gameManager.getState(); st0 = st0 instanceof Uint8Array ? st0.slice() : new Uint8Array(st0);
      p.passo = {rom: new Uint8Array(ab), core: core, nome: window.EJS_gameName || '', st0: st0};
      try { emu.pause(); } catch (e) {}
      p.pausouPrincipal = true;
      // Enquanto a partida a 2 roda, o salvamento automático da página guarda o jogo DA PARTIDA (foto tirada a cada
      // 20 s), e não o jogo parado de antes. Volta ao normal quando a partida acaba.
      var gm = emu.gameManager; p.getState0 = gm.getState;
      gm.getState = function () { if (partida === p && p.foto) return p.foto; return p.getState0.apply(gm, arguments); };
      p.gmPrincipal = gm;
      return true;
    }).catch(function () { return false; });
  }
  function comecarPasso1(p, emu) {
    var vozMs = new MediaStream(); p.vozId = vozMs.id;
    p.voz.tr = p.pc.addTransceiver('audio', {direction: 'sendrecv', streams: [vozMs]}); micAuto(p);
    ligarEstado(p, p.pc.createDataChannel('estado'));
    ligarCanalPasso(p, p.pc.createDataChannel('passo'));
    ligarCanalPasso(p, p.pc.createDataChannel('passo-k', {ordered: false, maxRetransmits: 0}));
    var caixa = document.querySelector('.jj-linkbox'); if (caixa) caixa.remove();
    abrirTela(p);
    mensagemTela(p, 'Esperando ' + primeiroNome(p.outro.nome) + ' entrar…');
    var motorPronto = abrirMotor(p).then(function (M) {
      p.M = M;
      return M.iniciar(p.passo.rom.slice().buffer, p.passo.core, p.passo.nome).then(function () { return M; });
    });
    p.cc.onopen = function () {
      var P = p.passo, nome = primeiroNome(p.outro.nome);
      mandarCtl(p, {t: 'jogo', core: P.core, nome: P.nome, rom: P.rom.length, est: P.st0.length});
      mensagemTela(p, 'Mandando o jogo para ' + nome + '… 0%');
      mandarBytes(p, P.rom, function (x) { mensagemTela(p, 'Mandando o jogo para ' + nome + '… ' + pct(x * 0.85)); })
        .then(function () { return mandarBytes(p, P.st0); })
        .then(function () { mensagemTela(p, nome + ' está abrindo o jogo…'); return Promise.all([motorPronto, new Promise(function (ok) { p.quandoPronto = ok; })]); })
        .then(function () { return medirIdaVolta(p); })
        .then(function (rtt) {
          if (partida !== p) return;
          var D = Math.max(2, Math.min(10, Math.ceil((rtt / 2) / PER) + 2));
          mandarCtl(p, {t: 'vai', D: D});
          setTimeout(function () { if (partida === p) rodarPasso(p, 0, D, P.st0); }, rtt / 2);
        })
        .catch(function () { if (partida === p) mensagemTela(p, 'Não consegui mandar o jogo. Saia e chame de novo.'); });
    };
    p.dc = null;
    p.visT = function () { mandarEstadoJa(p, {pausa: document.visibilityState === 'hidden'}); };
    document.addEventListener('visibilitychange', p.visT);
    return p.pc.createOffer().then(function (o) { return p.pc.setLocalDescription(o); }).then(function () {
      enviarSinal(p, {sdp: p.pc.localDescription, voz: p.vozId});
    });
  }
  function medirIdaVolta(p) {
    var amostras = [], n = 0;
    return new Promise(function (ok) {
      p.pong = function (m) { amostras.push(performance.now() - m.em); if (++n < 5) ping(); else { p.pong = null; ok(Math.min.apply(null, amostras)); } };
      function ping() { mandarCtl(p, {t: 'ping', em: performance.now()}); }
      ping();
      setTimeout(function () { if (p.pong) { p.pong = null; ok(amostras.length ? Math.min.apply(null, amostras) : 150); } }, 4000);
    });
  }

  // ----- Mensagens de controle (os dois lados) -----
  function mensagemPasso(p, m) {
    var nome = primeiroNome(p.outro.nome);
    if (m.t === 'ping') { mandarCtl(p, {t: 'pong', em: m.em}); return; }
    if (m.t === 'pong') { if (p.pong) p.pong(m); return; }
    if (m.t === 'pronto') { if (p.quandoPronto) p.quandoPronto(); return; }
    if (m.t === 'jogo' && p.papel === 'p2') {
      p.passo = {core: m.core, nome: m.nome};
      var motor = abrirMotor(p);
      mensagemTela(p, 'Recebendo o jogo de ' + nome + '… 0%');
      receberBytes(p, m.rom, function (x) { mensagemTela(p, 'Recebendo o jogo de ' + nome + '… ' + pct(x * 0.85)); }).then(function (rom) {
        p.passo.rom = rom;
        return receberBytes(p, m.est);
      }).then(function (st) {
        p.passo.st0 = st;
        mensagemTela(p, 'Abrindo o jogo…');
        return motor.then(function (M) { p.M = M; return M.iniciar(p.passo.rom.buffer, p.passo.core, p.passo.nome); });
      }).then(function () {
        mensagemTela(p, 'Quase lá…'); mandarCtl(p, {t: 'pronto'});
        focar(p);
      }).catch(function () { mensagemTela(p, 'Não consegui abrir o jogo aqui. Peça para chamarem de novo.'); });
      return;
    }
    if (m.t === 'vai' && p.papel === 'p2') { rodarPasso(p, 1, m.D, p.passo.st0); return; }
    if (m.t === 'mais') { var Lm = p.ls; if (Lm && Lm.D < 10) Lm.D++; return; }
    if (m.t === 'h') { var L = p.ls; if (!L) return; L.hOutro[m.f] = m.h; conferir(p, m.f); return; }
    if (m.t === 're' && p.papel === 'p2') {
      var L2 = p.ls; if (!L2) return;
      L2.pausa = true;
      receberBytes(p, m.tam).then(function (st) { quandoLivre(L2, function () {
        L2.ocupado = true;
        p.M.carregarJa(st).then(function () {
          L2.ocupado = false; L2.F = m.g + 1; L2.h = {}; L2.hOutro = {}; L2.t0 = performance.now() - L2.F * PER; repRefazerTodos();
          mandarCtl(p, {t: 're-ok'}); L2.pausa = false;
        });
      }); });
      return;
    }
    if (m.t === 're-ok' && p.papel === 'p1') { var L3 = p.ls; if (L3 && L3.acertando) { L3.acertando = false; L3.pausa = false; L3.t0 = performance.now() - L3.F * PER; } }
  }
  function quandoLivre(L, f) { (function olha() { if (!L.ocupado) f(); else setTimeout(olha, 2); })(); }

  // ---------- Retroceder na partida a 2 (2026-12-13, pedido do Alaor) ----------
  // Qualquer um dos dois segura "⏪ Retroceder" e escolhe 5 ou 10 s; só volta se o amigo aceitar. Quem volta o jogo é o
  // jogador 1 (passo a passo: carrega a foto de 1 s atrás e manda para o amigo pelo mesmo caminho do acerto 're').
  var QPS = Math.max(1, Math.round(1000 / PER));
  window.__jjEmPartida = function () { return !!(partida && partida.tela); };
  window.__jjRetroceder = function (s) {
    var p = partida; if (!p) return false;
    if (!p.est || p.est.readyState !== 'open') { aviso('Ainda não dá para pedir: a ligação com o amigo não está pronta.'); return false; }
    mandarEstadoJa(p, {volta: 'pedir', s: s});
    aviso('⏪ Pedi para ' + primeiroNome(p.outro.nome) + ' aceitar voltar ' + s + ' segundos…');
    return true;
  };
  function botaoRetro(p, topo) {
    if (!topo || topo.querySelector('.jj-retro')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'jj-retro'; b.textContent = '⏪ Retroceder'; b.title = 'Segure e escolha voltar 5 ou 10 segundos (o amigo precisa aceitar)';
    b.style.cssText = 'border:1px solid #ffffff40;border-radius:999px;padding:7px 12px;font:500 13px system-ui,sans-serif;cursor:pointer;white-space:nowrap;background:#ffffff12;color:#e8ecff';
    topo.insertBefore(b, topo.querySelector('.jj-tv-sair'));
    var pedir = function (s) { window.__jjRetroceder(s); };
    // Meus botões (2026-12-13): o mesmo painel da página de jogos, para criar botões que apertam vários de uma vez.
    if (typeof window.balituMeusBotoes === 'function' && !topo.querySelector('.jj-meus')) { var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'jj-meus'; mb.textContent = '🎮 Botões'; mb.style.cssText = 'border:0;border-radius:999px;padding:8px 13px;font:700 13px system-ui,sans-serif;cursor:pointer;white-space:nowrap;background:#ffffff1f;color:#fff'; mb.onclick = function () { window.balituMeusBotoes(); }; topo.insertBefore(mb, b); }
    // No celular o botão vai para o controle da tela, embaixo (pedido do Alaor, 2026-12-13); a barra de cima fica para o PC.
    clearInterval(p.retroPadT);
    p.retroPadT = setInterval(function () {
      if (partida !== p) { clearInterval(p.retroPadT); return; }
      try { var d = p.motorEl && p.motorEl.contentDocument; if (d && typeof window.balituRetroNoPad === 'function') if (window.balituRetroNoPad(d, pedir)) b.style.setProperty('display', 'none', 'important'); else b.style.removeProperty('display'); } catch (e) {}
    }, 1500);
    if (typeof window.balituMenuRetroceder === 'function') { window.balituMenuRetroceder(b, pedir); return; }
    b.onclick = function () {   // página sem jogos.js: escolha simples
      var velho = document.querySelector('.gx-retro-menu'); if (velho) { velho.remove(); return; }
      var m = document.createElement('div'); m.className = 'gx-retro-menu';
      m.style.cssText = 'position:fixed;z-index:2147483400;top:60px;right:12px;display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:14px;background:#0b0f22f5;color:#dfe6ff;font:600 13px system-ui,sans-serif';
      m.innerHTML = '<b>Voltar quanto tempo?</b><button type="button" data-s="5">⏪ 5 segundos</button><button type="button" data-s="10">⏪⏪ 10 segundos</button>';
      m.onclick = function (e) { var x = e.target.closest('[data-s]'); if (x) { m.remove(); pedir(+x.dataset.s); } };
      (document.fullscreenElement || document.body).appendChild(m);
    };
  }
  function voltaMensagem(p, m) {
    var nome = primeiroNome(p.outro.nome), s = m.s === 10 ? 10 : 5;
    if (m.volta === 'nao') { aviso(nome + ' não aceitou voltar no tempo.'); return; }
    if (m.volta === 'sim') { aviso('⏪ ' + nome + ' aceitou. Voltando ' + s + ' segundos…'); fazerVolta(p, s); return; }
    if (m.volta !== 'pedir') return;
    var velho = p.tela && p.tela.querySelector('.jj-volta-pede'); if (velho) velho.remove();
    var c = document.createElement('div'); c.className = 'jj-volta-pede';
    c.style.cssText = 'position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:30;background:#0b0f22f2;border:1px solid #ffb02088;border-radius:16px;padding:16px 18px;max-width:86vw;text-align:center;font:600 15px/1.4 system-ui,sans-serif;color:#fff;box-shadow:0 10px 30px #000a';
    c.innerHTML = '<div>⏪ <b>' + esc(nome) + '</b> quer voltar <b>' + s + ' segundos</b> no jogo.</div><div style="display:flex;gap:10px;justify-content:center;margin-top:12px"><button type="button" data-r="sim" style="border:0;border-radius:999px;padding:10px 18px;font:800 14px system-ui,sans-serif;background:linear-gradient(135deg,#2ad17a,#1aa0c8);color:#06121a">Aceitar</button><button type="button" data-r="nao" style="border:0;border-radius:999px;padding:10px 18px;font:800 14px system-ui,sans-serif;background:#ff5b6e;color:#fff">Não</button></div>';
    var fim = setTimeout(function () { if (c.isConnected) { c.remove(); mandarEstadoJa(p, {volta: 'nao', s: s}); } }, 20000);
    c.onclick = function (e) {
      var x = e.target.closest('[data-r]'); if (!x) return; clearTimeout(fim); c.remove(); focar(p);
      mandarEstadoJa(p, {volta: x.dataset.r, s: s});
      if (x.dataset.r === 'sim') { aviso('⏪ Voltando ' + s + ' segundos…'); fazerVolta(p, s); }
    };
    (p.tela || document.body).appendChild(c);
  }
  // Os dois chamam; só o jogador 1 mexe no jogo (o amigo recebe o ponto dele).
  function fazerVolta(p, s) {
    if (p.papel !== 'p1') return;
    if (p.ls) { voltarPasso(p, s); return; }
    try { if (typeof window.balituRetrocederAqui === 'function') window.balituRetrocederAqui(s); } catch (e) {}
  }
  function voltarPasso(p, s) {
    var L = p.ls; if (!L || L.fim) return;
    if (L.acertando) { setTimeout(function () { voltarPasso(p, s); }, 300); return; }
    var h = L.hist || [], alvo = L.F - s * QPS, i = -1;
    for (var k = h.length - 1; k >= 0; k--) if (h[k].f <= alvo) { i = k; break; }
    if (i < 0) i = 0;
    var e = h[i]; if (!e) { aviso('Ainda não dá para voltar: a partida acabou de começar.'); return; }
    L.hist = h.slice(0, i);
    L.acertando = true; L.pausa = true;
    quandoLivre(L, function () {
      L.ocupado = true;
      p.M.carregarJa(e.st).then(function () {
        L.ocupado = false; L.h = {}; L.hOutro = {};
        mandarCtl(p, {t: 're', g: L.F - 1, tam: e.st.length});
        mandarBytes(p, e.st).then(function () { L.h = {}; L.hOutro = {}; }).catch(function () {});
        repRefazerTodos();
        aviso('⏪ Voltaram ' + Math.max(1, Math.round((L.F - e.f) / QPS)) + ' segundos no jogo.');
      }, function () { L.ocupado = false; L.acertando = false; L.pausa = false; });
    });
  }

  // ----- O relógio da partida: roda um quadro quando os botões dos dois para ele já chegaram -----
  function rodarPasso(p, eu, D, st0) {
    var M = p.M; if (!M || p.ls) return;
    p.voz.volAtual = null; volumeDoJogo(p);   // começa com o som do jogo LIGADO (pedido do Alaor, 2026-12-11)
    var L = p.ls = {eu: eu, D: D, F: 0, ins: [{}, {}], contig: D - 1, ackOutro: -1, ultimoMeu: D - 1, t0: 0, ocupado: false, pausa: false,
      h: {}, hOutro: {}, esperaDesde: 0, avisouEspera: false, ultimoEnvio: 0, acertos: 0, fim: false};
    for (var f = 0; f < D; f++) { L.ins[0][f] = 0; L.ins[1][f] = 0; }
    M.carregar(st0);
    mensagemTela(p, '');
    focar(p);
    aviso(primeiroNome(p.outro.nome) + (eu === 0 ? ' está no controle 2' : ' está no controle 1') + '. Bom jogo!');
    L.t0 = performance.now();
    var raf = window.requestAnimationFrame.bind(window);
    function tick() {
      if (p.ls !== L || L.fim) return;
      raf(tick); L.ultimoTick = performance.now();
      andar();
    }
    // Celular com a tela em segundo plano não chama o requestAnimationFrame: um relógio de reserva mantém os botões indo.
    if (eu === 0 && p.pausouPrincipal) L.salvaT = setInterval(function () {
      if (p.ls !== L || L.fim) { clearInterval(L.salvaT); return; }
      if (L.pausa || L.acertando) return;
      quandoLivre(L, function () {
        try { var st = M.estado(); if (st && st.length) p.foto = st; } catch (e) {}
      });
    }, 20000);
    L.reserva = setInterval(function () { if (p.ls !== L || L.fim) { clearInterval(L.reserva); return; } if (performance.now() - (L.ultimoTick || 0) > 100) andar(); if (performance.now() - L.ultimoEnvio > 60) enviarMeus(p, L); }, 50);
    raf(tick);
    p.andar = andar;
    function andar() {
      if (L.ocupado || L.pausa || L.fim) return;
      var agora = performance.now(), alvo = Math.floor((agora - L.t0) / PER);
      if (alvo - L.F > 4) { L.t0 = agora - L.F * PER; alvo = L.F; }
      rodar(alvo, 3);
      if (agora - L.ultimoEnvio > 34) enviarMeus(p, L);
    }
    function rodar(alvo, max) {
      if (L.F > alvo || max <= 0 || L.pausa || L.fim || p.ls !== L) return;
      var f = L.F;
      decidirMeu(p, L, f + L.D);
      if (L.ins[1 - eu][f] === undefined) {
        var agora = performance.now();
        if (!L.esperaDesde) {
          L.esperaDesde = agora;
          // Esperou pelos botões do outro: se acontece toda hora, pede para ele mandar com 1 quadro a mais de folga.
          L.travadas = (L.travadas || []).filter(function (t) { return agora - t < 5000; }); L.travadas.push(agora);
          if (L.travadas.length >= 3 && agora - (L.pediuMais || 0) > 3000) { L.pediuMais = agora; L.travadas = []; mandarCtl(p, {t: 'mais'}); }
        }
        else if (!L.avisouEspera && agora - L.esperaDesde > 1500) { L.avisouEspera = true; if (!p.outroPausou) mensagemTela(p, 'Esperando ' + primeiroNome(p.outro.nome) + '… (internet lenta ou saiu da tela)'); }
        return;
      }
      if (L.esperaDesde) { L.esperaDesde = 0; if (L.avisouEspera) { L.avisouEspera = false; if (!p.outroPausou) mensagemTela(p, ''); } L.t0 = performance.now() - f * PER; alvo = f; }
      L.ocupado = true;
      M.passo(L.ins[0][f], L.ins[1][f]).then(function () {
        L.ocupado = false;
        if (p.ls !== L || L.F !== f) return;   // um acerto (troca de ponto) aconteceu no meio
        L.F = f + 1;
        if (p.papel === 'p1' && f % QPS === 0) { try { (L.hist || (L.hist = [])).push({f: f + 1, st: M.estado()}); if (L.hist.length > 12) L.hist.shift(); } catch (e) {} }
        if (f > 0 && f % 240 === 0) { L.h[f] = M.hash(); mandarCtl(p, {t: 'h', f: f, h: L.h[f]}); conferir(p, f); }
        if (repAtivos) repQuadro(p, L, f);
        if (f > 900) { delete L.ins[0][f - 900]; delete L.ins[1][f - 900]; delete L.h[f - 900]; delete L.hOutro[f - 900]; }
        rodar(alvo, max - 1);
      }, function () { L.ocupado = false; });
    }
  }
  // Para conferir de fora (console do navegador): como está a partida passo a passo.
  window.__jjPasso = function () { var p = partida, L = p && p.ls; return L ? {papel: p.papel, quadro: L.F, atrasoQuadros: L.D, acertos: L.acertos, conferidos: L.conferidos || 0, esperando: !!L.esperaDesde, botoesDoOutroAte: L.contig} : null; };
  function decidirMeu(p, L, f) {
    var meus = L.ins[L.eu];
    if (meus[f] !== undefined) return;
    for (var g = L.ultimoMeu + 1; g <= f; g++) if (meus[g] === undefined) meus[g] = p.M.meus();
    if (f > L.ultimoMeu) L.ultimoMeu = f;
    enviarMeus(p, L);
  }
  // Mensagem de botões: "confirmação,primeiro quadro,botões…" — manda tudo o que o outro ainda não confirmou (no máx. 60).
  function enviarMeus(p, L) {
    if (!p.kc || p.kc.readyState !== 'open') return;
    var ini = Math.max(L.ackOutro + 1, L.ultimoMeu - 59), ks = [];
    for (var f = ini; f <= L.ultimoMeu; f++) ks.push(L.ins[L.eu][f] | 0);
    try { p.kc.send(L.contig + ',' + ini + (ks.length ? ',' + ks.join(',') : '')); L.ultimoEnvio = performance.now(); } catch (e) {}
  }
  function chegaramBotoes(p, txt) {
    var L = p.ls; if (!L) return;
    var a = txt.split(','), ack = +a[0], ini = +a[1], dele = L.ins[1 - L.eu], novo = false;
    if (ack > L.ackOutro) L.ackOutro = ack;
    for (var i = 2; i < a.length; i++) { var f = ini + i - 2; if (dele[f] === undefined && f >= L.F - 900) { dele[f] = +a[i]; novo = true; } }
    while (dele[L.contig + 1] !== undefined) L.contig++;
    if (novo && L.esperaDesde && p.andar) p.andar();
  }
  // Impressão digital: se os dois jogos ficaram diferentes, o jogador 1 manda o ponto dele e o amigo se acerta.
  function conferir(p, f) {
    var L = p.ls; if (!L || L.h[f] === undefined || L.hOutro[f] === undefined) return;
    L.conferidos = (L.conferidos || 0) + 1;
    if (L.h[f] === L.hOutro[f] || p.papel !== 'p1' || L.acertando) return;
    L.acertando = true; L.pausa = true; L.acertos++;
    quandoLivre(L, function () {
      var st = p.M.estado(), g = L.F - 1;
      mandarCtl(p, {t: 're', g: g, tam: st.length});
      mandarBytes(p, st).then(function () { L.h = {}; L.hOutro = {}; }).catch(function () {}); repRefazerTodos();
    });
  }
  // Fim da partida no aparelho do jogador 1: o jogo de verdade (que ficou parado) continua de onde a partida parou.
  function voltarAoPrincipal(p) {
    if (p.gmPrincipal && p.getState0) { p.gmPrincipal.getState = p.getState0; p.getState0 = null; }
    var emu = window.EJS_emulator; if (!p.pausouPrincipal || !emu) return;
    var st = null;
    try { if (p.ls && p.M) st = p.M.estado(); } catch (e) {}
    try { if (st && st.length) emu.gameManager.loadState(st); } catch (e) {}
    try { emu.play(); } catch (e) {}
    setTimeout(function () { try { if (typeof window.balituSalvarJogo === 'function') window.balituSalvarJogo(true); } catch (e) {} }, 1500);
  }



  // ---------- Volume do celular comanda o som do jogo (2026-12-11) ----------
  // No Android, com o microfone ligado o celular entra em "modo ligação": os botões de volume passam a mexer no
  // volume da LIGAÇÃO e o som do jogo (que toca como mídia) não muda. Enquanto o microfone estiver ligado, o som do
  // jogo passa por uma "ligação" dentro do próprio aparelho e toca como a voz do amigo: os botões de volume mexem nos dois.
  var ANDROID = /Android/i.test(navigator.userAgent), laco = null;
  function micAtivo() {
    var t1 = partida && partida.voz && partida.voz.mic, t2 = micEsp.track;
    var t3 = conversa && conversa.mic;
    return !!((t1 && t1.readyState === 'live') || (t2 && t2.readyState === 'live') || (t3 && t3.readyState === 'live'));
  }
  function fonteSom() {
    if (partida && partida.M && partida.M.laco) { var st = partida.M.laco(); if (st) return {chave: 'M', stream: st, rota: partida.M.rota}; }
    var r = (window.__jjRotas || [])[0];
    if (r && telaDoJogo()) return {chave: 'P', stream: window.__jjPedirLaco(r).stream, rota: function (v) { (window.__jjRotas || []).forEach(function (x) { x.rota.gain.value = v; }); }};
    return null;
  }
  function abrirLaco(f) {
    var L = {chave: f.chave, f: f, pc1: new RTCPeerConnection(), pc2: new RTCPeerConnection()};
    var a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); a.style.display = 'none'; document.body.appendChild(a); L.audio = a;
    L.pc1.onicecandidate = function (e) { if (e.candidate) L.pc2.addIceCandidate(e.candidate).catch(function () {}); };
    L.pc2.onicecandidate = function (e) { if (e.candidate) L.pc1.addIceCandidate(e.candidate).catch(function () {}); };
    L.pc2.ontrack = function (e) {
      try { e.receiver.playoutDelayHint = 0; if ('jitterBufferTarget' in e.receiver) e.receiver.jitterBufferTarget = 0; } catch (x) {}
      a.srcObject = new MediaStream([e.track]);
      a.onplaying = function () { if (laco === L) f.rota(0); };   // só cala o caminho normal quando o laço já está tocando
      a.play().catch(function () {});
    };
    f.stream.getAudioTracks().forEach(function (t) { L.pc1.addTrack(t, f.stream); });
    L.pc1.createOffer().then(function (o) { o.sdp = o.sdp.replace(/(a=fmtp:\d+ .*minptime=\d+.*)/, '$1;stereo=1;maxaveragebitrate=128000'); return L.pc1.setLocalDescription(o); })
      .then(function () { return L.pc2.setRemoteDescription(L.pc1.localDescription); })
      .then(function () { return L.pc2.createAnswer(); })
      .then(function (r) { r.sdp = r.sdp.replace(/(a=fmtp:\d+ .*minptime=\d+.*)/, '$1;stereo=1;maxaveragebitrate=128000'); return L.pc2.setLocalDescription(r); })
      .then(function () { return L.pc1.setRemoteDescription(L.pc2.localDescription); })
      .catch(function () { fecharLaco(); });
    laco = L;
  }
  function fecharLaco() {
    var L = laco; if (!L) return; laco = null;
    try { L.f.rota(1); } catch (e) {}
    try { L.pc1.close(); L.pc2.close(); } catch (e) {}
    if (L.audio) { L.audio.srcObject = null; L.audio.remove(); }
  }
  setInterval(function () {
    var quer = (ANDROID || window.__jjForcarLaco) && micAtivo(), f = quer ? fonteSom() : null;
    if (f && laco && (laco.chave !== f.chave || laco.f.stream !== f.stream)) fecharLaco();
    if (f && !laco) abrirLaco(f);
    else if (!f && laco) fecharLaco();
  }, 1000);

  // ---------- Conversa por voz no saguão (2026-12-12) ----------
  // Na lista de quem está online, "🎤 Conversar" liga os microfones dos dois sem precisar de partida: dá para falar
  // enquanto escolhem o jogo. Os recados vão pelo mesmo "sinal" do saguão (id começa com "voz-"); a voz vai direto de um
  // aparelho para o outro. Quando a partida ou a transmissão entre os dois conecta, ela já tem voz própria e assume.
  var conversa = null, foneCartao = null, foneToque = 0, FONE_ESPERA = 45000, FONE_VOLTA = 60000;
  function foneSinal(c, dados, cid) { return mandar({t: 'sinal', id: c.id, para: c.com.email, cid: cid === undefined ? (c.com.cid || '') : cid, dados: dados}); }
  function foneMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('sem microfone'));
    return navigator.mediaDevices.getUserMedia({audio: OPC_MIC}).then(function (st) { return st.getAudioTracks()[0]; });
  }
  function foneNova(id, com, estado) { return {id: id, com: {email: com.email, cid: com.cid || '', nome: com.nome, foto: com.foto || ''}, estado: estado, fila: [], remotoOk: false, mic: null, micOn: true, ouvir: true, pc: null}; }
  function conversar(pessoa, religar) {
    if (partida && partida.outro.email === pessoa.email) { aviso('Vocês já estão se falando na partida.'); return; }
    if (conversa) { if (conversa.com.email === pessoa.email) return; foneDesligar(true); }
    foneFecharCartao();
    var c = conversa = foneNova('voz-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10), pessoa, 'chamando'); c.com.cid = ''; c.religar = !!religar;
    if (religar) { c.micOn = pessoa.micOn !== false; c.ouvir = pessoa.ouvir !== false; }   // quem estava com o microfone desligado continua desligado
    painelAberto = false; desenharOnline(); foneDesenhar();
    (pessoa.mic && pessoa.mic.readyState === 'live' ? Promise.resolve(pessoa.mic) : foneMic()).then(function (t) {
      if (conversa !== c) { t.stop(); return; }
      c.mic = t; t.enabled = c.micOn;
      if (!foneSinal(c, {chamar: true, religar: c.religar}, '')) { foneDesligar(false); aviso('Sem conexão com o saguão agora. Tente de novo em instantes.'); return; }
      c.esperaT = setTimeout(function () { if (conversa === c && c.estado === 'chamando') { foneDesligar(true); aviso(primeiroNome(pessoa.nome) + (religar ? ' não voltou para a conversa.' : ' não atendeu agora.')); } }, religar ? FONE_VOLTA : FONE_ESPERA);
    }).catch(function () { if (conversa !== c) return; foneDesligar(false); aviso('Não consegui usar o microfone. Libere o microfone para este site (cadeado ao lado do endereço) e tente de novo.'); });
  }
  function foneFecharCartao(id) { if (foneCartao && (!id || foneCartao.dataset.id === id)) { foneCartao.remove(); foneCartao = null; clearInterval(foneToque); } }
  function foneTocar() {
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
    try {
      if (!ctxGeral) ctxGeral = new (window.AudioContext || window.webkitAudioContext)();
      if (ctxGeral.state !== 'running') { ctxGeral.resume().catch(function () {}); return; }
      [0, 0.22].forEach(function (q, i) { var o = ctxGeral.createOscillator(), g = ctxGeral.createGain(), t = ctxGeral.currentTime + q; o.frequency.value = i ? 660 : 520; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(ctxGeral.destination); o.start(t); o.stop(t + 0.21); });
    } catch (e) {}
  }
  function foneRecebida(id, de, d) {
    var nao = function (txt) { mandar({t: 'sinal', id: id, para: de.email, cid: de.cid, dados: {nao: txt}}); };
    var c = conversa;
    if (c && c.com.email === de.email) {
      // Os dois chamaram ao mesmo tempo: vale a chamada de menor número, e a outra é atendida sozinha.
      if (c.estado === 'chamando') { if (c.id < id) { if (d.religar) foneSinal(c, {chamar: true, religar: c.religar}, ''); return; } foneAtender(id, de); return; }
      if (d.religar || c.estado === 'voltando') { foneAtender(id, de); return; }   // trocou de página: volta sem perguntar
    }
    if (d.religar && partida && partida.outro.email === de.email && /failed|closed|disconnected/.test(partida.pc.connectionState)) encerrar(false);
    if (d.religar && foneEspera && foneEspera.email === de.email && Date.now() < foneEspera.ate && !c && !partida) { var g = foneEspera; foneEspera = null; foneAtender(id, de, g); return; }
    if (d.religar) return;   // a conversa antiga já acabou deste lado
    if (partida) { nao(meuNome ? meuNome + ' está em uma partida agora.' : 'Está em uma partida agora.'); return; }
    if (c) { nao((meuNome || 'Essa pessoa') + ' está em outra conversa agora.'); return; }
    pronto(function () {
      foneFecharCartao();
      var n = document.createElement('div'); n.className = 'jj-conv'; n.dataset.id = id; n.setAttribute('role', 'alertdialog'); n.setAttribute('aria-label', 'Chamada de voz');
      n.innerHTML = (de.foto ? '<img src="' + esc(de.foto) + '" alt="" referrerpolicy="no-referrer">' : '') + '<div><p>🎤 <b>' + esc(primeiroNome(de.nome)) + '</b> quer conversar com você por voz.</p>' +
        '<div class="jj-acts"><button type="button" class="jj-sim">Atender</button><button type="button" class="jj-nao">Agora não</button></div></div>';
      document.body.appendChild(n); foneCartao = n; foneTocar(); clearInterval(foneToque); foneToque = setInterval(foneTocar, 2500);
      n.querySelector('.jj-nao').onclick = function () { nao((meuNome || 'A pessoa') + ' não pode conversar agora.'); foneFecharCartao(); };
      n.querySelector('.jj-sim').onclick = function () { foneFecharCartao(); foneAtender(id, de); };
      setTimeout(function () { if (foneCartao === n) foneFecharCartao(); }, FONE_ESPERA + 2000);
    });
  }
  function foneAtender(id, de, antes) {
    var velha = conversa, mic = null;
    if (velha) { mic = velha.mic; velha.mic = null; foneLimpar(velha); }
    else if (antes && antes.mic && antes.mic.readyState === 'live') mic = antes.mic;
    var c = conversa = foneNova(id, de, 'ligando'); if (velha || antes) { c.micOn = (velha || antes).micOn; c.ouvir = (velha || antes).ouvir; }
    foneDesenhar(); desenharOnline();
    (mic ? Promise.resolve(mic) : foneMic()).catch(function () { aviso('Sem microfone: você vai só ouvir. Libere o microfone no cadeado ao lado do endereço.'); return null; }).then(function (t) {
      if (conversa !== c) { if (t) t.stop(); return; }
      c.mic = t; if (t) t.enabled = c.micOn; foneSinal(c, {aceito: true}); foneDesenhar(); fonePrazo(c);
    });
  }
  // Se a ligação direta não fechar em 25 s, avisa em vez de ficar "Ligando…" para sempre.
  function fonePrazo(c) { clearTimeout(c.esperaT); c.esperaT = setTimeout(function () { if (conversa === c && c.estado === 'ligando') { foneDesligar(true); aviso('Não consegui ligar a conversa com ' + primeiroNome(c.com.nome) + '. Tentem de novo, de preferência no Wi-Fi.'); } }, 25000); }
  function fonePc(c) {
    var pc = c.pc = new RTCPeerConnection({iceServers: ICE, bundlePolicy: 'max-bundle'});
    pc.onicecandidate = function (e) { if (e.candidate && conversa === c) foneSinal(c, {cand: e.candidate}); };
    pc.ontrack = function (e) {
      if (conversa !== c) return;
      var a = c.audio = c.audio || document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); a.style.display = 'none'; if (!a.parentNode) document.body.appendChild(a);
      a.srcObject = new MediaStream([e.track]); a.muted = !c.ouvir; c.mede = medidorGeral(e.track);
      a.play().catch(function () { aviso('Toque na tela para ouvir ' + primeiroNome(c.com.nome) + '.'); document.addEventListener('click', function () { a.play().catch(function () {}); if (ctxGeral) ctxGeral.resume().catch(function () {}); }, {once: true}); });
    };
    pc.onconnectionstatechange = function () {
      if (conversa !== c) return; var st = pc.connectionState;
      if (st === 'connected') { clearTimeout(c.esperaT); clearTimeout(c.quedaT); var nova = !c.vigia; c.estado = 'ligada'; foneDesenhar(); desenharOnline(); if (nova) foneIndicador(c); }
      if (st === 'disconnected') { c.quedaT = setTimeout(function () { if (conversa === c && pc.connectionState !== 'connected' && c.estado === 'ligada') { foneDesligar(true); aviso('A conversa com ' + primeiroNome(c.com.nome) + ' caiu.'); } }, 12000); }
      if (st === 'failed' && c.estado !== 'voltando') { foneDesligar(true); aviso('A conversa com ' + primeiroNome(c.com.nome) + ' caiu.'); }
    };
    return pc;
  }
  // Abri um jogo sozinho durante a conversa: a outra pessoa passa a assistir sem precisar tocar em nada.
  var jogoDesde = null;
  function foneAvisarJogo(c) {
    var g = jogandoAgora(), agora = Date.now(); if (agora - (c.jogoVistoEm || 0) < 1000) return; c.jogoVistoEm = agora;
    if (!g) { jogoDesde = null; return; }
    if (!jogoDesde || jogoDesde.id !== g.id) jogoDesde = {id: g.id, vez: g.id + '|' + agora};
    if (CONV || partida || convitePendente || assistindo || c.avisouJogo === jogoDesde.vez || !telaDoJogo()) return;
    if (foneSinal(c, {jogando: jogoDe(g), vez: jogoDesde.vez})) c.avisouJogo = jogoDesde.vez;
  }
  // Saiu de assistir porque quis (ou foi para outra página): não volta a assistir sozinho este mesmo jogo.
  function foneNaoVerMais(vez) { if (vez) try { sessionStorage.setItem('jj-ja-vi', vez); } catch (e) {} }
  function foneVerJogo(c, d, de) {
    var vez = String(d.vez || ''), visto = ''; try { visto = sessionStorage.getItem('jj-ja-vi') || ''; } catch (e) {}
    var pular = vez === visto || !!(foneNaoVer && foneNaoVer.email === de.email && Date.now() < foneNaoVer.ate); foneNaoVer = null;
    if (pular) foneNaoVerMais(vez);
    if (pular || partida || assistindo || conviteAberto || jogandoAgora()) return;
    if (ultimaPartida && ultimaPartida.tela) fecharTela(ultimaPartida);
    aviso('👀 ' + primeiroNome(de.nome) + ' abriu ' + limpo(d.jogando.name) + '. Você está assistindo.');
    assistir({email: de.email, cid: de.cid, nome: de.nome, foto: de.foto, jogo: d.jogando});
    var a = assistindo; if (a) a.vez = vez; setTimeout(function () { if (a && assistindo === a && !a.ligado) pararAssistir(true); }, 25000);
  }
  function foneIndicador(c) {
    c.vigia = setInterval(function () {
      if (conversa !== c) { clearInterval(c.vigia); return; }
      if (c.mic && !c.medeEu) { c.medeEu = medidorGeral(c.mic); }
      foneAvisarJogo(c);
      var agora = Date.now(); if (c.micOn && ehVoz(c.medeEu)) c.euAte = agora + 700; if (ehVoz(c.mede)) c.eleAte = agora + 700;
      var f = document.querySelector('.jj-fone'); if (!f) return; foneLugar();
      f.querySelector('[data-a="fone-mic"]').classList.toggle('fala', agora < (c.euAte || 0)); f.querySelector('[data-a="fone-som"]').classList.toggle('fala', agora < (c.eleAte || 0));
    }, 150);
  }
  function foneLimpar(c) {
    clearTimeout(c.esperaT); clearTimeout(c.quedaT); clearInterval(c.vigia);
    if (c.pc) { c.pc.onconnectionstatechange = null; try { c.pc.close(); } catch (e) {} }
    if (c.mic) c.mic.stop(); if (c.audio) { c.audio.srcObject = null; c.audio.remove(); }
  }
  function foneDesligar(avisarOutro) {
    var c = conversa; if (!c) return; conversa = null;
    clearTimeout(foneRetomaT); foneRetomaT = 0; try { sessionStorage.removeItem('jj-conversa'); } catch (e) {}
    if (avisarOutro) foneSinal(c, {fim: true}, c.estado === 'chamando' ? '' : undefined);
    foneLimpar(c); foneDesenhar(); desenharOnline();
  }
  // A partida (ou a transmissão) com a mesma pessoa conectou e já tem voz: a conversa do saguão sai de cena sem avisar.
  // Quando essa partida acabar, os dois voltam a conversar no saguão.
  function foneEntregar(email) {
    var c = conversa; if (!c || c.com.email !== email) return;
    if (partida && partida.outro.email === email) partida.foneAntes = c.com;
    foneDesligar(false);
  }
  var foneEspera = null, foneNaoVer = null, ultimaPartida = null, foneRetomaT = 0;
  function foneDepoisDaPartida(p) {
    if (!p.vozSegue) return;
    foneContinuar({email: p.outro.email, nome: p.outro.nome, foto: (p.foneAntes && p.foneAntes.foto) || p.outro.foto || '', micOn: p.micNoFim, ouvir: p.voz.ouvir, mic: p.micGuardado}, p.papel === 'p1');
  }
  // Religa a conversa com a pessoa (um lado chama, o outro atende sozinho). A navegação pode levar até 1 min.
  function foneContinuar(g, chamo) {
    if (foneEspera && foneEspera.mic && foneEspera.mic !== g.mic) foneEspera.mic.stop();
    g.ate = Date.now() + FONE_VOLTA; foneEspera = g;
    setTimeout(function () { if (foneEspera !== g) return; foneEspera = null; if (g.mic && (!conversa || conversa.mic !== g.mic)) g.mic.stop(); }, FONE_VOLTA);
    if (chamo) setTimeout(function () { if (foneEspera === g && !partida && !conversa && pessoas.some(function (x) { return x.email === g.email; })) { foneEspera = null; conversar(g, true); } }, 60);
  }
  function foneSinalChegou(m) {
    var d = m.dados || {}, de = m.de || {}, id = String(m.id), c = conversa;
    if (d.chamar) { foneRecebida(id, de, d); return; }
    if (d.fim || (d.atendido && d.atendido !== meuCid)) { if (foneCartao && foneCartao.dataset.id === id) { foneFecharCartao(); if (d.fim) aviso(primeiroNome(de.nome) + ' desistiu da chamada.'); return; } }
    if (!c || c.id !== id || c.com.email !== de.email) return;
    if (c.com.cid && de.cid && de.cid !== c.com.cid) return;   // outra aba da mesma pessoa
    if (d.jogando && typeof d.jogando === 'object') { foneVerJogo(c, d, de); return; }
    if (d.nao) { foneDesligar(true); aviso(d.nao); return; }
    if (d.fim) { foneDesligar(false); aviso(primeiroNome(de.nome) + ' desligou a conversa.'); return; }
    if (d.mudando) {
      c.estado = 'voltando'; foneDesenhar(); clearTimeout(c.esperaT); c.esperaT = setTimeout(function () { if (conversa === c) { foneDesligar(false); aviso(primeiroNome(de.nome) + ' saiu do site.'); } }, FONE_VOLTA); return;
    }
    if (d.aceito && c.estado === 'chamando') {
      c.com.cid = de.cid; c.estado = 'ligando'; foneSinal(c, {atendido: de.cid}, ''); foneDesenhar(); fonePrazo(c);
      var pc = fonePc(c); pc.addTransceiver(c.mic || 'audio', {direction: 'sendrecv'});
      pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { foneSinal(c, {sdp: pc.localDescription}); }).catch(function () {});
      return;
    }
    if (d.sdp) {
      if (!c.pc) fonePc(c); var q = c.pc;
      q.setRemoteDescription(d.sdp).then(function () {
        c.remotoOk = true; c.fila.splice(0).forEach(function (x) { q.addIceCandidate(x).catch(function () {}); });
        if (d.sdp.type !== 'offer') return;
        if (c.mic) q.addTrack(c.mic, new MediaStream([c.mic]));
        return q.createAnswer().then(function (a) { return q.setLocalDescription(a); }).then(function () { foneSinal(c, {sdp: q.localDescription}); });
      }).catch(function () {});
    }
    if (d.cand) { if (c.remotoOk) c.pc.addIceCandidate(d.cand).catch(function () {}); else c.fila.push(d.cand); }
  }
  // Barrinha da conversa: fica à vista enquanto a pessoa vê os jogos; com o jogo aberto, vai para baixo da barra do jogo.
  function foneDesenhar() {
    pronto(function () {
      var f = document.querySelector('.jj-fone'), c = conversa; if (!c) { if (f) f.remove(); return; }
      if (!f) { f = document.createElement('div'); f.className = 'jj-fone'; f.setAttribute('role', 'region'); f.setAttribute('aria-label', 'Conversa por voz'); document.body.appendChild(f); if (document.fullscreenElement || document.webkitFullscreenElement) acompanharTelaCheia(); }
      var nome = esc(primeiroNome(c.com.nome)), ligada = c.estado === 'ligada';
      f.innerHTML = '<span><b>' + nome + '</b><small>' + ({chamando: c.religar ? 'Voltando…' : 'Chamando…', ligando: 'Ligando…', ligada: 'Conversando', voltando: 'Trocando de página…'})[c.estado] + '</small></span>' +
        '<button type="button" class="jj-vz jj-vz-mic ' + (c.micOn && (c.mic || !ligada) ? 'on' : 'off') + '" data-a="fone-mic" aria-label="' + (c.micOn ? 'Microfone ligado. Toque para desligar' : 'Microfone desligado. Toque para falar') + '">' + SVG_MIC + '</button>' +
        '<button type="button" class="jj-vz jj-vz-som ' + (c.ouvir ? 'on' : 'off') + '" data-a="fone-som" aria-label="' + (c.ouvir ? 'Ouvindo ' + nome + '. Toque para não ouvir' : 'Sem ouvir ' + nome + '. Toque para ouvir') + '">' + SVG_SOM + '</button>' +
        '<button type="button" class="jj-fone-fim" aria-label="Desligar a conversa" title="Desligar a conversa">' + '<b>' + (c.estado === 'chamando' ? 'Cancelar' : 'Desligar') + '</b><i aria-hidden="true">✕</i></button>';
      f.querySelector('[data-a="fone-mic"]').onclick = function () { c.micOn = !c.micOn; if (c.mic) c.mic.enabled = c.micOn; else if (c.micOn && ligada) aviso('Este aparelho está sem microfone liberado.'); foneDesenhar(); };
      f.querySelector('[data-a="fone-som"]').onclick = function () { c.ouvir = !c.ouvir; if (c.audio) { c.audio.muted = !c.ouvir; if (c.ouvir) c.audio.play().catch(function () {}); } foneDesenhar(); };
      f.querySelector('.jj-fone-fim').onclick = function () { foneDesligar(true); };
      foneLugar();
    });
  }
  function foneLugar() {
    umaVozSo(); var f = document.querySelector('.jj-fone'); if (!f) return; var barra = barraDoJogo(), tv = document.querySelector('.jj-tv-top'), topo = tv || barra;
    f.classList.toggle('jj-fone-jogo', !!topo); f.style.top = topo ? Math.round(topo.getBoundingClientRect().bottom) + 6 + 'px' : '';
  }
  // Foi para outra página do site: guarda a conversa, e ela volta sozinha quando a página nova abrir.
  addEventListener('pagehide', function () {
    var c = conversa;
    if (!c && foneEspera && Date.now() < foneEspera.ate && !CONV) { c = foneEspera; try { sessionStorage.setItem('jj-conversa', JSON.stringify({email: c.email, nome: c.nome, foto: c.foto, micOn: c.micOn, ouvir: c.ouvir, em: Date.now()})); } catch (e) {} return; }
    if (!c) return;
    if (c.estado !== 'ligada' || CONV) { foneDesligar(true); return; }
    try { sessionStorage.setItem('jj-conversa', JSON.stringify({email: c.com.email, nome: c.com.nome, foto: c.com.foto, micOn: c.micOn, ouvir: c.ouvir, em: Date.now()})); } catch (e) {}
    foneSinal(c, {mudando: true}); conversa = null; foneLimpar(c);
  });
  // A página pode voltar do cache de navegação sem abrir um novo WebSocket nem receber outro "eu".
  addEventListener('pageshow', function (e) { if (e.persisted) setTimeout(foneVoltar, 300); });
  function foneVoltar() {
    var g = null; try { g = JSON.parse(sessionStorage.getItem('jj-conversa')); } catch (e) {}
    if (!g || !g.email || !g.em || Date.now() - Number(g.em) >= FONE_VOLTA - 3000) { try { sessionStorage.removeItem('jj-conversa'); } catch (e) {} return; }
    if (conversa || partida) { try { sessionStorage.removeItem('jj-conversa'); } catch (e) {} return; }
    if (!ws || ws.readyState !== 1) { if (!foneRetomaT) foneRetomaT = setTimeout(function () { foneRetomaT = 0; foneVoltar(); }, 700); return; }
    try { sessionStorage.removeItem('jj-conversa'); } catch (e) {}
    conversar(g, true);
  }

  // ---------- Assistir quem está jogando (2026-12-11) ----------
  // Quem assiste pede pela lista de quem está online; o aparelho de quem joga manda só a imagem e o som do jogo
  // (sem controle, sem microfone). Até 4 pessoas assistindo. Quem joga vê quem está assistindo e pode parar.
  var assistindo = null, espectadores = {}, MAX_ESPECT = 4;
  // Conversa no "assistir": um microfone só (liga sozinho; o 🎤 desliga e liga sem fechar), usado por quem joga
  // (para todos que assistem) ou por quem assiste.
  var micEsp = {track: null, on: true, p: null};
  function micEspect() {
    if (micEsp.p) return micEsp.p;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(null);
    micEsp.p = navigator.mediaDevices.getUserMedia({audio: OPC_MIC}).then(function (st) {
      micEsp.track = st.getAudioTracks()[0]; micEsp.track.enabled = micEsp.on; return micEsp.track;
    }).catch(function () { micEsp.p = null; aviso('Não consegui usar o microfone para conversar. Libere o microfone para este site (cadeado ao lado do endereço).'); return null; });
    return micEsp.p;
  }
  function liberarMicEsp() { if (Object.keys(espectadores).length || assistindo) return; if (micEsp.track) micEsp.track.stop(); micEsp.track = null; micEsp.p = null; }
  function trocarMicEsp() { micEsp.on = !micEsp.on; if (micEsp.track) micEsp.track.enabled = micEsp.on; seloEspect(); desenharMicAssistir(); aviso(micEsp.on ? '🎤 Microfone ligado.' : '🎤 Microfone desligado.'); }
  function botaoMicEsp() { return '<button type="button" class="jj-vz jj-vz-mic ' + (micEsp.on ? 'on' : 'off') + '" data-a="ver-mic" title="' + (micEsp.on ? 'Microfone ligado. Toque para desligar.' : 'Microfone desligado. Toque para falar.') + '">' + SVG_MIC + '</button>'; }
  function tocarVozEsp(dono, track) {
    if (!dono.vozAudio) { var a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); a.style.display = 'none'; document.body.appendChild(a); dono.vozAudio = a; }
    dono.vozAudio.srcObject = new MediaStream([track]); dono.vozAudio.play().catch(function () {});
    dono.mede = medidorGeral(track); umaVozSo();
  }
  // Quem já está na conversa por voz comigo não toca de novo pelo "assistir" (senão a voz saía dobrada). Desligou a
  // conversa: fica sem voz até assistir de novo.
  function naConversa(email) { return !!(conversa && conversa.com.email === email && conversa.estado !== 'chamando'); }
  function umaVozSo() {
    var a = assistindo;
    if (a) { var d = naConversa(a.alvo.email); if (d) a.semVoz = true; if (a.vozAudio) a.vozAudio.muted = !!a.semVoz; var b = a.tela && a.tela.querySelector('[data-a="ver-mic"]'); if (b) b.style.display = (a.semVoz || !a.liberado) ? 'none' : ''; }
    Object.keys(espectadores).forEach(function (id) { var e = espectadores[id]; if (naConversa(e.quem.email)) e.semVoz = true; if (e.vozAudio) e.vozAudio.muted = !!(e.semVoz || mutadosEsp[e.quem.email] || !liberadosEsp[e.quem.email]); });
  }
  // Quem você mutou na lista de quem assiste (vale para esta visita do site, também se a pessoa sair e voltar).
  var mutadosEsp = {};
  // Permissão para falar (2026-12-15, pedido do Alaor): quem assiste só fala, manda mensagem ou reação depois que quem
  // joga deixar. Vale para esta visita do site (se a pessoa sair e voltar, continua com a mesma resposta).
  var liberadosEsp = {}, pedidosEsp = {};
  function permitirEsp(quem, ok) {
    if (ok) liberadosEsp[quem.email] = true; else delete liberadosEsp[quem.email];
    for (var k in espectadores) if (espectadores[k].quem.email === quem.email) mandarRep(espectadores[k], {t: 'permissao', ok: ok});
    umaVozSo(); seloEspect();
    aviso(ok ? '✅ ' + primeiroNome(quem.nome) + ' pode falar com você.' : '✋ ' + primeiroNome(quem.nome) + ' agora só assiste.');
  }
  function pedidoEsp(e) {
    var em = e.quem.email; if (liberadosEsp[em]) { mandarRep(e, {t: 'permissao', ok: true}); return; }
    if (pedidosEsp[em] && Date.now() - pedidosEsp[em] < 30000) return;   // no máximo 1 pedido a cada 30 s
    pedidosEsp[em] = Date.now();
    var velho = document.querySelector('.jj-pede:not([data-id])'); if (velho) velho.remove();
    var c = document.createElement('div'); c.className = 'jj-pede';
    c.innerHTML = '<b>✋ ' + esc(primeiroNome(e.quem.nome)) + ' quer falar com você</b><span>Voz, mensagens e reações enquanto assiste.</span><div><button type="button" class="sim">Permitir</button><button type="button" class="nao">Agora não</button></div>';
    ['touchstart', 'touchend', 'pointerdown'].forEach(function (tp) { c.addEventListener(tp, function (ev) { ev.stopPropagation(); }, {passive: true}); });
    c.querySelector('.sim').onclick = function (ev) { ev.stopPropagation(); c.remove(); permitirEsp(e.quem, true); };
    c.querySelector('.nao').onclick = function (ev) { ev.stopPropagation(); c.remove(); for (var k in espectadores) if (espectadores[k].quem.email === em) mandarRep(espectadores[k], {t: 'permissao', ok: false, recusou: true}); };
    (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(c);
    setTimeout(function () { if (c.parentNode) c.remove(); }, 30000);
  }
  // ---------- Voz de quem fala (2026-12-11) ----------
  // Desde 2026-12-12 o som do jogo NÃO é mais cortado quando alguém fala: quem manda é o controle de volume.
  var ctxGeral = null;
  function medidorGeral(track) {
    try {
      if (!ctxGeral) ctxGeral = new (window.AudioContext || window.webkitAudioContext)();
      if (ctxGeral.state === 'suspended') ctxGeral.resume().catch(function () {});
      var an = ctxGeral.createAnalyser(); an.fftSize = 4096; ctxGeral.createMediaStreamSource(new MediaStream([track])).connect(an);
      return {an: an, buf: new Float32Array(an.fftSize)};
    } catch (e) { return null; }
  }
  // Som do jogo de quem assiste: o mesmo volume escolhido para a partida a 2.
  function volumeAssistir(a) {
    var alvo = a.somOn ? ganhoDoJogo() : 0;
    if (a.volAtual === alvo) return; a.volAtual = alvo;
    if (a.M) a.M.volume(alvo);
    var v = a.tela && a.tela.querySelector('video'); if (v) { v.muted = alvo === 0; v.volume = alvo; }
  }
  document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-a="ver-mic"]'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); trocarMicEsp(); }, true);
  function idNovo() { return 'ver-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function sinalVer(id, para, cid, dados) { return mandar({t: 'sinal', id: id, para: para, cid: cid, dados: dados}); }
  // De onde vem a imagem: na partida a 2 "passo a passo" é a janelinha do jogo; senão, o jogo normal da página.
  function fonteDoJogo() {
    try { if (partida && partida.M && partida.motorEl) { var e = partida.motorEl.contentWindow.EJS_emulator; if (e && e.started && e.canvas) return {emu: e, dentro: true}; } } catch (x) {}
    var t = telaDoJogo(); return t ? {emu: t, dentro: false} : null;
  }
  function sinalAssistir(m) {
    var d = m.dados || {}, id = String(m.id), de = m.de || {};
    var a = assistindo;
    if (a && a.id === id) {   // sou quem assiste
      if (de.email !== a.alvo.email) return;
      // A pessoa pode estar com o site aberto em mais de uma aba: fica com a primeira que responder.
      if (a.cidFixo && de.cid && de.cid !== a.cidFixo) { if (d.sdp) sinalVer(id, de.email, de.cid, {fim: true}); return; }
      if (de.cid && !a.cidFixo && (d.sdp || d.nao)) { a.cidFixo = de.cid; a.alvo.cid = de.cid; }
      if (d.nao) { msgAssistir(a, d.nao); return; }
      if (d.fim) { msgAssistir(a, primeiroNome(a.alvo.nome) + ' parou de jogar (ou parou a transmissão).'); setTimeout(function () { if (assistindo === a) pararAssistir(false); }, 3500); return; }
      if (d.voz) a.vozId = d.voz;
      if (d.sdp) a.pc.setRemoteDescription(d.sdp).then(function () {
        a.remotoOk = true; a.fila.splice(0).forEach(function (c) { a.pc.addIceCandidate(c).catch(function () {}); });
        return a.pc.createAnswer().then(function (r) { return a.pc.setLocalDescription(r); }).then(function () { sinalVer(a.id, a.alvo.email, a.alvo.cid, {sdp: a.pc.localDescription}); });
      }).catch(function () {});
      if (d.cand) { if (a.remotoOk) a.pc.addIceCandidate(d.cand).catch(function () {}); else a.fila.push(d.cand); }
      return;
    }
    var e = espectadores[id];   // sou quem joga
    if (d.assistir && !e) { pedidoEntrada(id, de); return; }
    if (d.desistiu) { var cx = document.querySelector('.jj-pede[data-id="' + id + '"]'); if (cx) cx.remove(); return; }
    if (!e || de.email !== e.quem.email) return;
    if (d.fim) { pararEspectador(id, false); return; }
    if (d.sdp) e.pc.setRemoteDescription(d.sdp).then(function () { e.remotoOk = true; e.fila.splice(0).forEach(function (c) { e.pc.addIceCandidate(c).catch(function () {}); }); }).catch(function () {});
    if (d.cand) { if (e.remotoOk) e.pc.addIceCandidate(d.cand).catch(function () {}); else e.fila.push(d.cand); }
  }
  // ----- Lado de quem joga -----
  // Antes de entrar (2026-12-15, pedido do Alaor): quem joga decide ANTES se a pessoa pode assistir e se pode falar.
  // A resposta vale para esta visita do site (sair e voltar a assistir não pergunta de novo). 'Não' vale 1 minuto.
  var entradaEsp = {}, recusadoEsp = {};
  // Regras de quem assiste: escolhidas no Painel de gestão (arquivo jogar-junto-config.json, no PC e na nuvem).
  // Desligadas (padrão desde 2026-12-15): qualquer um entra para assistir e já pode falar, mandar mensagem e reagir.
  // A partida a 2 (Jogar junto) sempre pede permissão.
  var cfgEsp = {pedirParaAssistir: false, pedirParaFalar: false};
  function lerCfgEsp() {
    return fetch('/jogar-junto-config.json', {cache: 'no-store', credentials: 'same-origin'}).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && typeof j === 'object') cfgEsp = {pedirParaAssistir: j.pedirParaAssistir === true, pedirParaFalar: j.pedirParaFalar === true}; return cfgEsp; })
      .catch(function () { return cfgEsp; });
  }
  lerCfgEsp();
  function pedePermissaoEsp() { return cfgEsp.pedirParaAssistir || cfgEsp.pedirParaFalar; }
  function pedidoEntrada(id, quem) { lerCfgEsp().then(function () { pedidoEntradaJa(id, quem); }); }   // lê a regra na hora: o que mudar no painel vale já
  function pedidoEntradaJa(id, quem) {
    if (CONV || !fonteDoJogo()) { comecarTransmitirPara(id, quem); return; }   // sem jogo aberto nesta aba: segue o caminho de sempre (responde ou fica quieto)
    var em = quem.email, nome = primeiroNome(quem.nome);
    if (!cfgEsp.pedirParaAssistir) { if (!cfgEsp.pedirParaFalar) liberadosEsp[em] = true; comecarTransmitirPara(id, quem); return; }
    if (entradaEsp[em]) { comecarTransmitirPara(id, quem); if (liberadosEsp[em]) setTimeout(function () { var e = espectadores[id]; if (e) mandarRep(e, {t: 'permissao', ok: true, calado: true}); }, 0); return; }
    if (recusadoEsp[em] && Date.now() - recusadoEsp[em] < 60000) { sinalVer(id, em, quem.cid, {nao: nome + ' preferiu jogar sem ninguém assistindo agora.'}); return; }
    if (Object.keys(espectadores).length >= MAX_ESPECT) { comecarTransmitirPara(id, quem); return; }
    var c = document.createElement('div'); c.className = 'jj-pede'; c.dataset.id = id;
    c.innerHTML = '<b>👀 ' + esc(nome) + ' quer assistir você jogar</b><span>Escolha antes de ' + (/a$/.test(nome) ? 'ela' : 'ele') + ' entrar.' + (cfgEsp.pedirParaFalar ? ' "Assistir e falar" deixa usar o microfone, mandar mensagens e reações.' : '') + '</span>' +
      (cfgEsp.pedirParaFalar ? '<div><button type="button" class="sim" data-r="falar">💬 Assistir e falar</button><button type="button" class="sim2" data-r="ver">👀 Só assistir</button><button type="button" class="nao" data-r="nao">Não</button></div>' : '<div><button type="button" class="sim" data-r="falar">👀 Deixar assistir</button><button type="button" class="nao" data-r="nao">Não</button></div>');
    ['touchstart', 'touchend', 'pointerdown'].forEach(function (tp) { c.addEventListener(tp, function (ev) { ev.stopPropagation(); }, {passive: true}); });
    var respondeu = false;
    c.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function (ev) {
      ev.stopPropagation(); if (respondeu) return; respondeu = true; c.remove(); var r = b.dataset.r;
      if (r === 'nao') { recusadoEsp[em] = Date.now(); sinalVer(id, em, quem.cid, {nao: nome + ' preferiu jogar sem ninguém assistindo agora.'}); return; }
      entradaEsp[em] = r; if (r === 'falar') liberadosEsp[em] = true; else delete liberadosEsp[em];
      comecarTransmitirPara(id, quem);
    }; });
    c.style.top = (70 + document.querySelectorAll('.jj-pede').length * 140) + 'px';   // dois pedidos juntos: um embaixo do outro
    (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(c);
    setTimeout(function () { if (!respondeu) { respondeu = true; c.remove(); sinalVer(id, em, quem.cid, {nao: nome + ' não respondeu. Tente de novo daqui a pouco.'}); } }, 45000);
  }
  function comecarTransmitirPara(id, quem) {
    if (CONV) { sinalVer(id, quem.email, quem.cid, {nao: 'Essa pessoa não pode transmitir o jogo.'}); return; }
    var f = fonteDoJogo();
    if (!f) return;   // esta aba não está com jogo aberto (outra aba pode estar): não responde
    if (Object.keys(espectadores).length >= MAX_ESPECT) { sinalVer(id, quem.email, quem.cid, {nao: 'Já tem ' + MAX_ESPECT + ' pessoas assistindo. Tente daqui a pouco.'}); return; }
    var e = {id: id, quem: {email: quem.email, cid: quem.cid, nome: quem.nome}, pc: new RTCPeerConnection({iceServers: ICE, bundlePolicy: 'max-bundle'}), fila: [], remotoOk: false};
    espectadores[id] = e;
    e.pc.onicecandidate = function (ev) { if (ev.candidate) sinalVer(id, e.quem.email, e.quem.cid, {cand: ev.candidate}); };
    e.pc.onconnectionstatechange = function () { var st = e.pc.connectionState; if (st === 'failed' || st === 'closed') pararEspectador(id, false); };
    // Partida a 2 passo a passo: quem assiste recebe o jogo e os botões e roda o jogo no aparelho dele (imagem e som
    // perfeitos, igual ao jogador 2). Jogo sozinho: vai a imagem em vídeo.
    e.rc = e.pc.createDataChannel('ver-rep'); e.rc.binaryType = 'arraybuffer';
    e.rc.onopen = function () { mandarRep(e, {t: 'permissao', ok: !!liberadosEsp[e.quem.email], calado: true}); if (e.modo === 'rep') repEnviarJogo(e); };
    e.rc.onmessage = function (ev) { if (typeof ev.data !== 'string') return; var m; try { m = JSON.parse(ev.data); } catch (x) { return; } if (m.t === 're' && e.rep && (!e.rep.enviando || Date.now() - (e.rep.fotoEm || 0) > 5000)) repFoto(e); var ok = !!liberadosEsp[e.quem.email]; if (ok && m.t === 'recado' && typeof m.txt === 'string') mostrarRecado(e.quem, m.txt); if (ok && m.t === 'reacao') mostrarReacao(e.quem, m.e); if (m.t === 'pedir') pedidoEsp(e); };
    if (repPossivel()) { e.modo = 'rep'; e.tv = e.pc.addTransceiver('video', {direction: 'sendonly'}); preferir(e.tv, /vp8/i); e.emu = f.emu; }
    else { e.modo = 'video'; ligarImagemEspect(e, f); }
    var vozMs = new MediaStream(); e.vozId = vozMs.id;
    e.vozTr = e.pc.addTransceiver('audio', {direction: 'sendrecv', streams: [vozMs]});
    e.pc.ontrack = function (ev) { if (ev.track.kind === 'audio') tocarVozEsp(e, ev.track); };
    if (naConversa(quem.email)) e.semVoz = true;
    else micEspect().then(function (t) { if (t && espectadores[id] === e) e.vozTr.sender.replaceTrack(t).catch(function () {}); });
    var som = new MediaStream();
    (window.__jjPedirSaidas ? window.__jjPedirSaidas() : []).forEach(function (s) { s.stream.getAudioTracks().forEach(function (t) { som.addTrack(t); }); });
    som.getAudioTracks().forEach(function (t) { e.pc.addTransceiver(t, {direction: 'sendonly', streams: [som]}); });
    e.pc.createOffer().then(function (o) { return e.pc.setLocalDescription(o); }).then(function () {
      try { var s = e.tv.sender, pr = s.getParameters(); if (!pr.encodings || !pr.encodings[0]) pr.encodings = [{}]; pr.degradationPreference = 'maintain-framerate'; pr.encodings[0].maxBitrate = 1500000; pr.encodings[0].maxFramerate = 30; s.setParameters(pr).catch(function () {}); } catch (x) {}
      sinalVer(id, e.quem.email, e.quem.cid, {sdp: e.pc.localDescription, voz: e.vozId});
    }).catch(function () { pararEspectador(id, true); });
    aviso('👀 ' + primeiroNome(quem.nome) + ' está assistindo você jogar.');
    seloEspect(); vigiarFonte();
  }
  function ligarImagemEspect(e, f) {
    if (e.para) e.para();
    var h = {}, vivo = true;
    var st = transmissao(h, f.emu, function () { return vivo && espectadores[e.id] === e; }, true, true);
    e.para = function () { vivo = false; if (h.paraTransmissao) h.paraTransmissao(); };
    e.emu = f.emu;
    var tr = st.getVideoTracks()[0];
    if (e.tv) { e.tv.sender.replaceTrack(tr).catch(function () {}); }
    else { e.tv = e.pc.addTransceiver(tr, {direction: 'sendonly', streams: [st]}); preferir(e.tv, /vp8/i); }
  }
  // A imagem muda de lugar quando a partida a 2 começa ou acaba (troca a faixa sem religar); sem jogo, encerra.
  var fonteT = 0;
  function vigiarFonte() {
    if (fonteT) return;
    fonteT = setInterval(function () {
      var ids = Object.keys(espectadores); if (!ids.length) { clearInterval(fonteT); fonteT = 0; return; }
      var f = fonteDoJogo();
      ids.forEach(function (id) {
        var e = espectadores[id]; if (!f) { pararEspectador(id, true); return; }
        var rp = repPossivel();
        if (e.modo === 'rep' && (!rp || (e.rep && e.rep.p !== rp))) {
          if (rp) { repEnviarJogo(e); return; }
          repParar(e); e.modo = 'video'; mandarRep(e, {t: 'video'}); ligarImagemEspect(e, f); return;
        }
        if (e.modo === 'video' && rp && e.rc && e.rc.readyState === 'open') { if (e.para) e.para(); e.tv.sender.replaceTrack(null).catch(function () {}); e.modo = 'rep'; e.emu = f.emu; repEnviarJogo(e); return; }
        if (e.modo === 'video' && f.emu !== e.emu) ligarImagemEspect(e, f);
      });
    }, 2000);
  }
  function pararEspectador(id, avisar) {
    var e = espectadores[id]; if (!e) return; delete espectadores[id];
    if (!conversa && !partida && !convitePendente && !avisar && e.mede && !e.semVoz && !mutadosEsp[e.quem.email] && liberadosEsp[e.quem.email]) foneContinuar({email: e.quem.email, nome: e.quem.nome, foto: '', micOn: micEsp.on, ouvir: true}, false);
    repParar(e);
    if (avisar) sinalVer(id, e.quem.email, e.quem.cid, {fim: true});
    try { if (e.para) e.para(); } catch (x) {}
    try { e.pc.close(); } catch (x) {}
    if (e.vozAudio) { e.vozAudio.srcObject = null; e.vozAudio.remove(); }
    seloEspect(); liberarMicEsp();
  }
  function pararTodosEspect() { Object.keys(espectadores).forEach(function (id) { pararEspectador(id, true); }); }
  function seloEspect() {
    pronto(function () {
      var ids = Object.keys(espectadores), s = document.querySelector('.jj-espect');
      if (!ids.length) { if (s) s.remove(); return; }
      if (!s) { s = document.createElement('div'); s.className = 'jj-espect'; }
      var barra = barraDoJogo();
      if (barra) { if (s.parentNode !== barra) barra.insertBefore(s, barra.querySelector('.jj-fab') || document.getElementById('exitGame')); }
      else if (s.parentNode !== document.body) document.body.appendChild(s);
      var nomes = ids.map(function (id) { return primeiroNome(espectadores[id].quem.nome); }), mut = ids.filter(function (id) { return mutadosEsp[espectadores[id].quem.email]; }).length;
      s.innerHTML = '<button type="button" class="jj-esp-qtd" title="Ver quem está assistindo e mutar">👀 ' + ids.length + ' assistindo' + (mut ? ' · 🔇' + mut : '') + ' ▾</button>' + (ids.some(function (id) { return !espectadores[id].semVoz; }) ? botaoMicEsp() : '') + '<button type="button" class="jj-esp-parar">Parar</button>';
      s.querySelector('.jj-esp-parar').onclick = function () { pararTodosEspect(); aviso('Ninguém mais está assistindo.'); };
      s.querySelector('.jj-esp-qtd').onclick = function (ev) { ev.stopPropagation(); listaEspect(!document.querySelector('.jj-esp-lista')); };
      if (document.querySelector('.jj-esp-lista')) listaEspect(true);
    });
  }
  // Lista de quem está assistindo: cada pessoa com o botão para mutar (você deixa de ouvir a voz dela).
  function listaEspect(abrir) {
    var L = document.querySelector('.jj-esp-lista'), ids = Object.keys(espectadores);
    if (!abrir || !ids.length) { if (L) L.remove(); return; }
    if (!L) { L = document.createElement('div'); L.className = 'jj-esp-lista'; document.body.appendChild(L); }
    L.innerHTML = '<div class="jj-esp-cab"><b>👀 ' + ids.length + (ids.length === 1 ? ' pessoa assistindo' : ' pessoas assistindo') + '</b><button type="button" class="jj-esp-x" aria-label="Fechar">✕</button></div>' +
      ids.map(function (id) {
        var e = espectadores[id], m = !!mutadosEsp[e.quem.email], lib = !!liberadosEsp[e.quem.email];
        return '<div class="jj-esp-item"><span class="jj-esp-nome">' + esc(e.quem.nome || 'Convidado') + '</span>' +
          (pedePermissaoEsp() ? '<button type="button" class="jj-esp-mut jj-esp-lib' + (lib ? '' : ' mudo') + '" data-lib="' + esc(id) + '">' + (lib ? '✅ Pode falar' : '✋ Sem permissão') + '</button>' : '') +
          (lib || !pedePermissaoEsp() ? '<button type="button" class="jj-esp-mut' + (m ? ' mudo' : '') + '" data-id="' + esc(id) + '">' + (m ? '🔇 Mutado' : '🔊 Ouvindo') + '</button>' : '') + '</div>';
      }).join('') + (pedePermissaoEsp() ? '<small>Sem permissão: a pessoa só assiste (não fala, não manda mensagem nem reação). Mutado: você não ouve a voz dela.</small>' : '<small>Mutado: você não ouve a voz dessa pessoa nem vê as mensagens dela. Ela continua assistindo.</small>');
    L.querySelector('.jj-esp-x').onclick = function () { listaEspect(false); };
    L.querySelectorAll('[data-lib]').forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); var e = espectadores[b.dataset.lib]; if (e) permitirEsp(e.quem, !liberadosEsp[e.quem.email]); listaEspect(true); }; });
    L.querySelectorAll('.jj-esp-mut[data-id]').forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation(); var e = espectadores[b.dataset.id]; if (!e) return;
        var em = e.quem.email; mutadosEsp[em] = !mutadosEsp[em]; if (!mutadosEsp[em]) delete mutadosEsp[em];
        umaVozSo();
        aviso((mutadosEsp[em] ? '🔇 Você não ouve mais ' : '🔊 Você volta a ouvir ') + primeiroNome(e.quem.nome) + '.');
        seloEspect();
      };
    });
  }
  document.addEventListener('click', function (ev) { var L = document.querySelector('.jj-esp-lista'); if (L && !L.contains(ev.target) && !(ev.target.closest && ev.target.closest('.jj-esp-qtd'))) L.remove(); });
  // ----- Lado de quem assiste -----
  function assistir(pessoa) {
    if (partida) { aviso('Saia da partida a 2 antes de assistir alguém.'); return; }
    if (assistindo) pararAssistir(true);
    painelAberto = false; desenharOnline();
    var a = {id: idNovo(), liberado: !pedePermissaoEsp(), alvo: {email: pessoa.email, cid: pessoa.cid, nome: pessoa.nome}, jogo: pessoa.jogo, pc: new RTCPeerConnection({iceServers: ICE, bundlePolicy: 'max-bundle'}), fila: [], remotoOk: false};
    assistindo = a; contarOnde();
    a.pc.onicecandidate = function (ev) { if (ev.candidate) sinalVer(a.id, a.alvo.email, a.alvo.cid, {cand: ev.candidate}); };
    a.pc.onconnectionstatechange = function () {
      var st = a.pc.connectionState;
      if (st === 'connected') { a.ligado = true; msgAssistir(a, ''); }
      if (st === 'failed') msgAssistir(a, 'A ligação com ' + primeiroNome(a.alvo.nome) + ' caiu.');
    };
    a.pc.ontrack = function (ev) {
      // Voz de quem joga: toca à parte (o botão de som do jogo não cala a conversa) e devolve o meu microfone.
      if (a.vozId && ev.streams && ev.streams[0] && ev.streams[0].id === a.vozId) {
        try { ev.transceiver.direction = 'sendrecv'; } catch (x) {}
        tocarVozEsp(a, ev.track);
        a.vozSender = ev.transceiver.sender; ligarMicAssistir(a);
        return;
      }
      try { if (ev.track.kind === 'video') { ev.receiver.playoutDelayHint = 0.15; } } catch (x) {}
      var v = a.tela && a.tela.querySelector('video'); if (!v) return;
      var faixas = v.srcObject ? v.srcObject.getTracks() : [];
      if (faixas.indexOf(ev.track) < 0) v.srcObject = new MediaStream(faixas.concat([ev.track]));
      tocarAssistir(a);
    };
    a.pc.ondatachannel = function (ev) { if (ev.channel.label === 'ver-rep') verRepCanal(a, ev.channel); };
    telaAssistir(a);
    if (!sinalVer(a.id, a.alvo.email, a.alvo.cid, {assistir: true}) && !(ws && ws.readyState === 1)) msgAssistir(a, 'Sem conexão com o site agora. Tente de novo em instantes.');
    a.esperaT = setTimeout(function () { if (assistindo === a && !a.ligado) msgAssistir(a, primeiroNome(a.alvo.nome) + ' não respondeu. Pode ser que tenha fechado o jogo.'); }, 50000);
  }
  function telaAssistir(a) {
    var t = document.createElement('div'); t.className = 'jj-tv jj-assistindo';
    t.innerHTML = '<div class="jj-tv-top"><b>👀 ' + esc(primeiroNome(a.alvo.nome)) + ' jogando ' + esc(limpo(a.jogo && a.jogo.name)) + '</b>' +
      '<span class="jj-voz">' + botaoMicEsp() + '<button type="button" class="jj-vz jj-vz-jogo on" data-a="ver-som" title="Volume do jogo" aria-label="Volume do jogo">' + SVG_JOGO + '</button>' +
      '<button type="button" class="jj-vz jj-vz-tela" data-a="tela" title="Tela cheia">' + SVG_TELA + '</button></span>' +
      (CONV ? '' : '<button type="button" class="jj-tv-sair jj-pedir-tv" style="background:linear-gradient(135deg,#2ad17a,#1aa0c8);color:#06121a">🎮 Jogar junto</button>') +
      '<button type="button" class="jj-tv-sair">Sair</button></div>' +
      '<video playsinline autoplay muted></video><div class="jj-tv-msg">' + (cfgEsp.pedirParaAssistir ? 'Esperando ' + esc(primeiroNome(a.alvo.nome)) + ' deixar você entrar…' : 'Pedindo a imagem do jogo para ' + esc(primeiroNome(a.alvo.nome)) + '…') + '</div>';
    document.body.appendChild(t); a.tela = t; a.somOn = true; umaVozSo(); foneLugar(); barraRecado();
    t.querySelector('.jj-tv-sair:not(.jj-pedir-tv)').onclick = function () { foneNaoVerMais(a.vez); pararAssistir(true); };
    var bp = t.querySelector('.jj-pedir-tv'); if (bp) bp.onclick = function () { pedirParaJogar(a.alvo); };
    t.querySelector('[data-a="ver-som"]').onclick = function (ev) {
      ev.stopPropagation(); menuVolume(null, null, ev.currentTarget, a);
    };
  }
  // ---------- Recado escrito de quem assiste (2026-12-15, pedido do Alaor) ----------
  // Quem assiste e desligou o microfone ganha um campo para escrever. A mensagem vai pelo canal direto que já liga os dois
  // (o mesmo da imagem do jogo) e aparece para quem joga em letras brancas, no espaço preto do controle da tela (entre
  // o direcional e os botões, embaixo do Retroceder). Sem controle na tela (PC, deitado) aparece no alto da imagem.
  var RECADO_MAX = 120, recadoUltimo = 0, reacaoUltima = 0, REACOES = ['😀', '😢', '😂', '👏', '❤️'];
  (function () {
    var st = document.createElement('style');
    st.textContent = '.jj-recado-esp{order:9;flex:none;display:flex;gap:8px;align-items:center;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:#0b0f22;border-top:1px solid #ffffff22}' +
      '.jj-recado-esp[hidden]{display:none}.jj-recado-esp input{flex:1;min-width:0;height:40px;border-radius:999px;border:1px solid #ffffff40;background:#ffffff12;color:#fff;padding:0 14px;font:500 15px system-ui,sans-serif;outline:none;user-select:text;-webkit-user-select:text;touch-action:auto}' +
      '.jj-recado-esp input:focus{border-color:#3de8ff}.jj-recado-esp button{flex:none;height:40px;border:0;border-radius:999px;padding:0 16px;background:#3de8ff;color:#04121a;font:800 14px system-ui,sans-serif;cursor:pointer}' +
      '.jj-recado-esp{flex-wrap:wrap}.jj-recado-esp .jj-reacoes{display:flex;gap:6px;width:100%;justify-content:center}.jj-recado-esp .jj-reacoes button{background:#ffffff14;border:1px solid #ffffff30;padding:0;width:48px;height:42px;font-size:24px;line-height:1}.jj-recado-esp .jj-reacoes button:active{transform:scale(.88)}.jj-rec-escrever{display:flex;gap:8px;width:100%}.jj-rec-escrever[hidden]{display:none}' +'#jjReacoes{position:fixed;z-index:2147483301;pointer-events:none;overflow:hidden}#jjReacoes span{position:absolute;bottom:0;font-size:var(--tam,48px);line-height:1;animation:jjSobe 2.6s ease-out forwards;filter:drop-shadow(0 2px 6px #000a)}' +'.jj-pede{position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:2147483640;background:#0b0f22f2;color:#fff;border:1px solid #3de8ff66;border-radius:16px;padding:12px 14px;box-shadow:0 8px 30px #000a;font:14px system-ui,sans-serif;display:flex;flex-direction:column;gap:4px;max-width:92vw;text-align:center}.jj-pede span{color:#b9c6ea;font-size:12.5px}.jj-pede div{display:flex;gap:8px;justify-content:center;margin-top:6px}.jj-pede button{border:0;border-radius:999px;padding:9px 16px;font:800 14px system-ui,sans-serif;cursor:pointer}.jj-pede .sim{background:#2ad17a;color:#06121a}.jj-pede .nao{background:#ffffff1f;color:#fff}.jj-pede .sim2{background:#3de8ff;color:#04121a}.jj-pede div{flex-wrap:wrap}' +'.jj-recado-esp .jj-rec-pedir{width:100%;height:42px;border:0;border-radius:999px;background:linear-gradient(135deg,#ffd54a,#ff9f1a);color:#241500;font:800 14px system-ui,sans-serif;cursor:pointer}.jj-recado-esp .jj-rec-pedir:disabled{background:#ffffff1f;color:#b9c6ea}.jj-reacoes[hidden],.jj-rec-pedir[hidden]{display:none!important}' +'@keyframes jjSobe{0%{transform:translateY(0) scale(.4);opacity:0}12%{transform:translateY(-8%) scale(1.25);opacity:1}100%{transform:translateY(var(--sobe,-60px)) scale(1);opacity:0}}' +
      '#jjRecados{position:fixed;z-index:2147483300;pointer-events:none;display:flex;flex-direction:column;justify-content:center;gap:6px;overflow:hidden;color:#fff;font:600 14px/1.3 system-ui,sans-serif;text-shadow:0 1px 3px #000,0 0 8px #000}' +
      '#jjRecados.cima{justify-content:flex-start}#jjRecados.baixo{justify-content:flex-end}#jjRecados.solto div{background:#000a;padding:6px 12px;border-radius:12px;max-width:100%;align-self:center}' +
      '#jjRecados div{word-break:break-word;transition:opacity .6s}#jjRecados b{color:#fff;font-weight:800}';
    (document.head || document.documentElement).appendChild(st);
  })();
  function mandarRepVer(a, o) { try { if (a.rc && a.rc.readyState === 'open') { a.rc.send(JSON.stringify(o)); return true; } } catch (x) {} return false; }
  // O microfone de quem assiste só vai para quem joga depois da permissão (antes vai mudo: sem faixa nenhuma).
  function ligarMicAssistir(a) {
    if (!a.vozSender || assistindo !== a) return;
    if (!a.liberado || a.semVoz) { a.vozSender.replaceTrack(null).catch(function () {}); return; }
    micEspect().then(function (t) { if (t && assistindo === a && a.liberado) a.vozSender.replaceTrack(t).catch(function () {}); });
  }
  function barraRecado() {
    var a = assistindo, t = a && a.tela; if (!t) return;
    var b = t.querySelector('.jj-recado-esp');
    if (!b) {
      b = document.createElement('form'); b.className = 'jj-recado-esp';
      b.innerHTML = '<button type="button" class="jj-rec-pedir">✋ Pedir para falar com ' + esc(primeiroNome(a.alvo.nome)) + '</button><div class="jj-reacoes" hidden>' + REACOES.map(function (e) { return '<button type="button" data-reacao="' + e + '" aria-label="Reagir ' + e + '">' + e + '</button>'; }).join('') + '</div><div class="jj-rec-escrever" hidden><input type="text" maxlength="' + RECADO_MAX + '" enterkeyhint="send" autocomplete="off" placeholder="Microfone desligado: escreva para ' + esc(primeiroNome(a.alvo.nome)) + '…"><button type="button" class="jj-rec-enviar">Enviar</button></div>';
      b.querySelector('.jj-rec-pedir').addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation();
        if (!a.rc || a.rc.readyState !== 'open') { aviso('Espere a imagem do jogo chegar para pedir.'); return; }
        if (mandarRepVer(a, {t: 'pedir'})) { a.pediu = true; barraRecado(); setTimeout(function () { if (assistindo === a && a.pediu && !a.liberado) { a.pediu = false; barraRecado(); } }, 30000); }
      });
      b.querySelectorAll('[data-reacao]').forEach(function (x) { x.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation();
        if (!a.liberado || Date.now() - reacaoUltima < 350) return;
        if (!a.rc || a.rc.readyState !== 'open') { aviso('Ainda não deu para reagir: a imagem do jogo está chegando.'); return; }
        try { a.rc.send(JSON.stringify({t: 'reacao', e: x.dataset.reacao})); reacaoUltima = Date.now(); x.animate && x.animate([{transform: 'scale(1.35)'}, {transform: 'scale(1)'}], 250); } catch (y) {}
      }; });
      ['touchstart', 'touchend', 'pointerdown', 'keydown', 'keyup'].forEach(function (tp) { b.addEventListener(tp, function (ev) { ev.stopPropagation(); }, {passive: true}); });
      // O botão e o Enter mandam direto (o clique na tela de assistir é barrado para não virar toque no jogo, e isso
      // também cancelava o envio normal do formulário).
      b.onsubmit = function (ev) { ev.preventDefault(); enviarRecado(); };
      b.querySelector('.jj-rec-enviar').addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); enviarRecado(); });
      b.querySelector('input').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); enviarRecado(); } });
      function enviarRecado() {
        var i = b.querySelector('input'), txt = String(i.value || '').replace(/\s+/g, ' ').trim().slice(0, RECADO_MAX);
        if (!txt || !a.liberado) return;
        if (Date.now() - recadoUltimo < 1000) return;
        if (!a.rc || a.rc.readyState !== 'open') { aviso('Ainda não deu para mandar: a imagem do jogo está chegando. Tente de novo em instantes.'); return; }
        try { a.rc.send(JSON.stringify({t: 'recado', txt: txt})); recadoUltimo = Date.now(); i.value = ''; aviso('✉️ Mensagem enviada para ' + primeiroNome(a.alvo.nome) + '.'); } catch (x) { aviso('Não consegui mandar a mensagem. Tente de novo.'); }
      };
      t.appendChild(b);   // fica embaixo de tudo (order:9), também quando a janelinha do emulador entra no lugar do vídeo
    }
    b.hidden = !(a.rc && a.rc.readyState === 'open');   // só aparece depois que quem joga deixou entrar
    var lib = !!a.liberado, pd = b.querySelector('.jj-rec-pedir');
    pd.hidden = lib; pd.disabled = !!a.pediu; pd.textContent = a.pediu ? '⏳ Esperando ' + primeiroNome(a.alvo.nome) + ' responder…' : '✋ Pedir para falar com ' + primeiroNome(a.alvo.nome);
    b.querySelector('.jj-reacoes').hidden = !lib;
    b.querySelector('.jj-rec-escrever').hidden = !lib || micEsp.on;   // com permissão: reagir sempre, escrever com o microfone desligado
  }
  // Quem joga: a mensagem aparece em letras brancas e some sozinha depois de 15 segundos (até 3 de uma vez).
  // Onde o recado aparece (2026-12-15, pedido do Alaor): NUNCA em cima da imagem do jogo.
  // Em pé: na parte preta embaixo da imagem, no vão entre o direcional e os botões (ou logo embaixo da imagem).
  // Deitado: na parte preta em cima da imagem; se a imagem ocupa a altura toda, no alto da faixa preta do lado.
  function imagemDoJogo() {
    var cv = document.querySelector('#game canvas'); if (!cv) return null;
    var c = cv.getBoundingClientRect(); if (!c.width || !c.height) return null;
    var asp = 0; try { asp = window.EJS_emulator.gameManager.getVideoDimensions('aspect'); } catch (x) {} if (!(asp > 0.4 && asp < 3)) asp = 4 / 3;
    var w = Math.min(c.width, c.height * asp), h = w / asp, emPe = innerHeight > innerWidth;
    var top = emPe ? c.top : c.top + (c.height - h) / 2;   // em pé a imagem fica no alto; deitado, no meio
    return {c: c, left: c.left + (c.width - w) / 2, top: top, w: w, h: h, bottom: top + h, emPe: emPe};
  }
  function lugarRecados(c) {
    var q = function (s) { var e = document.querySelector('#game ' + s); return e && e.getClientRects().length && e.getBoundingClientRect().width ? e.getBoundingClientRect() : null; };
    var im = imagemDoJogo(), por = function (x, y, w, h, alinha) { c.className = alinha || ''; c.style.cssText = 'left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;width:' + Math.round(w) + 'px;height:' + Math.round(h) + 'px;text-align:center'; };
    if (!im) { por(8, 70, innerWidth - 16, 80, 'cima'); return; }
    if (im.emPe) {
      var dp = q('.ejs_virtualGamepad_left'), di = q('.ejs_virtualGamepad_right'), sl = q('.b_select') || q('.b_start');
      var acima = [q('#gxRetroPad'), q('.b_speed_fast'), q('.b_speed_slow'), q('.b_l'), q('.b_r')].filter(Boolean).reduce(function (m, r) { return Math.max(m, r.bottom); }, im.bottom);
      if (dp && di && sl) {
        var topo = Math.max(acima, im.bottom) + 6, esq = dp.right + 6, dir = di.left - 6, base = sl.top - 6;
        if (dir - esq >= 70 && base - topo >= 40) { por(esq, topo, dir - esq, base - topo); return; }
      }
      // Sem controle na tela: faixa preta logo embaixo da imagem.
      por(im.c.left + 8, im.bottom + 6, im.c.width - 16, Math.max(40, Math.min(120, im.c.bottom - im.bottom - 12)), 'cima');
      return;
    }
    var cima = im.top - im.c.top;
    if (cima >= 26) { por(im.left, im.c.top + 2, im.w, cima - 4, 'baixo'); return; }
    // A imagem ocupa a altura toda: vai no alto da faixa preta do lado esquerdo (acima do L e do direcional).
    var lado = im.left - im.c.left;
    if (lado >= 110) {
      var limite = [q('.b_l'), q('.ejs_dpad_main'), q('.ejs_virtualGamepad_left')].filter(Boolean).reduce(function (m, r) { return Math.min(m, r.top); }, im.c.bottom);
      var alto = Math.max(48, limite - im.c.top - 6);
      por(im.c.left + 4, im.c.top + 4, lado - 8, alto, 'cima'); return;
    }
    // Sem nenhuma parte preta (raro): uma linha no alto da tela do jogo, com fundo escuro.
    por(im.c.left + 8, im.c.top + 4, im.c.width - 16, 60, 'cima solto');
  }
  function mostrarRecado(quem, txt) {
    txt = String(txt || '').replace(/\s+/g, ' ').trim().slice(0, RECADO_MAX); if (!txt) return;
    if (quem && mutadosEsp[quem.email]) return;   // quem foi mutado na lista de quem assiste também não aparece escrito
    var c = document.getElementById('jjRecados');
    if (!c) { c = document.createElement('div'); c.id = 'jjRecados'; c.setAttribute('aria-live', 'polite'); }
    var dono = document.fullscreenElement || document.webkitFullscreenElement || document.body; if (c.parentNode !== dono) dono.appendChild(c);
    lugarRecados(c);
    var d = document.createElement('div'), b = document.createElement('b'); b.textContent = primeiroNome((quem && quem.nome) || 'Quem assiste') + ': ';
    d.appendChild(b); d.appendChild(document.createTextNode(txt)); c.appendChild(d);
    while (c.children.length > 3) c.removeChild(c.firstChild);
    while (c.children.length > 1 && c.scrollHeight > c.clientHeight + 2) c.removeChild(c.firstChild);   // espaço pequeno: fica o mais novo
    setTimeout(function () { d.style.opacity = '0'; setTimeout(function () { d.remove(); if (!c.children.length) c.remove(); }, 700); }, 15000);
  }
  // Reação de quem assiste (2026-12-15): o emoji sobe grande pela tela de quem joga e some em 2,6 s.
  var reacoesNaTela = 0;
  function mostrarReacao(quem, e) {
    if (REACOES.indexOf(e) < 0 || (quem && mutadosEsp[quem.email]) || reacoesNaTela >= 12) return;
    var c = document.getElementById('jjReacoes'); if (!c) { c = document.createElement('div'); c.id = 'jjReacoes'; }
    var dono = document.fullscreenElement || document.webkitFullscreenElement || document.body; if (c.parentNode !== dono) dono.appendChild(c);
    // Sobe dentro da mesma parte preta dos recados (não passa por cima da imagem do jogo).
    lugarRecados(c); c.className = ''; var alto = c.getBoundingClientRect().height || 80, tam = Math.max(26, Math.min(48, alto * 0.7));
    c.style.setProperty('--tam', tam + 'px'); c.style.setProperty('--sobe', -Math.max(0, alto - tam) + 'px');
    var s = document.createElement('span'); s.textContent = e; s.style.left = (10 + Math.random() * 60) + '%'; c.appendChild(s); reacoesNaTela++;
    setTimeout(function () { s.remove(); reacoesNaTela--; }, 2700);
  }
  addEventListener('resize', function () { var c = document.getElementById('jjRecados'); if (c) lugarRecados(c); });
  function desenharMicAssistir() { var a = assistindo, b = a && a.tela && a.tela.querySelector('[data-a="ver-mic"]'); if (b) { b.outerHTML = botaoMicEsp(); umaVozSo(); } barraRecado(); }
  function tocarAssistir(a) { var v = a.tela && a.tela.querySelector('video'); if (v) v.play().then(function () { a.volAtual = null; volumeAssistir(a); }).catch(function () {}); }
  function msgAssistir(a, txt) { var m = a.tela && a.tela.querySelector('.jj-tv-msg'); if (!m) return; m.textContent = txt; m.hidden = !txt; }
  function pararAssistir(avisar) {
    var a = assistindo; if (!a) return; assistindo = null; contarOnde();
    if (!conversa && !partida && a.ligado && a.mede && !a.semVoz && !a.vaiJogar && a.liberado) {
      var mg = micEsp.track; if (mg) { micEsp.track = null; micEsp.p = null; }
      foneContinuar({email: a.alvo.email, nome: a.alvo.nome, foto: a.alvo.foto || '', micOn: micEsp.on, ouvir: true, mic: mg}, avisar);
    }
    clearTimeout(a.esperaT); verRepParar(a);
    if (avisar) sinalVer(a.id, a.alvo.email, a.alvo.cid, a.ligado ? {fim: true} : {fim: true, desistiu: true});
    try { a.pc.close(); } catch (x) {}
    if (a.tela) a.tela.remove();
    if (a.vozAudio) { a.vozAudio.srcObject = null; a.vozAudio.remove(); }
    liberarMicEsp();
    desenharOnline();
    if (CONV && CONV.modo === 'assistir') { CONV.modo = 'escolher'; CONV.info = null; convPerguntar(); }
  }
  addEventListener('pagehide', function () {
    // Quem joga recarrega a página ao sair do jogo: com uma pessoa só assistindo e conversando, a voz volta depois.
    var ks = Object.keys(espectadores), so = ks.length === 1 && espectadores[ks[0]];
    if (so && !conversa && !partida && so.mede && !so.semVoz && !CONV) try { sessionStorage.setItem('jj-conversa', JSON.stringify({email: so.quem.email, nome: so.quem.nome, foto: '', micOn: micEsp.on, ouvir: !mutadosEsp[so.quem.email], em: Date.now()})); } catch (e) {}
    pararTodosEspect(); if (assistindo) { foneNaoVerMais(assistindo.vez); pararAssistir(true); } });



  // ---------- Assistir "de verdade": quem assiste roda o jogo no próprio aparelho (2026-12-11) ----------
  // Na partida a 2 passo a passo, quem joga manda para quem assiste: o arquivo do jogo, uma foto do jogo agora e, daí em
  // diante, os botões dos dois jogadores de cada quadro. O aparelho de quem assiste roda o mesmo jogo com os mesmos botões:
  // a imagem e o som saem do próprio aparelho, sem vídeo (não trava nem fica borrado). A cada 4 s confere a "impressão
  // digital" do jogo; se ficou diferente, pede uma foto nova.
  var repAtivos = 0;
  function repPossivel() { var p = partida; if (!p) return soloRep(); return p.ls && !p.ls.fim && p.M && p.passo && p.passo.rom && p.passo.core ? p : null; }
  function mandarRep(e, o) { try { if (e.rc && e.rc.readyState === 'open') { e.rc.send(JSON.stringify(o)); return true; } } catch (x) {} return false; }
  function mandarBytesCanal(ch, bytes) {
    var i = 0; ch.bufferedAmountLowThreshold = 256 * 1024;
    return new Promise(function (ok, falha) {
      (function vai() {
        if (ch.readyState !== 'open') { falha(new Error('canal')); return; }
        while (i < bytes.length) {
          if (ch.bufferedAmount > 1024 * 1024) { ch.onbufferedamountlow = function () { ch.onbufferedamountlow = null; vai(); }; return; }
          ch.send(bytes.subarray(i, Math.min(i + PEDACO, bytes.length))); i += PEDACO;
        }
        ok();
      })();
    });
  }
  function repContar() { repAtivos = Object.keys(espectadores).filter(function (id) { return espectadores[id].rep; }).length; }
  function repEnviarJogo(e) {
    var p = repPossivel(); if (!p) return;
    repParar(e);
    e.rep = {p: p, buf: [], ini: 0, hs: [], desde: null, enviando: true};
    repContar();
    e.rep.t = setInterval(function () { repEsvaziar(e); }, 50);
    mandarRep(e, {t: 'jogo', core: p.passo.core, nome: p.passo.nome, rom: p.passo.rom.length});
    mandarBytesCanal(e.rc, p.passo.rom).then(function () { repFoto(e); }).catch(function () {});
  }
  function repFoto(e) {
    var R = e.rep, p = R && R.p, L = p && p.ls; if (!L || L.fim) return;
    R.enviando = true; R.fotoEm = Date.now();
    quandoLivre(L, function () {
      if (e.rep !== R || p.ls !== L) return;
      var st; try { st = p.M.estado(); } catch (x) { return; }
      R.desde = L.F; R.buf = []; R.hs = [];
      mandarRep(e, {t: 'est', tam: st.length, f: L.F});
      mandarBytesCanal(e.rc, st).then(function () { R.enviando = false; }).catch(function () { R.enviando = false; });
    });
  }
  function repQuadro(p, L, f) {
    for (var id in espectadores) {
      var R = espectadores[id].rep; if (!R || R.p !== p || R.desde === null || f < R.desde) continue;
      if (!R.buf.length) R.ini = f;
      else if (R.ini + R.buf.length / 2 !== f) { repFoto(espectadores[id]); continue; }   // pulou quadro: recomeça
      R.buf.push(L.ins[0][f] | 0, L.ins[1][f] | 0);
      if (L.h[f] !== undefined) R.hs.push(f, L.h[f]);
    }
  }
  function repEsvaziar(e) {
    var R = e.rep; if (!R || R.enviando || !e.rc || e.rc.readyState !== 'open') return;
    if (R.buf.length) { mandarRep(e, {t: 'k', f: R.ini, v: R.buf}); R.ini += R.buf.length / 2; R.buf = []; }
    while (R.hs.length) { var f = R.hs.shift(), h = R.hs.shift(); mandarRep(e, {t: 'h', f: f, h: h}); }
  }
  function repParar(e) { if (e.rep) { clearInterval(e.rep.t); e.rep = null; repContar(); } }
  function repRefazerTodos() { for (var id in espectadores) { var e = espectadores[id]; if (e.rep && !e.rep.enviando) repFoto(e); } }

  // ----- Lado de quem assiste -----
  function verRepCanal(a, ch) {
    a.rc = ch; ch.binaryType = 'arraybuffer'; a.rcv = [];
    ch.onmessage = function (ev) {
      if (typeof ev.data !== 'string') {
        var r = a.rcv[0], b = new Uint8Array(ev.data); if (!r) return;
        r.buf.set(b.subarray(0, Math.min(b.length, r.buf.length - r.n)), r.n); r.n += b.length;
        if (r.prog) r.prog(Math.min(1, r.n / r.buf.length));
        if (r.n >= r.buf.length) { a.rcv.shift(); r.fim(r.buf); }
        return;
      }
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      verRepMsg(a, m);
    };
  }
  function verRepReceber(a, tam, prog) { return new Promise(function (ok) { if (!tam) { ok(new Uint8Array(0)); return; } a.rcv.push({buf: new Uint8Array(tam), n: 0, prog: prog, fim: ok}); }); }
  function verRepMsg(a, m) {
    var nome = primeiroNome(a.alvo.nome);
    if (m.t === 'permissao') {
      var antes = !!a.liberado; a.liberado = m.ok === true; a.pediu = false;
      if (a.liberado && !antes) aviso('✅ ' + nome + ' deixou você falar com ' + (/a$/.test(nome) ? 'ela' : 'ele') + '.');
      else if (!a.liberado && m.recusou) aviso('✋ ' + nome + ' preferiu que você só assista agora.');
      else if (!a.liberado && antes) aviso('✋ ' + nome + ' tirou a permissão de falar. Você continua assistindo.');
      ligarMicAssistir(a); umaVozSo(); barraRecado(); return;
    }
    if (m.t === 'jogo') {
      verRepParar(a, true);
      a.q = {}; a.hs = {}; a.ult = -1;
      msgAssistir(a, 'Recebendo o jogo de ' + nome + '… 0%');
      var motor = verRepMotor(a);
      a.motorOk = verRepReceber(a, m.rom, function (x) { msgAssistir(a, 'Recebendo o jogo de ' + nome + '… ' + pct(x)); }).then(function (rom) {
        msgAssistir(a, 'Abrindo o jogo…');
        return motor.then(function (M) { M.volume(0); return M.iniciar(rom.buffer, m.core, m.nome).then(function () { a.M = M; a.volAtual = null; volumeAssistir(a); return M; }); });
      });
      a.motorOk.catch(function () { msgAssistir(a, 'Não consegui abrir o jogo aqui. Saia e tente assistir de novo.'); });
      return;
    }
    if (m.t === 'est') {
      if (a.R) a.R.pausa = true;
      verRepReceber(a, m.tam).then(function (st) {
        return (a.motorOk || Promise.reject()).then(function (M) {
          verRepLivre(a, function () {
            if (a.R) a.R.ocupado = true;
            M.carregarJa(st).then(function () {
              for (var k in a.q) if (+k < m.f) delete a.q[k];
              for (var k2 in a.hs) if (+k2 < m.f) delete a.hs[k2];
              if (!a.R) verRepRodar(a, m.f); else { a.R.ocupado = false; a.R.F = m.f; a.R.esperando = true; a.R.pausa = false; a.R.pediu = false; }
              msgAssistir(a, '');
            });
          });
        });
      }).catch(function () {});
      return;
    }
    if (m.t === 'k') { for (var i = 0; i < m.v.length; i += 2) a.q[m.f + i / 2] = [m.v[i], m.v[i + 1]]; a.ult = Math.max(a.ult, m.f + m.v.length / 2 - 1); if (a.R && a.R.esperando && a.R.anda) a.R.anda(); return; }
    if (m.t === 'h') { a.hs[m.f] = m.h; return; }
    if (m.t === 'video') { verRepParar(a, false); msgAssistir(a, ''); return; }
  }
  function verRepLivre(a, f) { (function olha() { if (!a.R || !a.R.ocupado) f(); else setTimeout(olha, 2); })(); }
  // Janelinha do emulador dentro da tela de assistir (sem controles na tela: quem assiste só olha).
  function verRepMotor(a) {
    var t = a.tela; if (!t) return Promise.reject(new Error('tela'));
    var v = t.querySelector('video'); if (v) v.style.display = 'none';
    var f = document.createElement('iframe'); f.className = 'jj-motor'; f.setAttribute('allow', 'autoplay; fullscreen');
    t.insertBefore(f, t.querySelector('.jj-tv-msg')); a.motorEl = f;
    return new Promise(function (ok) {
      f.onload = function () {
        try { var st = f.contentDocument.createElement('style'); st.textContent = '.ejs_virtualGamepad_parent,.ejs_menu_bar,.ejs_virtualGamepad_open{display:none!important}'; f.contentDocument.head.appendChild(st); } catch (x) {}
        ok(f.contentWindow.__passo);
      };
      f.srcdoc = paginaMotor();
    });
  }
  // O relógio de quem assiste (2026-12-11, v24): toca os quadros num ritmo LISO, com uma folga de botões (D quadros)
  // que se ajusta à internet. Nunca roda mais de 2 quadros por vez (correr 3-4 de uma vez fazia a imagem pular e, no
  // celular com o som ligado, o aparelho ficava cada vez mais atrás até travar). Atrás demais: pede uma foto nova e
  // pula para o presente. Faltou botão: espera a folga encher de novo antes de voltar (sem anda-para-anda).
  function verRepRodar(a, f0) {
    var M = a.M; if (!M) return;
    var R = a.R = {F: f0, ocupado: false, pausa: false, fim: false, esperando: true, D: a.folga || 8, acc: 0, ult: 0, calmo: performance.now()};
    function andar() {
      if (R.fim || R.ocupado || R.pausa || a.R !== R) return;
      var agora = performance.now(), dt = Math.min(100, agora - (R.ult || agora)); R.ult = agora;
      var fila = a.ult - R.F + 1;
      if (R.esperando) {   // enchendo a folga
        if (fila < R.D) return;
        R.esperando = false; R.acc = 0; R.calmo = agora; return;
      }
      if (a.q[R.F] === undefined) {   // faltou botão: aumenta a folga e espera encher
        R.esperando = true; R.D = a.folga = Math.min(30, R.D + 3); R.calmo = agora; return;
      }
      if (fila > 150 && !R.pediu && a.rc && a.rc.readyState === 'open') { R.pediu = true; R.pausa = true; R.pediuEm = agora; a.rc.send(JSON.stringify({t: 're'})); return; }
      if (agora - R.calmo > 12000 && R.D > 6) { R.D = a.folga = R.D - 1; R.calmo = agora; }   // internet boa há um tempo: folga menor
      var erro = fila - R.D, ritmo = erro > 20 ? 1.2 : erro > 3 ? 1.06 : erro < -3 ? 0.95 : 1;
      var teto = erro > 20 ? 3 : 2;   // muito atrás (aparelho com tela a 30 por segundo): até 3, só até chegar perto
      R.acc = Math.min(teto, R.acc + dt / PER * ritmo);
      var n = Math.min(teto, Math.floor(R.acc));
      if (n > 0) { R.acc -= n; rodar(n); }
    }
    function rodar(n) {
      if (R.fim || R.pausa || n <= 0 || a.R !== R) return;
      var f = R.F, k = a.q[f]; if (k === undefined) return;
      R.ocupado = true;
      M.passo(k[0], k[1]).then(function () {
        R.ocupado = false; if (a.R !== R || R.F !== f) return;
        R.F = f + 1; delete a.q[f];
        if (a.hs[f] !== undefined) {
          if (M.hash() !== a.hs[f] && !R.pediu && a.rc && a.rc.readyState === 'open') { a.diferencas = (a.diferencas || 0) + 1; R.pediu = true; R.pausa = true; R.pediuEm = performance.now(); a.rc.send(JSON.stringify({t: 're'})); }
          delete a.hs[f];
        }
        rodar(n - 1);
      }, function () { R.ocupado = false; });
    }
    R.anda = function () {};
    (function tick() { if (R.fim || a.R !== R) return; requestAnimationFrame(tick); R.ultimoTick = performance.now(); andar(); })();
    R.reserva = setInterval(function () {
      if (R.fim || a.R !== R) { clearInterval(R.reserva); return; }
      var agora = performance.now();
      // Pediu uma foto e ela não veio em 5 s: pede de novo (antes ficava parado para sempre).
      if (R.pediu && agora - (R.pediuEm || 0) > 5000 && a.rc && a.rc.readyState === 'open') { R.pediuEm = agora; a.rc.send(JSON.stringify({t: 're'})); }
      if (agora - (R.ultimoTick || 0) > 100) andar();
    }, 30);
  }
  function verRepParar(a, manterTela) {
    if (a.R) { a.R.fim = true; clearInterval(a.R.reserva); a.R = null; }
    a.M = null; a.motorOk = null; a.rcv = [];
    if (a.motorEl) { a.motorEl.remove(); a.motorEl = null; }
    if (!manterTela && a.tela) { var v = a.tela.querySelector('video'); if (v) v.style.display = ''; }
  }
  window.__jjAssistindo = function () { var a = assistindo; return a ? {modo: a.R ? 'jogo-no-aparelho' : 'video', quadro: a.R && a.R.F, fila: a.R ? a.ult - a.R.F : null, folga: a.R ? a.R.D : null, pediuFoto: !!(a.R && a.R.pediu), diferencas: a.diferencas || 0} : null; };

  // ---------- Convidado escolhe: jogar ou assistir (2026-12-11) ----------
  // O convidado pergunta a quem convidou se já tem 2 jogando; com 2 jogando, só dá para assistir.
  function sinalInfo(m) {
    var d = m.dados || {}, de = m.de || {}, id = String(m.id);
    if (!CONV) {   // sou quem convidou
      if (!de.email || !de.cid) return;
      if (d.resp) { respostaPedido(de, d.resp); return; }
      convEscolhe[de.cid] = true;
      if (d.quer === 'jogar' && partida && !(partida.outro && partida.outro.email === de.email)) { sinalVer(id, de.email, de.cid, {resp: {livre: false, temJogo: true, ocupado: true}}); return; }
      if (d.info) { var f = fonteDoJogo(); sinalVer(id, de.email, de.cid, {resp: {livre: !partida, temJogo: !!f, jogo: (partida ? partida.jogo : jogandoAgora()) ? limpo((partida ? partida.jogo : jogandoAgora()).name) : ''}}); }
      if (d.quer === 'jogar') { delete convidadosAvisados[de.cid]; avisoConvidado(convChegou[de.cid] || {de: de, jogo: null}, true); }
      return;
    }
    if (d.resp && convAnfitriao && de.email === convAnfitriao.email) {   // sou o convidado
      var r = d.resp, atual = CONV.info;
      if (!atual || atual.id !== id || r.temJogo || !atual.temJogo) CONV.info = {id: id, livre: r.livre, temJogo: r.temJogo, jogo: r.jogo};
      if (CONV.mostrarEscolha) CONV.mostrarEscolha(CONV.info, convAnfitriao.nome);
    }
  }
  var perguntaT = 0;
  function convPerguntar() {
    if (!CONV || !convAnfitriao) return;
    clearTimeout(perguntaT);
    if (CONV.modo && CONV.modo !== 'escolher') return;
    CONV.modo = 'escolher';
    var id = 'ver-info-' + Math.random().toString(36).slice(2, 10);
    sinalVer(id, convAnfitriao.email, '', {info: true});
    if (CONV.mostrarEscolha && !CONV.info) CONV.mostrarEscolha(null, convAnfitriao.nome);
    perguntaT = setTimeout(convPerguntar, 4000);
  }
  // Quem tem conta e vê o amigo jogando: "Pedir para jogar". Quem joga recebe o aviso; se aceitar, o convite
  // dele entra direto aqui (sem perguntar de novo).
  var pedidoJogar = null;
  function pedirParaJogar(pessoa) {
    if (partida) { aviso('Você já está numa partida a 2.'); return; }
    pedidoJogar = {email: pessoa.email, nome: pessoa.nome, ate: Date.now() + 120000};
    painelAberto = false; desenharOnline();
    if (!sinalVer('ver-info-' + Math.random().toString(36).slice(2, 10), pessoa.email, '', {quer: 'jogar'})) { pedidoJogar = null; aviso('Sem conexão com o site agora. Tente de novo em instantes.'); return; }
    aviso('🎮 Pedido enviado. Esperando ' + primeiroNome(pessoa.nome) + ' aceitar…');
    if (assistindo) msgAssistir(assistindo, '🎮 Pedido enviado. Esperando ' + primeiroNome(pessoa.nome) + ' aceitar…');
  }
  function respostaPedido(de, r) {
    if (!pedidoJogar || pedidoJogar.email !== de.email) return;
    if (r.ocupado) { pedidoJogar = null; var t = primeiroNome(de.nome) + ' já está jogando com outra pessoa. Você pode assistir.'; aviso(t); if (assistindo) { msgAssistir(assistindo, t); setTimeout(function () { if (assistindo) msgAssistir(assistindo, ''); }, 5000); } }
  }
  // Chamado pela página do convidado quando a pessoa toca em Jogar ou Assistir.
  window.__jjEscolher = function (o) {
    if (!CONV || !convAnfitriao) return;
    clearTimeout(perguntaT);
    var nome = primeiroNome(convAnfitriao.nome);
    if (o === 'jogar') {
      CONV.modo = 'jogar';
      sinalVer('ver-info-' + Math.random().toString(36).slice(2, 10), convAnfitriao.email, '', {quer: 'jogar'});
      convStatus('Pronto! ' + nome + ' recebeu o aviso. Esperando ' + nome + ' começar o jogo…', 'ok');
    } else {
      CONV.modo = 'assistir';
      assistir({email: convAnfitriao.email, cid: '', nome: convAnfitriao.nome, jogo: {name: (CONV.info && CONV.info.jogo) || (CONV.jogoLink && CONV.jogoLink.name) || 'o jogo'}});
    }
  };

  // ---------- Tela do jogador 2 ----------
  function abrirTela(p) {
    if (ultimaPartida && ultimaPartida !== p && ultimaPartida.tela) fecharTela(ultimaPartida);
    var t = document.createElement('div'); t.className = 'jj-tv' + (matchMedia('(pointer: coarse)').matches ? ' toque' : '');
    t.innerHTML = '<div class="jj-tv-top"><b>🎮 ' + esc(limpo(p.jogo && p.jogo.name)) + ' · com ' + esc(primeiroNome(p.outro.nome)) + ' (você é o jogador ' + (p.papel === 'p1' ? 1 : 2) + ')</b>' + botoesVoz(p, true) + '<button type="button" class="jj-tv-sair">Sair</button></div>' +
      '<video playsinline autoplay></video><div class="jj-tv-msg">Ligando com ' + esc(primeiroNome(p.outro.nome)) + '… o jogo abre no aparelho dele e aparece aqui.</div>' +
      '<div class="jj-dica">Teclado: setas · Z = A · X = B · A = X · S = Y · Q/E = L/R · Enter = Start · V = Select · ou um controle ligado no aparelho</div>' +
      '<div class="jj-pad">' +
        '<button class="q" data-b="4" style="left:68px;top:14px">▲</button><button class="q" data-b="6" style="left:8px;top:74px">◀</button><button class="q" data-b="7" style="left:128px;top:74px">▶</button><button class="q" data-b="5" style="left:68px;top:134px">▼</button>' +
        '<button data-b="9" style="right:76px;top:10px">X</button><button data-b="1" style="right:142px;top:72px">Y</button><button data-b="8" style="right:10px;top:72px">A</button><button data-b="0" style="right:76px;top:134px">B</button>' +
        '<button class="o" data-b="10" style="left:8px;bottom:12px">L</button><button class="o" data-b="11" style="right:10px;bottom:12px">R</button>' +
        '<button class="m" data-b="2" style="left:calc(50% - 82px);bottom:16px">SELECT</button><button class="m" data-b="3" style="left:calc(50% + 6px);bottom:16px">START</button>' +
      '</div>';
    document.body.appendChild(t); p.tela = t; menuNaPartida(p); document.documentElement.classList.add('jj-jogando');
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
  // Jogador 2: se a imagem parar de chegar por alguns segundos, diz o que está acontecendo em vez de só congelar.
  function olharImagem(p, v) {
    if (p.olhoT || !v.getVideoPlaybackQuality) return;
    var ultimo = -1, paradoDesde = 0, avisei = false, pedidoEm = 0, tentativas = 0;
    p.olhoT = setInterval(function () {
      if (partida !== p || !p.tela) { clearInterval(p.olhoT); return; }
      if (document.visibilityState === 'hidden' || !p.ligado) return;
      if (v.paused) { v.play().catch(function () { botaoVer(p, true); }); return; }
      var n = v.getVideoPlaybackQuality().totalVideoFrames, agora = Date.now();
      if (n !== ultimo) { ultimo = n; paradoDesde = agora; pedidoEm = 0; tentativas = 0; if (avisei) { avisei = false; if (!p.outroPausou) mensagemTela(p, ''); } return; }
      if (p.outroPausou || agora - paradoDesde < 2500) return;
      // A imagem travou: pede ao aparelho do anfitrião para religar a imagem (na 1ª vez também troca para VP8, que todo
      // aparelho mostra). Repete a cada 5 s enquanto continuar travada.
      if (!pedidoEm || agora - pedidoEm > 5000) {
        pedidoEm = agora; tentativas++;
        mandarEstadoJa(p, p.pediuVp8 ? {religar: true} : {codec: 'vp8', religar: true}); p.pediuVp8 = true;
        avisei = true;
        mensagemTela(p, tentativas <= 3 ? 'A imagem travou. Religando…' : 'A imagem parou de chegar do aparelho de ' + primeiroNome(p.outro.nome) + '. Continuo tentando… (se ele saiu da tela do jogo, volta quando ele voltar)');
      }
    }, 1000);
  }
  function mensagemTela(p, txt) { var m = p.tela && p.tela.querySelector('.jj-tv-msg'); if (!m) return; m.textContent = txt; m.hidden = !txt; }
  // O jogo do convidado começa sem ele tocar na tela, e alguns celulares (iPhone, economia de bateria) não deixam o
  // vídeo tocar sozinho: a tela fica parada no primeiro quadro. Qualquer toque ou tecla tenta de novo, e se continuar
  // parado aparece um botão grande "Toque para ver o jogo".
  function botaoVer(p, mostrar) {
    var b = p.tela && p.tela.querySelector('.jj-ver');
    if (!mostrar) { if (b) b.remove(); return; }
    if (b || !p.tela) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'jj-ver'; b.innerHTML = '▶<span>Toque aqui para ver o jogo</span>';
    b.onclick = function () { var v = p.tela && p.tela.querySelector('video'); if (!v) return; v.muted = false; v.play().then(function () { botaoVer(p, false); var s = p.tela && p.tela.querySelector('.jj-som'); if (s) s.remove(); }).catch(function () { v.muted = true; v.play().then(function () { botaoVer(p, false); }).catch(function () {}); }); };
    p.tela.appendChild(b);
  }
  function tocar(p) {
    var v = p.tela && p.tela.querySelector('video'); if (!v) return;
    if (!p.toqueLigado && p.tela) {
      p.toqueLigado = true;
      var tenta = function () { if (v.paused) v.play().catch(function () {}); };
      p.tela.addEventListener('pointerdown', tenta, true); addEventListener('keydown', tenta, true);
      v.addEventListener('playing', function () { botaoVer(p, false); });
      v.addEventListener('pause', function () { if (partida === p && p.tela) setTimeout(function () { if (v.paused && partida === p) v.play().catch(function () { botaoVer(p, true); }); }, 300); });
    }
    v.play().catch(function () {
      v.muted = true; v.play().catch(function () { botaoVer(p, true); });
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
    if (!partida || !partida.tela) return;
    var n = teclas[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (n === undefined) return;
    if (partida.M) { e.preventDefault(); e.stopPropagation(); partida.M.entrada(n, v); return; }
    if (partida.papel !== 'p2') return;
    e.preventDefault(); e.stopPropagation(); botao(n, v);
  }
  var desce = function (e) { tecla(e, 1); }, sobe = function (e) { tecla(e, 0); };
  var controleT = 0;
  // Controle (Xbox/PlayStation) ligado no aparelho do jogador 2: botões no padrão do navegador.
  var mapaControle = {0: 0, 1: 8, 2: 1, 3: 9, 4: 10, 5: 11, 8: 2, 9: 3, 12: 4, 13: 5, 14: 6, 15: 7};
  function lerControle() {
    var gps = navigator.getGamepads ? navigator.getGamepads() : [];
    if (partida && partida.M) { controleT = requestAnimationFrame(lerControle); return; }   // passo a passo: o emulador lê o controle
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

  if (comBalao) desenharOnline();
  conectar();
})();
