// Colocado em todas as páginas do modo nuvem: selo "modo nuvem" e o aviso
// quando algo precisa do PC ligado (tocar vídeo, música, abrir arquivo...).
(function () {
  'use strict';
  var BASE = '';
  var MSG = 'Conteúdo indisponível no modo nuvem';
  var CLIENT_ID = '330955968953-hkm76a032m98apcoidf3jc00m7qm15r7.apps.googleusercontent.com';
  var lastClick = 0, lastShown = 0;
  var fetch0 = window.fetch;
  var tvWeb = /(?:web0s|webos|hbbtv|smarttv|smart tv|netcast|lg browser)/i.test(navigator.userAgent || '');

  // ---------- O PC voltou? ----------
  // O modo nuvem é só uma cópia para quando o PC está desligado. Se o servidor responde,
  // a pessoa é levada para o site completo (mesmo caminho), em vez de ver "servidor não está ativo".
  // Endereço Tailscale deste PC de produção. O domínio antigo apontava para
  // outra rede e deixava o botão de criação preso como "indisponível".
  var PC_FIXO = 'https://jucabalitu-pc.tailc64345.ts.net';
  var DESTINO = 'https://alaorfrangullysjunior01-dot.github.io/googlefotos/destino.txt';
  var pcCheck = null, pcCheckAt = 0, indoParaPc = false;
  function sonda(base) {
    return fetch0(base + '/nuvem/ping?' + Date.now(), {cache: 'no-store', signal: AbortSignal.timeout(4000)})
      .then(function (r) { if (r.ok) return base; throw new Error('ping'); });
  }
  // Devolve o endereço do PC se ele estiver no ar, ou null. Guarda a resposta por 20 s.
  function pcOnline() {
    if (pcCheck && Date.now() - pcCheckAt < 20000) return pcCheck;
    pcCheckAt = Date.now();
    pcCheck = new Promise(function (ok) {
      var abertas = 0, feito = false, listaFechada = false;
      function fim(valor) { if (!feito && (valor || (listaFechada && abertas === 0))) { feito = true; ok(valor || null); } }
      function tentar(base) { abertas++; sonda(base).then(function (b) { abertas--; fim(b); }, function () { abertas--; fim(null); }); }
      tentar(PC_FIXO);
      // O endereço público atual também fica publicado em destino.txt (caso o fixo mude um dia).
      var espera = new Promise(function (r) { setTimeout(r, 4000); });
      Promise.race([fetch0(DESTINO + '?' + Date.now(), {cache: 'no-store'}).then(function (r) { return r.ok ? r.text() : ''; }), espera])
        .then(function (t) { var u = String(t || '').trim().replace(/\/+$/, ''); if (/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(u) && u !== PC_FIXO) tentar(u); })
        .catch(function () {})
        .then(function () { listaFechada = true; fim(null); });
    });
    return pcCheck;
  }
  function irParaPc(base, caminho) {
    if (indoParaPc) return; indoParaPc = true;
    ready(function () {
      var n = document.createElement('div');
      n.setAttribute('style', 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;background:#0b0f22f2;color:#9ff0d4;border:1px solid #2ad1a155;border-radius:99px;padding:9px 16px;font:600 13px system-ui,sans-serif');
      n.textContent = 'Servidor no ar — abrindo o site completo…';
      document.body.appendChild(n);
    });
    location.replace(base + (caminho || (location.pathname + location.search + location.hash)));
  }
  window.BalituNuvem = {pcOnline: pcOnline, irParaPc: irParaPc};
  // Rede local: com o Tailscale ligado no aparelho, o endereço do PC é da rede local e o Chrome bloqueia o que a nuvem
  // busca no PC por baixo (fotos, rostos, fotos de cada pessoa) até o site ter a permissão "Rede local".
  // Um pedido feito pela própria página faz o Chrome perguntar uma vez. Se a permissão foi negada, mostra como liberar.
  if (!/^\/entrar/.test(location.pathname)) {
    var estadoRede = function (nome) {
      try { return navigator.permissions.query({name: nome}).then(function (s) { return s.state; }, function () { return ''; }); }
      catch (e) { return Promise.resolve(''); }
    };
    Promise.all([estadoRede('local-network'), estadoRede('local-network-access')]).then(function (st) {
      if (st.indexOf('granted') >= 0) return;
      if (st.indexOf('denied') < 0) { sonda(PC_FIXO).catch(function () {}); return; }
      try { if (sessionStorage.getItem('bal-rede-local-aviso')) return; sessionStorage.setItem('bal-rede-local-aviso', '1'); } catch (e) {}
      ready(function () {
        var n = document.createElement('div');
        n.setAttribute('role', 'alert');
        n.setAttribute('style', 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;width:min(560px,calc(100% - 24px));box-sizing:border-box;background:#0b0f22f2;color:#eef1f8;border:1px solid #ffb84d66;border-radius:16px;padding:14px 16px;font:500 14px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px #0008');
        n.innerHTML = '<b style="color:#ffcf7a">A permissão de rede local está bloqueada.</b><br>Toque no ícone ao lado do endereço do site → <b>Permissões</b> (ou Configurações do site) → <b>Rede local</b> → <b>Permitir</b>. Depois recarregue a página.';
        var x = document.createElement('button');
        x.textContent = 'Entendi';
        x.setAttribute('style', 'display:block;margin:10px 0 0 auto;background:#7b5cff;color:#fff;border:0;border-radius:999px;padding:7px 16px;font:600 14px system-ui,sans-serif');
        x.onclick = function () { n.remove(); };
        n.appendChild(x); document.body.appendChild(n);
      });
    });
  }
  // O Reader na nuvem fica igual ao do PC. A autorização de voz fica só no Painel de gestão.
  // Cópia antiga do Reader guardada no aparelho: tira o botão "Autorizar voz" que ela ainda tenha.
  if (/^\/balito-leitor\/(index\.html)?$/.test(location.pathname)) {
    var semBotaoVoz = function () { var a = document.getElementById('authorizeVoice'); if (a) a.remove(); };
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', semBotaoVoz); else semBotaoVoz();
  }
  // Galeria: botão que mostra se o servidor (PC) está ligado. Verde = ligado (vídeos tocam);
  // cinza = desligado (as fotos continuam aparecendo pelo Drive, só os vídeos não tocam). Tocar confere de novo.
  if (/^\/fotos(\.html)?$/.test(location.pathname)) {
    var botaoPc = null, conferindo = false;
    var pintar = function (ligado) {
      if (!botaoPc) return;
      botaoPc.setAttribute('data-ligado', ligado ? '1' : '0');
      botaoPc.innerHTML = ligado ? '<i></i>Servidor ligado' : '<i></i>Servidor desligado · vídeos não tocam';
      botaoPc.title = ligado ? 'O PC está ligado: fotos e vídeos funcionam. Toque para conferir de novo.' : 'O PC está desligado: as fotos aparecem normalmente, só os vídeos não tocam. Toque para conferir de novo.';
    };
    var conferir = function (forcar) {
      if (conferindo) return; conferindo = true;
      if (forcar) pcCheckAt = 0;
      if (botaoPc && forcar) botaoPc.innerHTML = '<i></i>Conferindo o servidor…';
      pcOnline().then(function (b) { conferindo = false; pintar(Boolean(b)); }, function () { conferindo = false; pintar(false); });
    };
    var colocar = function () {
      if (botaoPc && botaoPc.isConnected) return;
      var alvo = document.querySelector('.person-filter');
      if (!alvo) return;
      var st = document.createElement('style');
      st.textContent = '.bn-servidor{display:inline-flex;align-items:center;gap:7px;border-radius:999px;padding:7px 13px;font:700 13px system-ui,sans-serif;cursor:pointer;border:1px solid #ffffff2e;background:#ffffff12;color:#c9cfe6}' +
        '.bn-servidor i{width:9px;height:9px;border-radius:50%;background:#8a90a8}' +
        '.bn-servidor[data-ligado="1"]{background:#16a34a;border-color:#22c55e;color:#fff}.bn-servidor[data-ligado="1"] i{background:#bbf7d0;box-shadow:0 0 8px #bbf7d0}';
      document.head.appendChild(st);
      botaoPc = document.createElement('button');
      botaoPc.type = 'button'; botaoPc.className = 'bn-servidor'; botaoPc.innerHTML = '<i></i>Conferindo o servidor…';
      botaoPc.onclick = function () { conferir(true); };
      alvo.appendChild(botaoPc);
      conferir(false);
    };
    ready(function () {
      colocar();
      if (!botaoPc) { var obs = new MutationObserver(function () { colocar(); if (botaoPc) obs.disconnect(); }); obs.observe(document.body, {childList: true, subtree: true}); }
      setInterval(function () { if (!document.hidden) conferir(true); }, 30000);
    });
  }
  // Ao abrir qualquer página da nuvem: se o PC já voltou, vai para ele.
  // O Balitu Database agora é só pela nuvem: as páginas nunca mais pulam para o PC (o PC não atende visitas de fora).

  // Status: barra "Envio para a nuvem" (quanto do backup do PC já subiu para o Google Drive). Se a cópia da página
  // ainda é de antes da barra existir, ela é colocada aqui; os números vêm ao vivo do PC pela nuvem.
  if (/^\/status(\.html)?$/.test(location.pathname)) {
    var tamanho = function (x) { x = Number(x || 0); var G = 1073741824; return x >= G ? (x / G).toFixed(1).replace('.', ',') + ' GB' : Math.round(x / 1048576) + ' MB'; };
    var desenhar = function () {
      var box = document.getElementById('upload-nuvem'), nossa = box && box.getAttribute('data-nuvem') === '1';
      if (!box) {
        var alvo = document.getElementById('drive-summary') || document.querySelector('.resumo .leitura:last-child');
        if (!alvo || !alvo.parentNode) return;
        box = document.createElement('div'); box.className = 'leitura'; box.id = 'upload-nuvem'; box.hidden = true; box.setAttribute('data-nuvem', '1'); nossa = true;
        box.innerHTML = '<h2>Envio para a nuvem</h2><strong class="valor" id="upload-nuvem-valor">—</strong><div class="medidor"><i id="upload-nuvem-barra" style="width:0%"></i></div><span class="nota" id="upload-nuvem-nota"></span>';
        alvo.parentNode.insertBefore(box, alvo);
      }
      if (!nossa) return; // a página nova já desenha a barra sozinha
      fetch('/api/status', {cache: 'no-store'}).then(function (r) { return r.json(); }).then(function (st) {
        var u = st && st.uploadNuvem; if (!u || !u.totalBytes) return;
        var p = u.terminado ? 100 : Math.max(0, Math.min(100, Number(u.pct) || 0));
        box.hidden = false;
        document.getElementById('upload-nuvem-valor').textContent = p.toFixed(1).replace('.', ',') + '%';
        document.getElementById('upload-nuvem-barra').style.width = p.toFixed(1) + '%';
        document.getElementById('upload-nuvem-nota').textContent = u.terminado ? 'Concluído: ' + tamanho(u.totalBytes) + ' na nuvem, cifrados'
          : tamanho(u.enviadoBytes) + ' de ' + tamanho(u.totalBytes) + (u.etapa ? ' · enviando ' + String(u.etapa).split('/')[0] : '') + (u.atualizadoEm ? ' · conferido às ' + new Date(u.atualizadoEm).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}) : '');
      }).catch(function () {});
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', desenhar); else desenhar();
    setInterval(desenhar, 60000);
  }

  // Sessão permanente na nuvem: só sai quando a pessoa clica explicitamente em Sair.
  function lerSessaoSalva() {
    try {
      var raw = localStorage.getItem('bal-nuvem-sessao');
      var s = raw ? JSON.parse(raw) : null;
      return s && s.fb && s.fb.refreshToken ? s : null;
    } catch (e) { return null; }
  }
  function limparStorageSessao() {
    try {
      ['bal-nuvem-sessao', 'bal-nuvem-exp', 'bal-nuvem-email', 'bal-nuvem-ok'].forEach(function (k) {
        localStorage.removeItem(k);
      });
    } catch (e) {}
  }
  if (!/^\/entrar/.test(location.pathname)) {
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(function () {}); } catch (e) {}
  }
  if ('serviceWorker' in navigator && !/^\/entrar/.test(location.pathname)) {
    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type === 'sessao-salva' && d.sessao && d.sessao.fb && d.sessao.fb.refreshToken) {
        try { localStorage.setItem('bal-nuvem-sessao', JSON.stringify(d.sessao)); } catch (err) {}
      } else if (d.type === 'saiu') {
        limparStorageSessao();
        location.replace('/entrar?sair=1');
      }
    });
    navigator.serviceWorker.ready.then(function (reg) {
      // Na TV, a sessão existente continua no service worker. Evite iniciar
      // outra hidratação automática a cada página aberta.
      if (tvWeb && lerSessaoSalva()) return;
      if (reg && reg.active) reg.active.postMessage({type: 'garantir-sessao', sessao: lerSessaoSalva()});
    }).catch(function () {});
  }
  addEventListener('keydown', function () { lastClick = Date.now(); }, true);
  addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href="/api/logout"],a[href^="/api/logout?"]') : null;
    if (!a) return;
    limparStorageSessao();
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({type: 'sair'});
      }
    } catch (err) {}
  }, true);

  var css = '.bn-badge{position:fixed;left:12px;bottom:12px;z-index:2147483646;background:#0b0f22e6;color:#9ff0d4;border:1px solid #2ad1a155;border-radius:99px;padding:5px 11px;font:600 12px system-ui,sans-serif;pointer-events:none}' +
    '.bn-back{position:fixed;inset:0;z-index:2147483647;background:#05081acc;display:grid;place-items:center;padding:20px;font:16px system-ui,sans-serif}' +
    '.bn-box{max-width:380px;background:#151a35;color:#fff;border:1px solid #ffffff24;border-radius:20px;padding:28px 22px;text-align:center;box-shadow:0 20px 60px #000a}' +
    '.bn-box b{display:block;font-size:19px;margin:8px 0 6px}.bn-box p{color:#c5c1dc;margin:0 0 18px;font-size:14px}' +
    '.bn-box button{border:0;border-radius:99px;padding:11px 22px;font-weight:700;color:#fff;background:linear-gradient(135deg,#ff4b62,#9c4dff);cursor:pointer;font-size:15px}';
  function ready(f) { document.body ? f() : addEventListener('DOMContentLoaded', f); }
  ready(function () {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  });

  function modal(title, text, button, action) {
    if (document.querySelector('.bn-back')) return;
    var back = document.createElement('div'); back.className = 'bn-back';
    back.innerHTML = '<div class="bn-box"><div style="font-size:42px">😴</div><b></b><p></p><button></button></div>';
    back.querySelector('b').textContent = title; back.querySelector('p').textContent = text; back.querySelector('button').textContent = button;
    back.querySelector('button').onclick = function () { back.remove(); if (action) action(); };
    back.onclick = function (e) { if (e.target === back) back.remove(); };
    ready(function () { document.body.appendChild(back); });
  }
  function avisar() {
    // Não exibir avisos gerais para falhas de recursos em segundo plano.
    // A resposta de erro continua disponível para o recurso que a solicitou.
  }
  var restaurandoTentativa = false;
  function entrarDeNovo() { location.href = '/entrar?volta=' + encodeURIComponent(location.pathname + location.search); }
  function checar(res, method, url) {
    var tipo = res && res.headers && res.headers.get('X-Balitu-Nuvem');
    if (tipo === 'token') return;
    if (tipo === 'entrar') {
      var salvo = lerSessaoSalva();
      if (tvWeb && salvo) {
        if (!document.querySelector('.bn-back')) modal('Sessão indisponível', 'Entre novamente se precisar acessar este conteúdo.', 'Entrar', entrarDeNovo);
        return;
      }
      if (salvo && 'serviceWorker' in navigator && !restaurandoTentativa) {
        restaurandoTentativa = true;
        navigator.serviceWorker.ready.then(function (reg) {
          if (!reg || !reg.active) return entrarDeNovo();
          var t = setTimeout(entrarDeNovo, 10000);
          var onMsg = function (e) {
            if (e.data && e.data.type === 'restaurado') {
              clearTimeout(t);
              navigator.serviceWorker.removeEventListener('message', onMsg);
              if (e.data.ok) location.reload(); else entrarDeNovo();
            }
          };
          navigator.serviceWorker.addEventListener('message', onMsg);
          reg.active.postMessage({type: 'restaurar', sessao: salvo});
        }).catch(entrarDeNovo);
        return;
      }
      return entrarDeNovo();
    }
    if (tipo === 'offline' && (method !== 'GET' || Date.now() - lastClick < 2500 || /media|play|stream|download|file|audio|video/i.test(url))) avisar();
  }
  var f0 = fetch0;
  window.fetch = function (input, init) {
    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase(), url = String(input && input.url || input);
    return f0.apply(this, arguments).then(function (r) { checar(r, method, url); return r; });
  };
  var open0 = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    var x = this; x.addEventListener('load', function () { checar({headers: {get: function (h) { return x.getResponseHeader(h); }}}, String(method).toUpperCase(), String(url)); });
    return open0.apply(this, arguments);
  };
  // Vídeo ou música que não carregam = precisam do PC.
  // (Se o acesso ao Google Drive venceu, o problema é a sessão, não o servidor.)
  addEventListener('error', function (e) {
    var t = e.target; if (!t || !/^(VIDEO|AUDIO|SOURCE)$/.test(t.tagName)) return;
    if (t.tagName === 'VIDEO' && /\/balituflix\/media\/[a-f0-9]{16}/i.test(t.currentSrc || t.src) && !/[?&]force_pc=1/.test(t.currentSrc || t.src) && !t.dataset.pcFallback) {
      t.dataset.pcFallback = '1';
      var curT = Number(t.currentTime || 0), origSrc = t.currentSrc || t.src;
      pcOnline().then(function (b) {
        if (!b || !t.isConnected) return;
        var sep = origSrc.indexOf('?') >= 0 ? '&' : '?';
        t.addEventListener('loadedmetadata', function () { try { if (curT > 1) t.currentTime = curT; } catch (err) {} t.play().catch(function () {}); }, {once: true});
        t.src = origSrc + sep + 'force_pc=1';
      });
      return;
    }
    // Vídeo da Galeria: a nuvem guarda só a imagem dele. Mostra a imagem com um aviso, em vez de uma tela preta.
    // Antes disso a página tenta tocar do PC (/api/video), e ela mesma cuida da espera.
    if (t.tagName === 'VIDEO' && /\/api\/video\?.*id=g(~|%7E)/i.test(t.currentSrc || t.src)) return;
    if (t.tagName === 'VIDEO' && /[?&]id=g(~|%7E)/i.test(t.currentSrc || t.src)) {
      var quadro = document.createElement('div'), img = document.createElement('img'), txt = document.createElement('p');
      quadro.style.cssText = 'text-align:center;max-width:92vw'; img.src = (t.currentSrc || t.src).replace('/api/media', '/api/thumb'); img.alt = ''; img.style.cssText = 'max-width:92vw;max-height:60vh;border-radius:8px';
      txt.textContent = 'Este vídeo toca quando o PC está ligado. Aqui fica só a imagem.'; txt.style.cssText = 'margin:12px 0 0;color:#eaf2ff;font:15px system-ui,sans-serif';
      quadro.appendChild(img); quadro.appendChild(txt);
      if (t.parentNode) t.parentNode.replaceChild(quadro, t);
      return;
    }
    if (t.tagName === 'AUDIO' && /^\/perfis(\.html)?$/.test(location.pathname)) {
      // Um tocador só para todos os áudios: avisa e devolve os botões ao estado normal.
      if (typeof window.toast === 'function') window.toast('O som fica guardado no PC. Aqui na nuvem dá para ler.');
      if (typeof window.pararFila === 'function') window.pararFila();
      t.dispatchEvent(new Event('pause'));
      return;
    }
    if (t.tagName === 'AUDIO' && /^\/voice(\.html)?$/.test(location.pathname)) {
      var nota = document.createElement('p'); nota.style.cssText = 'margin:10px 0;color:#9fb0d9;font:14px system-ui,sans-serif;text-align:center';
      nota.textContent = 'O som deste áudio fica guardado no PC. Aqui na nuvem dá para ler a transcrição.';
      if (t.parentNode) t.parentNode.replaceChild(nota, t);
      return;
    }
    avisar();
  }, true);
  ready(function () {
    if (!/^\/(index\.html)?$/.test(location.pathname)) return;
    var sair = document.querySelector('a[href="/api/logout"],a[href^="/api/logout?"]');
    var status = function () {
      var root = document.querySelector('.page') || document.body;
      if (!root) return;
      var link = document.querySelector('a[href="/meu-status.html"]');
      if (!link) {
        link = document.createElement('a');
        link.href = '/meu-status.html';
        link.textContent = 'Meu status · tempo em jogos, leituras e atividades';
        link.style.cssText = 'display:block;max-width:520px;margin:14px auto;padding:13px 16px;border:1px solid #3de8ff55;border-radius:12px;background:#0e1330;color:#dffaff;text-align:center;text-decoration:none;font-weight:700';
        root.appendChild(link);
      }
      if (window.BALITU_ME?.role === 'master' && !document.querySelector('a[href="/status-usuarios.html"]')) {
        var masterLink = document.createElement('a');
        masterLink.href = '/status-usuarios.html';
        masterLink.textContent = 'Status de todos os usuários';
        masterLink.style.cssText = link.style.cssText;
        root.appendChild(masterLink);
      }
    };
    if (sair) {
      // "Sair da conta" numa linha só dela, centralizada, embaixo dos aplicativos (2026-12-14). Vale também na cópia antiga.
      var linha = sair.parentNode;
      if (linha && linha.querySelector('a[href="/Balitu-App.apk"]')) {
        var ponto = sair.previousElementSibling;
        if (ponto && ponto.tagName === 'SPAN') ponto.remove();
        var nova = document.createElement('div');
        nova.style.cssText = 'text-align:center;margin:10px 0 4px;font-size:13px';
        linha.parentNode.insertBefore(nova, linha.nextSibling);
        nova.appendChild(sair);
      }
      status();
      return;
    }
    var root = document.querySelector('.page') || document.body;
    if (!root) return;
    status();
    var wrap = document.createElement('div');
    wrap.style.cssText = 'text-align:center;margin:22px 0 4px';
    var a = document.createElement('a');
    a.href = '/api/logout';
    a.textContent = 'Sair da conta';
    a.style.cssText = 'font-size:13px;color:var(--muted,#9fb0d9);opacity:.8';
    wrap.appendChild(a);
    root.appendChild(wrap);
  });
})();

// ---------- Tudo o que é leve funciona na nuvem ----------
// Com o PC desligado, todas as páginas leves do Balitu Database ficam disponíveis
// (início, Reader, BalituFlix, Jogos, Balitu Trap, Status, Gestão, Galeria/miniaturas,
// Pessoas, Drive/listagens, Músicas/listas, Backups, Novidades, Organização e Duplicidades).
// Só ficam ocultos recursos que dependem 100% do PC ligado (PC Control, Downloads yt-dlp,
// criação de novos audiolivros, instalador APK/Windows e mídia pesada que só existe no HD).
(function () {
  if (/^\/entrar/.test(location.pathname)) return;
  var colocarRastreador = function () {
    if (document.querySelector('script[src*="/database-activity.js"]')) return;
    var script = document.createElement('script');
    script.src = '/database-activity.js?v=2';
    script.defer = true;
    (document.head || document.documentElement).appendChild(script);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', colocarRastreador, {once: true});
  else colocarRastreador();
})();
(function () {
  'use strict';
  var PC_EMAIL = 'alaorfrangullysjunior@gmail.com';
  var OK = [
    /^\/$/, /^\/index\.html$/, /^\/inicio/, /^\/entrar/, /^\/api\/logout$/,
    /^\/balito-leitor\//, /^\/balituflix\//, /^\/jogos\.html$/, /^\/balitu-trap\.html$/, /^\/balitu-online\.html$/,
    /^\/admin\.html$/, /^\/status\.html$/, /^\/meu-status\.html$/, /^\/status-usuarios\.html$/,
    /^\/fotos\.html$/, /^\/pessoas\.html$/, /^\/novidades\.html$/,
    /^\/voice\.html$/, /^\/perfis\.html$/, /^\/familia\.html$/, /^\/conversa-familia\.html$/, /^\/xadrez\.html$/,
    /^\/drive\.html$/, /^\/musicas\.html$/, /^\/balitu-books\.html$/,
    /^\/backups\.html$/, /^\/backups-celulares\.html$/,
    /^\/organizacao\.html$/, /^\/conferir-duplicidades\.html$/, /^\/paginas\.html$/
  ];
  function podePcControl() {
    try { return String(localStorage.getItem('bal-nuvem-email') || '').trim().toLowerCase() === PC_EMAIL; } catch (e) { return false; }
  }
  function permitido(href) {
    if (!href || /^(#|javascript:|mailto:|tel:)/i.test(href)) return true;
    var u; try { u = new URL(href, location.href); } catch (e) { return true; }
    if (u.origin !== location.origin) return true;
    if (/^\/pc(\/|$)/.test(u.pathname)) return podePcControl();
    for (var i = 0; i < OK.length; i++) if (OK[i].test(u.pathname)) return true;
    return false;
  }
  function esconder(raiz) {
    var links = (raiz || document).querySelectorAll ? (raiz || document).querySelectorAll('a[href]') : [];
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.dataset.nuvemVisto) continue;
      a.dataset.nuvemVisto = '1';
      if (permitido(a.getAttribute('href'))) continue;
      // Esconde o cartão/item inteiro quando o link é o próprio cartão, senão só o link.
      var alvo = a.closest('li') || a;
      alvo.style.display = 'none';
      alvo.setAttribute('aria-hidden', 'true');
    }
  }
  function pronto(f) { document.body ? f() : addEventListener('DOMContentLoaded', f); }
  pronto(function () {
    if (!permitido(location.pathname)) {
      var mostrarBloqueio = function () {
        if (document.getElementById('bn-pc-only')) return;
        var d = document.createElement('div');
        d.id = 'bn-pc-only';
        d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#0d0b1aee;color:#fff;font:16px system-ui,sans-serif;text-align:center;padding:24px';
        var box = document.createElement('div');
        var t = document.createElement('p'); t.style.cssText = 'font-size:20px;font-weight:600;margin:0 0 8px';
        t.textContent = 'Esta parte só funciona com o PC ligado.';
        var p = document.createElement('p'); p.style.cssText = 'margin:0 0 18px;opacity:.85';
        p.textContent = 'Agora dá para usar os audiolivros, os jogos e os filmes que estão na nuvem.';
        var b = document.createElement('a'); b.href = '/'; b.textContent = 'Voltar ao início';
        b.style.cssText = 'display:inline-block;background:#7b5cff;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600';
        box.append(t, p, b); d.appendChild(box); document.body.appendChild(d);
      };
      if (window.BalituNuvem && typeof window.BalituNuvem.pcOnline === 'function') {
        window.BalituNuvem.pcOnline().then(function (b) { if (!b) mostrarBloqueio(); });
      } else {
        mostrarBloqueio();
      }
    }
    // Nada é escondido: as páginas ficam exatamente como no PC. Só a página que
    // depende do PC mostra o aviso acima quando é aberta.
  });
  // Jogar junto: quem está online e convites para jogar a 2 (em todas as páginas, menos a de entrar).
  if (!/^\/entrar/.test(location.pathname)) { var jj = document.createElement('script'); jj.src = '/jogar-junto.js?v=18&t=' + Math.floor(Date.now() / 60000); /* sempre a versão mais nova (no máximo 1 min de atraso), mesmo com este arquivo guardado no aparelho */ jj.defer = true; (document.head || document.documentElement).appendChild(jj); }
})();

// ---------- Versão nova do site (2026-12-13) ----------
// O celular às vezes ficava com o "motor" antigo (sw.js) por horas e não via as mudanças. Agora toda página pede
// ao navegador para conferir se há motor novo; quando o novo assume, a página recarrega UMA vez sozinha.
(function () {
  if (!('serviceWorker' in navigator)) return;
  try {
    var tinha = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!tinha) return;   // primeira instalação: não precisa recarregar
      try { if (sessionStorage.getItem('balitu-recarregou-sw')) return; sessionStorage.setItem('balitu-recarregou-sw', '1'); } catch (e) {}
      location.reload();
    });
    navigator.serviceWorker.getRegistration().then(function (reg) { if (reg) reg.update().catch(function () {}); });
    // Quem fica com a página aberta muito tempo (app no celular) também confere a cada 5 min.
    setInterval(function () { navigator.serviceWorker.getRegistration().then(function (reg) { if (reg) reg.update().catch(function () {}); }); }, 300000);
  } catch (e) {}
})();
// A busca também funciona nas cópias antigas da página inicial guardadas no aparelho.
function carregarBuscaDoPortal() {
  if (!document.querySelector('#buscaTudo') || document.querySelector('script[src*="/portal-busca.js"]')) return;
  const script = document.createElement('script');
  script.src = '/portal-busca.js?v=1';
  document.body.appendChild(script);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', carregarBuscaDoPortal, {once:true});
else carregarBuscaDoPortal();
