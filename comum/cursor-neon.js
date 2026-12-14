/* Cursor neon do Balitu Database (2026-12-10, pedido do Alaor).
   Só no computador (mouse): seta azul tecnológica + anel neon fino que segue o mouse,
   cresce sobre o que dá para clicar e faz uma onda curta no clique.
   Celular/tablet (toque) não muda nada. Em tela cheia (Flix, jogos) volta o cursor normal. */
(() => {
  'use strict';
  if (window.__cursorNeon) return; window.__cursorNeon = true;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  if (!mouse.matches) return;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const svg = (ativo) => {
    const corA = ativo ? '#9ff6ff' : '#3de8ff', corB = ativo ? '#4f8dff' : '#2f6bff';
    const s = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${corA}"/><stop offset="1" stop-color="${corB}"/></linearGradient></defs>
<path d="M4 3 L4 22.5 L9.2 17.6 L12.7 24.8 L15.9 23.3 L12.5 16.2 L19.6 16.2 Z" fill="${corA}" opacity=".28" transform="translate(.6 .6) scale(1.04)"/>
<path d="M4 3 L4 22.5 L9.2 17.6 L12.7 24.8 L15.9 23.3 L12.5 16.2 L19.6 16.2 Z" fill="url(#g)" stroke="#06102a" stroke-width="1.3" stroke-linejoin="round"/>
<path d="M6.2 8.2 L6.2 16.8 M6.2 8.2 L12.4 14.2" stroke="#e9fdff" stroke-width=".9" stroke-linecap="round" opacity=".85" fill="none"/>
${ativo ? '<circle cx="21.5" cy="21.5" r="2.2" fill="#3de8ff" stroke="#06102a" stroke-width=".8"/>' : ''}
</svg>`;
    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}") 4 3`;
  };
  const clicavel = 'a[href],button:not(:disabled),[role=button],[role=tab],[role=link],label,select,summary,input[type=button],input[type=submit],input[type=checkbox],input[type=radio],input[type=range],input[type=file],[onclick],.botao,.card,[data-dica],[tabindex]:not([tabindex="-1"])';
  const texto = 'input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]),textarea,[contenteditable=""],[contenteditable=true]';

  const css = document.createElement('style');
  css.id = 'cursor-neon-css';
  css.textContent = `
html.cursor-neon, html.cursor-neon *{cursor:${svg(false)}, auto !important}
html.cursor-neon :is(${clicavel}), html.cursor-neon :is(${clicavel}) *{cursor:${svg(true)}, pointer !important}
html.cursor-neon :is(${texto}){cursor:text !important}
#cursor-neon-anel,.cursor-neon-onda{position:fixed;left:0;top:0;pointer-events:none;z-index:2147483646;border-radius:50%;box-sizing:border-box}
#cursor-neon-anel{width:30px;height:30px;margin:-15px 0 0 -15px;border:1.5px solid rgba(61,232,255,.75);
 box-shadow:0 0 8px rgba(61,232,255,.45),inset 0 0 6px rgba(61,232,255,.25);opacity:0;
 transition:opacity .25s,width .22s ease,height .22s ease,margin .22s ease,border-color .22s,box-shadow .22s}
#cursor-neon-anel.ver{opacity:1}
#cursor-neon-anel.sobre{width:44px;height:44px;margin:-22px 0 0 -22px;border-color:rgba(120,160,255,.9);
 box-shadow:0 0 12px rgba(90,140,255,.55),inset 0 0 8px rgba(61,232,255,.3)}
#cursor-neon-anel.apertado{width:22px;height:22px;margin:-11px 0 0 -11px}
#cursor-neon-anel::after{content:"";position:absolute;inset:-5px;border-radius:50%;border:1px solid transparent;
 border-top-color:rgba(61,232,255,.55);animation:cursorNeonGira 2.4s linear infinite}
#cursor-neon-anel.sobre::after{border-top-color:rgba(150,180,255,.8);animation-duration:1.1s}
@keyframes cursorNeonGira{to{transform:rotate(360deg)}}
.cursor-neon-onda{width:16px;height:16px;margin:-8px 0 0 -8px;border:1.5px solid rgba(61,232,255,.85);
 box-shadow:0 0 10px rgba(61,232,255,.5);animation:cursorNeonOnda .5s ease-out forwards}
@keyframes cursorNeonOnda{to{transform:var(--p) scale(3.4);opacity:0}}
@media (prefers-reduced-motion: reduce){#cursor-neon-anel::after{animation:none}#cursor-neon-anel{transition:opacity .2s}}
`;
  (document.head || document.documentElement).appendChild(css);
  const raiz = document.documentElement;
  raiz.classList.add('cursor-neon');

  const anel = document.createElement('div');
  anel.id = 'cursor-neon-anel';
  anel.setAttribute('aria-hidden', 'true');
  const pronto = () => document.body && !anel.isConnected && document.body.appendChild(anel);
  if (document.body) pronto(); else document.addEventListener('DOMContentLoaded', pronto);

  let alvoX = -100, alvoY = -100, x = -100, y = -100, quadro = 0;
  const passo = () => {
    quadro = 0;
    const k = calmo ? 1 : 0.28;
    x += (alvoX - x) * k; y += (alvoY - y) * k;
    if (Math.abs(alvoX - x) < 0.3 && Math.abs(alvoY - y) < 0.3) { x = alvoX; y = alvoY; }
    anel.style.transform = `translate3d(${x}px,${y}px,0)`;
    if (x !== alvoX || y !== alvoY) quadro = requestAnimationFrame(passo);
  };
  const mover = () => { if (!quadro) quadro = requestAnimationFrame(passo); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') { anel.classList.remove('ver'); return; }
    if (!raiz.classList.contains('cursor-neon')) return;
    alvoX = e.clientX; alvoY = e.clientY;
    if (!anel.classList.contains('ver')) { x = alvoX; y = alvoY; anel.classList.add('ver'); }
    const sobre = e.target instanceof Element && e.target.closest(clicavel) && !e.target.closest(texto);
    anel.classList.toggle('sobre', !!sobre);
    mover();
  }, {passive: true});
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || !raiz.classList.contains('cursor-neon')) return;
    anel.classList.add('apertado');
    if (calmo || !document.body) return;
    const onda = document.createElement('div');
    onda.className = 'cursor-neon-onda';
    onda.style.setProperty('--p', `translate3d(${e.clientX}px,${e.clientY}px,0)`);
    onda.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
    document.body.appendChild(onda);
    setTimeout(() => onda.remove(), 600);
  }, {passive: true});
  addEventListener('pointerup', () => anel.classList.remove('apertado'), {passive: true});
  document.addEventListener('mouseleave', () => anel.classList.remove('ver'));
  addEventListener('blur', () => anel.classList.remove('ver'));

  // Tela cheia (Flix, jogos): o player cuida do cursor (inclusive esconder); o anel some.
  const telaCheia = () => {
    const cheia = !!(document.fullscreenElement || document.webkitFullscreenElement);
    raiz.classList.toggle('cursor-neon', !cheia);
    if (cheia) anel.classList.remove('ver');
    else if (!anel.isConnected) pronto();
  };
  document.addEventListener('fullscreenchange', telaCheia);
  document.addEventListener('webkitfullscreenchange', telaCheia);
  mouse.addEventListener?.('change', (m) => { if (!m.matches) { raiz.classList.remove('cursor-neon'); anel.remove(); } });
})();
