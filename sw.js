// Balitu Database · modo nuvem
// Faz o papel do servidor quando o PC está desligado: entrega a "foto" do site
// guardada no Google Drive (privado) e toca os audiolivros direto do Drive.
'use strict';
importScripts('/portal-search-core.js');
const BASE = ''; // o site da nuvem fica na raiz de balitudatabase.github.io (mesmos caminhos do site do PC)
const MSG = 'Conteúdo indisponível no modo nuvem';
const DRIVE = 'https://www.googleapis.com/drive/v3/files/';
// Porteiro (Cloudflare Worker, pasta porteiro/ no PC): entrega os arquivos do Drive com o login do site, sem o PC e sem
// depender do acesso de 1 hora do Google. Vazio = ainda não publicado.
const PORTEIRO = 'https://balitu-porteiro.alaorfrangullysjunior.workers.dev';
async function porteiroFetch(id, extra = {}) {
  if (!PORTEIRO) return null;
  const tok = await fbToken().catch(() => null);
  if (!tok) return null;
  return fetch(PORTEIRO + '/f/' + encodeURIComponent(id), {...extra, headers: {...(extra.headers || {}), 'X-Balitu-Cloud-Auth': tok}});
}
const STATE_URL = '/__balitu_estado__';
const PC_CONTROL_EMAIL = 'alaorfrangullysjunior@gmail.com';
const MANIFEST_MIN_CREATED = 1796999700000; // 2026-12-11 11:35: cópia com o conserto do arcade (jogos.js v22)
let manifestCheckAt = 0, manifestRefreshing = null;
// Arquivos do próprio site da nuvem (servidos pelo GitHub, nunca pelo service worker).
const PROPRIOS = new Set(['/sw.js', '/portal-busca.js', '/portal-search-core.js', '/offline.js', '/jogar-junto.js', '/convidado', '/convidado.html', '/entrar', '/entrar.html', '/404.html', '/favicon.ico', '/robots.txt', '/balitu-online.html', '/balitu-online.js', '/balitu-presenca.js', '/balitu-online-v11.js', '/balitu-online-musica.js', '/balitu-presenca.js']);
PROPRIOS.add('/controle-tv.html');
PROPRIOS.add('/controle-chromecast.html');
PROPRIOS.add('/jogos-tv.html');
PROPRIOS.add('/jogos-cast-receptor.html');
PROPRIOS.add('/jogos-cast-receptor.js');
PROPRIOS.add('/comum/jogos-controle-celular.js');
PROPRIOS.add('/comum/jogos-controles.js');
PROPRIOS.add('/comum/jogos-layout-controle.js');
PROPRIOS.add('/rabiscalitu.css');
PROPRIOS.add('/rabiscalitu.js');
// Código comum (2026-12-14, etapa 1 do "site de verdade"): o código e o estilo que são iguais para todas as contas
// (.js, .css, ícones) vêm da pasta comum/ deste site (feita pelo SINCRONIZAR-CODIGO-COMUM.mjs no PC), e não mais da
// "foto" de cada conta. Assim uma mudança vale para todos de uma vez. Se faltar algo aqui, a foto continua de plano B.
let comumLista = null, comumLidaEm = 0, comumLendo = null;
function comum() {
  if (comumLista && Date.now() - comumLidaEm < 120000) return Promise.resolve(comumLista);
if (!comumLendo) comumLendo = fetch('/comum/lista.json?rev=rabiscalitu-assets-20261229', {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).then(j => {
    if (j?.arquivos) { comumLista = j.arquivos; comumLidaEm = Date.now(); }
    return comumLista || {};
  }, () => comumLista || {}).finally(() => { comumLendo = null; });
  return comumLendo;
}
async function comumFetch(path) {
  const v = (await comum())[path];
  if (!v) return null;
  const base = self.location.origin + '/comum' + path, url = base + '?h=' + v;
  const cache = await caches.open('balitu-comum').catch(() => null);
  // Resposta nova (sem o endereço /comum): o navegador continua achando que o arquivo veio do endereço pedido.
  const entrega = async r => new Response(await r.arrayBuffer(), {headers: {'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Balitu-Comum': v}});
  const guardado = cache && await cache.match(url).catch(() => null);
  if (guardado) return entrega(guardado);
  try {
    const r = await fetch(url);
    if (r.ok) {
      if (cache) { await cache.put(url, r.clone()).catch(() => {}); for (const k of await cache.keys(base, {ignoreSearch: true}).catch(() => [])) if (k.url !== url) cache.delete(k); }
      return entrega(r);
    }
  } catch {}
  // Sem internet: a última versão guardada no aparelho.
  const velho = cache && (await cache.match(base, {ignoreSearch: true}).catch(() => null));
  return velho ? entrega(velho) : null;
}
let state = null; // {token, tokenExp, user, entries, blobs, books, fb}
const FB_KEY = 'AIzaSyAOB_pyCITzJGAX_ScV4-QE2tb5YAP_rxo';
const FS = 'https://firestore.googleapis.com/v1/projects/balitu-database/databases/(default)/documents';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
function resumoSessao(s) {
  if (!s?.fb?.refreshToken) return null;
  return {fb: s.fb, email: s.email || s.fb.email || '', pasta: s.pasta || '', novo: !!s.novo, user: s.user || s.fb.user || '', created: s.created || 0};
}
async function limparSessao() {
  state = null; pcSession = null; liveBooks = null; liveProgress = null; liveStatus = null;
  await Promise.all([
    caches.delete('balitu-nuvem'),
    caches.delete('balitu-arquivos'),
    caches.delete(AUDIO_CACHE),
    caches.delete('balitu-reader-pc'),
  ]).catch(() => {});
}
async function hidratarSessao(sessao) {
  let s = await loadState();
  if (s?.entries && Object.keys(s.entries).length) {
    if (!s.fb?.refreshToken && sessao?.fb?.refreshToken) { s.fb = sessao.fb; await saveState(); }
    return true;
  }
  if (!sessao?.fb?.refreshToken) return false;
  state = {
    token: '', tokenExp: 0, fb: sessao.fb,
    email: sessao.email || sessao.fb.email || '',
    pasta: sessao.pasta || '', novo: !!sessao.novo,
    user: sessao.user || sessao.fb.user || '',
    entries: s?.entries || {}, blobs: s?.blobs || {}, books: s?.books || [], created: s?.created || 0,
  };
  const tok = await fbToken().catch(() => null);
  if (!tok) return Boolean(Object.keys(state.entries).length);
  const rPc = await pcFetch(state, '/nuvem/espelho', null, 15000);
  if (rPc && rPc.ok) {
    const j = await rPc.json().catch(() => null);
    if (j?.entries && Object.keys(j.entries).length) {
      state.entries = semTelaDeErro(j.entries, state.entries);
      if (j.blobs) state.blobs = j.blobs;
      if (Array.isArray(j.books) && j.books.length) state.books = j.books;
      if (j.created) state.created = j.created;
      await saveState();
      return true;
    }
  }
  // PC desligado: a cópia da conta vem do porteiro.
  if (!Object.keys(state.entries).length) { state.created = 0; await refreshManifest(state).catch(() => false); }
  return Boolean(Object.keys(state.entries).length);
}
self.addEventListener('message', e => {
  if (e.data?.type === 'estado') {
    if (e.data.state?.entries) semTelaDeErro(e.data.state.entries, state?.entries);
    state = e.data.state;
    e.waitUntil(caches.open('balitu-nuvem').then(c => c.put(STATE_URL, new Response(JSON.stringify(state)))).then(() => e.source?.postMessage({type: 'ok', sessao: resumoSessao(state)})));
    e.waitUntil(aquecer(state));
  }
  if (e.data?.type === 'token') e.waitUntil(loadState().then(async s => {
    if (!s) return;
    s.token = e.data.token; s.tokenExp = e.data.tokenExp; if (e.data.fb) s.fb = e.data.fb;
    await saveState(); await refreshManifest(s); await aquecer(s);
  }));
  if (e.data?.type === 'garantir-sessao') e.waitUntil((async () => {
    let s = await loadState();
    if (!s && e.data?.sessao?.fb?.refreshToken) {
      await hidratarSessao(e.data.sessao);
      s = await loadState();
    } else if (s && !s.fb?.refreshToken && e.data?.sessao?.fb?.refreshToken) {
      s.fb = e.data.sessao.fb;
      await saveState();
    } else if (s && e.data?.sessao?.fb?.refreshToken) {
      const saved = e.data.sessao, savedEmail = String(saved.email || saved.fb.email || '').toLowerCase(), currentEmail = String(s.email || s.fb?.email || '').toLowerCase();
      if (savedEmail && currentEmail && savedEmail !== currentEmail || Number(saved.fb.exp || 0) > Number(s.fb?.exp || 0)) {
        s.fb = saved.fb; s.email = saved.email || saved.fb.email || s.email; s.user = saved.user || saved.fb.user || s.user; s.pasta = saved.pasta || s.pasta; s.novo = saved.novo ?? s.novo;
        await saveState();
      }
    }
    e.source?.postMessage({type: 'sessao-salva', requestId: e.data?.requestId || '', sessao: resumoSessao(s)});
  })());
  if (e.data?.type === 'restaurar') e.waitUntil((async () => {
    const ok = await hidratarSessao(e.data?.sessao);
    e.source?.postMessage({type: 'restaurado', ok});
  })());
  if (e.data?.type === 'sair') e.waitUntil((async () => {
    await limparSessao();
    const cs = await self.clients.matchAll({type: 'window'});
    for (const c of cs) c.postMessage({type: 'saiu'});
  })());
});
// Endereço de cada imagem do espelho. Quando o PC responde, ele manda só endereços "pc:" (que somem com o PC desligado);
// o envio para o Drive (ENVIAR-ESPELHO-NUVEM.ps1) grava junto o mapa "/__drive_blobs__" com o endereço de cada uma no Drive.
// O do Drive vem sempre primeiro: assim fotos, rostos e capas aparecem mesmo com o PC desligado.
let dbTexto = null, dbMapa = {};
function driveBlobs(s) {
  const x = s?.entries?.['/__drive_blobs__']?.x || '';
  if (x !== dbTexto) { dbTexto = x; try { dbMapa = JSON.parse(x) || {}; } catch { dbMapa = {}; } }
  return dbMapa;
}
// Tela "Sem conexão com o servidor" gravada por engano na cópia do site (o PC reiniciava na hora): não vale como página.
// A página boa que o aparelho já tinha continua; se não tinha, usa a mesma página gravada com outro final de endereço.
const telaDeErro = e => /html/.test(e?.t || '') && typeof e.x === 'string' && e.x.length < 4000 && /Sem conexão com o servidor agora|O servidor está fora do ar agora/.test(e.x);
function semTelaDeErro(novas, velhas) {
  for (const [k, e] of Object.entries(novas)) if (telaDeErro(e)) {
    const boa = velhas?.[k] && !telaDeErro(velhas[k]) ? velhas[k] : Object.entries(novas).find(([q, x]) => q.startsWith(k.split('?')[0] + '?') && x.x && !telaDeErro(x))?.[1];
    if (boa) novas[k] = boa; else delete novas[k];
  }
  return novas;
}
function blobId(s, b) {
  const id = s?.blobs?.[b];
  if (id && !String(id).startsWith('pc:')) return id;
  return driveBlobs(s)[b] || id;
}
// Cache Storage só aceita endereços http(s): "pc:xxx" vira "/__pc_blob__/xxx" (antes essas imagens nunca ficavam guardadas).
const chaveCache = id => String(id).startsWith('pc:') ? '/__pc_blob__/' + String(id).slice(3) : id;
// Guarda no aparelho imagens essenciais (capas, rostos e ícones), tanto pelo token Drive quanto pelo PC.
let aquecendo = null;
const AQUECER = /^\/(balito-leitor\/api\/cover\/|balituflix\/covers\/[0-9a-f]{16}(-poster)?\.jpg|api\/people\/face|api\/games\/(cover|boxart)|icons\/|logo|favicon)/;
function aquecer(s) {
  const podeDrive = Boolean(PORTEIRO) || Boolean(s?.token && Date.now() < Number(s.tokenExp || 0));   // o porteiro entrega o Drive com ou sem o acesso de 1 hora
  const podePc = Boolean(s?.fb?.refreshToken);
  if (aquecendo || !s?.blobs || !s?.entries || (!podeDrive && !podePc)) return aquecendo || Promise.resolve();
  aquecendo = (async () => {
    try {
      const cache = await caches.open('balitu-arquivos');
      const ids = [...new Set(Object.entries(s.entries).filter(([k, e]) => e?.b && /^image\//.test(e.t || '') && AQUECER.test(k)).map(([, e]) => blobId(s, e.b)).filter(Boolean))];
      let i = 0;
      const um = async () => {
        while (i < ids.length) {
          const id = ids[i++];
          if (await cache.match(chaveCache(id))) continue;
          try { await driveFile(id, new Request(self.location.origin + '/__bg_img__/' + encodeURIComponent(id)), 'image/jpeg'); } catch {}
        }
      };
      await Promise.all([um(), um(), um(), um()]);
    } finally { aquecendo = null; }
  })();
  return aquecendo;
}
function saveState() { return caches.open('balitu-nuvem').then(c => c.put(STATE_URL, new Response(JSON.stringify(state)))).catch(() => {}); }
async function loadState() {
  if (state) return state;
  const r = await (await caches.open('balitu-nuvem')).match(STATE_URL);
  const lido = r ? await r.json() : null;
  if (lido?.entries) semTelaDeErro(lido.entries, null);
  if (!state) state = lido;   // dois pedidos ao mesmo tempo usam o mesmo estado
  return state;
}
async function refreshManifest(s) {
  if (manifestRefreshing) return manifestRefreshing;
  manifestCheckAt = Date.now();
  manifestRefreshing = (async () => {
    // 2026-12-14: o login não pede mais acesso ao Drive; a cópia nova da conta vem do porteiro (só baixa se mudou).
    if (PORTEIRO && !s?.novo) {
      try {
        const tok = await fbToken().catch(() => null);
        if (tok) {
          const r = await fetch(PORTEIRO + '/conta?since=' + (Number(s.created) >= MANIFEST_MIN_CREATED ? Number(s.created || 0) : 0), {headers: {'X-Balitu-Cloud-Auth': tok}, cache: 'no-store'});
          const j = r.ok ? await r.json().catch(() => null) : null;
          if (j?.ok && j.igual) return false;
          if (j?.ok && j.manifesto?.entries) {
            s.entries = semTelaDeErro(j.manifesto.entries, s.entries);
            if (j.blobs) s.blobs = j.blobs;
            if (Array.isArray(j.catalogo?.books) && j.catalogo.books.length) s.books = j.catalogo.books;
            s.pasta = j.pasta || s.pasta;
            if (j.conta?.user) s.conta = j.conta;
            s.created = Math.max(Number(j.manifesto.created || 0), Number(j.modificado || 0) || Date.now());
            await saveState();
            aquecer(s);
            return true;
          }
        }
      } catch {}
    }
    if (s?.token && Date.now() < Number(s.tokenExp || 0)) {
      try {
        const h = {Authorization: 'Bearer ' + s.token};
        const qList = async q => {
          const r = await fetch(DRIVE + '?q=' + encodeURIComponent(q + ' and trashed=false') + '&fields=files(id,parents,modifiedTime)&orderBy=modifiedTime desc&pageSize=10&supportsAllDrives=true&includeItemsFromAllDrives=true', {headers: h});
          return r.ok ? ((await r.json()).files || []) : [];
        };
        let pasta = s.novo ? '' : (s.pasta || '');
        const email = String(s.fb?.email || s.email || '').trim().toLowerCase();
        if (!pasta && email) {
          for (const f of await qList("name='balitu-espelho-conta.json'")) {
            const r = await fetch(DRIVE + f.id + '?alt=media&supportsAllDrives=true', {headers: h});
            if (!r.ok) continue;
            const c = await r.json().catch(() => null);
            if (c?.emails?.includes(email)) { pasta = f.parents?.[0] || ''; break; }
          }
        }
        if (pasta) {
          const mf = (await qList("name='balitu-espelho-manifesto.json' and '" + pasta + "' in parents"))[0];
          if (mf) {
            const modMs = Date.parse(mf.modifiedTime || '') || 0;
            if (s.created && modMs && modMs <= Number(s.created) + 5000 && Number(s.created) >= MANIFEST_MIN_CREATED) return false;
            const bf = (await qList("name='balitu-espelho-blobs.json' and '" + pasta + "' in parents"))[0];
            const [mr, br] = await Promise.all([
              fetch(DRIVE + mf.id + '?alt=media&supportsAllDrives=true', {headers: h}),
              bf ? fetch(DRIVE + bf.id + '?alt=media&supportsAllDrives=true', {headers: h}) : Promise.resolve(null),
            ]);
            if (mr.ok) {
              const man = await mr.json();
              const blobs = br && br.ok ? await br.json().catch(() => null) : null;
              if (man?.entries) {
                s.entries = semTelaDeErro(man.entries, s.entries);
                if (blobs) s.blobs = blobs;
                s.pasta = pasta; s.novo = false;
                s.created = Math.max(Number(man.created || 0), modMs || Date.now());
                await saveState();
                aquecer(s);
                return true;
              }
            }
          }
        }
      } catch {}
    }
    try {
      const rPc = await pcFetch(s, '/nuvem/espelho?since=' + Number(s?.created || 0), null, 15000);
      if (s?.novo) await contaNovaPronta(s);
      if (rPc && rPc.ok) {
        const j = await rPc.json().catch(() => null);
        if (j?.updated && j.entries) {
          s.entries = semTelaDeErro(j.entries, s.entries);
          s.blobs = {...(s.blobs || {}), ...(j.blobs || {})};
          if (Array.isArray(j.books) && j.books.length) s.books = j.books;
          if (j.created) s.created = j.created;
          await saveState();
          aquecer(s);   // já guarda no aparelho rostos e capas pelo Drive, para quando o PC desligar
          return true;
        }
      }
    } catch {}
    return false;
  })().finally(() => { manifestRefreshing = null; });
  return manifestRefreshing;
}

// ---------- Reescrita: endereços "/x" do site passam a ficar dentro de /googlefotos/nuvem/app ----------
const ROOT_IN_QUOTES = /(["'`])\/(?=[A-Za-z0-9_.~%?#-])(?!googlefotos\/)/g;
const ROOT_IN_CSS = /(url\(\s*["']?)\/(?=[A-Za-z0-9_.~%?#-])(?!googlefotos\/)/g;
// Cópias antigas do Reader mandavam o modo nuvem para o player velho (googlefotos/audiolivros.html), que hoje volta para cá: tira essa regra.
const READER_VELHO = /<script>\/\* No modo nuvem \(PC fora de alcance\)[\s\S]*?<\/script>/;
function rewrite(text, type) {
  if (/html/.test(type)) text = text.replace(READER_VELHO, '');
  if (BASE && /css/.test(type)) return text.replace(ROOT_IN_CSS, '$1' + BASE + '/');
  if (BASE && /html|javascript|json/.test(type)) text = text.replace(ROOT_IN_QUOTES, '$1' + BASE + '/');
  if (/html/.test(type)) {
    const inject = '<script src="/offline.js?v=tv-sessao-20261222"></script>';
    text = /<head[^>]*>/i.test(text) ? text.replace(/<head[^>]*>/i, m => m + inject) : inject + text;
  }
  return text;
}
function organizarRodapeApps(text) {
  // Remove a apresentação anterior, inclusive a consulta de versão dos cartões.
  text = text.replace(/<section\b[^>]*\bid=["']novos-apps-rodape["'][^>]*>[\s\S]*?<\/section>\s*(?:<script>(?:(?!<\/script>)[\s\S])*?visao-viva-versao(?:(?!<\/script>)[\s\S])*?<\/script>)?/gi, '');
  text = text.replace(/<div\b[^>]*\bid=["'](?:visao-viva-rodape|movi-footer-link)["'][^>]*>[\s\S]*?<\/div>/gi, '');
  if (text.includes('id="apps-adicionais-rodape"')) return text;
  const apps = "<span id=\"apps-adicionais-rodape\"><span style=\"opacity:.5;margin:0 8px\">·</span><a href=\"/movi/\" style=\"color:var(--muted);opacity:.8\">Movi</a><span style=\"opacity:.5;margin:0 8px\">·</span><a href=\"/visao-viva/\" style=\"color:var(--muted);opacity:.8\">Visão Viva</a></span>";
  const backupLinks = /(<a\b[^>]*href=["'][^"']*Bloqueador-Chamadas\.apk["'][^>]*>[\s\S]*?<\/a>)(\s*<\/div>)/i;
  if (backupLinks.test(text)) return text.replace(backupLinks, (_, link, end) => link + apps + end);
  const corporation = /(<div\b[^>]*>[^<]*Balitu Corporation 2026[^<]*<\/div>)/i;
  const row = '<div style="text-align:center;margin:20px 0 4px;font-size:13px;color:var(--muted)">' + apps.replace(/^<span[^>]*><span[^>]*>·<\/span>/, '<span>') + '</div>';
  if (corporation.test(text)) return text.replace(corporation, match => match + row);
  return text.replace('</body>', row + '</body>');
}
function inicioComEstudio(text, state) {
  if (!text.includes('id="movi-footer-link"')) {
    const link = '<div id="movi-footer-link" style="text-align:center;margin:20px 0 4px;font-size:13px"><a href="/movi/" style="color:var(--muted,#9fb0d9)">Movi · Contador de exercícios</a></div>';
    const footer = '<div style="text-align:center;margin:6px 0 0;font-size:10.5px';
    text = text.includes(footer) ? text.replace(footer, link + footer) : text.replace('</body>', link + '</body>');
  }
  // Sentinela: normaliza o primeiro atalho no inicio ao vivo e no espelho.
  const sjMarker = '<h3>Seus acessos</h3><div class="list">';
  if (text.includes(sjMarker)) {
    const sjRole = state?.fb?.role || state?.conta?.role || contaDaPagina(state)?.role;
    const sjCard = '<a class="it" href="/sentinela.html"><span class="ic" style="background:#087f82">&#128249;</span><span class="tx"><b>Sentinela</b><small>Gravações do J7 Prime</small></span><em>&rsaquo;</em></a>';
    text = text.replace(/<a class="it" href="\/sentinela\.html">[\s\S]*?<\/a>/g, '');
    if (sjRole === 'master') text = text.replace(sjMarker, sjMarker + sjCard);
  }

  // Também atualiza o nome nas cópias antigas da página inicial.
  text = text.replaceAll('<b>Balitu Books</b>', '<b>Gibiteca</b>')
             .replaceAll('<span>Balitu Books</span>', '<span>Gibiteca</span>');
  text = organizarRodapeApps(text);
  if (text.includes('buscaTudo') && !text.includes('/portal-busca.js')) {
    text = text.replace('</body>', '<script src="/portal-busca.js?v=1" defer></script></body>');
  }
  if (!text.includes('href="/rabiscalitu.html"')) {
    const rabiscalitu = '<a class="it" href="/rabiscalitu.html"><span class="ic" style="background:linear-gradient(135deg,#43d9d2,#8170f8)">✎</span><span class="tx"><b>Rabiscalitu</b><small>Desenhe com camadas, pincéis e cores</small></span><em>›</em></a>';
    const marker = '<h3>Seus acessos</h3><div class="list">';
    if (text.includes(marker)) text = text.replace(marker, marker + rabiscalitu);
    else text = text.replace('</body>', '<section style="margin:20px auto;max-width:680px;padding:14px"><div class="list">' + rabiscalitu + '</div></section></body>');
  }
  if (String(state?.fb?.email || state?.email || '').trim().toLowerCase() !== PC_CONTROL_EMAIL) return text;
  const video = '<a class="it" href="/balito-leitor/video-studio/"><span class="ic" style="background:linear-gradient(135deg,#6a4cce,#087eaa)">✦</span><span class="tx"><b>Balitu Video Studio</b><small>Gerar imagens e vídeos com IA</small></span><em>›</em></a>';
  const music = '<a class="it" href="/balito-leitor/music-studio/"><span class="ic" style="background:linear-gradient(135deg,#b34af0,#ec668b)">♫</span><span class="tx"><b>Balitu Music Studio</b><small>Criar músicas com IA e analisar referências</small></span><em>›</em></a>';
  const links = (text.includes('/balito-leitor/video-studio/') ? '' : video) + (text.includes('/balito-leitor/music-studio/') ? '' : music);
  if (!links) return text;
  const card = '<h3>IA generator</h3><div class="list">' + links + '</div>';
  if (text.includes('<h3>Seus acessos</h3>')) return text.replace('<h3>Seus acessos</h3>', card + '<h3>Seus acessos</h3>');
  return text.replace('</body>', '<section style="margin:20px auto;max-width:680px;padding:14px">' + card + '</section></body>');
}

// ---------- Respostas prontas ----------
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {status, headers: {'Content-Type': 'application/json; charset=utf-8', ...extra}});
const offline = (status = 503) => json({error: MSG}, status, {'X-Balitu-Nuvem': 'offline'});
const PLACEHOLDER = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 680"><rect width="480" height="680" fill="#1b2140"/><text x="240" y="350" fill="#6f7aa8" font-family="sans-serif" font-size="28" text-anchor="middle">Balitu</text></svg>';
function offlinePage(path) {
  return new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Servidor desligado · Balitu Database</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(145deg,#0c1125,#191238);color:#fff;font:16px system-ui,sans-serif;text-align:center;padding:20px}.b{max-width:420px;background:#ffffff0f;border:1px solid #ffffff1f;border-radius:22px;padding:32px 24px}h1{font-size:23px;margin:10px 0}p{color:#c5c1dc}a{display:inline-block;margin-top:14px;color:#fff;background:linear-gradient(135deg,#ff4b62,#9c4dff);padding:11px 22px;border-radius:99px;text-decoration:none;font-weight:700}</style></head><body><div class="b"><div style="font-size:46px">😴</div><h1>${MSG}</h1><p>Esta parte do Balitu Database precisa do PC ligado.</p><p id="pc" style="font-size:13px">Conferindo se o servidor já voltou…</p><a href="${BASE || ''}/">Voltar ao início</a></div><script src="/offline.js?v=painel-voz-20261205"></script><script>window.BalituNuvem&&BalituNuvem.pcOnline().then(function(b){if(!b)document.getElementById('pc').textContent='O servidor ainda não respondeu.'})</script></body></html>`, {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8'}});
}

// ---------- Arquivos guardados no Drive ----------
const driveSizes = new Map();
async function driveSize(id, token) {
  if (driveSizes.has(id)) return driveSizes.get(id);
  let n = 0;
  if (token) try {
    const r = await fetch(DRIVE + id + '?fields=size&supportsAllDrives=true', {headers: {Authorization: 'Bearer ' + token}});
    if (r.ok) n = Number((await r.json()).size) || 0;
  } catch {}
  if (!n && PORTEIRO) {
    let r = null;
    try {
      r = await porteiroFetch(id, {headers: {Range: 'bytes=0-0'}});
      if (r?.status === 206) n = Number((r.headers.get('Content-Range') || '').split('/')[1]) || 0;
    } catch {} finally { try { await r?.body?.cancel(); } catch {} }
  }
  if (n > 0) { driveSizes.set(id, n); return n; }
  return 0;
}
let imagensAtivas = 0; const imagensFila = [];
function imagensVez() { return new Promise(ok => { if (imagensAtivas < 6) { imagensAtivas++; ok(); } else imagensFila.push(ok); }); }
function imagensLibera() { const prox = imagensFila.shift(); if (prox) prox(); else imagensAtivas--; }
async function driveFile(id, request, type, soPedaco = false) {
  if (!id) return null;
  const s = await loadState();
  const range = request?.headers?.get('Range');
  // O EmulatorJS faz HEAD antes do GET para descobrir o tamanho e calcular o progresso.
  // Responder HEAD com GET iniciava uma segunda transferência completa de ROMs grandes.
  if (request?.method === 'HEAD' && !String(id).startsWith('pc:')) {
    const token = s?.token && Date.now() < Number(s.tokenExp || 0) ? s.token : '';
    const size = await driveSize(id, token);
    const h = new Headers({'Content-Type': type || 'application/octet-stream', 'Accept-Ranges': 'bytes'});
    if (size > 0) h.set('Content-Length', String(size));
    return new Response(null, {status: 200, headers: h});
  }
  if (!soPedaco && !range && !/audio|video/.test(type || '')) {
    const hit = await (await caches.open('balitu-arquivos')).match(chaveCache(id));
    if (hit) return hit;
  }
  if (String(id).startsWith('pc:')) {
    const rBlob = await pcFetch(s, '/nuvem/espelho-blob?b=' + encodeURIComponent(id.slice(3)), request, 20000);
    if (rBlob && rBlob.ok && !soPedaco && !range && !/audio|video/.test(type || '')) {
      const copy = rBlob.clone();
      caches.open('balitu-arquivos').then(c => c.put(chaveCache(id), copy)).catch(() => {});
    }
    return rBlob;
  }
  // Primeiro com o acesso de 1 hora do Google (se ainda vale); depois pelo porteiro, que funciona para sempre e com o PC desligado.
  const modos = [];
  if (s?.token && Date.now() < Number(s.tokenExp || 0)) modos.push('token');
  if (PORTEIRO) modos.push('porteiro');
  for (const modo of modos) {
    const headers = modo === 'token' ? {Authorization: 'Bearer ' + s.token} : {};
    if (range) headers.Range = range;
    try {
      // Pedaço de pacote sai sem o cache do navegador, que só deixa um pedido por vez para o mesmo endereço (as fotos do mês vinham em fila).
      const init = soPedaco ? {headers, cache: 'no-store'} : {headers};
      // Imagens (fotos das pessoas, miniaturas, capas) vão em fila de no máximo 6 ao mesmo tempo: dezenas de uma vez
      // esbarravam no limite do Google e muitas fotos ficavam em branco.
      const imagem = !range && !soPedaco && !/audio|video|json|text|javascript/.test(type || '');
      if (imagem) await imagensVez();
      let r;
      try {
        r = modo === 'porteiro' ? await porteiroFetch(id, init) : await fetch(DRIVE + id + '?alt=media&supportsAllDrives=true', init);
        // Porteiro ou Drive ocupados: tenta de novo com pausas crescentes (0,8 s, 1,6 s, 3,2 s, 6,4 s).
        for (let vez = 0; modo === 'porteiro' && r && [429, 500, 502, 503].includes(r.status) && vez < (imagem ? 4 : 1); vez++) {
          await new Promise(ok => setTimeout(ok, 800 * 2 ** vez)); r = await porteiroFetch(id, init);
        }
      } finally { if (imagem) imagensLibera(); }
      if (!r) continue;
      if (r.status === 401 && modo === 'token') {
        s.tokenExp = 0; saveState();
      } else if (r.ok || r.status === 206) {
        const h = new Headers({'Content-Type': type || r.headers.get('Content-Type') || 'application/octet-stream', 'Accept-Ranges': 'bytes'});
        for (const k of ['Content-Length', 'Content-Range']) if (r.headers.get(k)) h.set(k, r.headers.get(k));
        if (!soPedaco && r.status === 206 && !h.has('Content-Range')) {
          const m = /bytes=(\d+)-(\d*)/.exec(range || ''), len = Number(r.headers.get('Content-Length') || 0);
          if (m) {
            const start = Number(m[1]), total = m[2] === '' && len ? start + len : await driveSize(id, modo === 'token' ? s.token : '');
            if (total) {
              const end = len ? start + len - 1 : (m[2] !== '' ? Math.min(Number(m[2]), total - 1) : total - 1);
              h.set('Content-Range', `bytes ${start}-${end}/${total}`);
              if (!len) h.set('Content-Length', String(end - start + 1));
            }
          }
        }
        const resp = new Response(r.body, {status: r.status, headers: h});
        if (!soPedaco && !range && !/audio|video/.test(type || '') && r.status === 200) {
          const copy = resp.clone(); caches.open('balitu-arquivos').then(c => c.put(id, copy)).catch(() => {});
        }
        return resp;
      }
    } catch {}
  }
  // Token de 1 hora do navegador venceu (ou não está pronto): usa o PC com a sessão permanente do Firebase.
  const proxyPath = '/nuvem/drive-proxy?id=' + encodeURIComponent(id) + (type ? '&type=' + encodeURIComponent(type) : '');
  if (request?.destination === 'video' || request?.destination === 'audio') {
    const redir = await pcMediaRedirect(s, proxyPath);
    if (redir) return redir;
  }
  const rPc = await pcFetch(s, proxyPath, request, 45000);
  if (rPc && (rPc.ok || rPc.status === 206)) {
    if (!soPedaco && !range && !/audio|video/.test(type || '') && rPc.status === 200) {
      const copy = rPc.clone(); caches.open('balitu-arquivos').then(c => c.put(id, copy)).catch(() => {});
    }
    return rPc;
  }
  return null;
}

// ---------- Audiolivros (catálogo vindo do PC) ----------
function readerBook(s, id) {
  const lib = s.entries['/balito-leitor/api/library'];
  if (lib?.x) { try { const it = JSON.parse(lib.x).items.find(b => b.id === id); if (it) return it; } catch {} }
  const b = s.books?.find(x => x.id === id);
  if (!b) return null;
  return {id: b.id, title: b.title, author: b.author, synopsis: b.synopsis || '', series: b.series || '', coverUrl: '/balito-leitor/api/cover/' + b.id, ambient: b.ambient === true, cinematic: b.cinematic === true, premium: b.premium === true, shared: true, status: 'ready', readyPercent: Math.round(100 * b.parts.length / b.totalParts), preparing: b.parts.length < b.totalParts, message: 'Audiolivro · modo nuvem', parts: b.parts.map(p => ({index: p.index, status: 'ready', duration: p.duration, played: []}))};
}

// ---------- Dados ao vivo (Firebase Firestore) ----------
// Vários pedidos ao mesmo tempo (ex.: os rostinhos) usam a mesma renovação do login, em vez de renovar um por um.
let fbRenovando = null, fbForcando = null;
function fbToken(forcar = false) {
  if (forcar) {
    if (!fbForcando) { const anterior = fbRenovando; fbForcando = Promise.resolve(anterior).catch(() => null).then(() => fbTokenUm(true)).finally(() => { fbForcando = null; fbRenovando = null; }); }
    return fbForcando;
  }
  if (fbForcando) return fbForcando;
  if (!fbRenovando) fbRenovando = fbTokenUm(false).finally(() => { fbRenovando = null; });
  return fbRenovando;
}
async function fbTokenUm(forcar = false) {
  const s = await loadState();
  if (!s?.fb?.refreshToken) return null;
  if (!forcar && s.fb.idToken && Date.now() < s.fb.exp) return s.fb.idToken;
  const r = await fetch('https://securetoken.googleapis.com/v1/token?key=' + FB_KEY, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(s.fb.refreshToken), signal: AbortSignal.timeout(12000)});
  if (!r.ok) return null;
  const j = await r.json();
  s.fb.idToken = j.id_token; s.fb.refreshToken = j.refresh_token || s.fb.refreshToken; s.fb.exp = Date.now() + (Number(j.expires_in || 3600) - 120) * 1000;
  saveState();
  return s.fb.idToken;
}
// Conta nova (2026-12-11): depois que o PC cria a conta e a publica no Firebase, guarda o nome dela (fb.user),
// que é o que libera salvar os jogos na conta.
async function contaNovaPronta(s) {
  if (!s?.fb || s.fb.user) return;
  try {
    const email = String(s.fb.email || s.email || '').trim().toLowerCase();
    const d = email ? await fsCall('GET', '/contas/' + encodeURIComponent(email)) : null;
    const c = docJson(d);
    if (c?.user) { s.fb.user = c.user; s.fb.role = c.role || 'user'; s.user = s.user || c.user; await saveState(); }
  } catch {}
}
async function fsCall(method, path, body) {
  const t = await fbToken();
  if (!t) throw new Error('sem sessão');
  const enviar = token => fetch(FS + path, {method, headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000)});
  let r = await enviar(t);
  if (r.status === 401) { const novo = await fbToken(true); if (!novo) throw new Error('sem sessão'); r = await enviar(novo); }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Firestore ' + r.status);
  return r.json();
}
const docJson = d => { try { return JSON.parse(d?.fields?.json?.stringValue || 'null'); } catch { return null; } };
async function fsList(col) {
  const out = []; let page = '';
  do { const j = await fsCall('GET', '/' + col + '?pageSize=300&mask.fieldPaths=json&mask.fieldPaths=atualizado' + (page ? '&pageToken=' + page : '')); for (const d of j?.documents || []) out.push({id: decodeURIComponent(d.name.split('/').pop()), data: docJson(d), at: Number(d.fields?.atualizado?.integerValue || 0)}); page = j?.nextPageToken || ''; } while (page);
  return out;
}
const fsPut = (path, data) => fsCall('PATCH', path, {fields: {json: {stringValue: JSON.stringify(data)}, atualizado: {integerValue: String(Date.now())}}});

// Tempo pessoal de uso (2026-12-20): um documento por conta e dia evita misturar contas
// e mantém as leituras do status pequenas. Atualizações concorrentes são conferidas no Firestore.
async function tempoPorteiro(s, request, url, endpoint) {
  const token = await fbToken().catch(() => null);
  if (!token) return json({error: 'Entre no site de novo para consultar seu status.'}, 401, {'Cache-Control': 'no-store'});
  const headers = {'X-Balitu-Cloud-Auth': token};
  let body;
  if (request.method === 'POST') {
    let payload; try { payload = await request.json(); } catch { return json({error: 'Registro invalido.'}, 400); }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return json({error: 'Registro invalido.'}, 400);
    body = JSON.stringify({...payload, user: s?.fb?.user || s?.user || s?.email || s?.fb?.email || ''});
    headers['Content-Type'] = 'application/json';
  }
  try {
    const response = await fetch(PORTEIRO + endpoint + url.search, {method: request.method, headers, body, cache: 'no-store', signal: AbortSignal.timeout(15000)});
    const data = await response.json().catch(() => ({error: 'Resposta invalida do servico de registro.'}));
    const extra = {'Cache-Control': 'no-store'};
    const retry = response.headers.get('Retry-After'); if (retry) extra['Retry-After'] = retry;
    return json(data, response.status, extra);
  } catch {
    return json({error: 'Nao foi possivel conectar ao servico de registro agora. Tente atualizar.'}, 503, {'Cache-Control': 'no-store'});
  }
}
const tempoCategorias = ['jogos', 'leituras', 'atividades'];
const tempoGruposVazios = () => ({jogos: {}, leituras: {}, atividades: {}});
const tempoDiaAtual = () => new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo'}).format(new Date());
const tempoLimparItem = value => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
async function tempoGravar(s, request) {
  if (!s?.fb?.user) return json({error: 'Conta não identificada.'}, 401);
  let payload; try { payload = await request.json(); } catch { return json({error: 'Registro inválido.'}, 400); }
  const category = String(payload?.category || ''), item = tempoLimparItem(payload?.item), session = String(payload?.session || ''), seq = Number(payload?.seq), rawSeconds = Number(payload?.seconds);
  if (!tempoCategorias.includes(category) || !item || ['__proto__', 'constructor', 'prototype'].includes(item.toLowerCase()) || !/^[a-zA-Z0-9_-]{12,80}$/.test(session) || ['__proto__', 'constructor', 'prototype'].includes(session.toLowerCase()) || !Number.isSafeInteger(seq) || seq < 1 || !Number.isFinite(rawSeconds) || (rawSeconds < 1 && !(rawSeconds === 0 && category === 'jogos' && payload.live === false)) || rawSeconds > 300) return json({error: 'Registro inválido.'}, 400);
  const seconds = Math.floor(rawSeconds), day = tempoDiaAtual();
  const caminho = progCol(s) + '/' + encodeURIComponent('tempo~' + day);
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const stored = await fsCall('GET', caminho), previous = docJson(stored), now = Date.now();
      const sessions = previous?.sessions && typeof previous.sessions === 'object' ? {...previous.sessions} : {};
      const last = sessions[session];
      if (last && Number(last.seq) >= seq) return json({ok: true, duplicate: true});
      const bounded = last ? Math.min(seconds, Math.max(1, Math.floor((now - Number(last.at || now)) / 1000) + 10)) : seconds;
      const groups = tempoGruposVazios();
      for (const categoryName of tempoCategorias) {
        const source = previous?.groups?.[categoryName];
        if (source && typeof source === 'object') for (const [name, value] of Object.entries(source)) {
          const cleanName = tempoLimparItem(name), count = Number(value);
          if (cleanName && Number.isFinite(count) && count > 0) groups[categoryName][cleanName] = Math.floor(count);
        }
      }
      groups[category][item] = (Number(groups[category][item]) || 0) + bounded;
      const live = category === 'jogos' && payload.live === true && bounded > 0;
      const continued = live && last?.game === item && now - last.at < 70000;
      sessions[session] = {seq, at:now, ...(live ? {game:item, played:bounded + (continued ? Number(last.played)||0 : 0)} : {})};
      for (const [id, state] of Object.entries(sessions)) if (now - Number(state?.at || 0) > 48 * 3600e3) delete sessions[id];
      const recent = Object.entries(sessions).sort((a, b) => Number(b[1]?.at || 0) - Number(a[1]?.at || 0));
      for (const [id] of recent.slice(500)) delete sessions[id];
      const fields = {json: {stringValue: JSON.stringify({day, groups, sessions, at:now})}, atualizado: {integerValue: String(now)}};
      const currentDocument = stored?.updateTime
        ? '?currentDocument.updateTime=' + encodeURIComponent(stored.updateTime)
        : '?currentDocument.exists=false';
      try {
        await fsCall('PATCH', caminho + currentDocument, {fields});
        return json({ok: true});
      } catch (error) {
        if (attempt < 3 && /Firestore (?:409|412)/.test(String(error?.message || error))) continue;
        throw error;
      }
    }
    return json({error: 'Não foi possível salvar seu tempo agora.'}, 503);
  } catch { return json({error: 'Não foi possível salvar seu tempo agora.'}, 503); }
}
async function tempoLerUsuario(user) {
  const rows = await fsList('progresso/' + encodeURIComponent(user) + '/livros');
  {
    const days = new Map(), total = tempoGruposVazios(); let updatedAt = null;
    for (const row of rows) {
      const match = /^tempo~(\d{4}-\d{2}-\d{2})$/.exec(row.id);
      if (!match) continue;
      const data = row.data || {}, day = match[1], groups = days.get(day) || tempoGruposVazios();
      for (const category of tempoCategorias) for (const [name, value] of Object.entries(data.groups?.[category] || {})) {
        const item = tempoLimparItem(name), seconds = Number(value);
        if (!item || !Number.isFinite(seconds) || seconds <= 0) continue;
        groups[category][item] = (Number(groups[category][item]) || 0) + Math.floor(seconds);
        total[category][item] = (Number(total[category][item]) || 0) + Math.floor(seconds);
      }
      days.set(day, groups);
      const at = Number(data.at || row.at || 0); if (at > (updatedAt || 0)) updatedAt = at;
    }
    return {today: tempoDiaAtual(), updatedAt, total, days: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, groups]) => ({date, ...groups}))};
  }
}
function tempoGruposPeriodo(data, period) {
  if (period === 'total') return data?.total || tempoGruposVazios();
  const days = data?.days || [];
  if (period === 'hoje') return days.find(row => row.date === data?.today) || tempoGruposVazios();
  const span = Number(period) || 7, cutoff = new Date(Date.now() - (span - 1) * 86400000);
  const lower = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo'}).format(cutoff), groups = tempoGruposVazios();
  for (const row of days) if (row.date >= lower) for (const category of tempoCategorias) for (const [item, seconds] of Object.entries(row[category] || {})) groups[category][item] = (Number(groups[category][item]) || 0) + (Number(seconds) || 0);
  return groups;
}
const tempoTotalGrupo = group => Object.values(group || {}).reduce((sum, seconds) => sum + (Number(seconds) || 0), 0);
function jogoRecente(sessions) {
  const now = Date.now();
  const latest = Object.values(sessions || {}).filter(x => x?.game && now >= x.at && now - x.at < 70000).sort((a,b) => b.at - a.at)[0];
  return latest ? {item:latest.game, seconds:latest.played, at:latest.at} : null;
}
async function tempoLerPeriodoUsuario(user, period) {
  if (period === 'total') {
    const data = await tempoLerUsuario(user);
    return {updatedAt: data.updatedAt, groups: data.total};
  }
  const span = period === 'hoje' ? 1 : Number(period) || 7, today = tempoDiaAtual(), groups = tempoGruposVazios(); let updatedAt = null, playing = null;
  const days = Array.from({length: span}, (_, index) => new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo'}).format(new Date(Date.now() - (span - index - 1) * 86400000)));
  const rows = new Array(days.length); let cursor = 0;
  await Promise.all(Array.from({length: Math.min(3, days.length)}, async () => {
    while (true) {
      const index = cursor++;
      if (index >= days.length) return;
      const day = days[index];
      const stored = await fsCall('GET', '/progresso/' + encodeURIComponent(user) + '/livros/' + encodeURIComponent('tempo~' + day));
      rows[index] = {day, stored, doc: docJson(stored)};
    }
  }));
  for (const {day, stored, doc} of rows) {
    if (day === today) playing = jogoRecente(doc?.sessions);
    if (!doc) continue;
    for (const category of tempoCategorias) for (const [item, seconds] of Object.entries(doc.groups?.[category] || {})) groups[category][item] = (Number(groups[category][item]) || 0) + (Number(seconds) || 0);
    const at = Number(doc.at || stored?.fields?.atualizado?.integerValue || 0); if (at > (updatedAt || 0)) updatedAt = at;
  }
  return {today, updatedAt, groups, playing};
}
async function tempoLer(s, url) {
  if (!s?.fb?.user) return json({error: 'Conta não identificada.'}, 401);
  const requested = url.searchParams.get('period') || 'hoje';
  const period = ['hoje', '7', '30', 'total'].includes(requested) ? requested : 'hoje';
  try { return json(await tempoLerPeriodoUsuario(s.fb.user, period), 200, {'Cache-Control': 'no-store'}); }
  catch (error) {
    const noSession = /sem sessão/i.test(String(error?.message || ''));
    return json({error: noSession ? 'Sua sessão da nuvem expirou. Entre novamente para ver seu status.' : 'Não foi possível carregar seu status agora. Tente atualizar em alguns instantes.'}, noSession ? 401 : 503, {'Cache-Control': 'no-store'});
  }
}
async function tempoMaster(s, url) {
  if (!s?.fb?.user) return json({error: 'Conta não identificada.'}, 401);
  if (s.fb.role !== 'master') return json({error: 'Somente o usuário master pode ver os status de todos.'}, 403);
  const period = ['hoje', '7', '30', 'total'].includes(url.searchParams.get('period') || '') ? url.searchParams.get('period') : 'hoje';
  try {
    const listing = await adminListing(s), users = [...new Set([listing.master || s.fb.user, ...(listing.users || []).map(item => item.user)].filter(Boolean))];
    const selected = String(url.searchParams.get('user') || '').trim();
    if (selected) {
      if (!users.includes(selected)) return json({error: 'Usuário não encontrado.'}, 404);
      const data = await tempoLerPeriodoUsuario(selected, period);
      return json({user: selected, period, updatedAt: data.updatedAt, groups: data.groups}, 200, {'Cache-Control': 'no-store'});
    }
    const summaries = new Array(users.length); let cursor = 0;
    await Promise.all(Array.from({length: Math.min(4, users.length)}, async () => {
      while (true) {
        const index = cursor++;
        if (index >= users.length) return;
        const user = users[index];
        try {
          const data = await tempoLerPeriodoUsuario(user, period), groups = data.groups || tempoGruposVazios();
          const jogos = tempoTotalGrupo(groups.jogos), leituras = tempoTotalGrupo(groups.leituras), atividades = tempoTotalGrupo(groups.atividades);
          summaries[index] = {user, updatedAt:data.updatedAt, games:groups.jogos || {}, groups, playing:period==='hoje'?data.playing:null, jogos, leituras, atividades, total:jogos+leituras+atividades};
        } catch (error) {
          summaries[index] = {user, updatedAt:null, games:{}, groups:tempoGruposVazios(), playing:null, jogos:0, leituras:0, atividades:0, total:0, indisponivel:true, motivo:String(error?.message || '')};
        }
      }
    }));
    const failures = summaries.filter(user => user?.indisponivel);
    if (users.length && failures.length === users.length) throw new Error(failures[0].motivo || 'Falha ao consultar os tempos das contas.');
    return json({period, indisponiveis:failures.length, users:summaries.filter(user => user.total > 0 || user.playing)}, 200, {'Cache-Control': 'no-store'});
  } catch (error) {
    const reason = String(error?.message || ''), firestoreCode = /Firestore (\d{3})/.exec(reason)?.[1];
    const noSession = reason === 'sem sessão' || firestoreCode === '401';
    const errorMessage = noSession ? 'Sua sessão na nuvem expirou. Entre novamente para consultar o uso das contas.'
      : firestoreCode === '403' ? 'A nuvem recusou o acesso à lista de contas (403).'
      : firestoreCode === '429' ? 'A cota diária gratuita do Firebase foi atingida. Os dados voltam quando a cota for renovada.'
      : firestoreCode ? `A nuvem respondeu com erro ${firestoreCode} ao consultar as contas.`
      : /AbortError|TimeoutError|timed out/i.test(reason) ? 'A nuvem demorou para responder. Toque em Atualizar para tentar novamente.'
      : /Failed to fetch|NetworkError/i.test(reason) ? 'Não foi possível conectar ao serviço de dados da nuvem.'
      : 'Falha ao consultar a lista de contas na nuvem.';
    return json({error: errorMessage}, noSession ? 401 : 503, {'Cache-Control': 'no-store'});
  }
}

let liveBooks = null, liveBooksAt = 0, liveProgress = null, liveProgressAt = 0;
async function booksLive() {
  if (liveBooks && Date.now() - liveBooksAt < 60000) return liveBooks;
  liveBooks = new Map((await fsList('audiolivros')).filter(d => d.data?.id).map(d => [d.id, d.data])); liveBooksAt = Date.now();
  return liveBooks;
}
const progCol = s => '/progresso/' + encodeURIComponent(s.fb.user) + '/livros';
async function progressLive(s) {
  if (liveProgress && Date.now() - liveProgressAt < 15000) return liveProgress;
  liveProgress = new Map((await fsList(progCol(s).slice(1)).catch(() => [])).map(d => [d.id, d.data || {}])); liveProgressAt = Date.now();
  return liveProgress;
}
const hex = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
// Mesmo formato do Reader no PC (balito-leitor/web/shared.mjs).
async function liveItem(s, b, prog = {}) {
  const n = b.parts.length; let ready = 0;
  for (const p of b.parts) { if (p.status === 'ready' && p.file) ready++; else break; }
  const preparing = ready < n;
  const item = {nextPart: preparing ? {part: ready + 1, state: 'calculating'} : null, id: b.id, title: b.title, author: b.author, synopsis: b.synopsis || '', series: b.series || '',
    coverUrl: BASE + '/balito-leitor/api/cover/' + b.id, ambient: b.ambient === true, cinematic: b.cinematic === true, premium: b.premium === true, created: b.created, provisional: b.provisional === true, reviewCount: b.reviewCount || 0, reviewNotice: b.reviewNotice || '',
    shared: true, status: 'ready', readyPercent: Math.round(100 * ready / n), preparing,
    pcProntas: Number(b.pcProntas) || ready, envio: b.envio || null,   // 2026-12-13: barrinha conta o que está acontecendo
    message: preparing ? ready + ' de ' + n + ' partes disponíveis · em produção' : 'Audiolivro completo · biblioteca de todos',
    position: prog.position,
    parts: b.parts.map((p, i) => ({index: i, status: i < ready ? 'ready' : 'pending', duration: i < ready ? p.duration : 0, reviewCount: p.reviewCount || 0, endPercent: 100 * (i + 1) / n, played: prog.played?.[i] || []}))};
  const second = b.secondVolumeStartsAt;
  if (Number.isInteger(second) && second >= 2 && second <= n) {
    const positions = [prog.position, ...Object.values(prog.volumePositions || {})];
    item.volumes = [[0, second - 2], [second - 1, n - 1]].map(([firstIndex, lastIndex], i) => ({number: i + 1, firstIndex, lastIndex,
      position: positions.find(p => p && Number.isInteger(p.part) && p.part >= firstIndex && p.part <= lastIndex && item.parts[p.part].status === 'ready' && Number.isFinite(p.time) && p.time >= 0)}));
    item.bookmarkKey = (await hex((await hex(s.fb.user)) + '/' + b.id)).slice(0, 32);
  }
  return item;
}
function mergeRanges(list, max) {
  const r = list.filter(x => Array.isArray(x) && x.length === 2 && Number.isFinite(x[0]) && Number.isFinite(x[1])).map(([a, b]) => [Math.max(0, a), Math.min(max, b)]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]), out = [];
  for (const x of r) { const l = out[out.length - 1]; if (l && x[0] <= l[1] + 0.25) l[1] = Math.max(l[1], x[1]); else out.push(x); }
  return out;
}
// ---------- Áudio guardado no aparelho (continua tocando mesmo depois que o acesso ao Drive vence) ----------
const AUDIO_CACHE = 'balitu-audio', AUDIO_KEEP = 4, downloading = new Map();
const audioKey = id => '/__balitu_audio__/' + id;
async function cachedAudio(id, request) {
  const hit = await (await caches.open(AUDIO_CACHE)).match(audioKey(id));
  if (!hit) return null;
  const blob = await hit.blob(), size = blob.size, m = /bytes=(\d*)-(\d*)/.exec(request.headers.get('Range') || '');
  if (!m) return new Response(blob, {headers: {'Content-Type': 'audio/mpeg', 'Content-Length': String(size), 'Accept-Ranges': 'bytes'}});
  let start = m[1] === '' ? size - Number(m[2]) : Number(m[1]), end = m[1] !== '' && m[2] !== '' ? Number(m[2]) : size - 1;
  start = Math.max(0, start); end = Math.min(size - 1, end);
  if (start > end) return new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + size}});
  return new Response(blob.slice(start, end + 1), {status: 206, headers: {'Content-Type': 'audio/mpeg', 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes'}});
}
function downloadAudio(id) {
  if (downloading.has(id)) return downloading.get(id);
  const job = (async () => {
    const s = await loadState();
    const podeDrive = Boolean(PORTEIRO) || Boolean(s?.token && Date.now() < Number(s.tokenExp || 0));   // o porteiro entrega o Drive com ou sem o acesso de 1 hora
    const podePc = Boolean(s?.fb?.refreshToken);
    if (!podeDrive && !podePc) return;
    const cache = await caches.open(AUDIO_CACHE);
    if (await cache.match(audioKey(id))) return;
    const r = await driveFile(id, new Request(self.location.origin + '/__bg_audio__/' + encodeURIComponent(id)), 'audio/mpeg');
    if (!r || !r.ok || r.redirected) return;
    await cache.put(audioKey(id), new Response(r.body, {headers: {'Content-Type': 'audio/mpeg', 'X-Saved': String(Date.now())}}));
    const keys = await cache.keys();
    if (keys.length > AUDIO_KEEP) {
      const dated = await Promise.all(keys.map(async k => [k, Number((await cache.match(k)).headers.get('X-Saved') || 0)]));
      dated.sort((a, b) => a[1] - b[1]);
      for (const [k] of dated.slice(0, keys.length - AUDIO_KEEP)) await cache.delete(k);
    }
  })().catch(() => {}).finally(() => downloading.delete(id));
  downloading.set(id, job);
  return job;
}
async function playAudio(book, index, request) {
  const part = book.parts[index];
  if (!part?.file) return null;
  const local = await cachedAudio(part.file, request);
  // Baixa esta parte e a próxima em segundo plano enquanto o acesso ao Drive é válido.
  if (!local) downloadAudio(part.file);
  const next = book.parts[index + 1]; if (next?.file) downloading.get(part.file)?.then(() => downloadAudio(next.file)) || downloadAudio(next.file);
  return local || (await driveFile(part.file, request, 'audio/mpeg'));
}

// Última biblioteca que o PC respondeu, guardada neste aparelho por conta.
const chaveListaPc = async s => '/__balitu_reader_pc__/' + (await hex(String(s.fb.user))).slice(0, 32);
async function guardarListaDoPc(s, items) { try { await (await caches.open('balitu-reader-pc')).put(await chaveListaPc(s), json(items)); } catch {} }
async function listaDoPc(s) { try { const r = await (await caches.open('balitu-reader-pc')).match(await chaveListaPc(s)); const d = r && await r.json(); return Array.isArray(d) ? d : null; } catch { return null; } }
async function readerLive(s, path, url, request) {
  if (!s.fb?.user) return null;
  try {
    if (path === '/balito-leitor/api/library' && request.method === 'GET') {
      const doPc = criaAudio(s) ? Promise.race([pcFetch(s, path, request, 8000).then(r => r?.ok ? r.json() : null).then(d => { if (Array.isArray(d?.items)) guardarListaDoPc(s, d.items); return d; }).catch(() => null), new Promise(r => setTimeout(r, 3000, null))]) : null;
      const [books, prog] = await Promise.all([booksLive(), progressLive(s)]);
      if (!books.size) return null; // catálogo ainda não chegou: usa a cópia do PC
      const shared = await Promise.all([...books.values()].map(b => liveItem(s, b, prog.get(b.id) || {})));
      shared.sort((a, b) => b.created - a.created);
      // Leituras pessoais (texto em áudio) continuam vindo do PC.
      // O que o PC já publicou e o catálogo da nuvem ainda não conhece entra na hora; o áudio dele vem do PC.
      const doPcSo = lista => lista.filter(i => !i.shared || !books.has(i.id));
      let mine = []; const rec = s.entries['/balito-leitor/api/library'];
      const vivo = await doPc;
      if (Array.isArray(vivo?.items)) { mine = doPcSo(vivo.items); return json({items: [...shared, ...mine]}); }
      // PC lento ou desligado: usa a última resposta boa dele, e só na falta dela a cópia antiga.
      const boa = criaAudio(s) ? await listaDoPc(s) : null;
      if (boa) mine = doPcSo(boa);
      else if (rec?.x) try { mine = JSON.parse(rec.x).items.filter(i => !i.shared); } catch {}
      return json({items: [...shared, ...mine], ...(criaAudio(s) ? {pcAntigo: true} : {})});
    }
    const book = /^\/balito-leitor\/api\/book\/([a-f0-9-]{36})$/.exec(path);
    if (book && request.method === 'GET') {
      const b = (await booksLive()).get(book[1]); if (!b) return null;
      return json(await liveItem(s, b, (await progressLive(s)).get(b.id) || {}));
    }
    const prog = /^\/balito-leitor\/api\/progress\/([a-f0-9-]{36})$/.exec(path);
    if (prog && request.method === 'POST') {
      const b = (await booksLive()).get(prog[1]); if (!b) return null;
      const input = await request.clone().json().catch(() => ({}));
      const all = await progressLive(s), cur = all.get(b.id) || {}, i = input.part;
      const item0 = await liveItem(s, b, cur);
      if (!Number.isInteger(i) || item0.parts[i]?.status !== 'ready' || !Array.isArray(input.played) || input.played.length > 2000) return json({error: 'Progresso inválido.'}, 400);
      const played = item0.parts.map(p => p.played);
      played[i] = mergeRanges([...played[i], ...input.played], item0.parts[i].duration);
      const saved = {played, position: cur.position, volumePositions: cur.volumePositions || {}, updatedAt: Date.now()};
      if (Number.isFinite(input.position)) {
        saved.position = {part: i, time: Math.max(0, Math.min(input.position, item0.parts[i].duration)), updatedAt: Date.now()};
        const v = item0.volumes?.find(v => i >= v.firstIndex && i <= v.lastIndex); if (v) saved.volumePositions[v.number] = saved.position;
      }
      all.set(b.id, saved);
      fsPut(progCol(s) + '/' + b.id, saved).catch(() => {});
      return json(await liveItem(s, b, saved));
    }
    const cover = /^\/balito-leitor\/api\/cover\/([a-f0-9-]{36})$/.exec(path);
    if (cover) {
      const b = (await booksLive()).get(cover[1]);
      if (b?.cover) { const r = await driveFile(b.cover, request, 'image/jpeg'); if (r && r.status < 300) return r; }
      return null;
    }
    const audio = /^\/balito-leitor\/api\/audio\/([a-f0-9-]{36})$/.exec(path);
    if (audio) {
      const b = (await booksLive()).get(audio[1]);
      if (!b) return null;
      return (await playAudio(b, Number(url.searchParams.get('part') || 0), request)) || offline();
    }
  } catch (e) { return null; }
  return null;
}

// ---------- Reader com o PC ligado: enviar livro, escolher vozes, acompanhar a produção e leituras pessoais ----------
// A cópia da nuvem não serve aqui: ela é de horas atrás e não conhece o livro que acabou de ser enviado.
const READER_PC = /^\/balito-leitor\/(?:(?:index\.html|video-studio(?:\.html)?\/?)?$|api\/(?:import|generate|voices|voice-sample\/|drama\/|video-studio\/|prepare\/|delete\/|book\/|progress\/|audio\/))/;
const ENVIO_MS = 285000; // ler um PDF grande leva mais de um minuto no PC; o navegador encerra a espera em 5 minutos
let producaoVistaEm = 0;
// Mesma regra do PC (balito-leitor/web/access.mjs): só esta conta cria áudios.
const criaAudio = s => String(s?.fb?.user || s?.user || '').toLowerCase() === 'jucabalitu';
async function readerPc(s, path, url, request) {
  if (!criaAudio(s) || !READER_PC.test(path)) return null;
  const item = /^\/balito-leitor\/api\/(?:book|progress|audio)\/([a-f0-9-]{36})$/.exec(path);
  if (item) {
    // Audiolivro da família: continua vindo do Firebase e do Drive.
    try { if ((await booksLive()).has(item[1])) return null; } catch { return null; }
    if (s.books?.some(b => b.id === item[1])) return null;
    if (path.includes('/api/audio/')) return pcMediaRedirect(s, path + url.search);
  }
  const jobs = path === '/balito-leitor/api/drama/jobs';
  const pagina = !path.includes('/api/');
  const r = await pcFetch(s, path + url.search, request, path === '/balito-leitor/api/import' ? ENVIO_MS : pagina ? 6000 : 25000);
  if (jobs && r?.ok) producaoVistaEm = Date.now();
  if (request.method === 'GET' || request.method === 'HEAD') {
    if (r?.ok && pagina && /html/.test(r.headers.get('Content-Type') || '')) { const t = await r.text(); const h = new Headers(r.headers); h.delete('Content-Length'); h.delete('Content-Encoding'); return new Response(t.replace(READER_VELHO, ''), {status: r.status, headers: h}); }
    if (r?.ok) return r;
    // O PC estava respondendo agora há pouco: não troca a lista pela cópia antiga (fecharia a escolha das vozes).
    if (jobs && Date.now() - producaoVistaEm < 300000) return json({error: 'O computador não respondeu agora. Tentando de novo…'}, 503);
    return null;
  }
  if (r || /\/api\/progress\//.test(path)) return r;
  return json({error: 'O computador de casa não respondeu. Veja se ele está ligado e tente de novo em um minuto.'}, 503, {'X-Balitu-Nuvem': 'offline'});
}

// ---------- Páginas montadas no aparelho (etapa 2 do "site de verdade", 2026-12-14) ----------
// Em vez da foto de cada conta, a página vem do modelo publicado no GitHub (comum/modelos-nuvem, feito pelo
// SINCRONIZAR-CODIGO-COMUM.mjs) e recebe aqui o mesmo "embrulho" que o servidor do PC põe: a barra de baixo
// (moldura.js = lib/nav-html.mjs do PC), o tema e o que a conta pode fazer. Uma mudança na página vale na hora para todos.
let molduraTexto = '', moldura = null;
async function molduraFn() {
  const r = await comumFetch('/modelos-nuvem/moldura.js'); if (!r) return null;
  const t = await r.text();
  if (t !== molduraTexto) { moldura = (0, eval)(t); molduraTexto = t; }
  return moldura;
}
// Dados da conta para o embrulho: {user, role, grants, auto, tema}. Vêm do porteiro (conta.json da conta no Drive);
// sem eles, são lidos da página inicial e do Reader guardados na cópia (window.BALITU_ME e o tema).
function contaDaPagina(s) {
  if (s?.conta?.user && Array.isArray(s.conta.grants)) return s.conta;
  const home = s?.entries?.['/']?.x || '', m = /window\.BALITU_ME=(\{.*?\});<\/script>/.exec(home);
  let me = null; try { me = m && JSON.parse(m[1]); } catch {}
  if (!me?.user) return null;
  const n = /U="[^"]*",N=(true|false)/.exec(home), t = /dataset\.tema=("[^"]*")/.exec(s.entries['/balito-leitor/']?.x || '');
  let tema = 'meianoite'; try { if (t) tema = JSON.parse(t[1]); } catch {}
  return {user: me.user, role: me.role || 'user', grants: me.permissions || [], auto: n ? n[1] === 'true' : false, tema};
}
// Reader: mesmos passos do PC (balito-leitor/web/server.mjs + server.mjs do fotos-do-hd).
async function paginaReader(s, url) {
  const conta = contaDaPagina(s); if (!conta) return null;
  const [mol, r] = await Promise.all([molduraFn(), comumFetch('/modelos-nuvem/balito-leitor.html')]);
  if (!mol?.withNavigation || !r) return null;
  let html = (await r.text()).replace(/^\uFEFF/, '');
  if (!html.includes('<head>') || !html.includes('</body>')) return null;
  const cria = String(conta.user).toLowerCase() === 'jucabalitu';
  html = html.replace('<head>', '<head><script>window.BALITU_READER_CREATE=' + cria + ';window.BALITU_READER_CONTA=' + JSON.stringify((await hex('reader:' + conta.user)).slice(0, 16)) + ';</script>');
  if (cria) html = html.replace('</header>', '<a class="video-studio-link" href="/balito-leitor/video-studio/">🎬 Criar vídeo com IA</a></header>').replace('</head>', '<style>.video-studio-link{display:inline-flex;align-items:center;margin:8px 12px;padding:9px 14px;border:1px solid #58d8ff;border-radius:12px;color:#dff8ff;text-decoration:none;font-weight:700;background:linear-gradient(120deg,#102344,#25133d)}.video-studio-link:focus-visible{outline:2px solid #fff;outline-offset:3px}</style></head>');
  if (cria) html = html.replace('</header>', '<a class="video-studio-link" href="/balito-leitor/music-studio/">&#9835; Criar m&#250;sica com IA</a></header>');
  if (!cria) html = html.replace('</head>', '<style>#start,#voicePicker,#dramaSetup,#productionPanel,#newReading,#retry{display:none!important}</style></head>').replace('<h2>Audiolivros e suas leituras</h2>', '<h2>Biblioteca de audiolivros</h2>');
  const tema = conta.tema === 'neon' ? 'meianoite' : (conta.tema || 'meianoite');
  html = html.replace(/<head([^>]*)>/i, h => h + '<script>document.documentElement.dataset.tema=' + JSON.stringify(tema) + '</script>').replace('</body>', '<script src="/continue-cards.js?v=2" defer></script><script src="/nav.js?v=14" defer></script><script src="/topbar.js?v=2" defer></script><script src="/jogar-junto.js?v=59" defer></script></body>');
  html = mol.withNavigation(html, {user: conta.user, role: conta.role, auto: !!conta.auto}, conta.grants, url.pathname);
  return new Response(rewrite(html, 'text/html'), {headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Balitu-Pagina': 'modelo'}});
}

// BalituFlix: modelo (página do servidor de filmes com as trocas do PC, lib/balituflix-pagina.mjs) + barra + abertura.
// O endereço do PC na rede de casa (para mandar para a TV) não vai no modelo público: vem dos dados da conta.
async function paginaFlix(s, url) {
  const conta = contaDaPagina(s); if (!conta || !conta.grants.includes('balituflix')) return null;
  const [mol, r] = await Promise.all([molduraFn(), comumFetch('/modelos-nuvem/balituflix.html')]);
  if (!mol?.withNavigation || !mol.comAbertura || !r) return null;
  let html = await r.text();
  if (!html.includes('</body>') || !html.includes('window.BALITU_LOCAL_URL=""')) return null;
  if (!html.includes('id="telegram-flix-link"')) {
    html = html.replace('</body>', '<a id="telegram-flix-link" href="telegram/" style="position:fixed;right:18px;bottom:18px;z-index:9999;background:#187eae;color:white;padding:12px 18px;border-radius:24px;font:600 15px system-ui;text-decoration:none">Telegram · Filmes</a></body>');
  }
  const local = conta.flixLocal ?? ((/window\.BALITU_LOCAL_URL="([^"]*)"/.exec(s.entries?.['/balituflix/']?.x || '') || [])[1] || '');
  html = html.replace('window.BALITU_LOCAL_URL=""', () => 'window.BALITU_LOCAL_URL=' + JSON.stringify(String(local)));
  html = mol.comAbertura(mol.withNavigation(html, {user: conta.user, role: conta.role, auto: !!conta.auto}, conta.grants, url.pathname));
  return new Response(rewrite(html, 'text/html'), {headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Balitu-Pagina': 'modelo'}});
}

// Páginas comuns (public/*.html): modelo com as trocas do PC (lib/pagina-publica.mjs) + barra. Só as que o PC liberou para
// esta conta (lista "paginas" dos dados da conta; sem ela, as páginas que estão na cópia), igual às permissões de hoje.
// Fotos e Pessoas entraram depois que a sessão "Cada conta vê só as suas fotos" terminou as permissões (2026-12-14).
const PAGINAS_ESPERANDO = new Set();
async function paginaComum(s, path, url) {
  if (!/^\/[a-z0-9-]+\.html$/.test(path) || PAGINAS_ESPERANDO.has(path)) return null;
  const modelo = '/modelos-nuvem/paginas' + path;
  if (!(await comum())[modelo]) return null;
  const conta = contaDaPagina(s); if (!conta) return null;
  const liberadas = Array.isArray(conta.paginas) ? conta.paginas : Object.keys(s.entries || {}).filter(k => /html/.test(s.entries[k]?.t || '')).map(k => k.split('?')[0]);
  if (path === '/status-usuarios.html' && conta.role !== 'master') return json({error: 'Somente o usuário master pode ver estes status.'}, 403);
  if (!['/balitu-books.html', '/meu-status.html', '/status-usuarios.html', '/musicas.html', '/rabiscalitu.html'].includes(path) &&
      !(['/balitu-minhocas.html', '/worms-pc.html'].includes(path) && conta.grants.includes('games')) &&
      !liberadas.includes(path)) return null;
  const [mol, r] = await Promise.all([molduraFn(), comumFetch(modelo)]);
  if (!mol?.withNavigation || !r) return null;
  const html = mol.withNavigation(await r.text(), {user: conta.user, role: conta.role, auto: !!conta.auto}, conta.grants, path);
  return new Response(rewrite(html, 'text/html'), {headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Balitu-Pagina': 'modelo'}});
}

// ---------- PC Control Nuvem (CMD remoto e recuperação de emergência via Firestore) ----------
const PC_CLOUD_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>PC Control Nuvem · Balitu Database</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#0d101b;color:#eef1f8;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:#14192b;border-bottom:1px solid #ffffff16;position:sticky;top:0;z-index:5}
header a{color:#9fc5ff;text-decoration:none;font-weight:700}header b{font-size:17px}
main{max-width:860px;margin:auto;padding:16px 16px 64px;display:grid;gap:14px}
.card{background:#161c30;border:1px solid #ffffff16;border-radius:16px;padding:16px}
.card h2{margin:0 0 10px;font-size:16px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.pill{font-size:12px;font-weight:700;padding:4px 10px;border-radius:99px;background:#ffffff14;color:#b8c4e0}
.pill.ok{background:#143d2b;color:#6ef0a8}.pill.warn{background:#472d12;color:#ffc46b}
.meta{font-size:13px;color:#a5b0cc;display:grid;gap:4px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}
button.act{border:1px solid #ffffff1c;border-radius:12px;padding:11px 12px;background:#1e2642;color:#fff;font:600 13.5px inherit;cursor:pointer;text-align:left}
button.act:hover{background:#273156}button.act.danger{border-color:#ff6b6b55;background:#3a1922;color:#ffb4b4}
button.act:disabled{opacity:.5;cursor:default}
.row{display:flex;gap:8px;flex-wrap:wrap}
select,input{border:1px solid #ffffff22;border-radius:10px;background:#0d1120;color:#fff;padding:10px 12px;font:14px Consolas,ui-monospace,monospace}
input{flex:1;min-width:180px}
button.go{border:0;border-radius:10px;padding:10px 18px;background:#3b82f6;color:#fff;font:700 14px inherit;cursor:pointer}
button.go:disabled{opacity:.5}
a.tela{display:block;text-align:center;border-radius:14px;padding:15px;background:#3b82f6;color:#fff;font-weight:700;font-size:16px;text-decoration:none}
a.tela small{display:block;font-weight:400;font-size:12.5px;opacity:.85;margin-top:2px}
.uso{display:grid;gap:10px}.uso .t{display:flex;justify-content:space-between;gap:10px;font-weight:600}.uso small{display:block;color:#a5b0cc;font-size:12.5px;overflow-wrap:anywhere}
.uso .b{height:6px;border-radius:99px;background:#ffffff14;overflow:hidden;margin:5px 0 4px}.uso .b i{display:block;height:100%;background:#6ef0a8}
.hist{display:grid;gap:10px}
.item{background:#0d1120;border:1px solid #ffffff14;border-radius:12px;padding:12px}
.item-h{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;color:#98a5c4;margin-bottom:6px;flex-wrap:wrap}
.item-h b{color:#fff;font-family:Consolas,ui-monospace,monospace}
pre{margin:0;white-space:pre-wrap;word-break:break-word;font:12.5px/1.4 Consolas,ui-monospace,monospace;color:#d6e4ff;max-height:300px;overflow:auto}
.err{color:#ff9b9b}.okc{color:#6ef0a8}
</style></head><body>
<header><a href="/">← Início</a><b>🖥 PC Control · Nuvem</b><a href="/status.html">Status</a></header>
<main>
  <a class="tela" href="/pc/tela/">🖱 Controlar a tela e o mouse<small>Veja a tela do PC e use o mouse e o teclado daqui. Pede a senha do PC Control.</small></a>
  <section class="card">
    <h2>Placa de vídeo <span id="gBadge" class="pill">Consultando…</span></h2>
    <div id="placa" class="uso"></div>
    <div id="gMeta" class="meta" style="margin-top:10px"></div>
  </section>
  <section class="card">
    <h2>Estado do computador <span id="badge" class="pill">Consultando…</span></h2>
    <div id="health" class="meta">Lendo último sinal do agente no Firebase…</div>
    <p id="running" style="margin:10px 0 0;font-size:13.5px;color:#ffd26b" hidden></p>
  </section>
  <section class="card">
    <h2>Recuperação rápida (1 toque)</h2>
    <div class="grid">
      <button class="act" data-preset="restart-server">🔄 Reiniciar Servidor (8793)</button>
      <button class="act" data-preset="fix-funnel">🌐 Reativar Tailscale Funnel</button>
      <button class="act" data-preset="gpu-status">📊 Ver GPU e Processos</button>
      <button class="act" data-preset="restart-pccontrol">🖥 Reiniciar PC Control</button>
      <button class="act danger" data-preset="reboot-pc">⚡ Reiniciar Windows</button>
    </div>
  </section>
  <section class="card">
    <h2>Executar comando remoto (CMD / PowerShell)</h2>
    <form id="cmdForm" class="row">
      <select id="shell"><option value="cmd">CMD</option><option value="powershell">PowerShell</option></select>
      <input id="cmdInput" placeholder="Ex: ipconfig /all  ou  tailscale status" autocomplete="off">
      <button id="sendBtn" class="go" type="submit">Executar</button>
    </form>
    <p id="msg" style="margin:8px 0 0;font-size:13px;color:#9fc5ff"></p>
  </section>
  <section class="card">
    <h2>Saída dos últimos comandos</h2>
    <div id="hist" class="hist"><div class="meta">Nenhum comando executado ainda.</div></div>
  </section>
</main>
<script>
const $=id=>document.getElementById(id);
let busy=false;
const ago=ms=>{if(!ms)return 'nunca';const s=Math.max(0,Math.round((Date.now()-ms)/1000));return s<60?s+'s atrás':s<3600?Math.round(s/60)+' min atrás':Math.round(s/3600)+'h atrás';};
// Placa de vídeo: ao vivo quando o PC responde; senão, o último sinal que o PC mandou para a nuvem.
let placaViva=0;
const tempo=ms=>{const m=Math.max(0,Math.round((Date.now()-ms)/60000));return m<1?'começou agora':m<60?'há '+m+' min':'há '+Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'');};
function mostraPlaca(p,vivo){
  const bd=$('gBadge'),cx=$('placa'),velho=!vivo&&(!p||Date.now()-p.at>300000);cx.replaceChildren();
  if(!p||!p.ok||velho){bd.textContent='Sem sinal';bd.className='pill warn';$('gMeta').textContent=p&&p.erro&&!velho?p.erro:'O PC não está mandando informações agora.';return;}
  const u=p.usando||[];bd.textContent=u.length||p.uso>=15?'Em uso · '+p.uso+'%':'Livre';bd.className='pill '+(u.length||p.uso>=15?'warn':'ok');
  for(const x of u){
    const d=document.createElement('div'),t=document.createElement('div'),n=document.createElement('span'),v=document.createElement('span'),b=document.createElement('div'),i=document.createElement('i'),s=document.createElement('small');
    t.className='t';n.textContent=x.nome;v.textContent=x.uso+'%';t.append(n,v);b.className='b';i.style.width=Math.min(100,x.uso)+'%';b.append(i);
    s.textContent=[x.detalhe,x.desde?tempo(x.desde):'',x.por?'aberto por '+x.por:''].filter(Boolean).join(' · ');d.append(t,b,s);cx.append(d);
  }
  if(!u.length){const d=document.createElement('div');d.textContent=p.uso>=15?'Está trabalhando, mas não consegui ver qual programa é.':'Nenhum programa usando a placa agora.';cx.append(d);}
  $('gMeta').textContent=p.nome+' · '+p.temperatura+' °C · '+p.watts+' W · memória '+(p.memoria[0]/1024).toFixed(1).replace('.',',')+' de '+Math.round(p.memoria[1]/1024)+' GB'+(vivo?'':' · visto '+ago(p.at));
}
async function placa(){
  try{const r=await fetch('/pc/tela/placa',{cache:'no-store'});if(!r.ok)throw 0;mostraPlaca(await r.json(),true);placaViva=Date.now();}catch(e){}
}
async function load(){
  try{
    const r=await fetch('/pc/cloud-api/state',{cache:'no-store'});
    if(!r.ok){$('badge').textContent='Sem permissão';return;}
    const d=await r.json();
    const fresh=d.onlineAt&&(Date.now()-d.onlineAt)<180000;
    $('badge').textContent=fresh?'Agente online ('+ago(d.onlineAt)+')':'Último sinal '+ago(d.onlineAt);
    $('badge').className='pill '+(fresh?'ok':'warn');
    const h=d.health||{};
    $('health').innerHTML=
      '<div><b>PC:</b> '+(h.hostname||'Jucabalitu-PC')+' · <b>Servidor 8793:</b> '+(h.server8793Up?'<span class="okc">NO AR</span>':'<span class="err">FORA</span>')+' · <b>Tailscale:</b> '+(h.tailscaleIp||'—')+'</div>'+
      '<div><b>GPU:</b> '+(h.gpu||'—')+'</div>'+
      '<div><b>RAM livre:</b> '+(h.ramFreeGb??'—')+' / '+(h.ramTotalGb??'—')+' GB · <b>Ligado há:</b> '+(h.uptimeMin??'—')+' min</div>';
    if(Date.now()-placaViva>20000)mostraPlaca(h.placa,false);
    if(d.running){$('running').hidden=false;$('running').textContent='⏳ Executando agora: '+d.running.label;}
    else $('running').hidden=true;
    const hist=d.history||[];
    $('hist').replaceChildren();
    if(!hist.length){$('hist').innerHTML='<div class="meta">Nenhum comando executado ainda.</div>';return;}
    for(const it of hist){
      const box=document.createElement('div');box.className='item';
      const top=document.createElement('div');top.className='item-h';
      const b=document.createElement('b');b.textContent=it.label;
      const st=document.createElement('span');st.className=it.exitCode===0?'okc':'err';
      st.textContent='código '+it.exitCode+' · '+((it.durationMs||0)/1000).toFixed(1)+'s · '+new Date(it.at).toLocaleTimeString('pt-BR');
      top.append(b,st);
      const pre=document.createElement('pre');pre.textContent=it.output||'(sem saída)';
      box.append(top,pre);$('hist').append(box);
    }
  }catch(e){$('badge').textContent='Erro ao consultar';}
}
async function send(payload){
  if(busy)return;busy=true;$('sendBtn').disabled=true;
  document.querySelectorAll('button.act').forEach(b=>b.disabled=true);
  $('msg').textContent='Enviando comando para o PC pela nuvem (executa em até ~30 segundos)…';
  try{
    const r=await fetch('/pc/cloud-api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const j=await r.json();
    if(!r.ok)throw new Error(j.error||'Falha ao enviar');
    $('msg').textContent='Comando na fila! Aguardando resposta do PC…';
    [5000,15000,30000,45000,60000].forEach(t=>setTimeout(load,t));
  }catch(e){$('msg').textContent='Erro: '+e.message;}
  finally{busy=false;$('sendBtn').disabled=false;document.querySelectorAll('button.act').forEach(b=>b.disabled=false);}
}
document.querySelectorAll('button.act').forEach(b=>b.addEventListener('click',()=>{
  const p=b.dataset.preset;
  if(p==='reboot-pc'&&!confirm('Tem certeza que quer REINICIAR o Windows do Jucabalitu-PC agora?'))return;
  send({preset:p});
}));
$('cmdForm').addEventListener('submit',e=>{
  e.preventDefault();const c=$('cmdInput').value.trim();if(!c)return;
  $('cmdInput').value='';send({shell:$('shell').value,command:c});
});
load();setInterval(()=>{if(!document.hidden)load();},15000);
placa();setInterval(()=>{if(!document.hidden)placa();},5000);
</script><script src="/offline.js"></script></body></html>`;

// ---------- Tela, mouse e teclado do PC ao vivo ----------
// A página e as imagens vêm do programa Balitu PC Control do computador, que ainda pede a senha dele.
// O PC só aceita com o login do Firebase desta conta (nunca com link temporário).
const PC_TELA = /^\/pc\/tela\/(?:(?:placa|placa\.js|manifest\.webmanifest|icone-(?:192|512)\.png)|api\/(?:estado|entrar|sair|tela|audio|comando|trocar-senha))?$/;
let telaCaiu = false;
async function pcTela(s, path, url, request) {
  if (path === '/pc/tela') return Response.redirect('/pc/tela/', 302);
  if (!PC_TELA.test(path)) return json({error: 'Não encontrado.'}, 404);
  const pagina = path === '/pc/tela/', dentro = '/pc/' + path.slice('/pc/tela/'.length);
  const pc = await getPcSession(s), tok = pc && await fbToken().catch(() => null);
  let r = null;
  if (tok) {
    const headers = {'X-Balitu-Cloud-Auth': tok}, init = {method: request.method, headers, signal: dentro === '/pc/api/audio' ? request.signal : AbortSignal.timeout(dentro === '/pc/api/tela' ? 20000 : 12000)};
    for (const k of ['Content-Type', 'X-Token']) { const v = request.headers.get(k); if (v) headers[k] = v; }
    // Endereço sempre igual para a imagem: assim o navegador não pede licença (CORS) ao PC a cada quadro.
    // (Sem "cache: no-store" no pedido: ele faria o navegador esquecer a licença.) Depois de uma queda, pede a imagem inteira de novo.
    if (dentro === '/pc/api/tela') { if (telaCaiu) url.searchParams.delete('h'); headers['X-Tela'] = url.search.slice(1); }
    if (request.method !== 'GET' && request.method !== 'HEAD') init.body = await request.clone().arrayBuffer();
    try { r = await fetch(pc.base + dentro, init); if (pcSession) pcSession.checkedAt = Date.now(); } catch {}
  }
  if (dentro === '/pc/api/tela' && (!r || r.status === 200 || r.status >= 500)) telaCaiu = r?.status !== 200;
  if (!r || (pagina && !r.ok)) {
    if (!pagina) return json({error: 'O computador não respondeu.'}, 503);
    return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PC Control</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c1125;color:#fff;font:16px/1.45 system-ui,sans-serif;text-align:center;padding:20px}.b{max-width:420px;background:#ffffff10;border:1px solid #ffffff22;border-radius:20px;padding:28px 22px}a{display:inline-block;margin:14px 5px 0;background:#3b82f6;color:#fff;text-decoration:none;padding:10px 20px;border-radius:999px;font-weight:700}a.v{background:#ffffff1c}</style><div class="b"><h2>O computador não respondeu</h2><p>Veja se ele está ligado e com internet. Se acabou de ligar, espere uns minutos.</p><a href="/pc/tela/">Tentar de novo</a><a class="v" href="/pc/">Voltar</a></div></html>', {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8'}});
  }
  const h = new Headers({'Cache-Control': 'no-store'});
  for (const k of ['Content-Type', 'X-Frame', 'X-Desktop', 'X-Screen', 'X-Cursor']) { const v = r.headers.get(k); if (v) h.set(k, v); }
  return new Response(r.status === 204 ? null : r.body, {status: r.status, headers: h});
}

async function pcControlCloud(s, path, request, url) {
  if (path !== '/pc' && !path.startsWith('/pc/')) return null;
  if (!s.fb?.user) return null;
  const email = String(s.fb?.email || s.email || '').trim().toLowerCase();
  if (email !== PC_CONTROL_EMAIL) {
    if (request.method === 'GET' && (path === '/pc' || path === '/pc/')) {
      return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acesso restrito</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c1125;color:#fff;font:16px system-ui,sans-serif;text-align:center;padding:20px}.b{max-width:420px;background:#ffffff10;border:1px solid #ffffff22;border-radius:20px;padding:28px 22px}a{display:inline-block;margin-top:14px;background:#3b82f6;color:#fff;text-decoration:none;padding:10px 20px;border-radius:999px;font-weight:700}</style><div class="b"><h2>PC Control restrito</h2><p>Acesso permitido apenas para <b>${PC_CONTROL_EMAIL}</b>.</p><a href="/">Voltar ao início</a></div></html>`, {status: 403, headers: {'Content-Type': 'text/html; charset=utf-8'}});
    }
    return json({error: `Acesso ao PC Control permitido apenas para ${PC_CONTROL_EMAIL}.`}, 403);
  }
  if (request.method === 'GET' && (path === '/pc' || path === '/pc/')) {
    return new Response(PC_CLOUD_HTML, {status: 200, headers: {'Content-Type': 'text/html; charset=utf-8'}});
  }
  if (path === '/pc/tela' || path.startsWith('/pc/tela/')) return pcTela(s, path, url, request);
  const baseDoc = progCol(s);
  if (request.method === 'GET' && path === '/pc/cloud-api/state') {
    try {
      const st = docJson(await fsCall('GET', baseDoc + '/pc-state')) || {onlineAt: 0, history: []};
      return json(st);
    } catch (e) { return json({error: 'Não foi possível ler o estado do PC na nuvem.'}, 503); }
  }
  if (request.method === 'POST' && path === '/pc/cloud-api/run') {
    try {
      const body = await request.clone().json().catch(() => ({}));
      const preset = typeof body.preset === 'string' ? body.preset.trim() : '';
      const command = typeof body.command === 'string' ? body.command.trim().slice(0, 4000) : '';
      const shell = body.shell === 'powershell' ? 'powershell' : 'cmd';
      if (!preset && !command) return json({error: 'Informe um comando ou atalho.'}, 400);
      const id = crypto.randomUUID();
      await fsPut(baseDoc + '/pc-cmd', {id, byEmail: email, preset: preset || null, shell, command: command || null, at: Date.now()});
      return json({ok: true, id});
    } catch (e) { return json({error: 'Falha ao enviar comando para a nuvem.'}, 503); }
  }
  return offline();
}

// ---------- Status ao vivo (bonequinhos e progresso na nuvem via Firestore) ----------
let liveStatus = null, liveStatusAt = 0;
async function statusLive(s, path, url, request) {
  if (path !== '/api/status' || request.method !== 'GET') return null;
  if (!s.fb?.user) return null;
  if (s.fb.role !== 'master') return json({error: 'Somente o administrador pode abrir o status.'}, 403);
  try {
    if (!liveStatus || Date.now() - liveStatusAt > 60000) { // o PC atualiza a cada ~10 min; ler menos poupa o limite diário do Firebase
      const doc = docJson(await fsCall('GET', '/audiolivros/_status'));
      if (doc) { liveStatus = doc; liveStatusAt = Date.now(); }
    }
    if (!liveStatus) return null;
    if (url.searchParams.get('graficos') === '1') return json(liveStatus.graficos || {tarefas: []});
    return liveStatus.status ? json({...liveStatus.status, nuvem: true, statusNuvemAt: liveStatus.updatedAt}) : null;
  } catch { return null; }
}

// ---------- Painel de gestão (usuários e permissões) ao vivo ----------
const AREAS = ['photos', 'files', 'streaming', 'balituflix', 'games'];
function applyChange(L, c) {
  const user = String(c.user || '').trim(), find = u => L.users.find(x => x.user === u);
  const setGoogle = (u, v) => { if (typeof v !== 'string') return; const e = v.trim().toLowerCase(); for (const x of L.users) x.google = x.user === u ? (e ? [e] : []) : (x.google || []).filter(g => g !== e); };
  const cota = t => { if (t?.limited && c.quotaGb != null) { t.quotaGb = Number(c.quotaGb); t.limit = Math.round(t.quotaGb * 1073741824); } };
  if (c.type === 'save') { const t = find(user); if (t) { t.permissions = c.permissions; if (typeof c.google === 'string') setGoogle(user, c.google); cota(t); } }
  else if (c.type === 'create') { L.users.push({user, permissions: c.permissions, fixed: false, google: c.google ? [c.google.trim().toLowerCase()] : [], created: c.at, limited: true, quotaGb: Number(c.quotaGb ?? L.quotaPadraoGb ?? 1), used: 0}); }
  else if (c.type === 'delete') L.users = L.users.filter(x => x.user !== user);
  else if (c.type === 'approve') { const p = L.pending.find(x => x.user === user); if (p) { L.pending = L.pending.filter(x => x.user !== user); L.users.push({user: c.newUser || user, permissions: c.permissions, fixed: false, google: p.email ? [p.email] : [], created: c.at}); } }
  else if (c.type === 'reject') L.pending = L.pending.filter(x => x.user !== user);
  else if (c.type === 'dismiss-reset') L.resets = (L.resets || []).filter(x => x.user !== user);
  else if (c.type === 'master-email-remove') L.masterEmails = (L.masterEmails || []).filter(e => e !== String(c.email || '').toLowerCase());
}
const adminDocsMemo = new Map(), adminDocsPending = new Map();
async function adminListing(s) {
  const owner = String(s?.fb?.user || ''), now = Date.now(), memo = adminDocsMemo.get(owner); let docs;
  if (memo && now - memo.at < 5 * 60 * 1000) docs = memo.docs;
  else {
    try {
      let pending = adminDocsPending.get(owner);
      if (!pending) {
        pending = fsList('usuarios').then(rows => {adminDocsMemo.set(owner, {docs:rows, at:Date.now()}); return rows}).finally(() => adminDocsPending.delete(owner));
        adminDocsPending.set(owner, pending);
      }
      docs = await pending;
    } catch (error) {
      if (memo && now - memo.at < 30 * 60 * 1000) docs = memo.docs;
      else throw error;
    }
  }
  const painelDoc = docs.find(d => d.id === '_painel'), painel = painelDoc?.data || {areas: AREAS, master: 'jucabalitu', masterEmails: [], resets: []};
  const L = {areas: painel.areas || AREAS, master: painel.master, masterEmails: painel.masterEmails || [], resets: painel.resets || [], nuvem: true,
    quotaPadraoGb: painel.quotaPadraoGb || 1,
    // Espaço no Drive de cada conta: o PC publica o limite e o uso (limited, quotaGb, limit, used).
    users: docs.filter(d => d.data && !d.data.pending && !d.id.startsWith('_') && d.data.user !== painel.master).map(d => ({user: d.data.user, permissions: d.data.permissions || [], fixed: !!d.data.fixed, google: d.data.emails || [], created: d.data.created || null, limited: !!d.data.limited, quotaGb: d.data.quotaGb ?? null, limit: d.data.limit ?? null, used: d.data.used ?? null, usedPending: d.data.limited && d.data.used == null})),
    pending: docs.filter(d => d.data?.pending).map(d => { const {pending, ...item} = d.data; return item; })};
  // Mudanças feitas aqui que o PC ainda não aplicou.
  s.adminPending = (s.adminPending || []).filter(c => c.at > (painelDoc?.at || 0));
  for (const c of s.adminPending) applyChange(L, c);
  return L;
}
async function adminLive(s, path, request) {
  if (!path.startsWith('/api/master/users') && path !== '/api/master/permissions') return null;
  if (!s.fb?.user) return null;
  if (s.fb.role !== 'master') return json({error: 'Somente o administrador pode abrir o painel de gestão.'}, 403);
  try {
    if (request.method === 'GET') {
      const L = await adminListing(s);
      return json(path === '/api/master/permissions' ? {users: L.users.map(u => ({user: u.user, permissions: u.permissions}))} : L);
    }
    if (request.method !== 'POST') return json({error: 'Método não permitido.'}, 405);
    const data = await request.clone().json().catch(() => ({}));
    const action = path === '/api/master/permissions' ? 'save' : path.split('/').pop();
    if (typeof data.password === 'string' && data.password) return json({error: 'Trocar ou criar senha precisa do PC ligado. As outras mudanças funcionam na nuvem.'}, 400);
    const user = String(data.user || '').trim(), permissions = (Array.isArray(data.permissions) ? data.permissions : []).filter(a => AREAS.includes(a));
    if (!['save', 'create', 'delete', 'approve', 'reject', 'dismiss-reset', 'master-email-remove'].includes(action)) return json({error: 'Ação desconhecida.'}, 404);
    if (action === 'create') {
      if (!/^[A-Za-z0-9._-]{3,30}$/.test(user)) return json({error: 'Usuário de 3 a 30 letras ou números, sem espaços.'}, 400);
      if (!data.google) return json({error: 'Informe o e-mail Google da pessoa.'}, 400);
    }
    if (typeof data.google === 'string' && data.google.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.google.trim())) return json({error: 'E-mail Google inválido.'}, 400);
    const change = {type: action, user, permissions, at: Date.now()};
    if (typeof data.google === 'string') change.google = data.google;
    if (data.newUser) change.newUser = String(data.newUser).trim();
    if (data.email) change.email = String(data.email);
    if (data.quotaGb !== undefined && data.quotaGb !== '' && data.quotaGb !== null) {
      const gb = Number(String(data.quotaGb).replace(',', '.'));
      if (!Number.isFinite(gb) || gb < 0.01 || gb > 10240) return json({error: 'Espaço no Drive: informe de 0,01 a 10240 GB.'}, 400);
      change.quotaGb = Math.round(gb * 100) / 100;
    }
    await fsCall('POST', '/alteracoes', {fields: {json: {stringValue: JSON.stringify(change)}}});
    s.adminPending = [...(s.adminPending || []), change]; saveState();
    const L = await adminListing(s);
    return json(path === '/api/master/permissions' ? {ok: true, user, permissions, passwordChanged: false} : L);
  } catch (e) {
    const motivo = String(e?.message || ''), m = /^Firestore (\d{3})$/.exec(motivo);
    const error = motivo === 'sem sessão' || m?.[1] === '401' ? 'Sua sessão com a nuvem expirou. Saia e entre novamente.'
      : m?.[1] === '403' ? 'A nuvem recusou o acesso à lista de usuários (403).'
      : m ? `A nuvem respondeu com erro ${m[1]}. Tente novamente.`
      : 'Não consegui carregar a lista de usuários na nuvem. Tente novamente.';
    return json({error}, 503);
  }
}

// Capas (BalituFlix e audiolivros): o endereço traz versão e largura (?v=...&w=...), que mudam
// com o tempo. Se a combinação exata não está na cópia, serve a mesma capa em outra versão.
// ---------- Jogos ao vivo: catálogo, capas e ROMs vêm do Google Drive ----------
// Music catalog cache refresh: 2026-12-27
let nuvemCfg = null, nuvemCfgAt = 0, gamesCat = null, gamesCatId = '', gamesCatAt = 0;
async function nuvemConfig() {
  if (nuvemCfg && Date.now() - nuvemCfgAt < 300000) return nuvemCfg;
  try { nuvemCfg = docJson(await fsCall('GET', '/audiolivros/_nuvem')) || {}; nuvemCfgAt = Date.now(); } catch { nuvemCfg = nuvemCfg || {}; nuvemCfgAt = Date.now(); }
  return nuvemCfg;
}

// ---------- Ponte ao vivo com o PC (quando o computador estiver ligado) ----------
const DEFAULT_PC_BASE = 'https://jucabalitu-pc.tailc64345.ts.net';
let pcSession = null, pcDownUntil = 0, pcSessionPending = null, pcLentoAte = 0, navMotivo = '';
async function resolvePcBase(s) {
  let cfg = nuvemCfg;
  if (!cfg) { try { cfg = await nuvemConfig(); } catch { cfg = {}; } }
  const candidatos = [cfg?.pcBase];
  try { candidatos.push(JSON.parse(s?.entries?.['/__fotos_pc__']?.x || 'null')?.base); } catch {}
  try { candidatos.push(JSON.parse(s?.entries?.['/__flix_pc__']?.x || 'null')?.base); } catch {}
  candidatos.push(DEFAULT_PC_BASE);
  for (const c of candidatos) {
    const u = String(c || '').trim().replace(/\/+$/, '');
    if (/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(u)) return u;
  }
  return DEFAULT_PC_BASE;
}
async function cloudAuthToken(s) {
  let tok = '';
  try { tok = await fbToken(); } catch {}
  if (!tok && s?.token && Date.now() < Number(s.tokenExp || 0)) tok = s.token;
  return tok || '';
}
async function getPcSession(s, forcar) {
  if (!forcar && Date.now() < pcDownUntil) return null;
  const base = await resolvePcBase(s);
  if (pcSession && pcSession.base === base && pcSession.exp > Date.now() + 300000) {
    if (Date.now() - pcSession.checkedAt < 25000) return pcSession;
    try {
      const p = await fetch(base + '/nuvem/ping', {signal: AbortSignal.timeout(3000), cache: 'no-store'});
      if (p.ok) { pcSession.checkedAt = Date.now(); return pcSession; }
    } catch { pcDownUntil = Date.now() + 15000; return null; }
  }
  if (pcSessionPending) return pcSessionPending;
  pcSessionPending = (async () => {
    const tok = await cloudAuthToken(s);
    if (!tok) return null;
    try {
      const r = await fetch(base + '/nuvem/ticket', {headers: {'X-Balitu-Cloud-Auth': tok}, signal: AbortSignal.timeout(4500), cache: 'no-store'});
      if (!r.ok) { if (r.status >= 500) pcDownUntil = Date.now() + 15000; return null; }
      const j = await r.json().catch(() => null);
      if (!j?.ticket) return null;
      pcSession = {base, ticket: j.ticket, exp: Number(j.exp) || (Date.now() + 3600000), checkedAt: Date.now()};
      return pcSession;
    } catch { pcDownUntil = Date.now() + 15000; return null; }
  })().finally(() => { pcSessionPending = null; });
  return pcSessionPending;
}
async function pcFetch(s, pathAndSearch, request, timeoutMs = 25000, forcar = false) {
  const pc = await getPcSession(s, forcar), tok = await cloudAuthToken(s);
  if (!pc || !tok) return null;
  // Versão deste motor: o PC anota no registro do Reader para saber se o celular já pegou o sw.js novo.
const headers = {'X-Balitu-Cloud-Auth': tok, 'X-Balitu-Sw': '20261222-master-devices-live'};
  for (const k of ['Content-Type', 'Range', 'X-Locadora-Token', 'Accept']) {
    const v = request?.headers?.get(k);
    if (v) headers[k] = v;
  }
  const method = request?.method || 'GET';
  const init = {method, headers, signal: AbortSignal.timeout(timeoutMs)};
  if (method !== 'GET' && method !== 'HEAD') {
    try { init.body = await request.clone().arrayBuffer(); } catch {}
  }
  try {
    const tempo = /\/balito-leitor\/api\/(?:video-studio\/jobs\/[a-f0-9-]{36}\/video|music-studio\/jobs\/[a-f0-9-]{36}\/audio)(?:\?|$)/.test(pathAndSearch) ? 60 * 60 * 1000 : timeoutMs;
    init.signal = AbortSignal.timeout(tempo);
    const r = await fetch(pc.base + pathAndSearch, init);
    pcSession.checkedAt = Date.now();
    const ct = r.headers.get('Content-Type') || '';
    if (/text\/html/i.test(ct) && r.ok) {
      const txt = await r.text();
      return new Response(rewrite(txt, ct), {status: r.status, headers: {'Content-Type': ct}});
    }
    const outHeaders = new Headers();
    for (const k of ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'Content-Disposition', 'Cache-Control', 'ETag']) {
      const v = r.headers.get(k);
      if (v) outHeaders.set(k, v);
    }
    return new Response(r.body, {status: r.status, headers: outHeaders});
  } catch (e) {
    // Só lento (tempo esgotado) não quer dizer PC desligado (2026-12-14): antes isso mandava a cópia velha por 15 s.
    if (e?.name !== 'TimeoutError' && e?.name !== 'AbortError') pcDownUntil = Date.now() + 15000;
    return null;
  }
}
async function pcMediaRedirect(s, pathAndSearch) {
  const pc = await getPcSession(s);
  if (!pc) return null;
  const sep = pathAndSearch.includes('?') ? '&' : '?';
  return Response.redirect(pc.base + pathAndSearch + sep + '__bpc=' + encodeURIComponent(pc.ticket), 302);
}
async function driveJson(id, versao = '') {
  const c = await caches.open('balitu-arquivos'), key = '/__drive_json__/' + id + (versao ? '?v=' + versao : '');
  const hit = await c.match(key);
  if (hit) return hit.json();
  const s = await loadState();
  let txt = '';
  if (s?.token && Date.now() < Number(s.tokenExp || 0)) {
    try {
      const r = await fetch(DRIVE + id + '?alt=media&supportsAllDrives=true', {headers: {Authorization: 'Bearer ' + s.token}, cache: 'no-store'});
      if (r.status === 401) { s.tokenExp = 0; saveState(); }
      else if (r.ok) txt = await r.text();
    } catch {}
  }
  if (!txt) {   // pelo porteiro: funciona com o PC desligado
    try { const r = await porteiroFetch(id, {cache: 'no-store'}); if (r && r.ok) txt = await r.text(); } catch {}
  }
  if (!txt) {
    const rPc = await pcFetch(s, '/nuvem/drive-proxy?id=' + encodeURIComponent(id) + '&type=application%2Fjson', null, 25000);
    if (rPc && rPc.ok) txt = await rPc.text();
  }
  if (!txt) throw new Error('offline');
  const parsed = JSON.parse(txt);
  c.put(key, new Response(txt, {headers: {'Content-Type': 'application/json'}})).catch(() => {});
  return parsed;
}
async function gamesCatalogoEstatico() {
  const cache = await caches.open('balitu-arquivos');
  const key = new URL('/__balitu_catalogo_jogos_estatico__', self.location.origin).href;
  const valido = list => Array.isArray(list) && list.length && list.every(g => g && typeof g.i === 'string' && typeof g.n === 'string' && typeof g.c === 'string' && typeof g.k === 'string' && typeof g.r === 'string');
  try {
    const r = await fetch('/nuvem-jogos.json?rev=' + Date.now(), {cache: 'no-store'});
    if (r.ok) {
      const list = await r.clone().json();
      if (valido(list)) { await cache.put(key, r.clone()).catch(() => {}); return list; }
    }
  } catch {}
  try { const guardado = await cache.match(key); if (guardado) { const list = await guardado.json(); if (valido(list)) return list; } } catch {}
  return null;
}
async function gamesLive() {
  const cfg = await nuvemConfig(), vJogos = cfg.jogos ? cfg.jogos + '@' + (cfg.jogosAt || '') : '';
  // O catálogo novo sobe por cima do mesmo arquivo do Drive (mesmo id): a versão é a hora do envio (jogosAt).
  // Sem ela o aparelho ficava com a lista antiga para sempre (2026-12-14: Atari e PlayStation não apareciam).
  if (vJogos && gamesCat && gamesCatId === vJogos) return gamesCat;
  if (vJogos) {
    try {
      const list = await driveJson(cfg.jogos, String(cfg.jogosAt || ''));
      if (Array.isArray(list) && list.length) {
        for (const g of list) g.s = (g.n + ' ' + g.c).toLocaleLowerCase('pt-BR');
        gamesCat = {list, byId: new Map(list.map(g => [g.i, g]))}; gamesCatId = vJogos; gamesCatAt = Date.now();
        return gamesCat;
      }
    } catch {}
  }
  if (gamesCat && Date.now() - gamesCatAt < 300000) return gamesCat;
  const list = await gamesCatalogoEstatico();
  if (list) {
    for (const g of list) g.s = (g.n + ' ' + g.c).toLocaleLowerCase('pt-BR');
    gamesCat = {list, byId: new Map(list.map(g => [g.i, g]))}; gamesCatId = 'static'; gamesCatAt = Date.now();
    return gamesCat;
  }
  return gamesCat;
}
// ---------- Balitu Books: catálogo/arquivos no Drive e marcadores por conta ----------
const DEFAULT_GIBIS_CATALOG = '1LeTB9K-_i6_gx3Nm7Qsvd9CgoQwpxsLl';
let gibisCatalog = null, gibisCatalogId = '';
async function gibisLive() {
  const cfg = await nuvemConfig();
  const catalogId = cfg.gibis || DEFAULT_GIBIS_CATALOG;
  const catalogAt = String(cfg.gibisAt || Math.floor(Date.now() / 300000) * 300000);
  const version = catalogId + '@' + catalogAt;
  if (gibisCatalog && gibisCatalogId === version) return gibisCatalog;
  const data = await driveJson(catalogId, catalogAt);
  const collections = (Array.isArray(data.collections) ? data.collections : []).filter(group => String(group?.name || '').trim().toLowerCase() !== 'sticker');
  if (Array.isArray(data.collections)) data.collections = collections;
  const allowed = new Map(), covers = new Map();
  for (const group of collections) for (const book of group.books || []) {
    if (book.type === 'images') { for (const id of book.pages || []) if (id) allowed.set(id, 'image/jpeg'); }
    else if (book.id) {
      allowed.set(book.id, book.type === 'pdf' ? 'application/pdf' : book.type === 'image' ? 'image/jpeg' : 'application/zip');
      if (book.posterId && ['pdf', 'archive'].includes(book.type)) allowed.set(book.posterId, 'image/webp');
      covers.set(book.id, book);
    }
  }
  gibisCatalog = {data, allowed, covers}; gibisCatalogId = version;
  return gibisCatalog;
}
// Uma conta Google válida pode ainda não ter sido vinculada ao nome interno do site.
// Balitu Books é liberado para todas as contas; usa o e-mail como identidade estável até
// contaNovaPronta() encontrar o nome interno, sem bloquear a leitura com 401.
const gibisUser = s => String(s?.fb?.user || s?.fb?.email || s?.email || '').trim().toLowerCase();
const gibisProgressCol = s => '/progresso/' + encodeURIComponent(gibisUser(s)) + '/livros';
let gibisProgress = new Map(), gibisProgressUser = '', gibisProgressAt = 0;
async function gibisProgressLive(s) {
  const user = gibisUser(s);
  if (!user) return new Map();
  if (gibisProgressUser === user && Date.now() - gibisProgressAt < 15000) return gibisProgress;
  gibisProgress = new Map((await fsList(gibisProgressCol(s).slice(1)).catch(() => []))
    .filter(d => d.id.startsWith('balitu-books~')).map(d => [d.id.slice('balitu-books~'.length), d.data || {}]));
  gibisProgressUser = user; gibisProgressAt = Date.now(); return gibisProgress;
}
async function gibisApi(s, path, url, request) {
  if (!path.startsWith('/api/gibis/')) return null;
  if (!s.fb?.refreshToken || !gibisUser(s) || !(await fbToken().catch(() => null)))
    return json({error: 'Sua sessão expirou. Entre novamente para abrir os gibis.'}, 401, {'X-Balitu-Nuvem': 'entrar'});
  await contaNovaPronta(s);
  const cat = await gibisLive().catch(() => null);
  if (!cat) return json({error: 'A biblioteca ainda está sendo publicada.'}, 503);
  if (path === '/api/gibis/list' && request.method === 'GET') {
    const progress = await gibisProgressLive(s);
    const collections = cat.data.collections.map(group => ({...group, books: (group.books || []).map(book => {
      const saved = progress.get(book.id) || {};
      return {...book, bookmark: Number(saved.page) > 0 ? saved : null, favorite: saved.favorite === true};
    })}));
    return json({collections, total: cat.data.total || 0});
  }
  if (path === '/api/gibis/capa' && ['GET', 'HEAD', 'PUT'].includes(request.method)) {
    const id = url.searchParams.get('id') || '', book = cat.covers.get(id);
    if (!book || !['pdf', 'archive'].includes(book.type)) return json({error: 'Volume não encontrado.'}, 404);
    const version = `${Math.trunc(Number(book.added) || 0)}-${Math.trunc(Number(book.size) || 0)}`;
    const token = await fbToken().catch(() => null);
    if (!token) return json({error: 'Sua sessão expirou. Entre novamente.'}, 401);
    const headers = {'X-Balitu-Cloud-Auth': token};
    if (request.method === 'PUT') headers['Content-Type'] = request.headers.get('Content-Type') || 'application/octet-stream';
    try {
      const response = await fetch(PORTEIRO + '/gibi-capas/' + encodeURIComponent(id) + '?v=' + encodeURIComponent(version), {
        method: request.method, headers, ...(request.method === 'PUT' ? {body: request.body} : {}), cache: 'no-store'
      });
      return new Response(response.body, {status: response.status, statusText: response.statusText, headers: response.headers});
    } catch { return offline(); }
  }
  if (path === '/api/gibis/progress' && request.method === 'GET') {
    const all = await gibisProgressLive(s), id = url.searchParams.get('id') || '', saved = all.get(id) || null;
    return json(id ? {bookmark: saved && Number(saved.page) > 0 ? saved : null, favorite: saved?.favorite === true} : {bookmarks: Object.fromEntries(all)});
  }
  if (path === '/api/gibis/progress' && request.method === 'POST') {
    const input = await request.clone().json().catch(() => ({})), id = String(input.id || ''), page = Number(input.page), totalPages = Number(input.totalPages);
    if (!cat.data.collections.some(group => (group.books || []).some(book => book.id === id)) || !Number.isInteger(page) || page < 1 || !Number.isInteger(totalPages) || totalPages < page || totalPages > 10000)
      return json({error: 'Marcador inválido.'}, 400);
    const all = await gibisProgressLive(s), previous = all.get(id) || {};
    const bookmark = {...previous, page, totalPages, title: '', updatedAt: Date.now()};
    all.set(id, bookmark); gibisProgressAt = Date.now();
    fsPut(gibisProgressCol(s) + '/' + encodeURIComponent('balitu-books~' + id), bookmark).catch(() => {});
    return json({ok: true, bookmark});
  }
  if (path === '/api/gibis/favorite' && request.method === 'POST') {
    const input = await request.clone().json().catch(() => ({})), id = String(input.id || ''), on = input.on === true;
    if (!cat.data.collections.some(group => (group.books || []).some(book => book.id === id))) return json({error: 'Gibi não encontrado.'}, 404);
    const all = await gibisProgressLive(s), previous = all.get(id) || {}, saved = {...previous, favorite: on};
    if (!Number(saved.page)) saved.favoriteUpdatedAt = Date.now();
    all.set(id, saved); gibisProgressAt = Date.now();
    try {
      await fsPut(gibisProgressCol(s) + '/' + encodeURIComponent('balitu-books~' + id), saved);
      return json({ok: true, on});
    } catch {
      all.set(id, previous); gibisProgressAt = Date.now();
      return json({error: 'Não foi possível salvar o favorito.'}, 500);
    }
  }
  if (path === '/api/gibis/file' && ['GET', 'HEAD'].includes(request.method)) {
    const id = url.searchParams.get('id') || '', type = cat.allowed.get(id);
    if (!type) return json({error: 'Arquivo não encontrado.'}, 404);
    return (await driveFile(id, request, type, type === 'application/zip')) || offline();
  }
  return null;
}
// Progresso dos jogos: Google Drive, sempre na conta. A Cache Storage abaixo só é lida uma vez
// para migrar pontos antigos que ficaram neste aparelho; os novos salvamentos nunca vão para lá.
async function salvoNoDrive(method, key, resto = '', body) {
  const tok = await fbToken();
  if (!tok) throw new Error('sem sessão');
  let r;
  for (let vez = 0; vez < 3; vez++) {
    if (vez) await new Promise(ok => setTimeout(ok, 700 * vez));
    r = await fetch(PORTEIRO + '/salvos/' + key + resto, {method, headers: {'X-Balitu-Cloud-Auth': tok, ...(body ? {'Content-Type': 'application/octet-stream'} : {})}, body, cache: 'no-store'}).catch(() => null);
    if (r && r.status < 500) break;
  }
  if (!r || (!r.ok && r.status !== 404)) throw new Error('Drive ' + (r?.status || 'sem conexão'));
  return r;
}
async function saveKey(id, antes) {
  let p = '';
  try { const b = atob(id.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((id.length + 3) % 4)); p = new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))); } catch { p = id; }
  return hex(p.toLowerCase() + (antes ? '|antes' : ''));
}
async function gameSave(s, path, url, request) {
  const id = url.searchParams.get('id') || '';
  const antes = url.searchParams.get('antes') === '1', dono = s.fb?.user || '', key = await saveKey(id, antes);
  if (!id) return json({error: 'Jogo inválido.'}, 400);
  if (!dono) return json({error: 'Entre na sua conta para salvar o jogo.'}, 401);
  const ERRO = {erro: true};
  const meta = async () => { if (!dono) return null; try { const j = await (await salvoNoDrive('GET', key, '/info')).json(); return j.exists ? j : null; } catch { return ERRO; } };
  // Migração única de um ponto antigo deste aparelho. Nunca serve esse estado direto ao jogo:
  // primeiro precisa confirmar a cópia na conta, para que todos os dispositivos leiam a mesma.
  const migrarCacheAntigo = async () => {
    const c = await caches.open('balitu-jogos-saves'), local = '/__save__/' + key, h = await c.match(local);
    if (!h || h.headers.get('X-User') !== dono) return null;
    const m = await meta();
    if (m === ERRO) throw new Error('Não consegui ler a sua conta agora.');
    const localAt = Number(h.headers.get('X-At')) || 0;
    if (localAt > (m?.updatedAt || 0)) {
      const bytes = new Uint8Array(await h.arrayBuffer());
      if (!bytes.length) throw new Error('O ponto antigo está vazio.');
      await subir(bytes, localAt);
    }
    await c.delete(local);
    const atual = await meta();
    if (atual === ERRO) throw new Error('Não consegui confirmar o salvamento na sua conta.');
    return atual;
  };
  // "at" só no envio atrasado (o que ficou no aparelho): o Drive recusa se já tiver um mais novo. Devolve a hora em que ficou salvo.
  const subir = async (data, at) => {
    const cat = gamesCat || await gamesLive().catch(() => null), g = cat?.byId.get(id), q = new URLSearchParams({id, nome: g?.n || '', console: g?.c || ''});
    if (antes) q.set('antes', '1'); if (at) q.set('at', String(at));
    const r = await salvoNoDrive('PUT', key, '?' + q, data);
    if (!r.ok) throw new Error('Drive ' + r.status);
    return Number((await r.json()).updatedAt) || Date.now();
  };
  if (path === '/api/games/state-info') {
    let m;
    try { m = await migrarCacheAntigo(); if (m === null) m = await meta(); } catch (e) { return json({error: e.message || 'Não consegui sincronizar o jogo com a conta.'}, 503); }
    if (m === ERRO) return json({error: 'Não consegui ler a sua conta agora.'}, 503);
    return json(m ? {exists: true, updatedAt: m.updatedAt} : {exists: false});
  }
  if (request.method === 'POST') {
    const data = new Uint8Array(await request.arrayBuffer());
    if (!data.length) return json({error: 'Vazio'}, 400);
    try {
      await migrarCacheAntigo();
      const salvo = await subir(data);
      const c = await caches.open('balitu-jogos-saves'); await c.delete('/__save__/' + key);
      return json({ok: true, updatedAt: salvo});
    } catch (e) { return json({error: e.message || 'Não consegui salvar na sua conta.'}, 503); }
  }
  // O estado é servido exclusivamente da conta.
  let m;
  try { m = await migrarCacheAntigo(); if (m === null) m = await meta(); } catch (e) { return json({error: e.message || 'Não consegui sincronizar o jogo com a conta.'}, 503); }
  if (m === ERRO) return json({error: 'Não consegui ler a sua conta agora.'}, 503);
  if (!m) return json({error: 'Sem jogo salvo'}, 404);
  let r; try { r = await salvoNoDrive('GET', key); } catch { return json({error: 'Não consegui ler a sua conta agora.'}, 503); }
  if (!r.ok) return json({error: 'Sem jogo salvo'}, 404);
  const out = new Uint8Array(await r.arrayBuffer()), at = Number(r.headers.get('X-At')) || m.updatedAt;
  if (!out.length) return json({error: 'Não consegui ler a sua conta agora.'}, 503);
  return new Response(out, {headers: {'Content-Type': 'application/octet-stream'}});
}
let gameLegacySyncFila = Promise.resolve();
async function migrarCacheJogosAntigo(s) {
  const run = async () => {
    const dono = s?.fb?.user; if (!dono) throw new Error('Entre com a sua conta.');
    const c = await caches.open('balitu-jogos-saves'), requests = await c.keys(); if (!requests.length) return 0;
    const cat = await gamesLive(); if (!cat) throw new Error('Não consegui ler a lista de jogos agora.');
    const map = new Map();
    for (const g of cat.list) { map.set(await saveKey(g.i, false), {g, antes: false}); map.set(await saveKey(g.i, true), {g, antes: true}); }
    let migrados = 0;
    for (const request of requests) {
      const local = new URL(request.url).pathname, key = local.startsWith('/__save__/') ? local.slice('/__save__/'.length) : '', target = map.get(key);
      if (!target) continue;
      const h = await c.match(request); if (!h || h.headers.get('X-User') !== dono) continue;
      const localAt = Number(h.headers.get('X-At')) || 0, bytes = new Uint8Array(await h.arrayBuffer()); if (!bytes.length) continue;
      const metaResponse = await salvoNoDrive('GET', key, '/info'), meta = await metaResponse.json().catch(() => ({})), remotoAt = meta.exists ? Number(meta.updatedAt) || 0 : 0;
      if (localAt > remotoAt) {
        const q = new URLSearchParams({id: target.g.i, nome: target.g.n || '', console: target.g.c || '', at: String(localAt)}); if (target.antes) q.set('antes', '1');
        await salvoNoDrive('PUT', key, '?' + q, bytes);
      }
      await c.delete(request); migrados++;
    }
    return migrados;
  };
  const task = gameLegacySyncFila.then(run, run); gameLegacySyncFila = task.catch(() => {}); return task;
}
// ---------- Balitu Trap ao vivo na nuvem (progresso salvo no Firestore + cache do aparelho) ----------
const TRAP_COUNT = 75;
const trapElapsed = r => r.elapsedMs + (r.resumedAt === null ? 0 : Math.max(0, Date.now() - r.resumedAt));
function trapBest(d, r) {
  const c = {completed: r.level - 1, level: Math.min(TRAP_COUNT, r.level), elapsedMs: trapElapsed(r), finished: r.level > TRAP_COUNT, at: Date.now(), deaths: r.deaths || 0};
  if (!d.best || c.completed > d.best.completed || (c.completed === d.best.completed && c.elapsedMs < d.best.elapsedMs)) d.best = c;
}
async function trapRead(s) {
  const user = s.fb?.user || s.user || 'nuvem', c = await caches.open('balitu-trap'), key = '/__trap__/' + user;
  let d = null;
  if (s.fb?.user) { try { d = docJson(await fsCall('GET', progCol(s) + '/balitu-trap')); } catch {} }
  if (!d) { const h = await c.match(key); if (h) d = await h.json().catch(() => null); }
  return d || {user, active: null, best: null};
}
async function trapWrite(s, d) {
  const user = s.fb?.user || s.user || 'nuvem', c = await caches.open('balitu-trap'), key = '/__trap__/' + user;
  await c.put(key, new Response(JSON.stringify(d), {headers: {'Content-Type': 'application/json'}})).catch(() => {});
  if (s.fb?.user) fsPut(progCol(s) + '/balitu-trap', d).catch(() => {});
}
async function trapLive(s, path, request) {
  if (!path.startsWith('/api/games/trap')) return null;
  if (request.method === 'GET' && path === '/api/games/trap/previous') {
    try { const e = s.entries['/api/games/trap/previous']; if (e?.x) return json(JSON.parse(e.x)); } catch {}
    return json({leaderboard: []});
  }
  const d = await trapRead(s);
  if (request.method === 'GET' && path === '/api/games/trap') {
    let board = [];
    try { const e = s.entries['/api/games/trap']; if (e?.x) board = JSON.parse(e.x).leaderboard || []; } catch {}
    if (d.best) { board = board.filter(x => x.user !== d.user); board.push({user: d.user, ...d.best}); board.sort((a, b) => b.completed - a.completed || a.elapsedMs - b.elapsedMs); }
    return json({active: d.active ? {...d.active, elapsedMs: trapElapsed(d.active)} : null, best: d.best, leaderboard: board.slice(0, 100), levelCount: TRAP_COUNT});
  }
  if (request.method !== 'POST') return json({error: 'Método não permitido.'}, 405);
  const input = await request.clone().json().catch(() => ({})), kind = path.split('/').pop();
  try {
    if (kind === 'start') {
      if (!d.active || input.fresh === true) {
        if (d.active) trapBest(d, d.active);
        d.active = {id: crypto.randomUUID(), level: 1, elapsedMs: 0, resumedAt: null, deaths: 0};
      }
      await trapWrite(s, d);
      return json({...d.active, elapsedMs: trapElapsed(d.active)});
    }
    const r = d.active;
    if (!r || r.id !== input.id) return json({error: 'Tentativa expirada. Abra o jogo novamente.'}, 400);
    if (kind === 'resume') { if (r.level <= TRAP_COUNT && r.resumedAt === null) r.resumedAt = Date.now(); }
    else if (kind === 'pause') { r.elapsedMs = trapElapsed(r); r.resumedAt = null; }
    else if (kind === 'checkpoint') {
      if (!Number.isInteger(input.level) || input.level < 1 || input.level > TRAP_COUNT) return json({error: 'Fase inválida.'}, 400);
      if (input.level > r.level) return json({error: 'As fases precisam ser concluídas em ordem.'}, 400);
      if (input.level === r.level) {
        if (r.resumedAt === null) return json({error: 'Retome a partida antes de concluir a fase.'}, 400);
        r.elapsedMs = trapElapsed(r); r.level++; r.resumedAt = input.keepPlaying === true && r.level <= TRAP_COUNT ? Date.now() : null;
        if (Number.isInteger(input.deaths) && input.deaths >= r.deaths && input.deaths <= 1000000) r.deaths = input.deaths;
        trapBest(d, r);
      }
    } else return json({error: 'Ação inválida.'}, 404);
    await trapWrite(s, d);
    return json({...r, elapsedMs: trapElapsed(r)});
  } catch (e) { return json({error: e.message || 'Erro ao salvar partida.'}, 400); }
}

const gameSort = new Intl.Collator('pt-BR', {numeric: true, sensitivity: 'base'});
let gamesLibraryFila = Promise.resolve();
async function gameLibrary(s, request) {
  const run = async () => {
    if (!s?.fb?.user) return json({error: 'Entre com a sua conta.'}, 401, {'Cache-Control': 'no-store'});
    const doc = progCol(s) + '/pc-jogos', empty = {recent: [], favorites: {}, dismissed: {}};
    const cleanId = value => /^[A-Za-z0-9_-]{1,512}$/.test(String(value || '')) ? String(value) : '';
    const cleanGame = value => {
      if (!value || typeof value !== 'object') return null;
      const id = cleanId(value.id); if (!id) return null;
      return {id, name: String(value.name || '').slice(0, 240), console: String(value.console || '').slice(0, 80), core: String(value.core || '').slice(0, 40), cover: String(value.cover || '').slice(0, 512), format: String(value.format || '').slice(0, 40), ...(value.perdido ? {perdido: true} : {})};
    };
    const normalizar = value => {
      const out = {recent: [], favorites: {}, dismissed: {}};
      for (const item of Array.isArray(value?.recent) ? value.recent : []) {
        const g = cleanGame(item?.g); if (g) out.recent.push({g, title: String(item.title || g.name).slice(0, 240), at: Math.max(0, Number(item.at) || 0)});
      }
      out.recent = out.recent.sort((a, b) => b.at - a.at).slice(0, 12);
      for (const [id, item] of Object.entries(value?.favorites || {})) { const g = cleanGame({...item, id: item?.id || id}); if (g) out.favorites[g.id] = g; }
      for (const [id, at] of Object.entries(value?.dismissed || {})) { const gameId = cleanId(id); if (gameId) out.dismissed[gameId] = Math.max(0, Number(at) || 0); }
      return out;
    };
    const ler = async () => normalizar(docJson(await fsCall('GET', doc)) || empty);
    try {
      if (request.method === 'GET') return json(await ler(), 200, {'Cache-Control': 'no-store'});
      if (request.method !== 'POST') return json({error: 'Método inválido.'}, 405);
      const input = await request.json().catch(() => ({})), action = String(input.action || ''), d = await ler();
      if (action === 'merge') {
        const old = normalizar(input.library || {}), recent = new Map();
        for (const item of [...d.recent, ...old.recent]) { const prev = recent.get(item.g.id); if (!prev || item.at > prev.at) recent.set(item.g.id, item); }
        d.recent = [...recent.values()].sort((a, b) => b.at - a.at).slice(0, 12);
        for (const [id, g] of Object.entries(old.favorites)) if (!d.favorites[id] || (!d.favorites[id].name && g.name)) d.favorites[id] = g;
        for (const [id, at] of Object.entries(old.dismissed)) d.dismissed[id] = Math.max(d.dismissed[id] || 0, at);
      } else if (action === 'play') {
        const g = cleanGame(input.g); if (!g) return json({error: 'Jogo inválido.'}, 400);
        d.recent = [{g, title: String(input.title || g.name).slice(0, 240), at: Date.now()}, ...d.recent.filter(item => item.g.id !== g.id)].slice(0, 12);
        delete d.dismissed[g.id];
      } else if (action === 'favorite') {
        const id = cleanId(input.id), g = cleanGame(input.g); if (!id) return json({error: 'Jogo inválido.'}, 400);
        if (input.on === true) { if (!g || g.id !== id) return json({error: 'Jogo inválido.'}, 400); d.favorites[id] = g; }
        else delete d.favorites[id];
      } else if (action === 'dismiss' || action === 'restore') {
        const id = cleanId(input.id); if (!id) return json({error: 'Jogo inválido.'}, 400);
        if (action === 'restore') delete d.dismissed[id];
        else d.dismissed[id] = d.recent.find(item => item.g.id === id)?.at || Date.now();
      } else return json({error: 'Ação inválida.'}, 400);
      await fsPut(doc, d);
      return json(d, 200, {'Cache-Control': 'no-store'});
    } catch { return json({error: 'Não foi possível sincronizar seus jogos com a nuvem.'}, 503, {'Cache-Control': 'no-store'}); }
  };
  const task = gamesLibraryFila.then(run, run); gamesLibraryFila = task.catch(() => {}); return task;
}
async function gamesApi(s, path, url, request) {
  if (!path.startsWith('/api/games') || path.startsWith('/api/games/trap')) return null;
  if (path === '/api/games/state-migrate') { if (!s.fb?.user) await contaNovaPronta(s); try { return json({ok: true, migrated: await migrarCacheJogosAntigo(s)}); } catch (e) { return json({error: e.message || 'Não consegui migrar os jogos para a nuvem.'}, 503); } }
  if (path === '/api/games/library') { if (!s.fb?.user) await contaNovaPronta(s); return gameLibrary(s, request); }
  if (path === '/api/games/state' || path === '/api/games/state-info') { if (!s.fb?.user) await contaNovaPronta(s); return gameSave(s, path, url, request); }
  const cat = await gamesLive().catch(() => null);
  if (!cat) return null; // catálogo ainda não está na nuvem: usa a cópia das páginas
  const pub = g => ({id: g.i, name: g.n, format: g.f, console: g.c, core: g.k, cover: ''});
  const lc = t => String(t || '').trim().toLocaleLowerCase('pt-BR');
  const P = url.searchParams;
  if (path === '/api/games/consoles') {
    const m = new Map(); for (const g of cat.list) m.set(g.c, (m.get(g.c) || 0) + 1);
    return json({consoles: [...m].map(([name, count]) => ({name, count})).sort((a, b) => gameSort.compare(a.name, b.name))});
  }
  if (path === '/api/games') {
    const q = lc(P.get('q')), want = lc(P.get('console')), off = Math.max(0, Number(P.get('offset') || 0));
    const all = cat.list.filter(g => (!want || lc(g.c) === want) && (!q || g.s.includes(q)));
    all.sort((a, b) => Number(!!b.a) - Number(!!a.a));
    return json({games: all.slice(off, off + 120).map(pub), total: all.length, partial: off + 120 < all.length});
  }
  if (path === '/api/games/boxart' || path === '/api/games/cover') {
    const g = cat.byId.get(P.get('id') || '');
    if (g?.a) { const r = await driveFile(g.a, request, 'image/png'); if (r && r.ok) return r; }
    return json({error: 'Sem capa'}, 404);
  }
  if (path === '/api/games/collage') {
    const want = lc(P.get('console')), list = cat.list.filter(g => lc(g.c) === want && g.a), picks = [];
    for (let i = 0; i < Math.min(5, list.length); i++) { const g = list[Math.floor(i * list.length / Math.min(5, list.length))]; picks.push({id: g.i, cover: ''}); }
    return json({games: picks});
  }
  if (path === '/api/games/info') return json({});
  if (path === '/api/games/art-status') return json({running: false, done: cat.list.length, total: cat.list.length});
  if (path === '/api/games/file') {
    const g = cat.byId.get(P.get('id') || '');
    if (!g) return json({error: 'Jogo não encontrado'}, 404);
    // PlayStation virou .chd (2026-12-14) no mesmo arquivo do Drive: um ZIP antigo guardado no aparelho é jogado fora.
    // Large ROMs stay out of Cache Storage while the emulator loads them.
    // Remove a copy left by an earlier version of the game loader.
    if (request.method === 'GET') try { await (await caches.open('balitu-arquivos')).delete(chaveCache(g.r)); } catch {}
    return (await driveFile(g.r, request, g.k === 'psx' ? 'application/octet-stream' : 'application/zip', true)) || offline();
  }
  return null;
}

// ---------- Galeria leve: miniaturas de todas as fotos do Jucabalitu, em pacotes por mês no Drive ----------
// (feitos pelo GALERIA-NUVEM.mjs no PC; só a conta principal recebe o endereço deles.)
let galTexto = null, galLido = null;
function galeria(s) {
  const x = s.entries['/__galeria__']?.x || 'null';
  if (x !== galTexto) { galTexto = x; try { const g = JSON.parse(x); galLido = g?.meses && Object.keys(g.meses).length ? g : null; } catch { galLido = null; } }
  return galLido;
}
const galIndices = new Map();
// Miniaturas em lote: a tela pede dezenas ao mesmo tempo e elas ficam lado a lado no pacote do mês. Em vez de um pedido
// ao Drive para cada foto, junta as vizinhas em um pedido só e entrega cada uma assim que os bytes dela chegam.
const GAL_ESPERA = 25, GAL_VAO = 64 * 1024, GAL_LOTE = 768 * 1024, galFila = new Map(), galVindo = new Map();
function galMini(pack, chave, de, tam) {
  let p = galVindo.get(chave);
  if (!p) {
    p = new Promise(ok => {
      let fila = galFila.get(pack);
      if (!fila) { galFila.set(pack, fila = []); setTimeout(() => { galFila.delete(pack); galLotes(pack, fila, true); }, GAL_ESPERA); }
      fila.push({de, ate: de + tam, ok});
    }).finally(() => galVindo.delete(chave));
    galVindo.set(chave, p);
  }
  return p;
}
function galLotes(pack, fila, repetir) {
  fila.sort((a, b) => a.de - b.de);
  let lote = null;
  const lotes = [];
  for (const x of fila) {
    if (lote && x.de - lote.ate <= GAL_VAO && x.ate - lote.de <= GAL_LOTE) { lote.itens.push(x); lote.ate = Math.max(lote.ate, x.ate); }
    else lotes.push(lote = {de: x.de, ate: x.ate, itens: [x]});
  }
  for (const l of lotes) galBaixa(pack, l).catch(() => {}).then(() => {
    const faltou = l.itens.filter(x => !x.foi);
    if (!faltou.length) return;
    if (repetir) galLotes(pack, faltou, false); else faltou.forEach(x => x.ok(null));
  });
}
async function galBaixa(pack, l) {
  const tam = l.ate - l.de, r = await driveFile(pack, new Request(new URL('/__galeria_mini__/lote', self.location.href).href, {headers: {Range: `bytes=${l.de}-${l.ate - 1}`}}), 'image/jpeg', true);
  // 206 = veio só o pedaço pedido. 200 só serve se for exatamente esse pedaço (o pacote inteiro teria as fotos em outro lugar).
  if (!r || !(r.status === 206 || r.status === 200 && Number(r.headers.get('Content-Length')) === tam)) { try { await r?.body?.cancel(); } catch {} return; }
  const inicio = /bytes (\d+)-/.exec(r.headers.get('Content-Range') || '');
  if (inicio && Number(inicio[1]) !== l.de) { try { await r.body?.cancel(); } catch {} return; }
  const tudo = new Uint8Array(tam), leitor = r.body.getReader();
  let tem = 0;
  while (tem < tam) {
    const {done, value} = await leitor.read();
    if (done) break;
    tudo.set(value.length > tam - tem ? value.subarray(0, tam - tem) : value, tem);
    tem = Math.min(tam, tem + value.length);
    for (const x of l.itens) if (!x.foi && x.ate - l.de <= tem) { x.foi = true; x.ok(tudo.slice(x.de - l.de, x.ate - l.de)); }
  }
  leitor.cancel().catch(() => {});
}
function galIndice(g, m) {
  const e = g.meses[m]; if (!e) return Promise.resolve([]);
  const id = e.indice + '~' + (e.v || '');   // v muda quando o mês recebe fotos novas (o endereço no Drive continua o mesmo)
  if (!galIndices.has(id)) galIndices.set(id, driveJson(e.indice, e.v || '').then(d => d.itens || []).catch(async err => {
    galIndices.delete(id);   // na próxima vez tenta a lista nova outra vez
    const velha = await (await caches.open('balitu-arquivos')).match('/__drive_json__/' + e.indice, {ignoreSearch: true});
    if (velha) return (await velha.json()).itens || [];
    throw err;
  }));
  return galIndices.get(id);
}
// Galeria sem conexão (2026-12-12): com a galeria aberta e internet, guarda no aparelho, aos poucos e em segundo plano,
// a página, a lista de todos os meses e as miniaturas mais recentes. Depois ela abre sem o PC e até sem internet.
const GAL_RESERVA = 300;
const GAL_PAGINA = /^\/(fotos\.html|app\.js|style\.css|thumbs\.css|zoom\.css|files-link\.css|neon\.css|mobile\.css|nav\.js|topbar\.js|continue-cards\.js|rostos-de-novo\.js|novidades-ajuda\.js|cursor-neon\.js|database-activity\.js|logo\.svg)(\?|$)/;
let galGuardando = null, galGuardarApos = 0;
function galGuardar(s, g) {
  if (galGuardando || Date.now() < galGuardarApos) return;
  galGuardarApos = Date.now() + 5 * 60000;
  galGuardando = (async () => {
    await new Promise(ok => setTimeout(ok, 8000));   // a primeira tela vem antes
    const cache = await caches.open('balitu-arquivos');
    const pouco = Boolean(self.navigator.connection?.saveData);
    const fila = async (lista, n, faz) => { let i = 0, falhas = 0; await Promise.all(Array.from({length: n}, async () => { while (i < lista.length && falhas < 4) { try { await faz(lista[i++]); } catch { falhas++; } } })); return falhas < 4; };
    // Código da página: vem do código comum (etapa 1); guarda no aparelho também.
    await Promise.all(Object.keys(await comum()).filter(p => GAL_PAGINA.test(p)).map(p => comumFetch(p).catch(() => null)));
    const arquivos = [...new Set(Object.entries(s.entries).filter(([k, e]) => e?.b && GAL_PAGINA.test(k)).map(([, e]) => blobId(s, e.b)).filter(Boolean))];
    if (!await fila(arquivos, 2, async id => { if (!await cache.match(chaveCache(id))) { const r = await driveFile(id, null, ''); if (!r || !r.ok) throw Error('sem conexão'); await r.arrayBuffer(); } })) return;
    const datados = Object.keys(g.meses).filter(m => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
    const meses = pouco ? datados.slice(0, 12) : [...datados, ...(g.meses['sem-data'] ? ['sem-data'] : [])];
    if (!await fila(meses, 2, async m => {
      const e = g.meses[m], chave = '/__drive_json__/' + e.indice;
      if (await cache.match(chave + (e.v ? '?v=' + e.v : ''))) return;
      const antigas = await cache.keys(chave, {ignoreSearch: true});
      await driveJson(e.indice, e.v || '');
      for (const k of antigas) await cache.delete(k);
    })) return;
    if (pouco) return;
    const recentes = [];
    for (const m of datados) { const l = await galIndice(g, m); for (let k = 0; k < l.length && recentes.length < GAL_RESERVA; k++) recentes.push(galMiniatura(g.meses[m], l[k])); if (recentes.length >= GAL_RESERVA) break; }
    await Promise.all(recentes);
    galGuardarApos = Date.now() + 3600000;
  })().catch(() => {}).finally(() => { galGuardando = null; });
}
// Miniatura de uma foto: do aparelho, se já estiver guardada; senão, do pacote do mês no Drive. null = não veio.
async function galMiniatura(e, it) {
  const chave = new URL(`/__galeria_mini__/${e.pack}/${it[4]}${e.v ? '-' + it[5] : ''}`, self.location.href).href, cache = await caches.open('balitu-arquivos');
  const hit = await cache.match(chave); if (hit) return hit;
  const bytes = await galMini(e.pack, chave, it[4], it[5]);
  if (!bytes) return null;
  const resp = new Response(bytes, {headers: {'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=31536000'}});
  await cache.put(chave, resp.clone()).catch(() => {});
  return resp;
}
// Filtro "Pessoas": cruza as fotos de cada pessoa; o modo exato também exclui as outras pessoas reconhecidas.
// Devolve {mês: [fotos, vídeos]}.
const galChave = x => { let h = 2166136261; for (const c of x[1] + '|' + x[2]) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
async function galPessoas(g, pedido, somente = false) {
  const ids = [...new Set(String(pedido).split(/[,\s]+/).map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 5);
  if (!g.pessoas?.id || !ids.length) return null;
  const todas = (await driveJson(g.pessoas.id, g.pessoas.v || '')).pessoas || {}, [uma, ...outras] = ids.map(i => todas[i] || {}), saida = {};
  const exclusoes = somente ? Object.entries(todas).filter(([id]) => !ids.includes(Number(id))).map(([, pessoa]) => pessoa) : [];
  for (const m of Object.keys(uma)) {
    if (!outras.every(o => o[m])) continue;
    saida[m] = uma[m].map((t, tipo) => {
      const juntas = outras.map(o => new Set(String(o[m]?.[tipo] || '').split(' ')));
      const candidatas = String(t || '').split(' ').filter(k => k && juntas.every(j => j.has(k)));
      if (!somente || !candidatas.length) return candidatas;
      const pessoasExtras = new Set(exclusoes.flatMap(o => String(o[m]?.[tipo] || '').split(' ').filter(Boolean)));
      return candidatas.filter(k => !pessoasExtras.has(k));
    });
  }
  return saida;
}
const galConta = (e, media) => media === 'photos' ? (e.fotos || 0) : media === 'videos' ? (e.videos || 0) : (e.n || 0);
const galFiltro = media => media === 'photos' ? (x => !x[3]) : media === 'videos' ? (x => x[3]) : (() => true);
// Vídeos das Fotos: tocam direto do PC quando ele está ligado, com um link assinado na hora que vale 2 horas.
let pcDesligadoEm = 0; const fotoLinks = new Map();
async function fotoPc(s, it, tv = false) {
  const chave = (tv ? 'tv|' : '') + it[1] + '|' + it[2], guardado = fotoLinks.get(chave);
  if (guardado && Date.now() - guardado.em < 3600000) return guardado;
  let p = null; try { p = JSON.parse(s.entries['/__fotos_pc__']?.x || 'null'); } catch {}
  if (!p?.base || !p.chave || p.ate < Date.now() + 60000 || Date.now() - pcDesligadoEm < 20000) return null;
  const exp = Math.min(p.ate, Date.now() + 2 * 3600000), b = t => new TextEncoder().encode(t);
  const k = await crypto.subtle.importKey('raw', b(p.chave), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, b(`${it[1]}|${it[2]}|${exp}`))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const q = `?t=${it[1]}&s=${it[2]}&ate=${p.ate}&exp=${exp}&sig=${sig}${tv ? '&tv=1' : ''}`;
  let d; try { const r = await fetch(p.base + '/nuvem/video-status' + q, {signal: AbortSignal.timeout(10000)}); if (!r.ok) return null; d = await r.json(); } catch { pcDesligadoEm = Date.now(); return null; }
  const link = {em: Date.now(), state: d.state, progress: d.progress, url: p.base + '/nuvem/video' + q};
  if (d.state === 'ready') fotoLinks.set(chave, link);
  return link;
}
async function galPorCaminho(s, g, token) {
  let caminho = '';
  try { const b = atob(token.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(token.length / 4) * 4, '=')); caminho = new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))); } catch { return null; }
  const p = /[\\/](\d{4})[\\/](\d{2})[\\/]([^\\/]+)$/.exec(caminho), nome = caminho.split(/[\\/]/).pop().toLowerCase();
  if (!nome) return null;
  const meses = p && g.meses[p[1] + '-' + p[2]] ? [p[1] + '-' + p[2]] : [];
  for (const m of meses) {
    const l = await galIndice(g, m), it = l.find(x => String(x[0]).toLowerCase() === nome);
    if (it) return galMiniatura(g.meses[m], it);
  }
  return null;
}
async function galeriaApi(s, path, url, request, localOnly = false) {
  if (!/^\/api\/(timeline|years|photos|thumb|preview|media|video|video-status|ai\/status)$/.test(path)) return null;
  if (path === '/api/ai/status') {
    const rPc = await pcFetch(s, path + url.search, request, 5000);
    if (rPc && rPc.ok) return rPc;
    return json({ready: true, aiReady: false, cloudNameSearch: true});
  }
  const g = galeria(s); if (!g) return null;
  galGuardar(s, g);
  const q = url.searchParams, media = q.get('media') || 'all';
  const datados = Object.keys(g.meses).filter(m => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
  if (path === '/api/timeline') {
    const months = datados.map(m => ({month: m, count: galConta(g.meses[m], media)})).filter(x => x.count);
    const undated = g.meses['sem-data'] ? galConta(g.meses['sem-data'], media) : 0;
    return json({months, undated, total: months.reduce((n, m) => n + m.count, undated), updatedAt: g.atualizado});
  }
  if (path === '/api/years') return json({years: [...new Set(datados.map(m => m.slice(0, 4)))]});
  const id = q.get('id') || '';
  if (path !== '/api/photos') {
    // "Neste dia" e a busca da página inicial usam o código do PC (caminho da foto). Sem esta ponte, com o PC fora do alcance
    // do celular, aparecia o quadro "Balitu" (2026-12-14). Agora acha a mesma foto na galeria da nuvem: mês da pasta + nome.
    if (path === '/api/thumb' && !id.startsWith('g~')) { const r = await galPorCaminho(s, g, id).catch(() => null); if (r) return r; return null; }
    const m = /^g~(\d{4}-\d{2}|sem-data)~(\d+)$/.exec(id); if (!m) return null;
    const e = g.meses[m[1]], it = (await galIndice(g, m[1]))[Number(m[2])];
    if (/^\/api\/video/.test(path)) {
      if (!it?.[3]) return json({error: 'Vídeo não encontrado.'}, 404);
      const tv = q.get('tv') === '1', qs = `t=${it[1]}&s=${it[2]}&n=${encodeURIComponent(it[0])}${tv ? '&tv=1' : ''}`;
      if (path === '/api/video-status') {
        const rPc = await pcFetch(s, `/nuvem/galeria-item?kind=video-status&${qs}`, request, 12000);
        if (rPc && rPc.ok) return rPc;
        fotoLinks.delete((tv ? 'tv|' : '') + it[1] + '|' + it[2]);   // confere de novo se o PC responde
        const v = await fotoPc(s, it, tv);
        return v ? json({state: v.state, progress: v.progress}) : json({error: 'O PC está desligado.'}, 503);
      }
      const stResp = await pcFetch(s, `/nuvem/galeria-item?kind=video-status&${qs}`, request, 12000);
      if (stResp && stResp.ok) {
        const st = await stResp.json().catch(() => null);
        if (st?.state === 'ready') {
          const redir = await pcMediaRedirect(s, `/nuvem/galeria-item?kind=video&${qs}`);
          if (redir) return redir;
        }
        if (st && (st.state === 'waiting' || st.state === 'converting')) {
          return json({state: st.state, progress: st.progress || 0}, 409);
        }
      }
      const v = await fotoPc(s, it, tv);
      if (v?.state === 'ready') return Response.redirect(v.url, 302);
      if (v && (v.state === 'waiting' || v.state === 'converting')) return json({state: v.state, progress: v.progress || 0}, 409);
      return json({error: 'Vídeo indisponível agora.'}, 503);
    }
    if (it && path === '/api/preview') {
      const qs = `t=${it[1]}&s=${it[2]}&n=${encodeURIComponent(it[0])}`;
      const redir = await pcMediaRedirect(s, `/nuvem/galeria-item?kind=preview&${qs}`);
      if (redir) return redir;
    }
    if (it && path === '/api/media') {
      const qs = `t=${it[1]}&s=${it[2]}&n=${encodeURIComponent(it[0])}`;
      if (it[3]) {
        const redir = await pcMediaRedirect(s, `/nuvem/galeria-item?kind=original&${qs}`);
        return redir || offline();
      }
      const redir = await pcMediaRedirect(s, `/nuvem/galeria-item?kind=original&download=1&${qs}`);
      if (redir) return redir;
    }
    if (!e || !it) return new Response(PLACEHOLDER, {headers: {'Content-Type': 'image/svg+xml'}});
    return (await galMiniatura(e, it)) || new Response(PLACEHOLDER, {headers: {'Content-Type': 'image/svg+xml'}});
  }
  const busca = (q.get('ai') || q.get('name') || '').trim();
  const exactDate = q.get('exactDate') || '';
  const order = q.get('order') || 'newest';
  if (busca || !/^(newest|oldest|)$/.test(order)) {
    if (!localOnly) {
      const rPc = await pcFetch(s, path + url.search, request, 20000);
      if (rPc && rPc.ok) return rPc;
    }
    if (!busca && !/^(largest|smallest)$/.test(order)) return null;
  }
  const year = q.get('year') || '', month = q.get('month') || '';
  if (year && !/^\d{4}$/.test(year) && year !== 'sem-data') return null;
  const quem = q.get('pessoa') ? await galPessoas(g, q.get('pessoa'), q.get('pessoaModo') === 'exatas') : null;
  if (q.get('pessoa') && !quem) return null;
  const doMes = m => quem ? (media === 'photos' ? quem[m]?.[0] : media === 'videos' ? quem[m]?.[1] : quem[m]?.flat()) || [] : null;
  let meses = year === 'sem-data' ? (g.meses['sem-data'] ? ['sem-data'] : []) : datados.filter(m => (!year || m.startsWith(year + '-')) && (!month || Number(m.slice(5)) === Number(month)));
  if (!year && !month && g.meses['sem-data'] && !meses.includes('sem-data')) meses.push('sem-data');
  if (order === 'oldest') meses = meses.slice().reverse();
  if (quem) meses = meses.filter(m => doMes(m).length);
  if (exactDate && /^\d{4}-\d{2}-\d{2}$/.test(exactDate)) {
    const mKey = exactDate.slice(0, 7);
    if (g.meses[mKey]) {
      const dayFmt = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo'});
      const so = quem && new Set(doMes(mKey));
      let itens = (await galIndice(g, mKey)).map((x, k) => [x, k]).filter(([x]) => galFiltro(media)(x) && (!so || so.has(galChave(x))) && dayFmt.format(new Date(x[1])) === exactDate);
      if (order === 'oldest') itens = itens.reverse();
      const offset = Math.max(0, Number(q.get('offset')) || 0), limit = Math.max(1, Math.min(500, Number(q.get('limit')) || 120));
      const photos = itens.slice(offset, offset + limit).map(([x, k]) => ({id: `g~${mKey}~${k}`, name: x[0], date: x[1], size: x[2], type: x[3] ? 'video/mp4' : 'image/jpeg', video: Boolean(x[3]), origin: null}));
      return json({photos, partial: offset + limit < itens.length, total: itens.length, offset, indexed: true});
    }
    const rPc = await pcFetch(s, path + url.search, request, 15000);
    if (rPc && rPc.ok) return rPc;
    return null;
  }
  const porTamanho = /^(largest|smallest)$/.test(order);
  if (busca || porTamanho) {
    const termos = normal(busca).split(/\s+/).filter(Boolean);
    if (!termos.length && !porTamanho) return json({photos: [], partial: false, total: 0, offset: 0, indexed: true});
    const offset = Math.max(0, Number(q.get('offset')) || 0), limit = Math.max(1, Math.min(500, Number(q.get('limit')) || 120));
    const matched = []; let falhas = 0;
    for (let i = 0; i < meses.length; i += 16) {
      const batch = meses.slice(i, i + 16);
      const lists = await Promise.all(batch.map(m => galIndice(g, m).catch(() => { falhas++; return []; })));
      for (let j = 0; j < batch.length; j++) {
        const m = batch[j], so = quem && new Set(doMes(m));
        let itens = lists[j].map((x, k) => [x, k]).filter(([x]) => galFiltro(media)(x) && (!so || so.has(galChave(x))) && termos.every(w => normal(x[0]).includes(w)));
        if (order === 'oldest') itens = itens.reverse();
        for (const [x, k] of itens) matched.push({id: `g~${m}~${k}`, name: x[0], date: x[1], size: x[2], type: x[3] ? 'video/mp4' : 'image/jpeg', video: Boolean(x[3]), origin: null});
      }
    }
    if (porTamanho) matched.sort((a, b) => order === 'largest' ? b.size - a.size : a.size - b.size);
    return json({photos: matched.slice(offset, offset + limit), partial: offset + limit < matched.length, total: matched.length, offset, indexed: true, incomplete: falhas > 0});
  }
  const contas = meses.map(m => quem ? doMes(m).length : galConta(g.meses[m], media)), total = contas.reduce((a, b) => a + b, 0);
  let offset = Math.max(0, Number(q.get('offset')) || 0);
  const limit = Math.max(1, Math.min(500, Number(q.get('limit')) || 120)), jump = q.get('jump') || '';
  if (jump) { let antes = 0; for (let i = 0; i < meses.length; i++) { if (order === 'oldest' ? meses[i] >= jump : meses[i] <= jump) break; antes += contas[i]; } offset = antes; }
  // Com filtro de pessoa as fotos ficam espalhadas por muitos meses: busca de uma vez as listas que esta tela vai usar.
  if (quem) { let ate = 0; await Promise.all(meses.filter((m, i) => { const de = ate; ate += contas[i]; return ate > offset && de < offset + limit; }).map(m => galIndice(g, m).catch(() => null))); }
  const photos = [];
  let pulados = 0, semLista = 0;
  for (let i = 0; i < meses.length && photos.length < limit; i++) {
    if (pulados + contas[i] <= offset) { pulados += contas[i]; continue; }
    const so = quem && new Set(doMes(meses[i]));
    const lista = await galIndice(g, meses[i]).catch(() => null);
    if (!lista) { semLista++; pulados += contas[i]; continue; }   // sem conexão e este mês ainda não está no aparelho: mostra os outros
    let itens = lista.map((x, k) => [x, k]).filter(([x]) => galFiltro(media)(x) && (!so || so.has(galChave(x))));
    if (order === 'oldest') itens = itens.reverse();
    for (const [x, k] of itens) {
      if (pulados++ < offset) continue;
      photos.push({id: `g~${meses[i]}~${k}`, name: x[0], date: x[1], size: x[2], type: x[3] ? 'video/mp4' : 'image/jpeg', video: Boolean(x[3]), origin: null});
      if (photos.length >= limit) break;
    }
  }
  if (semLista && !photos.length) return json({error: 'Sem conexão agora. Estas fotos ainda não estão guardadas neste aparelho.'}, 503, {'X-Balitu-Nuvem': 'sem-internet'});
  return json({photos, partial: photos.length >= limit && offset + photos.length < total, total, offset, indexed: true});
}

// ---------- Balitu Voice na nuvem ----------
// A pergunta vai para o PC (o cérebro) pelo Firestore; ele responde com a IA e as transcrições de casa.
// Se o PC não pegar a pergunta em uns 20 segundos (desligado), procura nas transcrições que ficam no Drive e mostra os trechos.
const normal = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const PARADAS = new Set('sobre pessoa pessoas familia falar falam fale disse dizer voce voces como quais qual quando onde porque para mais pelo pela entre deles delas essa esse esta isso sido algo podem quero saber conte quem comportamento personalidade'.split(' '));
// Balitu Voice na nuvem: o PC faz todo o trabalho (recebe os áudios, transcreve, organiza) e só envia o resultado pronto
// para o Google Drive. Aqui a nuvem procura nessa documentação, sem depender do PC ligado nem do Firebase.
async function vozLocal(s, question, history) {
  let man = null; try { man = JSON.parse(s.entries['/__transcricoes__']?.x || 'null'); } catch {}
  if (!man?.anos) return json({answer: 'As transcrições ainda estão chegando na nuvem. O PC envia para o Google Drive assim que termina; tente de novo mais tarde.', sources: []});
  const termos = [...new Set(normal(question + ' ' + (history || []).filter(x => x?.role === 'user').slice(-2).map(x => x.content).join(' ')).match(/[a-z0-9]{3,}/g) || [])].filter(x => !PARADAS.has(x)).slice(0, 20);
  if (!termos.length) return json({answer: 'Escreva com mais detalhes (nomes, lugares, assuntos) para eu procurar nas conversas.', sources: []});
  const frase = normal(question).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const achados = []; let lidos = 0;
  for (const [ano, e] of Object.entries(man.anos)) {
    let d; try { d = await driveJson(e.id, String(man.atualizado || '')); lidos++; } catch { continue; }
    for (const it of d.itens || []) {
      const t = normal(it[4]); let n = 0;
      for (const w of termos) if (t.includes(w)) n++;
      if (!n) continue;
      if (frase.length > 8 && t.includes(frase)) n += termos.length;      // a frase inteira aparece: vem primeiro
      achados.push({n, it});
    }
  }
  if (!lidos) return json({answer: 'As transcrições estão indisponíveis enquanto o PC estiver desligado. Tente de novo quando o computador estiver ligado.', sources: []});
  const total = Number(man.total || 0).toLocaleString('pt-BR');
  if (!achados.length) return json({answer: `Não achei nada sobre isso nas ${total} transcrições guardadas no Google Drive.`, sources: []});
  achados.sort((a, b) => b.n - a.n || String(b.it[0]).localeCompare(String(a.it[0])));
  const trecho = texto => { const t = normal(texto), i = Math.max(0, Math.min(...termos.map(w => { const k = t.indexOf(w); return k < 0 ? 1e9 : k; })) - 120); return (i > 0 ? '…' : '') + texto.slice(i, i + 320).trim() + (texto.length > i + 320 ? '…' : ''); };
  const dataBr = d => /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : 'sem data';
  const top = achados.slice(0, 6);
  const quando = man.atualizado ? new Date(man.atualizado).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '';
  return json({answer: `Achei ${achados.length.toLocaleString('pt-BR')} conversa(s) sobre isso nas ${total} transcrições do Google Drive${quando ? ' (enviadas pelo PC em ' + quando + ')' : ''}. As mais ligadas à sua pergunta:\n\n` + top.map(({it}) => `• ${dataBr(String(it[0]))}: “${trecho(String(it[4]))}”`).join('\n\n'),
    sources: top.map(({it}) => ({date: String(it[0]).slice(0, 10)}))});
}
// Lista, busca e "carregar mais" do Balitu Voice: usam as transcrições do Drive, sem o PC. A primeira tela vem da cópia do
// site, que é mais completa (diz de quem é a voz). Só a conta principal recebe o endereço das transcrições.
let vozTudo = null, vozTudoDe = '';
async function vozLista(s, url) {
  const p = url.searchParams;
  if (p.get('category') !== 'Músicas') return null;
  let man = null; try { man = JSON.parse(s.entries['/__transcricoes__']?.x || 'null'); } catch {}
  if (!man?.anos) return null;
  const offset = Math.max(0, Number(p.get('offset')) || 0), user = p.get('user') || '', tag = p.get('tag') || '', words = normal(p.get('q')).split(/\s+/).filter(Boolean);
  let copia = {}; try { copia = JSON.parse(s.entries['/api/backups/catalog?category=M%C3%BAsicas&offset=0']?.x || '{}'); } catch {}
  if (!offset && !user && !tag && !words.length && copia.items?.length) return null;
  const versao = String(man.atualizado || '');
  if (!vozTudo || vozTudoDe !== versao) {
    const itens = [];
    try { for (const [ano, e] of Object.entries(man.anos)) ((await driveJson(e.id, versao)).itens || []).forEach((it, i) => itens.push({it, id: `v~${ano}~${i}`})); }
    catch { return json({error: 'Não consegui abrir as transcrições agora.'}, 503); }
    vozTudo = itens.sort((a, b) => String(b.it[0]).localeCompare(String(a.it[0]))); vozTudoDe = versao;
  }
  const nomes = copia.users || [], dono = d => nomes.find(n => n.toLowerCase() === d) || d;
  // it: [data, dono, tipo, duração, texto, assuntos, origem, arquivo] (os três últimos só nas transcrições novas)
  let list = vozTudo;
  if (user) list = list.filter(({it}) => it[1] === user.toLowerCase());
  if (tag) list = list.filter(({it}) => String(it[5] || '').split(', ').includes(tag) || String(it[6] || '').split(', ').includes(tag));
  if (words.length) list = list.filter(({it}) => { const t = normal([it[4], it[5], it[6], it[2], it[7]].join(' ')); return words.every(w => t.includes(w)); });
  const items = list.slice(offset, offset + 120).map(({it, id}) => ({id, name: it[7] || it[2] || 'Áudio', type: 'audio/ogg', date: /^\d{4}-\d{2}-\d{2}/.test(it[0]) ? Date.parse(it[0].slice(0, 10) + 'T12:00:00') : 0,
    category: 'Músicas', user: dono(it[1]), device: '', shared: false, mine: false, origin: it[6] ? it[6].split(', ') : [], kind: it[2], spoken: it[4], tags: it[5] ? it[5].split(', ') : [], duration: it[3], status: 'ok'}));
  return json({category: 'Músicas', items, total: list.length, users: nomes, tags: copia.tags || [], partial: offset + items.length < list.length, nextOffset: offset + items.length, canDelete: false});
}
async function vozApi(s, path, url, request) {
  if (path === '/api/backups/catalog' && request.method === 'GET') return vozLista(s, url);
  if (path !== '/api/voice-chat' || request.method !== 'POST' || !s?.fb?.user) return null;
  const body = await request.clone().json().catch(() => ({}));
  const question = String(body.question || '').trim().slice(0, 1000), history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  if (!question) return json({error: 'Escreva uma pergunta.'}, 400);
  return vozLocal(s, question, history);
}

// ---------- BalituFlix ao vivo: catálogo e vídeos vêm do Drive da Ulbra ----------
let flixCat = null, flixCatId = '';
async function flixLive() {
  const cfg = await nuvemConfig();
  if (!cfg.filmes) return null;
  const vFilmes = cfg.filmes + '@' + (cfg.filmesAt || '');
  if (flixCat && flixCatId === vFilmes) return flixCat;
  const data = await driveJson(cfg.filmes, String(cfg.filmesAt || ''));
  const eps = new Map();
  for (const sh of data.shows || []) for (const e of sh.episodes || []) eps.set(e.id, e);
  flixCat = {data, eps}; flixCatId = vFilmes;
  return flixCat;
}
const srtToVtt = t => 'WEBVTT\n\n' + t.replace(/^\uFEFF/, '').replace(/\r/g, '').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2');
// BalituFlix pelo PC: o único canal direto com o computador, só para os arquivos de vídeo. A cópia do site traz um link
// assinado por episódio (válido por 8 dias); o que já está no Drive continua tocando de lá.
function flixPc(s) {
  try { const p = JSON.parse(s.entries['/__flix_pc__']?.x || 'null'); return p && p.base && p.exp > Date.now() ? p : null; } catch { return null; }
}
const flixPcUrl = (pc, id, tipo = 'media') => pc?.sig?.[id] ? `${pc.base}/balituflix/cast-${tipo}?id=${id}&expires=${pc.exp}&signature=${encodeURIComponent(pc.sig[id])}` : '';
// Lista de áudios e legendas (e a legenda em si) pedida ao PC. PC desligado = null.
const flixPedir = u => u ? fetch(u, {signal: AbortSignal.timeout(30000)}).then(r => r.ok ? r : null, () => null) : Promise.resolve(null);
// Onde parou e o que já viu na BalituFlix (2026-12-10): fica na conta (Firestore, documento pc-flix, que a
// sincronização do PC ignora), vale em qualquer aparelho e funciona com o PC desligado.
let flixProgFila = Promise.resolve();
const FLIX_ID = /^[a-f0-9]{16}$/i;
async function flixProgresso(s, request) {
  const vazio = {pos: {}, seen: {}, hist: {}};
  if (!s?.fb?.user) return request.method === 'GET' ? json(vazio) : json({error: 'Entre com a sua conta.'}, 401);
  const doc = progCol(s) + '/pc-flix';
  const ler = async () => { const d = docJson(await fsCall('GET', doc)) || {}; d.pos ||= {}; d.seen ||= {}; d.hist ||= {}; return d; };
  if (request.method === 'GET') { try { return json(await ler()); } catch { return json(vazio); } }
  if (request.method !== 'POST') return json({error: 'Método inválido.'}, 405);
  const b = await request.json().catch(() => ({}));
  const id = String(b.id || ''), acao = String(b.acao || ''), show = String(b.show || ''), t = Number(b.t);
  if (!FLIX_ID.test(id) || !['pos', 'visto', 'nao-visto'].includes(acao) || (show && !FLIX_ID.test(show)) || (acao === 'pos' && !(t >= 0 && t < 86400))) return json({error: 'Pedido inválido.'}, 400);
  const vez = flixProgFila.then(async () => {
    const d = await ler(), at = Date.now();
    if (acao === 'pos') { d.pos[id] = {t: Math.round(t * 10) / 10, at}; delete d.seen[id]; }
    else if (acao === 'visto') { d.seen[id] = at; delete d.pos[id]; }
    else delete d.seen[id];
    if (show && acao !== 'nao-visto') d.hist[show] = {episode: id, time: at};
    for (const [k] of Object.entries(d.pos).sort((x, y) => y[1].at - x[1].at).slice(3000)) delete d.pos[k];
    await fsPut(doc, d);
  });
  flixProgFila = vez.catch(() => {});
  try { await vez; return json({ok: true}); } catch { return json({error: 'Não consegui guardar agora.'}, 503); }
}
// Treino de Inglês (2026-12-12): progresso na conta (Firestore, documento pc-ingles; o PC junta com o dele em lib/ingles.mjs).
let inglesFila = Promise.resolve();
async function inglesProgresso(s, request) {
  if (!s?.fb?.user) return json({error: 'Entre com a sua conta.'}, 401);
  const doc = progCol(s) + '/pc-ingles', ks = ['m1', 'm2'];
  const ler = async () => { const d = docJson(await fsCall('GET', doc)) || {}; d.m1 ||= {}; d.m2 ||= {}; d.d2 ||= 0; return d; };
  if (request.method === 'GET') { try { return json(await ler(), 200, {'Cache-Control': 'no-store'}); } catch { return json({error: 'Não consegui ler agora.'}, 503); } }
  if (request.method !== 'POST') return json({error: 'Método inválido.'}, 405);
  const b = await request.json().catch(() => null), limite = Math.floor(Date.now() / 60000) + 1440;
  if (!b || ks.some(k => Object.entries(b[k] || {}).some(([id, r]) => !/^[a-z0-9]{4,10}$/.test(id) || !Array.isArray(r) || r.length !== 6 || !r.every(x => Number.isFinite(x) && x >= 0) || r[5] > limite))) return json({error: 'Pedido inválido.'}, 400);
  const vez = inglesFila.then(async () => {
    const d = await ler();
    for (const k of ks) for (const [id, r] of Object.entries(b[k] || {})) { const v = d[k][id]; if (!v || r[5] > v[5] || (r[5] === v[5] && r[0] + r[1] > v[0] + v[1])) d[k][id] = r; }
    if (Number(b.d2) > 0) d.d2 = d.d2 ? Math.min(d.d2, Number(b.d2)) : Number(b.d2);
    await fsPut(doc, d);
  });
  inglesFila = vez.catch(() => {});
  try { await vez; return json({ok: true}); } catch { return json({error: 'Não consegui guardar agora.'}, 503); }
}
function cloudMusicFolderId(folder) { return 'cloud-folder:' + encodeURIComponent(folder); }
function musicCatalogResponse(catalog, url) {
  if (!catalog || !Array.isArray(catalog.root) || !catalog.collections) return null;
  const collectionName = url.searchParams.get('collection') || '';
  if (!collectionName) return json({path: 'Músicas', parent: null, entries: catalog.root});
  const collection = catalog.collections[collectionName];
  if (!collection) return json({error: 'Coleção de músicas não encontrada.'}, 404);
  const rawId = url.searchParams.get('id') || '';
  let folder = '';
  if (rawId) {
    if (!rawId.startsWith('cloud-folder:')) return null;
    try { folder = decodeURIComponent(rawId.slice('cloud-folder:'.length)); } catch { return json({error: 'Pasta inválida.'}, 400); }
  }
  if (collection.folders) {
    const entries = collection.folders[folder];
    if (!Array.isArray(entries)) return json({error: 'Pasta de músicas não encontrada.'}, 404);
    const parentFolder = folder.includes('/') ? folder.slice(0, folder.lastIndexOf('/')) : '';
    const parent = folder ? cloudMusicFolderId(parentFolder) : null;
    const path = String(collection.name || 'Músicas') + (folder ? ' · ' + folder.split('/').join(' · ') : '');
    return json({path, parent, atCollectionRoot: !folder, entries});
  }
  if (folder) return json({error: 'Pasta de músicas não encontrada.'}, 404);
  return json({path: String(collection.name || 'Músicas'), parent: null, atCollectionRoot: true, entries: Array.isArray(collection.entries) ? collection.entries : []});
}
async function musicApi(s, path, url, request) {
  const cfg = await nuvemConfig().catch(() => null), catalog = cfg?.musicCatalog;
  if (path === '/api/music/list' && request.method === 'GET') {
    const cached = musicCatalogResponse(catalog, url);
    if (cached) return cached;
    return await pcFetch(s, path + url.search, request, 1800).catch(() => null);
  }
  if (path === '/api/music/file' && ['GET', 'HEAD'].includes(request.method)) {
    const id = url.searchParams.get('id') || '', item = catalog?.files?.[id];
    if (item) {
      const r = await driveFile(id, request, String(item.mime || 'audio/mpeg'));
      if (r && (r.ok || r.status === 206)) return r;
    }
    return await pcFetch(s, path + url.search, request, 15000).catch(() => null);
  }
  if (path.startsWith('/balitu-musicas/') && ['GET', 'HEAD'].includes(request.method)) {
    let rel = '';
    try { rel = decodeURIComponent(path.slice('/balitu-musicas/'.length)).replace(/\\/g, '/'); } catch {}
    const item = catalog?.radio?.[rel];
    if (item?.driveId) {
      const r = await driveFile(item.driveId, request, String(item.mime || 'audio/mpeg'));
      if (r && (r.ok || r.status === 206)) return r;
    }
    return await pcFetch(s, path + url.search, request, 15000).catch(() => null);
  }
  return null;
}

async function flixApi(s, path, url, request) {
  if (!path.startsWith('/balituflix/')) return null;
  if (path === '/balituflix/api/progresso') return flixProgresso(s, request);
  const telegramMedia = /^\/balituflix\/telegram\/media\/([a-f0-9]{24})$/i.exec(path);
  if (telegramMedia && ['GET', 'HEAD'].includes(request.method)) {
    if (!contaDaPagina(s)?.grants?.includes('balituflix')) return json({error: 'Acesso ao BalituFlix necessário.'}, 403);
    const snapshot = (await nuvemConfig().catch(() => null))?.telegramCatalog;
    const item = snapshot?.items?.find(x => String(x.id || '').toLowerCase() === telegramMedia[1].toLowerCase());
    if (item?.driveId && /^[A-Za-z0-9_-]{10,}$/.test(String(item.driveId))) {
      const archived = await driveFile(item.driveId, request, String(item.mime || 'video/mp4'));
      if (archived && (archived.ok || archived.status === 206)) return archived;
    }
    return null;
  }
  if (path === '/balituflix/api/telegram/catalog' && request.method === 'GET') {
    const conta = contaDaPagina(s);
    if (!conta || !conta.grants.includes('balituflix')) return json({error: 'Acesso não autorizado.'}, 403);
    const cfg = await nuvemConfig();
    const snapshot = cfg?.telegramCatalog;
    const local = await pcFetch(s, path + url.search, request, 1500).catch(() => null);
    if (local?.ok) {
      const live = await local.clone().json().catch(() => null);
      if (Array.isArray(live?.items) && live?.status?.state !== 'error') return local;
    }
    if (Array.isArray(snapshot?.items)) {
      const items = snapshot.items.filter(x => x && /^[a-f0-9]{24}$/i.test(String(x.id || '')) && String(x.title || '').trim() && /^[A-Za-z0-9_-]{10,}$/.test(String(x.driveId || '')));
      return json({status: {state: 'ready', cached: true, total: Number(snapshot.total) || items.length}, updated: Number(snapshot.updated) || 0, items});
    }
    return local || null;
  }
  if (path === '/balituflix/api/catalog') {
    const rPc = await pcFetch(s, '/balituflix/api/catalog', request, 7000);
    if (rPc && rPc.ok) return rPc;
  }
  if (path === '/balituflix/api/continuar') return json({ok: true});   // o player pede o vídeo a partir de um ponto (?t=)
  const cat = await flixLive().catch(() => null), pc = flixPc(s);
  const m = /^\/balituflix\/(media|api\/tracks|api\/subtitle)\/([a-f0-9]{16})$/.exec(path);
  if (m) {
    const e = cat?.eps.get(m[2]);
    if (m[1] === 'api/tracks') {
      const rPc = await pcFetch(s, path + url.search, request, 10000);
      if (rPc && rPc.ok) return rPc;
      if (pc?.sig?.[m[2]]) { const r = await flixPedir(flixPcUrl(pc, m[2], 'tracks')); if (r) return json(await r.json()); }
      return json({audio: [], subtitles: e?.s ? [{index: 0, label: 'Português (BR)', language: 'por'}] : []});
    }
    if (m[1] === 'api/subtitle') {
      const stream = url.searchParams.get('stream') || '';
      const rPc = await pcFetch(s, path + url.search, request, 10000);
      if (rPc && rPc.ok) return rPc;
      if (pc?.sig?.[m[2]] && Number(stream) > 0) { const r = await flixPedir(flixPcUrl(pc, m[2], 'subtitle') + '&stream=' + stream); if (r) return new Response(await r.text(), {headers: {'Content-Type': 'text/vtt; charset=utf-8'}}); }
      if (!e?.s) return json({}, 404);
      const r = await driveFile(e.s, new Request(request.url), 'text/plain');
      if (!r || !r.ok) return json({}, 503);
      const txt = await r.text();
      return new Response(e.st === 'vtt' ? txt : srtToVtt(txt), {headers: {'Content-Type': 'text/vtt; charset=utf-8'}});
    }
    const forcePc = url.searchParams.get('force_pc') === '1', audio = url.searchParams.get('audio') || '';
    const t = /^\d{1,5}$/.test(url.searchParams.get('t') || '') ? url.searchParams.get('t') : '';
    const extra = (/^\d+$/.test(audio) ? '&audio=' + audio : '') + (t ? '&t=' + t : '');
    const driveValido = Boolean(PORTEIRO) || Boolean(s?.token && Date.now() < Number(s.tokenExp || 0));   // pelo porteiro a cópia no Drive toca sem o acesso de 1 hora
    if (forcePc || /^\d+$/.test(audio) || !e?.v || !driveValido) {
      const redir = await pcMediaRedirect(s, '/balituflix/media/' + m[2] + (extra ? '?' + extra.slice(1) : ''));
      if (redir) return redir;
      const u = flixPcUrl(pc, m[2]);
      if (u && (!driveValido || forcePc || /^\d+$/.test(audio) || !e?.v)) return Response.redirect(u + extra, 302);
      if (forcePc || /^\d+$/.test(audio) || !e?.v) return json({error: 'Este vídeo precisa do PC ligado para tocar.'}, 503);
    }
    const dr = await driveFile(e.v, request, 'video/mp4');
    if (dr && (dr.ok || dr.status === 206 || (dr.status >= 300 && dr.status < 400))) return dr;
    const redir = await pcMediaRedirect(s, '/balituflix/media/' + m[2] + (extra ? '?' + extra.slice(1) : ''));
    if (redir) return redir;
    const u = flixPcUrl(pc, m[2]);
    if (u) return Response.redirect(u + extra, 302);
    return dr || offline();
  }
  if (!cat) return null; // ainda nada na nuvem: usa a cópia das páginas
  if (path === '/balituflix/api/catalog') {
    if (pc && s.entries['/balituflix/api/catalog']?.x) return null;
    let token = '';
    try { token = JSON.parse(s.entries['/balituflix/api/catalog']?.x || '{}').token || ''; } catch {}
    return json({shows: cat.data.shows, token, root: ''});
  }
  return null;
}

const PC_STREAM_RE = /^\/(?:api\/(?:backups\/file|drive\/(?:file|play)|perfis\/audio|audio|music\/file|original|download|downloads\/[a-f0-9-]+\/file)|Balitu-App\.apk|JucaFotos\.apk|Bloqueador-Chamadas\.apk)$/;
const DOWNLOAD_STREAM_RE = /^\/api\/downloads\/[a-f0-9-]{36}\/file$/;
const PC_LIVE_RE = /^\/(?:api\/(?:saude(?:\/|$)|search-all|backups(?:\/|$)|drive(?:\/|$)|downloads(?:\/|$)|audiobooks(?:\/|$)|usage-log|trash(?:\/|$)|duplicates(?:\/|$)|organization\/|continue-cards(?:\/|$)|favorites|share|upload|master\/devices|people\/shares|photos\/(?:delete|set-date)|me\/(?:tema|pessoa-inicio))|balituflix\/(?:covers\/[a-f0-9]{24}(?:-poster|-fundo)?\.jpg|cast\.js|upload\.js|clean-ui\.js|admin\/))/;
// Só a lista e os rostos de cada pessoa; a foto do rosto (/face) continua vindo da cópia no Drive.
const LISTA_VIVA_RE = /^\/api\/(people(\/(faces|name|merge|hide|remove|capa|shares))?|perfis(\/(pessoa|familia|agenda|zap|nomear|juntar|rosto|ocultar|nao-e|e|ficha|dados|lido))?)$/;
let mudouEm = 0;   // última mudança feita daqui: logo depois dela, espera mais pelo PC em vez de mostrar a cópia
const COVER_PATH = /^\/(balituflix\/covers\/|balito-leitor\/api\/cover\/)/;
let coverIndex = null, coverIndexOf = null;
function coverEntry(s, path) {
  if (!COVER_PATH.test(path)) return null;
  if (coverIndexOf !== s.entries) {
    coverIndex = new Map(); coverIndexOf = s.entries;
    for (const k of Object.keys(s.entries)) { const p = k.split('?')[0]; if (COVER_PATH.test(p) && !coverIndex.has(p)) coverIndex.set(p, k); }
  }
  const k = coverIndex.get(path);
  return k ? s.entries[k] : null;
}

async function buscaPortalNuvem(s, url) {
  const conta = contaDaPagina(s);
  if (!conta) return json({error: 'Entre novamente para buscar.'}, 401);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const out = {q}, search = globalThis.BalituPortalSearch, grants = conta.grants;
  if (q.length < 2) return json(out);
  const pages = search.searchPages(q, grants);
  out.paginas = {total: pages.length, items: pages};
  const jobs = [], unavailable = [];
  const run = (name, fn) => jobs.push((async () => { let timer; try { await Promise.race([Promise.resolve().then(fn), new Promise((_, reject) => { timer = setTimeout(() => reject(Error('timeout')), 15000); })]); } catch { unavailable.push(name); } finally { clearTimeout(timer); } })());
  if (grants.includes('games')) run('Jogos', async () => {
    const cat = await gamesLive(); if (!cat) throw Error();
    const found = search.searchItems(q, cat.list, g => [g.n, g.c]);
    out.jogos = {...found, items: found.items.map(g => ({id:g.i, name:g.n, console:g.c}))};
  });
  if (grants.includes('balituflix')) run('BalituFlix', async () => {
    const cat = await flixLive(); if (!cat) throw Error();
    const found = search.searchItems(q, cat.data.shows, g => [g.title, g.name]);
    out.flix = {...found, items:found.items.map(g => ({id:g.id, title:g.title || g.name}))};
  });
  run('Audiolivros', async () => {
    const books = await booksLive();
    const visible = [...books.values()].filter(b => !b.privado && !b.private && b.visibility !== 'private');
    if (criaAudio(s)) {
      let personal = await listaDoPc(s);
      if (!personal && s.entries?.['/balito-leitor/api/library']?.x) {
        try { personal = JSON.parse(s.entries['/balito-leitor/api/library'].x).items; } catch {}
      }
      if (Array.isArray(personal)) visible.push(...personal.filter(b => b && !books.has(b.id)));
    }
    out.leituras = search.searchItems(q, visible, b => [b.title, b.author, b.series]);
  });
  run('Balitu Books', async () => {
    const cat = await gibisLive(); if (!cat) throw Error();
    const books = (cat.data.collections || []).flatMap(g => (g.books || []).map(b => ({title:b.name, group:g.name})));
    out.gibis = search.searchItems(q, books, b => [b.title, b.group]);
  });
  if (grants.includes('photos')) run('Fotos', async () => {
    const target = new URL('/api/photos', self.location.origin);
    target.searchParams.set('ai', q); target.searchParams.set('limit', '8');
    const r = await galeriaApi(s, '/api/photos', target, new Request(target), true);
    if (!r?.ok) throw Error();
    const d = await r.json();
    out.fotos = {total:d.total || 0, items:d.photos || []};
    if (d.incomplete) unavailable.push('Parte da galeria');
  });
  if (grants.includes('streaming')) unavailable.push('Áudios dos celulares');
  if (grants.includes('files')) unavailable.push('Músicas');
  await Promise.all(jobs);
  if (unavailable.length) out.indisponiveis = unavailable;
  return json(out, 200, {'Cache-Control':'no-store'});
}

async function handle(request) {
  const url = new URL(request.url);
  if (url.origin !== location.origin) return fetch(request);
  let path = url.pathname;
  if (path.startsWith('/visao-viva/')) return fetch(request, {cache: 'no-cache'});
  // Endereços que o site monta como "/api" + "/x" ficam com o prefixo da nuvem repetido no meio.
  if (BASE && path.includes(BASE)) path = path.split(BASE).join('');
  if (path === '/api/logout') {
    await limparSessao();
    const cs = await self.clients.matchAll({type: 'window'});
    for (const c of cs) c.postMessage({type: 'saiu'});
    if (request.mode === 'navigate' || request.method === 'GET') {
      return new Response('<!doctype html><meta charset="utf-8"><script>try{[\'bal-nuvem-sessao\',\'bal-nuvem-exp\',\'bal-nuvem-email\',\'bal-nuvem-ok\',\'balito-biblioteca\',\'balito-waiting-info\'].forEach(function(k){localStorage.removeItem(k)})}catch(e){}location.replace(\'/entrar?sair=1\');</script>', {status: 200, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}});
    }
    return json({ok: true});
  }
  // A autorização de voz fica só no Painel de gestão: os endereços antigos levam para lá.
  if (path === '/autorizar' || path === '/consoles/autorizar.html' || (path === '/balito-leitor/' && url.searchParams.get('autorizar') === '1')) return Response.redirect(location.origin + '/admin.html#autorizar-voz', 302);
  // Balitu Online e suas faixas leves são arquivos estáticos do próprio site: funcionam sem o PC.
  if (path === '/movi' || path.startsWith('/movi/') || PROPRIOS.has(path) || path.startsWith('/consoles/') || path.startsWith('/balitu-musicas/') || path.startsWith('/balitu-online-arte/') || path.startsWith('/balitu-world/') || path.startsWith('/worms-pc/')) return fetch(request);
  // Código comum (etapa 1): igual para todos, vem daqui do GitHub, com ou sem o PC.
  if (request.method === 'GET' && !path.endsWith('.html') && !path.startsWith('/api/')) { const c = await comumFetch(path).catch(() => null); if (c) return c; }
  // Progresso e favoritos sincronizados na conta; as páginas antigas continuam recebendo o código atualizado daqui.
  const novo = {'/jogos.js?v=22': '/jogos-v25.js', '/jogos.js?v=23': '/jogos-v25.js', '/jogos.js?v=24': '/jogos-v25.js', '/jogos.css?v=19': '/jogos-v20.css'}[path + url.search];
  if (novo) { const r = await fetch(novo).catch(() => null); if (r?.ok) return r; }
  const s = await loadState();
  const isNav = request.mode === 'navigate';
  if (isNav) navMotivo = 'nao-chegou-na-regra-do-pc';
  if (!s) return isNav ? Response.redirect('/entrar?volta=' + encodeURIComponent(path + url.search), 302) : json({error: 'Entre de novo para continuar.'}, 401, {'X-Balitu-Nuvem': 'entrar'});
  if (path === '/api/games/identidade' && request.method === 'GET') {
    if (!s.fb?.user) await contaNovaPronta(s);
    const user = String(s.fb?.user || s.user || '').trim().toLowerCase();
    return user ? json({conta: await hex('balitu-games-tv|' + user)}) : json({error: 'Entre de novo na conta.'}, 401);
  }
  if (path === '/api/search-all' && request.method === 'GET') {
    const live = await pcFetch(s, path + url.search, request, 6000);
    if (live && (live.ok || live.status === 401 || live.status === 403)) return live;
    return buscaPortalNuvem(s, url);
  }
  if (path.startsWith('/balituflix/telegram/') || path.startsWith('/balituflix/api/telegram/')) {
    if (!contaDaPagina(s)?.grants?.includes('balituflix')) return json({error:'Acesso ao BalituFlix necessário.'}, 403);
    const nuvem = await flixApi(s, path, url, request).catch(() => null);
    if (nuvem) return nuvem;
    const live = await pcFetch(s, path + url.search, request, path.startsWith('/balituflix/telegram/media/') ? 3600000 : 25000);
    return live || (isNav ? offlinePage(path) : offline());
  }
  if (path === '/balituflix/cast-url' || /^\/balituflix\/api\/cast-prepare\/(?:[a-f0-9]{16}|[a-f0-9]{24})$/.test(path)) {
    if (!contaDaPagina(s)?.grants?.includes('balituflix')) return json({error:'Acesso ao BalituFlix necessário.'}, 403);
    return (await pcFetch(s, path + url.search, request)) || offline();
  }
  if (/^\/balituflix\/api\/cast-warm\/(?:[a-f0-9]{16}|[a-f0-9]{24})$/.test(path)) {
    if (!contaDaPagina(s)?.grants?.includes('balituflix')) return json({error:'Acesso ao BalituFlix necessário.'}, 403);
    return (await pcFetch(s, path, request, 150000)) || offline();
  }
  if (path === '/balito-leitor/video-studio/' || path === '/balito-leitor/video-studio.html' || path.startsWith('/balito-leitor/api/video-studio/') || path === '/balito-leitor/music-studio/' || path === '/balito-leitor/music-studio.html' || path.startsWith('/balito-leitor/api/music-studio/')) {
    if (String(s.fb?.email || s.email || '').trim().toLowerCase() !== PC_CONTROL_EMAIL) return json({error: 'Este estúdio é exclusivo da sua conta.'}, 403);
    if (request.method === 'GET' && (path === '/balito-leitor/video-studio/' || path === '/balito-leitor/video-studio.html')) return fetch('/video-studio.html', {cache: 'no-cache'});
    if (request.method === 'GET' && (path === '/balito-leitor/music-studio/' || path === '/balito-leitor/music-studio.html')) return fetch('/music-studio.html', {cache: 'no-cache'});
    return (await pcFetch(s, path + url.search, request, path.includes('/music-studio/') ? 150000 : 25000)) || json({error: 'O PC não respondeu. Ligue o computador e o servidor Balitu para usar o estúdio.'}, 503);
  }
  // Atualiza o espelho (ex.: novo reader.js com Premium) automaticamente quando houver versão mais nova no Drive.
  if (isNav) {
    if (Number(s.created || 0) < MANIFEST_MIN_CREATED) await refreshManifest(s);
    else if (Date.now() - manifestCheckAt > 2 * 60000) refreshManifest(s);
  }
  if (path === '/api/master/status-users') {
    if (request.method !== 'GET') return json({error: 'Metodo nao permitido.'}, 405);
    return tempoPorteiro(s, request, url, '/uso/admin');
  }
  if (path === '/api/meu-status') {
    if (request.method !== 'GET') return json({error: 'Metodo nao permitido.'}, 405);
    return tempoPorteiro(s, request, url, '/uso/meu');
  }
  if (path === '/api/meu-status/tempo') {
    if (request.method !== 'POST') return json({error: 'Metodo nao permitido.'}, 405);
    return tempoPorteiro(s, request, url, '/uso/tempo');
  }
  if (path === '/api/ingles/progresso') return inglesProgresso(s, request);
  // Chamadas internas que só fazem sentido no PC: respondem em silêncio (sem aviso na tela).
  if (path === '/api/database-activity') return new Response(null, {status: 204});
  // Jogar junto: a página pega o login do site para entrar no saguão (quem está online) e na partida em rede.
  if (path === '/api/nuvem/meu-token' && request.method === 'GET') { const t = await fbToken().catch(() => null); return t ? json({token: t, user: s.fb?.user || ''}, 200, {'Cache-Control': 'no-store'}) : json({error: 'Entre de novo para continuar.'}, 401); }
  // Produções: mostra os cards como estavam na última foto do PC (igual à página do computador).
  // Páginas montadas no aparelho (etapa 2): modelo do GitHub + dados da conta. A foto fica de plano B.
  if (request.method === 'GET' && (path === '/balito-leitor/' || path === '/balito-leitor/index.html')) { const r = await paginaReader(s, url).catch(() => null); if (r) return r; }
  if (request.method === 'GET' && (path === '/balituflix/' || path === '/balituflix/index.html')) { const r = await paginaFlix(s, url).catch(() => null); if (r) return r; }
  if (request.method === 'GET' && isNav) { const r = await paginaComum(s, path, url).catch(() => null); if (r) return r; }
  { const r = await readerPc(s, path, url, request); if (r) return r; }
  if (path === '/balito-leitor/api/drama/jobs' && request.method === 'GET' && !s.entries[path]) return json({items: []});
  if (path === '/balito-leitor/api/voices' && request.method === 'GET' && !s.entries[path]) return json({voices: []});
  // PC Control Nuvem, Status e Painel de gestão ao vivo (Firebase).
  { const live = await pcControlCloud(s, path, request, url); if (live) return live; }
  { const live = await statusLive(s, path, url, request); if (live) return live; }
  { const g = await galeriaApi(s, path, url, request).catch(() => null); if (g) return g; }
  // Status › Biblioteca publicada (2026-12-14): a lista vem do PC; se ele não responder, vem do catálogo do Reader na nuvem
  // (antes ficava "Não foi possível carregar os audiolivros"). Renomear, remover e refinar continuam precisando do PC.
  if (path === '/api/audiobooks' && request.method === 'GET') {
    const rPc = await pcFetch(s, path, request, 10000).catch(() => null);
    if (rPc && rPc.ok) return rPc;
    if (rPc && rPc.status === 403) return rPc;
    const books = await booksLive().catch(() => new Map());
    if (books.size) return json({items: [...books.values()].sort((a, b) => (b.created || 0) - (a.created || 0)).map(b => ({id: b.id, title: b.title, author: b.author || '', series: b.series || '', parts: (b.parts || []).length, created: b.created || 0, published: true, status: 'ready'})), pcFora: true});
  }
  { const v = await vozApi(s, path, url, request).catch(() => null); if (v) return v; }
  { const live = await adminLive(s, path, request); if (live) return live; }
  // Reader ao vivo: biblioteca, capas, progresso e áudio vêm do Firebase + Drive.
  if (path.startsWith('/balito-leitor/api/')) { const live = await readerLive(s, path, url, request); if (live) return live; }
  // Audiolivros: tocam direto do Drive.
  const audio = /^\/balito-leitor\/api\/audio\/([a-f0-9-]{36})$/.exec(path);
  if (audio) {
    const b = s.books?.find(x => x.id === audio[1]), part = b?.parts.find(p => p.index === Number(url.searchParams.get('part') || 0));
    if (part) return (await driveFile(part.file, request, 'audio/mpeg')) || offline();
    return offline();
  }
  // Filmes (teste): procura no Drive o que foi liberado para esta conta e toca direto de lá.
  if (path === '/__video__/lista') {
    if (s.token && Date.now() < Number(s.tokenExp || 0)) {
      const nome = (url.searchParams.get('nome') || '').replace(/['\\]/g, '');
      const q = encodeURIComponent(`name contains '${nome}' and trashed=false and mimeType != 'application/vnd.google-apps.folder'`);
      const r = await fetch(DRIVE + '?q=' + q + '&fields=files(id,name,size,mimeType,owners(emailAddress))&pageSize=20&supportsAllDrives=true&includeItemsFromAllDrives=true', {headers: {Authorization: 'Bearer ' + s.token}});
      if (r.ok) return new Response(await r.text(), {status: r.status, headers: {'Content-Type': 'application/json'}});
    }
    const rPc = await pcFetch(s, path + url.search, request);
    if (rPc) return rPc;
    return offline();
  }
  const video = /^\/__video__\/arquivo\/([A-Za-z0-9_-]{10,})$/.exec(path);
  if (video) return (await driveFile(video[1], request, url.searchParams.get('tipo') || 'video/x-matroska')) || offline();
  // Balitu Trap ao vivo na nuvem (progresso salvo na conta).
  { const t = await trapLive(s, path, request); if (t) return t; }
  // Jogos: catálogo, capas e ROMs direto do Drive.
  { const g = await gamesApi(s, path, url, request); if (g) return g; }
  // Músicas e rádio: catálogo e áudio direto do Drive, com o PC apenas como fonte de atualização.
  { const m = await musicApi(s, path, url, request); if (m) return m; }
  { const g = await gibisApi(s, path, url, request); if (g) return g; }
  // BalituFlix: catálogo e vídeos direto do Drive da Ulbra ou do PC.
  { const f = await flixApi(s, path, url, request); if (f) return f; }
  // Arquivos da Galeria atualizados: tenta do PC primeiro para refletir busca por nome e melhorias na hora.
  // Mudança aparece na hora (2026-12-13): com o PC ligado, TODA página e todo código (html, js, css) vêm do PC primeiro.
  // Antes só a Galeria; o resto esperava a cópia da nuvem, refeita em ~15 min depois de cada mudança.
  // Abrir página sempre pergunta ao PC (2026-12-14): antes um js/css lento travava por 30 s também as páginas, e o
  // celular recebia a cópia velha a cada atualização (ex.: "Sair da conta" não mudava).
  if (request.method === 'GET' && (isNav || /\.(?:html|m?js|css)$/.test(path)) && !path.startsWith('/api/') && (isNav || Date.now() > pcLentoAte)) {
    // Versão nova (?v=...) que a cópia ainda não tem: espera o PC em vez de entregar a velha na hora.
    const temCopia = Boolean(s.entries[path + url.search] || (!url.search && s.entries[path])), pedido = pcFetch(s, path + url.search, isNav ? null : request, 6000, isNav);   // página: sem o Accept do navegador (barrava o pedido ao PC, 2026-12-14)
    // Abrir página: o primeiro pedido também pega o passe do PC (ping + ticket), então 1,2 s era pouco e voltava a cópia
    // velha (ex.: Flix com o Dragon Ball fixo). Página espera até 3,5 s; código (js/css) continua 1,2 s.
    const rPc = temCopia ? await Promise.race([pedido, new Promise(ok => setTimeout(ok, isNav ? 6000 : (pcSession ? 1200 : 3500), 'lento'))]) : await pedido;
    if (rPc === 'lento') { if (!isNav) pcLentoAte = Date.now() + 30000; }
    if (isNav) navMotivo = rPc === 'lento' ? 'lento' : !rPc ? 'sem-resposta' : 'status-' + rPc.status + (rPc.redirected ? '-redirecionado' : '');
    if (rPc && rPc !== 'lento' && rPc.ok && !rPc.redirected) {
      const t = rPc.headers.get('Content-Type') || '';
      if (/html|javascript|css/.test(t)) {
        let content = await rPc.text();
        if (/html/.test(t) && (path === '/' || path === '/index.html')) content = inicioComEstudio(content, s);
        return new Response(/html/.test(t) ? content : rewrite(content, t), {headers: {'Content-Type': t, 'Cache-Control': 'no-store', 'X-Balitu-De': 'pc'}});
      }
      return rPc;
    }
  }
  // Downloads de vídeo passam pelo mesmo domínio para que navegadores móveis respeitem
  // o botão de salvar e o Content-Disposition. O corpo segue em fluxo, sem bufferizar.
  // Serve downloads through this service worker; a direct PC redirect is not a mobile download URL.
  if (DOWNLOAD_STREAM_RE.test(path) && request.method === 'GET') {
    const r = await pcFetch(s, path + url.search, request, 60 * 60 * 1000);
    if (r) {
      const type = (r.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      if (r.ok && (/^(video|audio)\//.test(type) || type === 'application/octet-stream')) return r;
      if (!r.ok && type !== 'text/html') return r;
    }
    return json({error: 'Nao foi possivel entregar o video. Atualize a pagina e tente novamente.'}, 503, {'Cache-Control': 'no-store'});
  }
  // Streams binários diretos do PC (áudio/vídeo/APK/downloads): redireciona com ticket assinado.
  if (PC_STREAM_RE.test(path)) {
    const redir = await pcMediaRedirect(s, path + url.search);
    if (redir) return redir;
    return offline();
  }
  // Rotas dinâmicas que existem no PC (backups, meu drive, músicas, downloads, busca global, favoritos...).
  if (PC_LIVE_RE.test(path)) {
    const rPc = await pcFetch(s, path + url.search, request);
    if (rPc) return rPc;
  }
  // Listas que você muda pelo site (pessoas, vozes, compromissos): vêm do PC na hora. A cópia guardada pode ser de horas
  // atrás; antes ela respondia sempre e perguntava de novo o que já tinha sido respondido. Sem o PC, vale a cópia.
  if (LISTA_VIVA_RE.test(path)) {
    const chave = path + url.search;
    if (request.method !== 'GET') { const r = await pcFetch(s, chave, request); if (r?.ok) mudouEm = Date.now(); return r || offline(); }
    const copia = s.entries[chave] || (url.search ? null : s.entries[path]);
    const pedido = pcFetch(s, chave, request).then(async r => {
      if (!r || !r.ok) return null;
      const x = await r.text(), t = r.headers.get('Content-Type') || 'application/json';
      try { if (JSON.parse(x).offline) return null; } catch { return null; }
      s.entries[chave] = {t, x};   // a próxima abertura já começa com esta
      return new Response(x, {headers: {'Content-Type': t, 'Cache-Control': 'no-store'}});
    }).catch(() => null);
    const r = copia ? await Promise.race([pedido, new Promise(ok => setTimeout(ok, Date.now() - mudouEm < 600000 ? 12000 : 3000, null))]) : await pedido;
    if (r) return r;
    if (copia?.x != null) return new Response(copia.x, {headers: {'Content-Type': copia.t, 'X-Copia': '1'}});
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    // Progresso do Reader: aceita e devolve o livro (fica salvo no aparelho pelo próprio player).
    const prog = /^\/balito-leitor\/api\/progress\/([a-f0-9-]{36})$/.exec(path);
    if (prog) { const b = readerBook(s, prog[1]); if (b) return json(b); }
    const rPc = await pcFetch(s, path + url.search, request);
    if (rPc) return rPc;
    return offline();
  }
  const key = path + url.search;
  let e = s.entries[key] || s.entries[path] || (path.endsWith('/') ? s.entries[path + 'index.html'] : null);
  if (!e && !url.search && !path.endsWith('/')) e = s.entries[path + '/'];
  if (!e) e = coverEntry(s, path);
  if (e) {
    if (e.x != null) return new Response(rewrite((path === '/' || path === '/index.html') && /html/.test(e.t) ? inicioComEstudio(e.x, s) : e.x, e.t), {headers: {'Content-Type': e.t + (/charset/.test(e.t) ? '' : '; charset=utf-8')}});
    const id = blobId(s, e.b);
    if (id) {
      const r = await driveFile(id, request, e.t);
      if (r && r.status < 300 && /text|javascript|json|svg/.test(e.t)) {
        let content = await r.text();
        if ((path === '/' || path === '/index.html') && /html/.test(e.t)) content = inicioComEstudio(content, s);
        return new Response(rewrite(content, e.t), {headers: {'Content-Type': e.t}});
      }
      // Rosto que não veio do Drive: tenta o PC logo abaixo (e, se nada der, a página tenta de novo).
      if (r && r.status >= 400 && /^image\//.test(e.t) && path !== '/api/people/face') { aquecer(s); return new Response(PLACEHOLDER, {headers: {'Content-Type': 'image/svg+xml'}}); }
      if (r && r.status < 400) return r;
      if (r && path !== '/api/people/face') return r;
    }
  }
  const book = /^\/balito-leitor\/api\/book\/([a-f0-9-]{36})$/.exec(path);
  if (book) { const b = readerBook(s, book[1]); return b ? json(b) : offline(404); }
  // Fallback universal para o PC: qualquer rota não encontrada no espelho (miniaturas de busca, previews, downloads.html, etc.)
  // tenta puxar direto do PC ligado antes de devolver placeholder ou página offline.
  if (/^\/api\/(video|media)$/.test(path)) {
    const redir = await pcMediaRedirect(s, path + url.search);
    if (redir) return redir;
  } else {
    const rPc = await pcFetch(s, path + url.search, request);
    if (rPc && rPc.status !== 502) {
      if ((path === '/' || path === '/index.html') && rPc.ok && /html/.test(rPc.headers.get('Content-Type') || '')) {
        return new Response(inicioComEstudio(await rPc.text(), s), {status: rPc.status, headers: {'Content-Type': 'text/html; charset=utf-8'}});
      }
      return rPc;
    }
  }
  if (path === '/api/people/face') return new Response(null, {status: 503});   // a página tenta de novo em alguns segundos
  if (/^\/balito-leitor\/api\/cover\//.test(path) || request.destination === 'image' || /\.(png|jpe?g|webp|gif|svg)$/i.test(path)) return new Response(PLACEHOLDER, {headers: {'Content-Type': 'image/svg+xml'}});
  if (isNav || request.destination === 'document') return offlinePage(path);
  // Falta na cópia deste aparelho: pode ser só uma cópia antiga. Espera a nova chegar do Drive e tenta mais uma vez
  // (antes a página mostrava "Conteúdo indisponível" e só funcionava ao abrir de novo).
  if (request.method === 'GET' && path !== '/api/perfis/audio' && /^\/api\/(perfis|people|photos|backups\/catalog)(\/|$)/.test(path)) {
    if ((manifestRefreshing || Date.now() - manifestCheckAt > 60000) && await refreshManifest(s)) return handle(request);
  }
  return offline();
}
// ---------- Atividade pela nuvem (2026-12-13) ----------
// A aba Atividade (Status) só via o que passava pelo PC. Agora o site da nuvem anota as páginas e jogos abertos
// no Firestore (progresso/<conta>/livros/atividade~<dia>) e o PC junta tudo na mesma lista (NUVEM-FIRESTORE.mjs).
const ATIV_PAGINAS = {'/': 'Início', '/drive.html': 'Meus arquivos', '/fotos.html': 'Galeria', '/jogos.html': 'Jogos', '/balitu-trap.html': 'Balitu Trap', '/balituflix/': 'Balitu Flix', '/balito-leitor/': 'Biblioteca de audiolivros', '/downloads.html': 'Balitu Download', '/status.html': 'Status', '/admin.html': 'Gestão', '/pessoas.html': 'Pessoas', '/ingles.html': 'Treino de Inglês', '/login-google/audiolivros.html': 'Biblioteca de audiolivros', '/musicas.html': 'Músicas', '/perfis.html': 'Perfis', '/voice.html': 'Vozes', '/xadrez.html': 'Xadrez', '/familia.html': 'Família', '/conversa-familia.html': 'Conversa da família', '/videos.html': 'Vídeos', '/novidades.html': 'Novidades', '/backups.html': 'Backups', '/backups-celulares.html': 'Backups dos celulares'};
let ativFila = [], ativEnvio = null, ativUltimo = null;
function ativAcao(req) {
  if (req.method !== 'GET' || /HeadlessChrome/i.test(self.navigator?.userAgent || '')) return null;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return null;
  let p = u.pathname.replace(/\/index\.html$/, '/');
  if (p === '/api/games/file') return 'Abriu um jogo de console';
  if (req.mode !== 'navigate') return null;
  if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += ATIV_PAGINAS[p + '/'] ? '/' : '.html';
  return ATIV_PAGINAS[p] ? 'Abriu ' + ATIV_PAGINAS[p] : null;
}
function ativRegistrar(acao) {
  const at = Date.now(), l = ativUltimo;
  if (l && l.action === acao && at - l.at < 5000) return null;
  ativUltimo = {at, action: acao}; ativFila.push(ativUltimo);
  if (!ativEnvio) ativEnvio = new Promise(r => setTimeout(r, 8000)).then(ativEnviar).finally(() => { ativEnvio = null; });
  return ativEnvio;
}
// O que está ouvindo (2026-12-13): o áudio dos audiolivros da família vem do Drive, sem passar pelo PC.
const ativVistos = new Map();
async function ativOuvindo(id) {
  if (/HeadlessChrome/i.test(self.navigator?.userAgent || '')) return;
  const b = (await booksLive()).get(id); if (!b?.title) return;
  const acao = 'Ouvindo: ' + b.title, at = Date.now();
  if (at - (ativVistos.get(acao) || 0) < 1800000) return;
  ativVistos.set(acao, at);
  return ativRegistrar(acao);
}
async function ativEnviar() {
  const s = await loadState(), user = s?.fb?.user;
  if (!user) { ativFila = []; return; }
  const lote = ativFila.splice(0);
  if (!lote.length) return;
  try {
    const caminho = progCol(s) + '/' + encodeURIComponent('atividade~' + new Date().toISOString().slice(0, 10));
    const atual = docJson(await fsCall('GET', caminho)) || {};
    await fsPut(caminho, {itens: [...(atual.itens || []), ...lote].slice(-500), updatedAt: Date.now()});
  } catch { ativFila.unshift(...lote.slice(-100)); }
}
self.addEventListener('fetch', e => {
  try { const a = ativAcao(e.request), w = a && ativRegistrar(a); if (w) e.waitUntil(w.catch(() => {})); } catch {}
  try { const ou = e.request.method === 'GET' && /^\/balito-leitor\/api\/audio\/([a-f0-9-]{36})$/.exec(new URL(e.request.url).pathname); if (ou) e.waitUntil(ativOuvindo(ou[1]).catch(() => {})); } catch {}
  if (e.request.method === 'POST' && /\/(api\/audiobooks\/remove|balito-leitor\/api\/drama\/jobs\/[^/]+\/delete)$/.test(new URL(e.request.url).pathname)) { liveBooks = null; liveBooksAt = 0; }
  // Pedidos da página direto para o PC passam sem o service worker. Com o Tailscale ligado no aparelho, o endereço
  // do PC é da rede local: o Chrome só pergunta "permitir acesso à rede local?" quando o pedido sai da própria página
  // (vindo daqui, ele era bloqueado em silêncio e fotos, rostos e fotos de cada pessoa não chegavam).
  if (/\.ts\.net$/i.test(new URL(e.request.url).hostname)) return;
  const p = handle(e.request).catch(() => offline());
  // Excluiu um livro: a biblioteca relê o catálogo depois que o PC tirou o livro do Firebase.
  if (e.request.method === 'POST' && /\/(api\/audiobooks\/remove|balito-leitor\/api\/drama\/jobs\/[^/]+\/delete)$/.test(new URL(e.request.url).pathname)) p.then(() => { liveBooks = null; liveBooksAt = 0; }).catch(() => {});
  e.respondWith(p);
  // Diagnóstico (2026-12-14): página aberta sem vir do PC avisa o PC o motivo (fica no paginas-nuvem-registro.log).
  if (e.request.mode === 'navigate') e.waitUntil(p.then(async r => { if (r && r.headers.get('X-Balitu-De') !== 'pc' && !r.headers.get('X-Balitu-Pagina')) {   /* página montada do código novo (GitHub) não é cópia velha */ const s = await loadState(); if (s) await pcFetch(s, '/nuvem/diagnostico-copia/' + encodeURIComponent(navMotivo) + '/pcfora-' + Math.max(0, pcDownUntil - Date.now()) + '/sessao-' + (pcSession ? 1 : 0) + '/pagina' + new URL(e.request.url).pathname, null, 8000, true); } }).catch(() => {}));
  // Mantém vivo o download do audiolivro para o aparelho.
  e.waitUntil(p.then(() => Promise.all([...downloading.values(), galGuardando])).catch(() => {}));
});
