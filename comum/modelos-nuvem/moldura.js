// Gerado pelo SINCRONIZAR-CODIGO-COMUM.mjs a partir de lib/nav-html.mjs e lib/balituflix-abertura.mjs. Não edite aqui.
(function(){
const n = (function(){
// Moldura comum de todas as páginas do Balitu Database: a barra de navegação de baixo, os ícones e o visual Neon.
// Esta é a ÚNICA definição da barra. O servidor a coloca em toda página que entrega; o nav.js do navegador
// só a pede em /api/nav quando alguma página chegou sem ela.
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

// Ícones desenhados (iguais em qualquer aparelho, ao contrário dos emoji).
const icons = {
  home: svg('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  flix: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l5 3-5 3z"/>'),
  reader: svg('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>'),
  games: svg('<rect x="2" y="8" width="20" height="10" rx="5"/><path d="M7 13h4M9 11v4M16 12h.01M18 14h.01"/>'),
  photos: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-8 8"/>'),
  draw: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/><path d="m15 5 4 4"/>'),
  chess: svg('<circle cx="12" cy="6" r="3"/><path d="M9.5 9h5M10 9c0 4-2 6-3 9h10c-1-3-3-5-3-9M6 21h12"/>'),
  books: svg('<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11v17H5.5A2.5 2.5 0 0 0 3 22z"/><path d="M21 5.5A2.5 2.5 0 0 0 18.5 3H13v17h5.5a2.5 2.5 0 0 1 2.5 2z"/><path d="M6 7h2M6 11h2M16 7h2M16 11h2"/>'),
  voice: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  backup: svg('<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.5 4.5 0 0 0 7 18z"/><path d="M12 16v-5m-2.5 2.5L12 11l2.5 2.5"/>'),
  drive: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  pc: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  status: svg('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  admin: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  more: svg('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  app: svg('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M12 7v7m-2.5-2.5L12 14l2.5-2.5"/>'),
  download: svg('<path d="M12 4v11m-4-4l4 4 4-4M5 20h14"/>'),
  words: svg('<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12.5h5"/>'),
  people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5a5 5 0 0 1 4.5 5.5"/>')
};

// As abas, na ordem. "on" diz em quais endereços a aba fica acesa.
function navTabs(grants = []) {
  const tabs = [{href: '/', icon: 'home', label: 'Início', on: p => p === '/' || p === '/index.html'}];
  if (grants.includes('balituflix')) tabs.push({href: '/balituflix/', icon: 'flix', label: 'Flix', on: p => p.startsWith('/balituflix')});
  tabs.push({href: '/balito-leitor/', icon: 'reader', label: 'Reader', on: p => p.startsWith('/balito-leitor')});
  if (grants.includes('games')) tabs.push({href: '/jogos.html', icon: 'games', label: 'Jogos', on: p => p === '/jogos.html' || p.startsWith('/balitu-trap') || p.startsWith('/balitu-online') || p === '/balitubtrap' || p === '/balitutrap'});
  if (grants.includes('photos')) tabs.push({href: '/fotos.html', icon: 'photos', label: 'Fotos', on: p => p === '/fotos.html'});
  tabs.push({href: '/balitu-books.html', icon: 'books', label: 'Balitu Books', on: p => p === '/balitu-books.html'});
  return tabs;
}

function moreTabs(grants = [], role = '') {
  const tabs = [{href:'/meu-status.html',icon:'status',label:'Meu status',on:p=>p==='/meu-status.html'}];
  tabs.push({href:'/rabiscalitu.html',icon:'draw',label:'Rabiscalitu',on:p=>p==='/rabiscalitu.html'});
  tabs.push({href:'/musicas.html',icon:'music',label:'Músicas',on:p=>p==='/musicas.html'});
  if (grants.includes('photos')) {
    tabs.push({href:'/pessoas.html',icon:'people',label:'Rostos',on:p=>p==='/pessoas.html'});
    tabs.push({href:'/novidades.html',icon:'status',label:'Novidades',on:p=>p==='/novidades.html'});
    tabs.push({href:'/organizacao.html',icon:'photos',label:'Organização da galeria',on:p=>p==='/organizacao.html'});
  }
  if (grants.includes('streaming')) {
    tabs.push({href:'/perfis.html',icon:'people',label:'Pessoas',on:p=>p==='/perfis.html'});
    tabs.push({href:'/familia.html',icon:'people',label:'Árvore da família',on:p=>p==='/familia.html'});
    tabs.push({href:'/conversa-familia.html',icon:'words',label:'Conversas',on:p=>p==='/conversa-familia.html'});
    tabs.push({href:'/voice.html',icon:'voice',label:'Áudios',on:p=>p==='/voice.html'});
    tabs.push({href:'/backups-celulares.html',icon:'backup',label:'Backups dos celulares',on:p=>p==='/backups-celulares.html'});
  }
  if (grants.includes('files')) {
    tabs.push({href:'/drive.html',icon:'drive',label:'Arquivos',on:p=>p==='/drive.html'});
    tabs.push({href:'/backups.html',icon:'backup',label:'Backups',on:p=>p==='/backups.html'});
    tabs.push({href:'/paginas.html',icon:'words',label:'Páginas',on:p=>p==='/paginas.html'});
  }
  if (role === 'master') {
    tabs.push({href:'/sentinela.html',icon:'flix',label:'Sentinela',on:p=>p==='/sentinela.html'});
    tabs.push({href:'/status.html',icon:'status',label:'Status',on:p=>p==='/status.html'});
    tabs.push({href:'/status-usuarios.html',icon:'people',label:'Status dos usuários',on:p=>p==='/status-usuarios.html'});
    tabs.push({href:'/admin.html',icon:'admin',label:'Usuários e acessos',on:p=>p==='/admin.html'});
    tabs.push({href:'/conferir-duplicidades.html',icon:'photos',label:'Revisar duplicidades',on:p=>p==='/conferir-duplicidades.html'});
  }
  return tabs;
}

const navCss = `
#bnav{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#090d22f2;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-top:1px solid #3de8ff;display:flex;justify-content:space-around;padding:6px 6px calc(8px + env(safe-area-inset-bottom));font:500 11px/1.2 Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#9fb0d9;text-align:center}
#bnav a,#bnav button{flex:1;min-height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:2px 0;color:inherit;text-decoration:none;background:none;border:0;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
#bnav svg{width:21px;height:21px;display:block}
#bnav .on{color:#3de8ff;font-weight:600}
#bnav a:focus-visible,#bnav summary:focus-visible{outline:2px solid #3de8ff;outline-offset:-2px;border-radius:4px}
#bnav .bnav-more{position:relative;flex:1;min-width:0}
#bnav .bnav-more>summary{list-style:none;min-height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:2px 0;cursor:pointer;-webkit-tap-highlight-color:transparent}
#bnav .bnav-more>summary::-webkit-details-marker{display:none}
#bnav .bnav-menu{position:absolute;right:0;bottom:calc(100% + 8px);width:min(280px,84vw);max-height:min(62vh,460px);overflow:auto;overscroll-behavior:contain;padding:8px;background:#090d22f5;border:1px solid #3de8ff;border-radius:14px;box-shadow:0 10px 32px #000b;text-align:left}
#bnav .bnav-menu a{flex:none;width:100%;min-height:48px;display:flex;flex-direction:row;justify-content:flex-start;gap:12px;padding:8px 12px;border-radius:10px;text-align:left;font-size:14px}
#bnav .bnav-menu a svg{flex:none;width:21px;height:21px}
#bnav .bnav-menu a:hover,#bnav .bnav-menu a:focus-visible{background:#17233b;color:#3de8ff}
#bnav .bnav-more[open]>summary{color:#3de8ff}
body.has-bnav{padding-bottom:calc(66px + env(safe-area-inset-bottom)) !important}
body.has-bnav #toast,body.has-bnav .toast,body.has-bnav [id*=toast i],body.has-bnav [class*=toast i],body.has-bnav .snackbar,body.has-bnav .notification{bottom:calc(84px + env(safe-area-inset-bottom)) !important;z-index:2147483002 !important}
@media(max-width:680px){
body.has-bnav button,body.has-bnav [role=button],body.has-bnav select,body.has-bnav input:not([type=checkbox]):not([type=radio]):not([type=hidden]),body.has-bnav textarea,body.has-bnav summary,body.has-bnav .btn,body.has-bnav .botao,body.has-bnav .back,body.has-bnav .hero-button{min-height:44px}
body.has-bnav a:focus-visible,body.has-bnav button:focus-visible,body.has-bnav select:focus-visible,body.has-bnav input:focus-visible,body.has-bnav textarea:focus-visible,body.has-bnav summary:focus-visible{outline:2px solid #3de8ff;outline-offset:2px}
}`;

function navHtml(grants = [], pathname = '/', role = '') {
  const link = t => '<a href="' + t.href + '"' + (t.external ? ' target="_blank" rel="noopener"' : '') + (t.on(pathname) ? ' class="on" aria-current="page"' : '') + '>' + icons[t.icon] + '<span>' + t.label + '</span></a>';
  const extras = moreTabs(grants, role), activeMore = extras.some(t => t.on(pathname));
  const more = extras.length ? '<details class="bnav-more"><summary' + (activeMore ? ' class="on"' : '') + ' aria-label="Mais áreas do Balitu Database" title="Mais áreas">' + icons.more + '<span>Mais</span></summary><div class="bnav-menu" aria-label="Mais áreas do Balitu Database">' + extras.map(link).join('') + '</div></details>' : '';
  return '<nav id="bnav" aria-label="Navegação principal">' + navTabs(grants).map(link).join('') + more + '</nav>';
}

// Nome curto da página, para o visual poder acertar detalhes de cada uma: <html data-pg="fotos">.
const pageKey = pathname => (String(pathname || '/').replace(/^\/+|\/+$/g, '').replace(/\.html$/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'home');
// Visual Neon: a fonte dos títulos e a folha única de estilo, que entra depois dos estilos da própria página.
// A página inicial tem temas próprios (escolhidos pela pessoa), então recebe só a fonte.
const fonts = '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&display=swap">';
// O Reader, o Flix e o PC Control são aplicativos à parte, com visual próprio: recebem só a barra.
const outroApp = key => /^(balito-leitor|balituflix|pc|balito-store)(-|$)/.test(key);
const skinFor = key => outroApp(key) ? '' : fonts + (key === 'home' ? '' : '<link rel="stylesheet" href="/neon.css?v=1">');

// Dados locais antigos ficam separados por conta durante a migração; os jogos novos sincronizam pelo serviço da conta.
// No site da nuvem (github.io) a página é uma "foto" de outra conta: lá vale o e-mail de quem entrou.
function memoriaDaConta(user, nova) {
  const js = `(function(){try{var L=localStorage,U=${JSON.stringify(String(user || ''))},N=${nova ? 'true' : 'false'};
if(/github\.io$/.test(location.hostname)){var e=L.getItem('bal-nuvem-email');if(e){U='g:'+e.toLowerCase();try{N=!!(JSON.parse(L.getItem('bal-nuvem-sessao')||'{}')||{}).novo}catch(x){N=false}}}
if(!U)return;var A=L.getItem('balitu-ls-dono');if(A===U)return;
 var F=['balitu-audiolivro-recente','balitu-jogos-recentes','balitu-jogos-dispensados','balitu-games-favoritos','balitu-games-favoritos-dados','balitu-producoes'],ks=[];
for(var i=0;i<L.length;i++){var k=L.key(i);if(k&&(F.indexOf(k)>=0||k.indexOf('locadora-')===0))ks.push(k)}
if(A||N){var g={};ks.forEach(function(k){g[k]=L.getItem(k)});L.setItem('balitu-ls-de:'+(A||'?'),JSON.stringify(g));ks.forEach(function(k){L.removeItem(k)});
var m=null;try{m=JSON.parse(L.getItem('balitu-ls-de:'+U)||'null')}catch(x){}if(m)for(var k2 in m)if(m[k2]!==null)L.setItem(k2,m[k2])}
L.setItem('balitu-ls-dono',U)}catch(x){}})();`;
  return '<script>' + js.replace(/\n/g, '') + '</script>';
}

function withNavigation(html, account, grants = [], pathname = '/') {
  if (!account || typeof html !== 'string' || !html.includes('<html') || html.includes('id="bnav"')) return html;
  const nav = '<style>' + navCss + '</style>' + navHtml(grants, pathname, account?.role);
  const activityScript = '<script src="/database-activity.js?v=2" defer></script><script src="/novidades-ajuda.js?v=4" defer></script><script src="/cursor-neon.js?v=1" defer></script><script src="/balitu-presenca.js?v=14" defer></script>';
  const bootstrap = '<script>window.BALITU_ME=' + JSON.stringify({user: account.user, role: account.role, permissions: grants}).replaceAll('<', '\\u003c') + ';</script>';
  // Saguão dos jogos (quem está online, convites, bolinha azul em "Jogos") em todas as páginas do PC. Na nuvem quem carrega é o offline.js.
  const saguao = grants.includes('games') && !html.includes('/jogar-junto.js') ? "<script>if(!/github\\.io$/.test(location.hostname)){var jj=document.createElement('script');jj.src='/jogar-junto.js?v=59';document.head.appendChild(jj)}</script>" : '';
  const key = pageKey(pathname);
  html = html.replace(/<html([^>]*)>/i, (all, attrs) => attrs.includes('data-pg=') ? all : '<html' + attrs + ' data-pg="' + key + '">');
  if (!html.includes("'balitu-ls-dono'")) html = /<head[^>]*>/i.test(html) ? html.replace(/<head([^>]*)>/i, (h) => h + memoriaDaConta(account.user, account.auto)) : memoriaDaConta(account.user, account.auto) + html;
  html = html.replace(/<body([^>]*)>/i, (all, attrs) => '<body' + (attrs.includes('class=') ? attrs.replace(/class="([^"]*)"/, 'class="$1 has-bnav"') : attrs + ' class="has-bnav"') + '>' + nav + bootstrap + activityScript + saguao);
  if (!/<body/i.test(html)) html = html.replace('</style>', '</style><body class="has-bnav">' + nav + bootstrap);
  if (skinFor(key) && !html.includes('fonts.googleapis.com/css2?family=Chakra+Petch')) html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, skinFor(key) + '</head>') : html.replace('</style>', '</style>' + skinFor(key));
  return html;
}

return {withNavigation, navHtml, navCss, memoriaDaConta};
})();
const a = (function(){
// Abertura da BalituFlix (2026-12-12): o símbolo do Balitu aparece na hora, como a vinheta da Netflix, e só sai
// quando o catálogo e as capas da primeira tela estão prontos. O resto das capas continua baixando por trás.
// Vai embutida na página (sem arquivo à parte) para aparecer antes de qualquer download e valer também na nuvem.
const css = `
#bf-ab{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;background:radial-gradient(circle at 50% 44%,#1a1f45 0,#090d22 46%,#04060f 100%);transition:opacity .45s ease;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent}
#bf-ab.sai{opacity:0;pointer-events:none}
#bf-ab.sai .bf-s{transform:scale(2.6);transition:transform .5s cubic-bezier(.6,0,.9,.4)}
html.bf-abrindo,html.bf-abrindo body{overflow:hidden!important}
html.bf-abrindo body>*:not(#bf-ab){visibility:hidden!important}
#bf-ab~#bnav{visibility:hidden!important}
#bf-ab .bf-s{width:min(34vw,150px);height:auto;overflow:visible;filter:drop-shadow(0 0 34px rgba(229,57,53,.35))}
#bf-ab .bf-q{transform-box:fill-box;transform-origin:center;animation:bf-q .6s cubic-bezier(.2,1.5,.4,1) both}
#bf-ab .bf-q:nth-child(1){--x:-60px;--y:-60px}#bf-ab .bf-q:nth-child(2){--x:60px;--y:-60px;animation-delay:.08s}
#bf-ab .bf-q:nth-child(3){--x:-60px;--y:60px;animation-delay:.16s}#bf-ab .bf-q:nth-child(4){--x:60px;--y:60px;animation-delay:.24s}
#bf-ab .bf-p{transform-box:fill-box;transform-origin:center;animation:bf-p 1.5s ease-in-out .9s infinite}
#bf-ab .bf-n{font:800 clamp(30px,9vw,52px)/1 "Segoe UI",Arial,sans-serif;letter-spacing:-.045em;color:#fff;animation:bf-n .55s ease-out .4s both}
#bf-ab .bf-n b{font-weight:800;background:linear-gradient(100deg,#ff445c,#ff8a62);-webkit-background-clip:text;background-clip:text;color:transparent}
#bf-ab .bf-b{width:min(46vw,190px);height:3px;border-radius:3px;background:rgba(255,255,255,.13);overflow:hidden;animation:bf-n .5s ease-out .7s both}
#bf-ab .bf-b i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff445c,#ff8a62);transform:scaleX(.06);transform-origin:left;transition:transform .35s ease-out}
#bf-ab .bf-pct{margin-top:-18px;color:#c9cce0;font:600 12px/1 "Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:.04em}
@keyframes bf-q{from{opacity:0;transform:translate(var(--x),var(--y)) scale(.3)}}
@keyframes bf-p{50%{transform:scale(1.28)}}
@keyframes bf-n{from{opacity:0;transform:translateY(12px)}}
@media (prefers-reduced-motion:reduce){#bf-ab *,#bf-ab.sai .bf-s{animation:none!important;transform:none;transition:none!important}}`;

const simbolo = `<svg class="bf-s" viewBox="0 0 96 96" aria-hidden="true"><g class="bf-q"><rect x="6" y="6" width="38" height="38" rx="10" fill="#1565c0"/><circle cx="31" cy="18" r="3.6" fill="#fff"/><path d="M13 35l9-11 6 7 4-4 6 8z" fill="#fff"/></g><g class="bf-q"><rect x="52" y="6" width="38" height="38" rx="10" fill="#e53935"/><path class="bf-p" d="M65 16l12 9-12 9z" fill="#fff"/></g><g class="bf-q"><rect x="6" y="52" width="38" height="38" rx="10" fill="#00897b"/><path d="M17 79h17a6 6 0 0 0 .5-12 9 9 0 0 0-17-2A7 7 0 0 0 17 79z" fill="#fff"/></g><g class="bf-q"><rect x="52" y="52" width="38" height="38" rx="10" fill="#fb8c00"/><path d="M71 62v14M71 62l7 3" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/><circle cx="67" cy="77" r="4.2" fill="#fff"/></g></svg>`;

// Roda no navegador. MINIMO: a animação não é cortada no meio; MAXIMO: internet ruim nunca prende a pessoa na abertura.
function abertura() {
  var MINIMO = 1500, MAXIMO = 9000, CAPAS = 5000;
  var h = document.documentElement, tela = document.getElementById('bf-ab'), barra = tela.querySelector('.bf-b'), faixa = barra.querySelector('i'), percentual = tela.querySelector('.bf-pct');
  var inicio = performance.now(), saiu = false, pediu = false;
  h.classList.add('bf-abrindo');
  function andar(p) { var n = Math.max(.06, Math.min(1, p)); faixa.style.transform = 'scaleX(' + n + ')'; percentual.textContent = Math.round(n * 100) + '%'; barra.setAttribute('aria-valuenow', String(Math.round(n * 100))); }
  function sair() {
    if (saiu) return; saiu = true; clearInterval(olho); andar(1);
    h.classList.remove('bf-abrindo'); tela.classList.add('sai');
    setTimeout(function () { tela.remove(); }, 600);
  }
  function pronto() { setTimeout(sair, Math.max(0, MINIMO - (performance.now() - inicio))); }
  function espera(img) {
    return new Promise(function (ok) {
      if (img.complete && img.currentSrc) return ok();
      img.addEventListener('load', ok, {once: true}); img.addEventListener('error', ok, {once: true});
    });
  }
  function carregar() {
    var imgs = [].slice.call(document.querySelectorAll('#rows img')), limite = innerHeight * 2;
    var primeiras = imgs.filter(function (i) { return i.getBoundingClientRect().top < limite; }).slice(0, 24);
    var resto = imgs.filter(function (i) { return primeiras.indexOf(i) < 0; });
    primeiras.forEach(function (i) { i.loading = 'eager'; try { i.fetchPriority = 'high'; } catch (e) {} });
    var lista = primeiras.map(espera), fundo = /url\(["']?([^"')]+)/.exec(document.getElementById('hero').style.getPropertyValue('--hero'));
    if (fundo) { var f = new Image(); f.src = fundo[1]; lista.push(espera(f)); }
    var feitas = 0;
    lista.forEach(function (p) { p.then(function () { andar(.3 + .7 * ++feitas / lista.length); }); });
    andar(.3);
    Promise.race([Promise.all(lista), new Promise(function (ok) { setTimeout(ok, CAPAS); })]).then(function () {
      pronto();
      // As outras capas vêm por trás, 4 por vez, para já estarem prontas quando a pessoa rolar a tela.
      if (navigator.connection && navigator.connection.saveData) return;
      function proxima() { var i = resto.shift(); if (!i) return; i.loading = 'eager'; espera(i).then(proxima); }
      for (var n = 0; n < 4; n++) proxima();
    });
  }
  var olho = setInterval(function () {
    if (document.querySelector('dialog[open]')) return sair();   // veio de "Continue assistindo": vai direto ao vídeo
    if (pediu) return;
    if (document.querySelector('#rows .card')) { pediu = true; carregar(); }
    else if (document.querySelector('#rows .empty')) { pediu = true; pronto(); }
    else andar(Math.min(.25, (performance.now() - inicio) / 12000));
  }, 40);
  setTimeout(sair, MAXIMO);
  tela.addEventListener('click', sair);
}

function comAbertura(page) {
  return page.replace('</head>', () => `<style id="bf-ab-css">${css}</style></head>`)
    .replace(/<body([^>]*)>/, (m) => `${m}<div id="bf-ab" role="status" aria-label="Carregando a BalituFlix">${simbolo}<div class="bf-n" aria-hidden="true">BALITU<b>FLIX</b></div><div class="bf-b" role="progressbar" aria-label="Carregamento inicial" aria-valuemin="0" aria-valuemax="100" aria-valuenow="6"><i></i></div><div class="bf-pct">6%</div></div><script>(${abertura.toString()})()</script>`);
}

return {comAbertura};
})();
return {...n, ...a};
})()
