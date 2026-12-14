// Gerado pelo SINCRONIZAR-CODIGO-COMUM.mjs a partir de lib/nav-html.mjs. Não edite aqui.
(function(){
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
  chess: svg('<circle cx="12" cy="6" r="3"/><path d="M9.5 9h5M10 9c0 4-2 6-3 9h10c-1-3-3-5-3-9M6 21h12"/>'),
  voice: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  backup: svg('<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.5 4.5 0 0 0 7 18z"/><path d="M12 16v-5m-2.5 2.5L12 11l2.5 2.5"/>'),
  drive: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  pc: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  status: svg('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  admin: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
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
  // O Xadrez do Alisson abre dentro do site (public/xadrez.html), para a barra de baixo continuar na tela.
  tabs.push({href: '/xadrez.html', icon: 'chess', label: 'Xadrez', on: p => p === '/xadrez.html'});
  return tabs;
}

const navCss = `
#bnav{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#090d22f2;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-top:1px solid #3de8ff;display:flex;justify-content:space-around;padding:6px 6px calc(8px + env(safe-area-inset-bottom));font:500 11px/1.2 Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#9fb0d9;text-align:center}
#bnav a,#bnav button{flex:1;min-height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:2px 0;color:inherit;text-decoration:none;background:none;border:0;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
#bnav svg{width:21px;height:21px;display:block}
#bnav .on{color:#3de8ff;font-weight:600}
#bnav a:focus-visible{outline:2px solid #3de8ff;outline-offset:-2px;border-radius:4px}
body.has-bnav{padding-bottom:calc(66px + env(safe-area-inset-bottom)) !important}
body.has-bnav #toast,body.has-bnav .toast,body.has-bnav [id*=toast i],body.has-bnav [class*=toast i],body.has-bnav .snackbar,body.has-bnav .notification{bottom:calc(84px + env(safe-area-inset-bottom)) !important;z-index:2147483002 !important}`;

function navHtml(grants = [], pathname = '/') {
  return '<nav id="bnav" aria-label="Navegação principal">' + navTabs(grants).map(t =>
    '<a href="' + t.href + '"' + (t.external ? ' target="_blank" rel="noopener"' : '') + (t.on(pathname) ? ' class="on" aria-current="page"' : '') + '>' + icons[t.icon] + '<span>' + t.label + '</span></a>').join('') + '</nav>';
}

// Nome curto da página, para o visual poder acertar detalhes de cada uma: <html data-pg="fotos">.
const pageKey = pathname => (String(pathname || '/').replace(/^\/+|\/+$/g, '').replace(/\.html$/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'home');
// Visual Neon: a fonte dos títulos e a folha única de estilo, que entra depois dos estilos da própria página.
// A página inicial tem temas próprios (escolhidos pela pessoa), então recebe só a fonte.
const fonts = '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&display=swap">';
// O Reader, o Flix e o PC Control são aplicativos à parte, com visual próprio: recebem só a barra.
const outroApp = key => /^(balito-leitor|balituflix|pc|balito-store)(-|$)/.test(key);
const skinFor = key => outroApp(key) ? '' : fonts + (key === 'home' ? '' : '<link rel="stylesheet" href="/neon.css?v=1">');

// "Continuar assistindo / jogando / ouvindo", favoritos e recentes ficam na memória do NAVEGADOR (localStorage),
// que é a mesma para todas as contas do aparelho. Este trecho roda antes de tudo em cada página: quando a conta muda,
// guarda os itens da conta anterior à parte e põe os da conta que entrou (conta nova começa vazia). 2026-12-11.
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
  const nav = '<style>' + navCss + '</style>' + navHtml(grants, pathname);
  const activityScript = '<script src="/database-activity.js?v=1" defer></script><script src="/novidades-ajuda.js?v=4" defer></script><script src="/cursor-neon.js?v=1" defer></script><script src="/balitu-presenca.js?v=8" defer></script>';
  const bootstrap = '<script>window.BALITU_ME=' + JSON.stringify({user: account.user, role: account.role, permissions: grants}).replaceAll('<', '\\u003c') + ';</script>';
  // Saguão dos jogos (quem está online, convites, bolinha azul em "Jogos") em todas as páginas do PC. Na nuvem quem carrega é o offline.js.
  const saguao = grants.includes('games') && !html.includes('/jogar-junto.js') ? "<script>if(!/github\\.io$/.test(location.hostname)){var jj=document.createElement('script');jj.src='/jogar-junto.js?v=41';document.head.appendChild(jj)}</script>" : '';
  const key = pageKey(pathname);
  html = html.replace(/<html([^>]*)>/i, (all, attrs) => attrs.includes('data-pg=') ? all : '<html' + attrs + ' data-pg="' + key + '">');
  if (!html.includes("'balitu-ls-dono'")) html = /<head[^>]*>/i.test(html) ? html.replace(/<head([^>]*)>/i, (h) => h + memoriaDaConta(account.user, account.auto)) : memoriaDaConta(account.user, account.auto) + html;
  html = html.replace(/<body([^>]*)>/i, (all, attrs) => '<body' + (attrs.includes('class=') ? attrs.replace(/class="([^"]*)"/, 'class="$1 has-bnav"') : attrs + ' class="has-bnav"') + '>' + nav + bootstrap + activityScript + saguao);
  if (!/<body/i.test(html)) html = html.replace('</style>', '</style><body class="has-bnav">' + nav + bootstrap);
  if (skinFor(key) && !html.includes('fonts.googleapis.com/css2?family=Chakra+Petch')) html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, skinFor(key) + '</head>') : html.replace('</style>', '</style>' + skinFor(key));
  return html;
}

return {withNavigation, navHtml, navCss, memoriaDaConta};
})()
