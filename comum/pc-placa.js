// PC Control: mostra o que está usando a placa de vídeo do computador, só enquanto ela está em uso.
// O server.mjs coloca este arquivo na página do programa Balitu PC Control (no PC e na nuvem, em /pc/tela/).
(() => {
  const css = document.createElement('style');
  css.textContent = `
#placa{position:absolute;left:8px;top:calc(56px + env(safe-area-inset-top));z-index:4;max-width:min(340px,calc(100vw - 16px));border:1px solid #ffffff26;background:#141a30e6;color:#e9ecf6;border-radius:12px;padding:6px 10px;font-size:12.5px;line-height:1.35;text-align:left;cursor:pointer;backdrop-filter:blur(8px)}
#placa[hidden]{display:none}#placa .r{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#placa .m{display:none;margin-top:6px}#placa.aberto .m{display:block}#placa .m span{display:block;margin-top:6px}#placa .m small{display:block;color:#9aa3bf;overflow-wrap:anywhere}
#login #placa{left:50%;top:auto;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);width:max-content}
#bar.hide~#placa{display:none}
#voltar{position:absolute;left:14px;top:calc(14px + env(safe-area-inset-top));color:#9fc5ff;text-decoration:none;font-weight:600;padding:6px}
/* Celular em pé: os botões do alto cabem na largura e passam para uma segunda linha. */
@media (max-width:560px){#bar{flex-wrap:wrap}#bar .grow{flex:1 1 calc(100% - 60px)}#bar .tb{padding:8px 9px;font-size:13px}#app>#placa{top:calc(98px + env(safe-area-inset-top))}}`;
  document.head.append(css);

  const login = document.getElementById('login'), app = document.getElementById('app');
  if (!login || !app) return;
  if (location.pathname.startsWith('/pc/tela')) { const a = document.createElement('a'); a.id = 'voltar'; a.href = '/pc/'; a.textContent = '← PC Control'; login.append(a); }

  const el = document.createElement('button'), resumo = document.createElement('span'), mais = document.createElement('span');
  el.id = 'placa'; el.type = 'button'; el.hidden = true; el.title = 'O que está usando a placa de vídeo';
  resumo.className = 'r'; mais.className = 'm'; el.append(resumo, mais);
  el.onclick = () => el.classList.toggle('aberto');
  const tempo = ms => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? 'começou agora' : m < 60 ? 'há ' + m + ' min' : 'há ' + Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
  function mostrar(p) {
    const casa = app.classList.contains('on') ? app : login;
    if (el.parentNode !== casa) casa.append(el);
    const u = (p && p.ok && p.usando) || [];
    el.hidden = !u.length; if (!u.length) return;
    resumo.textContent = '🎮 ' + p.uso + '% · ' + u.map(x => x.nome).join(' e ');
    mais.replaceChildren(...u.map(x => {
      const l = document.createElement('span'), s = document.createElement('small');
      l.textContent = x.nome + ' · ' + x.uso + '%';
      s.textContent = [x.detalhe, x.desde ? tempo(x.desde) : '', x.por ? 'aberto por ' + x.por : ''].filter(Boolean).join(' · ');
      l.append(s); return l;
    }), Object.assign(document.createElement('small'), {textContent: `${p.nome} · ${p.temperatura} °C · ${p.watts} W`}));
  }
  let ocupado = false;
  async function olhar() {
    if (document.hidden || ocupado) return; ocupado = true;
    try { const r = await fetch('placa', {cache: 'no-store'}); mostrar(r.ok ? await r.json() : null); } catch { mostrar(null); } finally { ocupado = false; }
  }
  olhar(); setInterval(olhar, 6000);
})();
