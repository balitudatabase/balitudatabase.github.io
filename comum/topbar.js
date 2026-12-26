// Aba superior padrão em todas as páginas do Balitu Database (visual Neon).
// App instalável: manifesto, ícone e service worker em todas as páginas.
(() => {
  if (window.top !== window || document.querySelector('link[rel=manifest]')) return;
  const add = (tag, attrs) => { const el = document.createElement(tag); Object.assign(el, attrs); document.head.append(el); };
  add('link', { rel: 'manifest', href: '/manifest.webmanifest' });
  add('link', { rel: 'apple-touch-icon', href: '/icons/icone-192.png' });
  if (!document.querySelector('meta[name=theme-color]')) add('meta', { name: 'theme-color', content: '#070a1a' });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js?rev=mobile-rom-memory-20261226', { scope: '/', updateViaCache: 'none' }).then(reg => reg.update().catch(() => {})).catch(() => {});
})();
(() => {
  if (window.__balituTop || window.top !== window) return; window.__balituTop = true;
  const p = location.pathname;
  if(document.querySelector('.drive-header')) return;
  // Ícone de cada área: quadro escuro com contorno ciano (a cor antiga de cada área virou o fundo do quadro).
  const ic = (bg, glyph) => `<svg class="bx-ic" viewBox="0 0 32 32" aria-hidden="true"><rect x=".75" y=".75" width="30.5" height="30.5" rx="4" fill="#0e1330" stroke="#3de8ff" stroke-width="1.5"/>${glyph.replaceAll(bg, '#0e1330')}</svg>`;
  const W = 'fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
  const icons = {
    photos: ic('#2f6fed', `<circle cx="21.5" cy="11" r="3" fill="#fff"/><path d="M5 25l7.5-9 5 6 3.5-4 6 7z" fill="#fff"/>`),
    flix: ic('#e50914', `<path d="M12 8.5v15l12-7.5z" fill="#fff"/>`),
    music: ic('#f28c28', `<path d="M13 22.5V9.5l11-2.5v13" ${W}/><circle cx="10.5" cy="22.5" r="3" fill="#fff"/><circle cx="21.5" cy="20" r="3" fill="#fff"/>`),
    phone: ic('#12a39a', `<rect x="10" y="5.5" width="12" height="21" rx="2.5" ${W}/><path d="M14.5 22.5h3" ${W}/>`),
    reader: ic('#7c4dff', `<path d="M6 9.5c3.5-1.5 7-1.5 10 1 3-2.5 6.5-2.5 10-1V24c-3.5-1.5-7-1.5-10 1-3-2.5-6.5-2.5-10-1z" ${W}/><path d="M16 10.5V25" ${W}/>`),
    drive: ic('#4f6185', `<path d="M5.5 10.5a2 2 0 012-2h5l2.5 2.5h9.5a2 2 0 012 2V23a2 2 0 01-2 2h-17a2 2 0 01-2-2z" fill="#fff"/>`),
    games: ic('#ffb300', `<path d="M9 11.5h14a4.5 4.5 0 014.3 5.8l-1.4 4.6a2.6 2.6 0 01-4.4 1l-2.5-2.9h-6l-2.5 2.9a2.6 2.6 0 01-4.4-1L4.7 17.3A4.5 4.5 0 019 11.5z" fill="#fff"/><path d="M10.5 14.5v4M8.5 16.5h4" stroke="#ffb300" stroke-width="2" stroke-linecap="round"/><circle cx="20.5" cy="15.5" r="1.3" fill="#ffb300"/><circle cx="23" cy="18" r="1.3" fill="#ffb300"/>`),
    status: ic('#1f9d55', `<path d="M4.5 17h5l2.5-6 4 11 3-8 2 3h6.5" ${W}/>`),
    admin: ic('#3d5a99', `<path d="M8 10h16M8 16h16M8 22h16" ${W}/><circle cx="12" cy="10" r="2.3" fill="#3d5a99" stroke="#fff" stroke-width="2"/><circle cx="20" cy="16" r="2.3" fill="#3d5a99" stroke="#fff" stroke-width="2"/><circle cx="14" cy="22" r="2.3" fill="#3d5a99" stroke="#fff" stroke-width="2"/>`),
    voice: ic('#7c3aed', `<rect x="12.5" y="6" width="7" height="12" rx="3.5" fill="#fff"/><path d="M9 15.5a7 7 0 0 0 14 0M16 22.5V26M12.5 26h7" ${W}/>`),
    db: '<img class="bx-ic" src="/logo.svg" alt="">'
  };
  const apps = [
    [/^\/balituflix/, 'Flix', 'flix'], [/^\/(fotos|videos|pessoas|conferir-duplicidades)\.html/, 'Photos', 'photos'], [/^\/musicas/, 'Music', 'music'],
    [/^\/voice\.html/, 'Voice', 'voice'], [/^\/backups(-celulares)?\.html/, 'Phone', 'phone'], [/^\/balito-leitor/, 'Reader', 'reader'], [/^\/drive\.html/, 'Drive', 'drive'],
    [/^\/jogos/, 'Games', 'games'], [/^\/status/, 'Status', 'status'], [/^\/(admin|organizacao)\.html/, 'Gestão', 'admin'],
    [/^\/(index\.html)?$/, 'Database', 'db'], [/^\/(paginas|novidades)\.html/, 'Database', 'db']
  ];
  const app = apps.find(([re]) => re.test(p)); if (!app) return;
  const [, name, key] = app;
  const css = `
.bx-top{background:#090d22!important;color:#eaf2ff!important;border-bottom:1px solid #2b3573!important;box-shadow:none!important;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 16px!important;min-height:56px;box-sizing:border-box}
.bx-top>.wrap,.bx-top>.wrap>.top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;width:100%;max-width:none}
.bx-top a,.bx-top strong,.bx-top small,.bx-top span,.bx-top h1{color:inherit}
.bx-brand{display:inline-flex!important;align-items:center;gap:9px;font:700 18px/1 "Chakra Petch",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif!important;text-transform:uppercase;letter-spacing:.04em!important;color:#eaf2ff!important;text-decoration:none!important;white-space:nowrap;margin:0!important;padding:0!important;background:none!important;border:0!important;flex:none}
.bx-brand b{color:#3de8ff;font-weight:700;text-shadow:0 0 14px #3de8ff73}
.bx-ic{width:30px!important;height:30px!important;border-radius:4px;flex:none;display:block}
.bx-top nav{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;flex:1;min-width:0}
.bx-top nav::-webkit-scrollbar{display:none}
.bx-top nav button,.bx-top nav a{border:1px solid #2b3573!important;background:none!important;color:#9fb0d9!important;border-radius:4px!important;padding:6px 12px!important;white-space:nowrap;font:500 13px/1.2 Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif!important;text-decoration:none!important;cursor:pointer}
.bx-top nav button.active,.bx-top nav a.active,.bx-top nav .on{background:#3de8ff!important;color:#04121a!important;border-color:#3de8ff!important;font-weight:700!important}
.bx-top input[type=search],.bx-top input:not([type]),.bx-top input[type=text]{background:transparent;color:#eaf2ff;border:0;outline:none}
.bx-top .search,.bx-top form.search,.bx-top label.search{background:#0e1330!important;border:1px solid #2b3573!important;border-radius:4px!important;color:#eaf2ff!important}
.bx-top .search input::placeholder{color:#9fb0d9}
.bx-top .bx-hide{display:none!important}
.bx-top{height:auto!important;gap:12px!important}
.bx-top .search,.bx-top .gx-search{order:50!important;flex:1 1 100%!important;width:100%!important;max-width:none!important;min-width:0!important;margin:0!important}
.bx-top form.search{background:none!important;border:0!important;border-radius:0!important;padding:0!important}
.bx-top form.search input{width:100%!important;background:#0e1330!important;border:1px solid #2b3573!important;border-radius:4px!important;color:#eaf2ff!important}
.bx-top .files-link{border:1px solid #2b3573!important;background:none!important;color:#9fb0d9!important;border-radius:4px!important;padding:6px 12px!important;text-decoration:none!important;font-size:13px!important;white-space:nowrap}
@media (max-width:600px){.bx-top{gap:8px;padding:8px 12px!important}.bx-brand{font-size:16px!important}.bx-ic{width:26px!important;height:26px!important}.bx-top .upload{padding:7px 12px!important;font-size:13px!important}}
.bx-home{font-size:24px!important;gap:10px!important}.bx-home b{color:#fff!important}.bx-home .bx-ic{width:34px!important;height:34px!important}
.bx-top .bx-sub{font-size:13px;color:#9fb0d9!important;white-space:nowrap}`;
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);
  const brand = () => { const a = document.createElement('a'); a.className = 'bx-brand'; a.href = '/'; a.setAttribute('aria-label', 'Balitu ' + name + ' — início'); a.innerHTML = icons[key] + 'Balitu <b>' + name + '</b>'; return a; };
  const apply = () => {
    if (document.querySelector('.bx-brand:not(.bx-home)')) return true;
    if (key === 'db' && /^\/(index\.html)?$/.test(p)) return true; // Início: mantém o layout original; só o nome com o ícone (feito no servidor).
    let head = [...document.querySelectorAll('body > header, header, .top, .topbar, .gx-top')].find(el => el.getBoundingClientRect().top < 160);
    const inner = head && head.querySelector('.top'); if (inner && (inner.querySelector('.brand, .logo, nav'))) head = inner;
    const b = brand();
    if (!head) { const h = document.createElement('header'); h.className = 'bx-top bx-new'; h.append(b); document.body.prepend(h); return true; }
    head.classList.add('bx-top');
    const old = head.querySelector('a.brand, .brand, .logo, .gx-top .brand') || (head.firstElementChild?.matches('a[href="/"]') ? head.firstElementChild : null);
    head.querySelectorAll('.back, .back-home').forEach(el => el.classList.add('bx-hide'));
    if (old) old.replaceWith(b); else (head.querySelector('.wrap > .top, .top') || head).prepend(b);
    bleed(head);
    if (!/Balitu/.test(document.title) || /Juca/.test(document.title)) document.title = 'Balitu ' + name;
    return true;
  };
  // Faz a aba ocupar a largura toda mesmo quando a página a colocou dentro de uma coluna centralizada.
  const bleed = el => { el.style.transition = 'none'; const fit = () => { el.style.marginLeft = el.style.marginRight = el.style.marginTop = ''; el.style.width = ''; el.style.maxWidth = ''; el.style.borderRadius = ''; const r = el.getBoundingClientRect(), W = document.documentElement.clientWidth; if (r.left > 1 && r.width < W - 2) { const par = el.parentElement, pc = getComputedStyle(par), pl = par.getBoundingClientRect().left + parseFloat(pc.paddingLeft || 0) + parseFloat(pc.borderLeftWidth || 0); el.style.marginLeft = (-pl) + 'px'; el.style.width = W + 'px'; el.style.maxWidth = 'none'; el.style.borderRadius = '0'; } const top = el.getBoundingClientRect().top + scrollY; if (top > 1 && top < 90) el.style.marginTop = (-top) + 'px'; }; fit(); addEventListener('resize', fit); addEventListener('load', fit); setTimeout(fit, 700); setTimeout(fit, 2000); };
  const go = () => { try { apply(); } catch (e) {} };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  // Algumas páginas (ex.: Reader) montam o topo depois de carregar.
  let n = 0; const t = setInterval(() => { if (++n > 20) return clearInterval(t); if (!document.querySelector('.bx-brand')) go(); }, 500);
})();
