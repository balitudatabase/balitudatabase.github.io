// Galeria: linha do tempo de fotos e vídeos.
//
// A lista é carregada em lotes e os novos itens são apenas acrescentados à
// página (nada é redesenhado). A barra de meses permite pular para qualquer
// ponto da linha do tempo; fotos abrem em uma prévia leve e vídeos pesados
// usam a versão 720p preparada pelo servidor.
const $ = selector => document.querySelector(selector);
const gallery = $('#gallery'), picker = $('#picker'), sort = $('#sort'), year = $('#year'), month = $('#month'), mediaType = $('#mediaType');
const loader = $('#loader'), viewer = $('#viewer'), media = $('#media'), caption = $('#caption'), summary = $('#summary');
const PAGE = 120;

// A linha do tempo segue sempre a data da foto/vídeo (o "Avançado", que trocava essa data, saiu).
$('#search')?.closest('label.search')?.remove();

// As fotos vêm antes de tudo: os pedidos que só completam a página (pessoas, favoritas, anos…) esperam a primeira lista chegar.
let liberarResto; const depoisDasFotos = new Promise(ok => { liberarResto = ok; setTimeout(ok, 2500); });

const timelineBar = document.createElement('nav'); timelineBar.id = 'timeline'; timelineBar.className = 'timeline'; timelineBar.hidden = true; timelineBar.setAttribute('aria-label', 'Navegar pela linha do tempo');
const previousButton = document.createElement('button'); previousButton.type = 'button'; previousButton.className = 'load-previous'; previousButton.hidden = true; previousButton.textContent = '↑ Mostrar itens anteriores';
const peopleStrip = document.createElement('div'); peopleStrip.className = 'people-strip'; peopleStrip.hidden = true; peopleStrip.setAttribute('role', 'group'); peopleStrip.setAttribute('aria-label', 'Ver as fotos de uma pessoa');
gallery.before(timelineBar, peopleStrip, previousButton);

const initialMedia = new URLSearchParams(location.search).get('media');
if (['all', 'photos', 'videos'].includes(initialMedia)) mediaType.value = initialMedia;

let items = [], byId = new Map(), startOffset = 0, total = null, hasMore = true, loading = false, requestId = 0, indexed = false;
let LIMITED = false; depoisDasFotos.then(() => fetch('/api/me/quota')).then(r => r.json()).then(d => { LIMITED = !!d.limited; }).catch(() => {});
let favorites = new Set(); depoisDasFotos.then(() => fetch('/api/favorites')).then(r => r.ok ? r.json() : { items: [] }).then(d => { favorites = new Set(d.items || []); }).catch(() => {});
(() => { const st = document.createElement('style'); st.textContent = '.viewer img.quick{width:100%;height:100%}.caption-fav{margin-left:6px;border:1px solid #2b357355;background:#0e13301a;color:#eaf2ff;border-radius:4px;padding:3px 10px;cursor:pointer;font:inherit}.caption-fav[aria-pressed=true]{background:#ff7b8a;border-color:#ff7b8a;color:#04121a}'; document.head.append(st); })();
let current = 0, zoom = 1, pinchDistance = 0, markedDuplicates = new Set(), isMaster = false, timelineMonths = [], openYear = '', videoPoll = null;

const original = id => `/api/media?id=${encodeURIComponent(id)}`;
const preview = id => `/api/preview?id=${encodeURIComponent(id)}`;
const galleryTV = /(?:web0s|webos|netcast|tizen|smart-tv|smarttv|hbbtv)/i.test(navigator.userAgent || '');
const videoSource = (id, tv = false) => `/api/video?id=${encodeURIComponent(id)}${tv ? '&tv=1' : ''}`;
const thumb = id => `/api/thumb?id=${encodeURIComponent(id)}`;
const dayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const formatDay = timestamp => dayFormat.format(new Date(timestamp));
const pad = number => String(number).padStart(2, '0');
const keyDay = timestamp => { const date = new Date(timestamp); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; };
const count = number => Number(number).toLocaleString('pt-BR');
const sizeSort = () => sort.value === 'largest' || sort.value === 'smallest';
function toast(message) { const element = $('#toast'); element.textContent = message; element.style.display = 'block'; clearTimeout(toast.timer); toast.timer = setTimeout(() => element.style.display = 'none', 2800); }

// ---------- Grade ----------
// As que estão na tela (e a tela seguinte) saem na hora. Com o dedo parado, as próximas vêm adiantadas em grupos pequenos,
// para já estarem prontas ao rolar sem disputar a internet com as que a pessoa está vendo.
const temObserver = 'IntersectionObserver' in window, adiantadas = new Set(), chegando = new Set(); let ultimaEm = 0, rolouEm = 0, adianta = null;
const perto = temObserver ? new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) showThumb(entry.target); }), { rootMargin: '900px 0px' }) : null;
const longe = temObserver ? new IntersectionObserver(entries => { entries.forEach(entry => { if (entry.isIntersecting) adiantadas.add(entry.target); else adiantadas.delete(entry.target); }); soltarAdiantadas(); }, { rootMargin: '2600px 0px' }) : null;
function showThumb(image, prioridade = 'high') {
  if (!image.dataset.src) return;
  perto?.unobserve(image); longe?.unobserve(image); adiantadas.delete(image);
  chegando.add(image); ultimaEm = performance.now();
  image.onload = image.onerror = event => { image.onload = image.onerror = null; if (event.type === 'error') image.removeAttribute('src'); if (chegando.delete(image)) soltarAdiantadas(); };
  image.fetchPriority = prioridade; image.src = image.dataset.src; image.removeAttribute('data-src');
}
function soltarAdiantadas() {
  clearTimeout(adianta); if (!adiantadas.size) return;
  const agora = performance.now();
  // Uma foto que demora não segura as outras por mais de um segundo.
  if (agora - rolouEm < 250 || (chegando.size && agora - ultimaEm < 1000)) { adianta = setTimeout(soltarAdiantadas, 250); return; }
  for (const image of [...adiantadas].slice(0, 18)) showThumb(image, 'low');
}
// Trocou de mês, de pessoa ou de filtro: desiste das fotos que ainda vinham, para as novas passarem na frente.
function clearThumbQueue() { for (const image of chegando) { image.onload = image.onerror = null; image.removeAttribute('src'); } chegando.clear(); adiantadas.clear(); clearTimeout(adianta); perto?.disconnect(); longe?.disconnect(); }
function makeTile(item) {
  const tile = document.createElement('button'); tile.className = 'tile'; tile.dataset.id = item.id; tile.title = item.name;
  const image = document.createElement('img'); image.className = 'thumb deferred-thumb'; image.alt = item.name; image.decoding = 'async'; image.dataset.src = thumb(item.id); tile.append(image);
  if (markedDuplicates.has(item.id)) tile.append(duplicateBadge());
  if (item.video) { const mark = document.createElement('span'); mark.className = 'video-mark'; mark.textContent = '▶ Vídeo'; tile.append(mark); }
  if (temObserver) { perto.observe(image); longe.observe(image); } else showThumb(image);
  return tile;
}
function duplicateBadge() { const badge = document.createElement('span'); badge.className = 'duplicate-badge'; badge.setAttribute('aria-label', 'Marcado para quarentena'); badge.textContent = 'Q'; return badge; }
function makeSection(item) {
  const section = document.createElement('section'), heading = document.createElement('h2'), tiles = document.createElement('div');
  section.dataset.day = keyDay(item.date); section.dataset.month = section.dataset.day.slice(0, 7);
  heading.className = 'day'; heading.textContent = formatDay(item.date); tiles.className = 'tiles'; section.append(heading, tiles); return section;
}
function appendItems(list) {
  let section = gallery.lastElementChild?.matches?.('section[data-day]') ? gallery.lastElementChild : null;
  for (const item of list) { if (!section || section.dataset.day !== keyDay(item.date)) { section = makeSection(item); gallery.append(section); } section.lastElementChild.append(makeTile(item)); }
}
function prependItems(list) {
  const before = document.documentElement.scrollHeight;
  let section = gallery.firstElementChild?.matches?.('section[data-day]') ? gallery.firstElementChild : null;
  for (const item of [...list].reverse()) { if (!section || section.dataset.day !== keyDay(item.date)) { section = makeSection(item); gallery.prepend(section); } section.lastElementChild.prepend(makeTile(item)); }
  // Mantém na tela o que a pessoa estava vendo, apesar do conteúdo novo acima.
  window.scrollBy(0, document.documentElement.scrollHeight - before);
}
function reindex() { byId = new Map(items.map((item, index) => [item.id, index])); }
function updateSummary() {
  const loaded = count(items.length);
  summary.textContent = total !== null ? (items.length < total ? `${loaded} de ${count(total)} itens · role para ver mais` : `${count(total)} itens`) : (hasMore ? `${loaded} itens carregados · role para ver mais` : `${loaded} itens na sua biblioteca`);
  previousButton.hidden = startOffset <= 0;
}
function showGalleryLoading() {
  clearThumbQueue();
  gallery.innerHTML = '<section class="gallery-loading" aria-live="polite"><div class="loading-message"><span class="loading-orbit"></span><div><strong>Preparando sua galeria</strong><small>Lendo fotos e vídeos pelas datas originais…</small></div></div><div class="loading-grid">' + Array.from({ length: 12 }, (_, i) => `<i class="loading-tile loading-tile-${i % 4}"></i>`).join('') + '</div></section>';
  summary.textContent = 'Preparando as prévias da galeria…';
}
let aiQuery = new URLSearchParams(location.search).get('ai') || '', dayFilter = /^\d{4}-\d{2}-\d{2}$/.test(new URLSearchParams(location.search).get('dia') || '') ? new URLSearchParams(location.search).get('dia') : '';
const galleryParams = new URLSearchParams(location.search);
let personFilter = (galleryParams.get('pessoa') || '').replace(/[^\d,]/g, ''), personOnly = Boolean(galleryParams.get('pessoa')) && galleryParams.get('pessoaModo') === 'exatas';
function filterQuery() { const q = new URLSearchParams({ year: aiQuery || dayFilter ? '' : year.value, month: aiQuery || dayFilter ? '' : month.value, order: sort.value, media: mediaType.value, dateMode: 'metadata' }); if (aiQuery) q.set('ai', aiQuery); if (dayFilter && !aiQuery) q.set('exactDate', dayFilter); if (personFilter && !aiQuery) { q.set('pessoa', personFilter); if (personOnly) q.set('pessoaModo', 'exatas'); } return q; }
// Busca inteligente: a IA do PC procura pelo conteúdo das fotos (objetos, cores, lugares, pessoas...).
(() => {
  const form = $('#aiForm'), input = $('#aiSearch'); if (!form) return;
  const style = document.createElement('style'); style.textContent = `#aiForm.ai-search{display:flex!important;align-items:center!important;gap:0!important;height:46px!important;padding:0 5px 0 16px!important;background:#0e1330b3!important;border:1px solid #2b35732e!important;border-radius:4px!important;box-sizing:border-box!important;transition:border-color .15s,box-shadow .15s}
#aiForm.ai-search:focus-within{border-color:#3de8ff!important;box-shadow:0 0 0 3px #8fb4ff33!important}
#aiForm.ai-search input{flex:1 1 auto!important;min-width:0!important;width:auto!important;height:100%!important;margin:0!important;padding:0 8px 0 0!important;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;outline:none!important;color:#fff!important;font:400 15px/1 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif!important;text-overflow:ellipsis;-webkit-appearance:none;appearance:none}
#aiForm.ai-search input::placeholder{color:#eaf2ff99!important}
#aiForm.ai-search input::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;width:16px;height:16px;margin-right:6px;cursor:pointer;background:center/14px no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23ffffffb0' stroke-width='2.4' stroke-linecap='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E")}
#aiForm.ai-search button{flex:none!important;width:36px!important;height:36px!important;margin:0!important;padding:0!important;display:grid!important;place-items:center!important;border:0!important;border-radius:50%!important;background:#3de8ff!important;color:#04121a!important;cursor:pointer;transition:transform .12s,filter .12s}
#aiForm.ai-search button:hover{filter:brightness(1.08)}#aiForm.ai-search button:active{transform:scale(.94)}
#aiForm.ai-search button svg{width:18px;height:18px;display:block}
.ai-chip{display:flex;align-items:center;gap:10px;margin:10px 0;padding:8px 12px;border-radius:4px;background:#151b42;color:#eaf2ff;font-size:14px}.ai-chip button{margin-left:auto;border:1px solid #2b3573;background:#0e1330;color:#eaf2ff;border-radius:4px;padding:5px 12px;cursor:pointer}`; document.head.append(style);
  const chip = document.createElement('div'); chip.className = 'ai-chip'; chip.hidden = true; gallery.before(chip);
  { const sb = document.querySelector('#aiForm button'); if (sb) sb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'; const si = document.querySelector('#aiSearch'); if (si) si.placeholder = matchMedia('(max-width:520px)').matches ? 'Buscar por nome ou conteúdo…' : 'Buscar por nome do arquivo, pasta ou conteúdo (ex: IMG-2026, praia, bolo)…'; }
  const run = async () => {
    aiQuery = input.value.trim(); input.blur(); const onlyToggle = document.querySelector('.pf-only'); if (onlyToggle) onlyToggle.hidden = !personFilter || Boolean(aiQuery);
    if (!aiQuery) { chip.hidden = true; refresh(); return; }
    chip.hidden = false; chip.innerHTML = `🔎 Procurando <b>${aiQuery.replace(/[<>&]/g, '')}</b>…`;
    hasMore = true; await load('reset');
    let st = {};
    try { const r = await fetch('/api/ai/status'); if (r.ok) st = await r.json(); } catch {}
    const learning = st.aiReady && st.total && st.indexed < st.total ? ` · a IA já aprendeu ${Number(st.indexed).toLocaleString('pt-BR')} de ${Number(st.total).toLocaleString('pt-BR')} fotos; os resultados vão melhorando` : '';
    const off = (st.aiReady === false && !st.nameSearchReady && !st.cloudNameSearch && !total) ? (st.installed ? ' · a IA está começando, tente de novo em alguns minutos' : '') : '';
    chip.innerHTML = `🔎 Busca por <b>${aiQuery.replace(/[<>&]/g, '')}</b>${total !== null ? ` · ${Number(total).toLocaleString('pt-BR')} encontrada(s)` : ''}${learning}${off}<button type="button">✕ Limpar busca</button>`;
    chip.querySelector('button').onclick = () => { input.value = ''; run(); };
  };
  form.addEventListener('submit', e => { e.preventDefault(); run(); });
  if (aiQuery) { input.value = aiQuery; setTimeout(run, 0); }
  else if (dayFilter) { const [y, m, d] = dayFilter.split('-'); chip.hidden = false; chip.innerHTML = `📅 Lembranças de <b>${d}/${m}/${y}</b><button type="button">✕ Ver todas as fotos</button>`; chip.querySelector('button').onclick = () => { dayFilter = ''; chip.hidden = true; history.replaceState(null, '', location.pathname); refresh(); }; }
})();


// Pessoas: logo abaixo do "Ordenar", e a fileira de rostinhos embaixo dos meses (as pessoas são reconhecidas pela IA do PC).
// Várias pessoas = só as fotos em que todas aparecem juntas.
(() => {
  personFilter = personFilter.split(',').filter(Boolean).slice(0, 5).join(',');
  const label = document.createElement('div'); label.className = 'person-filter';
  label.innerHTML = '<div class="pf-chips"></div><select aria-label="Adicionar pessoa ao filtro"><option value="">Carregando pessoas…</option></select><label class="pf-only" hidden><input type="checkbox"><span>Apenas estas pessoas</span></label><a href="/pessoas.html" title="Dizer quem é cada pessoa">👤 Pessoas</a>';
  const select = label.querySelector('select'), chipsBox = label.querySelector('.pf-chips'), onlyLabel = label.querySelector('.pf-only'), onlyInput = onlyLabel.querySelector('input'); $('.library-tools').after(label);
  const st = document.createElement('style'); st.textContent = '.person-filter{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}.person-filter[hidden],.people-strip[hidden],.person-chip[hidden],.ai-chip[hidden]{display:none!important}.person-filter select{border:1px solid #2b3573;background:#0e1330;color:#eaf2ff;border-radius:4px;padding:9px;font-size:14px;min-width:220px}.person-filter a{display:inline-flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#3de8ff;text-decoration:none;border:1px solid #2b3573;background:#0e1330;border-radius:4px;padding:9px 14px;white-space:nowrap}.pf-chips:empty{display:none!important}@media(max-width:680px){.person-filter{display:grid;grid-template-columns:minmax(0,1fr) auto}.person-filter[hidden]{display:none}.person-filter select{width:100%;min-width:0}.pf-chips{grid-column:1/-1}}.people-strip{display:flex;gap:4px;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;margin:8px -6px 0;padding:4px 6px 6px;min-height:68px}.people-strip::-webkit-scrollbar{display:none}@media(hover:hover){.people-strip{scrollbar-width:thin;scrollbar-color:#2b3573 transparent}.people-strip::-webkit-scrollbar{display:block;height:6px}}.people-strip button{flex:0 0 54px;width:54px;padding:0;border:0;background:none;color:#9fb0d9;cursor:pointer;font:11px/1.25 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;text-align:center}.people-strip i{display:block;width:42px;height:42px;margin:0 auto 3px;border-radius:50%;border:2px solid #2b3573;background:#151b42;overflow:hidden}.people-strip img{display:block;width:100%;height:100%;object-fit:cover;opacity:0}.people-strip img[src]{opacity:1}.people-strip b{display:block;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.people-strip button[aria-pressed=true]{color:#3de8ff}.people-strip button[aria-pressed=true] b{font-weight:700}.people-strip button[aria-pressed=true] i{border-color:#3de8ff;box-shadow:0 0 0 2px #3de8ff55}.pf-chips{display:flex;gap:6px;flex-wrap:wrap}.pf-chips button{display:inline-flex;align-items:center;gap:6px;border:1px solid #2b3573;background:#151b42;color:#eaf2ff;border-radius:4px;padding:3px 10px 3px 3px;font:600 13px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;cursor:pointer}.pf-chips img{width:24px;height:24px;border-radius:50%;object-fit:cover}.person-chip{display:flex;align-items:center;gap:10px;margin:10px 0;padding:8px 12px;border-radius:4px;background:#151b42;color:#eaf2ff;font-size:14px}.person-chip .faces{display:flex}.person-chip .faces img{width:34px;height:34px;border-radius:50%;object-fit:cover;border:2px solid #2b3573;margin-left:-10px}.person-chip .faces img:first-child{margin-left:0}.person-chip button{margin-left:auto;border:1px solid #2b3573;background:#0e1330;color:#eaf2ff;border-radius:4px;padding:5px 12px;cursor:pointer;white-space:nowrap}'; document.head.append(st);
  const onlyStyle = document.createElement('style'); onlyStyle.textContent = '.person-filter .pf-only{display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:8px 12px;border:1px solid #2b3573;background:#0e1330;color:#eaf2ff;border-radius:4px;font:600 14px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;cursor:pointer}.person-filter .pf-only[hidden]{display:none!important}.person-filter .pf-only input{width:17px;height:17px;margin:0;accent-color:#3de8ff}@media(max-width:680px){.person-filter .pf-only{grid-column:1/-1;justify-self:start}}'; document.head.append(onlyStyle);
  const chip = document.createElement('div'); chip.className = 'person-chip'; chip.hidden = true; gallery.before(chip);
  let people = [];
  const byId = id => people.find(x => String(x.id) === String(id));
  const nameOf = id => { const p = byId(id); return p ? (p.nome || ('Pessoa ' + p.id)) : ('Pessoa ' + id); };
  const clean = t => String(t).replace(/[<>&"]/g, '');
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
  const ids = () => personFilter ? personFilter.split(',') : [];
  const face = id => { const p = byId(id); return p && p.capa ? `<img src="/api/people/face?id=${p.capa}" alt="">` : ''; };
  // Fileira de rostinhos: quem já tem nome, quem aparece em mais fotos primeiro. Tocar mostra só as fotos da pessoa; tocar de novo volta.
  const faceObserver = temObserver ? new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { faceObserver.unobserve(entry.target); entry.target.src = entry.target.dataset.src; } }), { root: peopleStrip, rootMargin: '0px 160px' }) : null;
  const drawStrip = () => {
    const named = people.filter(p => p.nome && p.capa).sort((a, b) => b.fotos - a.fotos);
    peopleStrip.hidden = !named.length; try { localStorage.setItem('balitu-tem-rostos', named.length ? '1' : '0'); } catch {}
    peopleStrip.replaceChildren(...named.map(p => {
      const button = document.createElement('button'), frame = document.createElement('i'), image = document.createElement('img'), name = document.createElement('b');
      button.type = 'button'; button.dataset.id = p.id; button.title = `${p.nome} · ${count(p.fotos)} fotos e vídeos`; name.textContent = p.nome;
      image.alt = ''; image.decoding = 'async'; image.fetchPriority = 'low'; image.dataset.src = `/api/people/face?id=${p.capa}`;    // se falhar, o rostos-de-novo.js tenta de novo sozinho até aparecer
      frame.append(image); button.append(frame, name); if (faceObserver) faceObserver.observe(image); else image.src = image.dataset.src;
      return button;
    }));
    markStrip();
  };
  const markStrip = () => peopleStrip.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(ids().includes(button.dataset.id))));
  peopleStrip.onclick = event => { const button = event.target.closest('button'); if (!button) return; const id = button.dataset.id; setFilter(ids().length === 1 && ids()[0] === id ? [] : [id]); };
  const drawControls = () => {
    markStrip();
    chipsBox.innerHTML = ids().map(id => `<button type="button" data-id="${id}" title="Tirar do filtro">${face(id)}${clean(nameOf(id))} ✕</button>`).join('');
    const named = people.filter(p => p.nome && !ids().includes(String(p.id))), unnamed = people.filter(p => !p.nome && !ids().includes(String(p.id)));
    select.innerHTML = `<option value="">${ids().length ? '+ Junto com…' : '+ Adicionar pessoa…'}</option>` + (named.length ? '<optgroup label="Com nome">' + named.map(p => `<option value="${p.id}">${clean(nameOf(p.id))} (${p.fotos})</option>`).join('') + '</optgroup>' : '') + (unnamed.length ? '<optgroup label="Ainda sem nome">' + unnamed.slice(0, 150).map(p => `<option value="${p.id}">${clean(nameOf(p.id))} (${p.fotos})</option>`).join('') + '</optgroup>' : '');
    select.disabled = ids().length >= 5;
    onlyLabel.hidden = !ids().length || Boolean(aiQuery); onlyInput.checked = personOnly;
  };
  const showChip = () => {
    if (!personFilter) { chip.hidden = true; return; }
    const names = ids().map(nameOf);
    chip.hidden = false;
    chip.innerHTML = `<span class="faces">${ids().map(face).join('')}</span><span>Fotos ${names.length > 1 ? 'em que aparecem juntos' : 'de'} <b>${clean(list(names))}</b>${total !== null ? ' · ' + Number(total).toLocaleString('pt-BR') : ''}</span><button type="button">✕ Todas as fotos</button>`;
    if (personOnly) { const text = chip.querySelector('span:not(.faces)'); text.replaceChildren(document.createTextNode('Fotos apenas com ')); const namesEl = document.createElement('b'); namesEl.textContent = list(names); text.append(namesEl); if (total !== null) text.append(document.createTextNode(' · ' + Number(total).toLocaleString('pt-BR'))); }
    chip.querySelector('button').onclick = () => setFilter([]);
  };
  const setFilter = async (next, somente = personOnly) => { personFilter = next.slice(0, 5).join(','); personOnly = Boolean(personFilter) && Boolean(somente);
    // Escolher uma pessoa mostra todas as fotos dela: sai da busca ou do dia que estava aberto.
    if (personFilter && (aiQuery || dayFilter)) { aiQuery = dayFilter = ''; const input = $('#aiSearch'), searchChip = $('.ai-chip'); if (input) input.value = ''; if (searchChip) searchChip.hidden = true; }
    const u = new URL(location.href); if (personFilter) { u.searchParams.set('pessoa', personFilter); u.searchParams.delete('ai'); u.searchParams.delete('dia'); if (personOnly) u.searchParams.set('pessoaModo', 'exatas'); else u.searchParams.delete('pessoaModo'); } else { u.searchParams.delete('pessoa'); u.searchParams.delete('pessoaModo'); } history.replaceState(null, '', u); drawControls(); hasMore = true; await load('reset'); showChip(); };
  select.onchange = () => { if (select.value) setFilter([...ids(), select.value]); };
  onlyInput.onchange = () => setFilter(ids(), onlyInput.checked);
  chipsBox.onclick = e => { const b = e.target.closest('button'); if (b) setFilter(ids().filter(id => id !== b.dataset.id)); };
  // O reconhecimento roda num programa à parte no PC; se ele ainda está abrindo (ou ocupado),
  // tenta de novo sozinho em vez de dizer que está desligado.
  let tentativas = 0;
  const carregarPessoas = () => fetch('/api/people', {cache: 'no-store'}).then(r => r.ok ? r.json() : { pessoas: [], offline: true, semAcesso: r.status === 403 }).then(d => {
    if (d.semAcesso) { label.hidden = peopleStrip.hidden = true; return; }   // conta que só vê as próprias fotos
    people = d.pessoas || []; drawControls(); drawStrip();
    if (!people.length && d.offline && tentativas++ < 12) { select.innerHTML = '<option value="">Carregando pessoas…</option>'; setTimeout(carregarPessoas, 10000); return; }
    if (!people.length) select.innerHTML = `<option value="">${d.offline ? 'Reconhecimento de pessoas desligado' : 'Ainda reconhecendo as pessoas…'}</option>`;
    showChip();
  }).catch(() => { if (tentativas++ < 12) setTimeout(carregarPessoas, 10000); });
  try { if (localStorage.getItem('balitu-tem-rostos') === '1') peopleStrip.hidden = false; } catch {}
  depoisDasFotos.then(carregarPessoas);
  if (personFilter) setTimeout(showChip, 0);
})();

// mode: 'reset' recomeça a lista (opcionalmente em `jump` = "AAAA-MM"),
// 'next' acrescenta o próximo lote e 'previous' busca o lote anterior.
async function load(mode = 'reset', jump = '') {
  if (mode !== 'reset' && (loading || (mode === 'next' && !hasMore) || (mode === 'previous' && startOffset <= 0))) return;
  const id = ++requestId; loading = true; loader.classList.add('show');
  if (mode === 'reset') { showGalleryLoading(); previousButton.hidden = true; depoisDasFotos.then(loadMarks); }
  try {
    const query = filterQuery();
    let offset = 0, limit = PAGE;
    if (mode === 'next') offset = startOffset + items.length;
    if (mode === 'previous') { offset = Math.max(0, startOffset - PAGE); limit = startOffset - offset; }
    query.set('offset', offset); query.set('limit', limit); if (jump) query.set('jump', jump);
    const data = await fetch('/api/photos?' + query).then(response => { if (!response.ok) throw Object.assign(Error('falha'), { nuvem: response.headers.get('X-Balitu-Nuvem') }); return response.json(); });
    if (id !== requestId) return;
    indexed = Boolean(data.indexed); total = Number.isFinite(data.total) ? data.total : null;
    const received = data.photos || [], firstOffset = Number.isFinite(data.offset) ? data.offset : offset;
    if (mode === 'reset') {
      items = []; byId = new Map(); gallery.innerHTML = ''; startOffset = firstOffset; hasMore = Boolean(data.partial);
      const fresh = uniqueNew(received); items = fresh; reindex();
      { let b = document.getElementById('dupBanner'); if (year.value === 'duplicidades' && fresh.length) { if (!b) { b = document.createElement('a'); b.id = 'dupBanner'; b.href = '/conferir-duplicidades.html'; b.style.cssText = 'display:block;margin:10px 0;padding:12px 14px;border-radius:4px;background:#2a2410;color:#eaf2ff;font-weight:700;text-decoration:none'; b.textContent = '🔍 Revisar os itens marcados antes de apagar ›'; gallery.before(b); } } else b?.remove(); }
      if (fresh.length) appendItems(fresh); else gallery.innerHTML = year.value === 'favoritas' ? '<p>Nenhuma favorita ainda. Abra uma foto e toque em ♡ Favoritar.</p>' : year.value === 'duplicidades' ? '<p>Nenhuma foto ou vídeo marcado para quarentena. Segure uma foto na galeria para marcar.</p>' : '<p>Nenhuma foto encontrada.</p>';
      if (jump) window.scrollTo(0, Math.max(0, gallery.getBoundingClientRect().top + window.scrollY - ($('body>header')?.offsetHeight || 0) - timelineBar.offsetHeight - 12));
    } else if (mode === 'next') {
      hasMore = Boolean(data.partial); const fresh = uniqueNew(received); items.push(...fresh); reindex(); appendItems(fresh);
      if (!fresh.length && received.length) hasMore = false;
    } else {
      const fresh = uniqueNew(received); startOffset = firstOffset; items.unshift(...fresh); reindex(); prependItems(fresh);
    }
    updateSummary(); markActiveMonth();
  } catch (erro) {
    if (id !== requestId) return;
    // No site da nuvem o motivo é outro: acesso ao Google Drive vencido ou busca que só o PC faz.
    const motivo = erro?.nuvem === 'sem-internet' ? 'Sem internet agora, e estas fotos ainda não estão guardadas neste aparelho.' : erro?.nuvem === 'token' ? 'Atualize o acesso para ver as fotos.' : erro?.nuvem ? 'Esta busca só funciona com o PC ligado.' : '';
    if (mode === 'reset') total = null;
    if (mode === 'reset') gallery.innerHTML = `<section class="gallery-loading gallery-error"><strong>Não foi possível preparar a galeria.</strong><small>${motivo || 'Verifique se o servidor e os discos estão ligados e tente novamente.'}</small></section>`;
    // No endereço do PC, com o servidor fora do ar: as mesmas fotos abrem pelo site da nuvem (Google Drive).
    if (mode === 'reset' && !/github\.io$/.test(location.hostname)) gallery.querySelector('.gallery-error')?.insertAdjacentHTML('beforeend', '<p><a href="https://balitudatabase.github.io/fotos.html" style="display:inline-block;margin-top:12px;padding:12px 18px;border-radius:4px;background:#3de8ff;color:#04121a;font-weight:700;text-decoration:none">Abrir a galeria pela nuvem</a></p>');
    toast(motivo || 'Não foi possível ler a biblioteca. Verifique se o HD está conectado.');
  } finally { liberarResto(); if (id === requestId) { loading = false; loader.classList.remove('show'); } }
}
// Itens marcados para quarentena: chegam à parte e só acrescentam o "Q" nas fotos que já estão na tela.
let marksId = 0;
async function loadMarks() {
  const id = ++marksId;
  let marks = { items: [], master: false };
  try { const response = await fetch('/api/duplicates/marked'); if (response.ok) marks = { items: (await response.json()).items || [], master: true }; } catch {}
  if (id !== marksId) return;
  markedDuplicates = new Set(marks.items); isMaster = marks.master; duplicateOption();
  gallery.querySelectorAll('.duplicate-badge').forEach(badge => { if (!markedDuplicates.has(badge.closest('.tile')?.dataset.id)) badge.remove(); });
  for (const marked of markedDuplicates) { const tile = byId.has(marked) && gallery.querySelector(`.tile[data-id="${CSS.escape(marked)}"]`); if (tile && !tile.querySelector('.duplicate-badge')) tile.append(duplicateBadge()); }
}
// Filtro "Marcadas para quarentena" no seletor de Ano (só para quem pode marcar).
function favoritesOption() { if (year.querySelector('option[value="favoritas"]')) return; const o = document.createElement('option'); o.value = 'favoritas'; o.textContent = '♥ Favoritas'; year.insertBefore(o, year.options[1] || null); }
function duplicateOption() { favoritesOption();
  let option = year.querySelector('option[value="duplicidades"]');
  if (!isMaster) { if (option && year.value !== 'duplicidades') option.remove(); return; }
  if (!option) { option = document.createElement('option'); option.value = 'duplicidades'; year.insertBefore(option, year.querySelector('option[value="sem-data"]')?.nextSibling || null); }
  option.textContent = `Marcadas para quarentena (${markedDuplicates.size})`;
}
function uniqueNew(list) { const seen = new Set(), out = []; for (const item of list) if (!byId.has(item.id) && !seen.has(item.id)) { seen.add(item.id); out.push(item); } return out; }

// ---------- Barra da linha do tempo ----------
async function loadTimeline() {
  timelineMonths = []; renderTimeline();
  if (sizeSort() || year.value === 'sem-data' || year.value === 'duplicidades' || year.value === 'favoritas') return;
  try {
    const data = await fetch('/api/timeline?' + new URLSearchParams({ media: mediaType.value, dateMode: 'metadata' })).then(response => response.json());
    if (data.indexing && !(data.months || []).length) { clearTimeout(loadTimeline.retry); loadTimeline.retry = setTimeout(loadTimeline, 30000); return; }
    timelineMonths = data.months || []; renderTimeline(); markActiveMonth();
  } catch {}
}
function renderTimeline() {
  let months = timelineMonths;
  if (/^\d{4}$/.test(year.value)) months = months.filter(row => row.month.startsWith(year.value));
  if (month.value) months = [];
  if (sort.value === 'oldest') months = [...months].reverse();
  timelineBar.hidden = !months.length || sizeSort();
  if (timelineBar.hidden) { timelineBar.innerHTML = ''; return; }
  const years = new Map(); for (const row of months) { const key = row.month.slice(0, 4); if (!years.has(key)) years.set(key, []); years.get(key).push(row); }
  if (!years.has(openYear)) openYear = years.keys().next().value;
  const yearRow = document.createElement('div'), monthRow = document.createElement('div'); yearRow.className = 'timeline-years'; monthRow.className = 'timeline-months';
  for (const [key, rows] of years) {
    const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'timeline-chip' + (key === openYear ? ' open' : ''); chip.dataset.year = key;
    chip.textContent = key; chip.title = `${count(rows.reduce((sum, row) => sum + row.count, 0))} itens em ${key}`; yearRow.append(chip);
  }
  for (const row of years.get(openYear) || []) {
    const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'timeline-chip month'; chip.dataset.month = row.month;
    const label = monthFormat.format(new Date(Number(row.month.slice(0, 4)), Number(row.month.slice(5)) - 1, 1)).replace('.', '');
    chip.innerHTML = `${label} <small>${count(row.count)}</small>`; monthRow.append(chip);
  }
  timelineBar.replaceChildren(yearRow, monthRow);
  centerChip(yearRow.querySelector('.open'));
}
// Rola só a fileira (horizontal) até o botão, sem mexer na página.
function centerChip(chip) { const row = chip?.parentElement; if (row) row.scrollLeft = chip.offsetLeft - row.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2; }
timelineBar.addEventListener('click', event => {
  const chip = event.target.closest('.timeline-chip'); if (!chip) return;
  if (chip.dataset.year) { openYear = chip.dataset.year; renderTimeline(); const first = timelineBar.querySelector('.timeline-chip.month'); if (first) load('reset', first.dataset.month); return; }
  load('reset', chip.dataset.month);
});
// Destaca o mês que está no topo da tela enquanto a pessoa rola.
function markActiveMonth() {
  if (timelineBar.hidden) return;
  const limit = timelineBar.getBoundingClientRect().bottom + 4;
  let active = '';
  for (const section of gallery.querySelectorAll('section[data-month]')) { if (section.getBoundingClientRect().bottom > limit) { active = section.dataset.month; break; } }
  if (!active) return;
  if (active.slice(0, 4) !== openYear && timelineMonths.some(row => row.month === active)) { openYear = active.slice(0, 4); renderTimeline(); }
  timelineBar.querySelectorAll('.timeline-chip.month').forEach(chip => { const on = chip.dataset.month === active; if (on && !chip.classList.contains('active')) centerChip(chip); chip.classList.toggle('active', on); });
  timelineBar.querySelectorAll('.timeline-chip[data-year]').forEach(chip => { const on = chip.dataset.year === openYear; if (on && !chip.classList.contains('open')) centerChip(chip); chip.classList.toggle('open', on); });
}
function placeTimeline() { timelineBar.style.top = ($('body>header')?.offsetHeight || 0) + 'px'; }
window.addEventListener('resize', placeTimeline); placeTimeline();

// ---------- Visualizador ----------
// Zoom com arrastar: com a foto ampliada, um dedo (ou o mouse) move a foto para os lados, sem passar das bordas.
let panX = 0, panY = 0, panLast = null;
function applyZoom() { const image = media.querySelector('img'); if (!image) return; if (zoom <= 1) { panX = panY = 0; } else { const maxX = Math.max(0, (image.offsetWidth * zoom - media.clientWidth) / 2), maxY = Math.max(0, (image.offsetHeight * zoom - media.clientHeight) / 2); panX = Math.max(-maxX, Math.min(maxX, panX)); panY = Math.max(-maxY, Math.min(maxY, panY)); } image.style.transform = zoom > 1 ? `translate(${panX}px, ${panY}px) scale(${zoom})` : ''; image.style.cursor = zoom > 1 ? 'grab' : ''; }
function setZoom(value) { zoom = Math.max(1, Math.min(5, value)); applyZoom(); }
function stopVideoPoll() { clearTimeout(videoPoll); videoPoll = null; }
function open(index) {
  const item = items[index]; if (!item) return;
  stopVideoPoll(); current = index; zoom = 1; panX = panY = 0; panLast = null; media.replaceChildren();
  if (item.video) showVideo(item, 0);
  else {
    const image = document.createElement('img'), big = new Image(); image.alt = big.alt = item.name; image.className = 'quick'; image.src = thumb(item.id); media.append(image);
    big.onload = () => { if (!image.isConnected || (image.naturalWidth && big.naturalWidth <= image.naturalWidth)) return; big.style.transform = image.style.transform; image.replaceWith(big); };
    big.onerror = () => { if (!big.dataset.fallback) { big.dataset.fallback = '1'; big.src = original(item.id); } };
    big.src = preview(item.id);
    const next = items[index + 1]; if (next && !next.video) new Image().src = preview(next.id);
  }
  const link = document.createElement('a'); link.href = original(item.id); link.download = item.name; link.className = 'caption-download'; link.textContent = '⬇ Original'; link.hidden = galleryTV && item.video;
  const fav = document.createElement('button'); fav.type = 'button'; fav.className = 'caption-fav'; const isFav = favorites.has(item.id); fav.textContent = isFav ? '♥ Favorita' : '♡ Favoritar'; fav.setAttribute('aria-pressed', String(isFav));
  fav.onclick = async () => { const on = !favorites.has(item.id); try { const r = await fetch('/api/favorites', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: item.id, on }) }); if (!r.ok) throw 0; if (on) favorites.add(item.id); else favorites.delete(item.id); fav.textContent = on ? '♥ Favorita' : '♡ Favoritar'; toast(on ? 'Adicionada às favoritas.' : 'Removida das favoritas.'); } catch { toast('Não foi possível salvar agora.'); } };
  caption.replaceChildren(document.createTextNode(`${item.name} · ${formatDay(item.date)} · `), link, document.createTextNode(' '), fav);
  // Arquivo enviado pelo celular desta conta: escolher entre particular e compartilhado.
  if (item.origin && item.origin.user) fetch('/api/share?id=' + encodeURIComponent(item.id)).then(r => r.ok ? r.json() : null).then(d => {
    if (!d || !d.owner || !caption.isConnected || viewer.getAttribute('aria-hidden') === 'true') return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'caption-fav';
    const draw = () => { b.textContent = d.shared ? '🌍 Compartilhado' : '🔒 Particular'; b.title = d.shared ? (d.kind === 'video' ? 'Aparece na Galeria de todos e no BalituFlix' : 'Aparece na Galeria de todos') : 'Só você vê'; };
    b.onclick = async () => { const on = !d.shared; let title = ''; if (on && d.kind === 'video') { title = prompt('Nome do vídeo no BalituFlix:', item.name.replace(/\.[^.]+$/, '')); if (title === null) return; }
      try { const r = await fetch('/api/share?id=' + encodeURIComponent(item.id), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on, title }) }); const x = await r.json(); if (!r.ok) throw Error(x.error); d.shared = x.shared; draw(); toast(x.shared ? (x.flix ? 'Compartilhado: já está na Galeria de todos e no BalituFlix.' : 'Compartilhado com todos.') : 'Agora é particular: só você vê.'); } catch (e) { toast(e.message || 'Não foi possível salvar agora.'); } };
    draw(); caption.append(document.createTextNode(' '), b);
  }).catch(() => {});
  // Usuário comum pode apagar as próprias fotos e vídeos (vai para a lixeira do servidor, sem senha).
  if (LIMITED) { const del = document.createElement('button'); del.type = 'button'; del.className = 'caption-fav'; del.textContent = '🗑 Apagar'; del.title = 'Mover para a lixeira';
    del.onclick = async () => { if (!confirm('Apagar “' + item.name + '”? Ela sai da sua galeria.')) return; del.disabled = true; del.textContent = 'Apagando…';
      try { const r = await fetch('/api/photos/delete?id=' + encodeURIComponent(item.id), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); const x = await r.json().catch(() => ({})); if (!r.ok) throw Error(x.error); removeItem(item.id); toast('Apagado.'); }
      catch (e) { del.disabled = false; del.textContent = '🗑 Apagar'; toast(e.message || 'Não foi possível apagar.'); } };
    caption.append(document.createTextNode(' '), del); }
  viewer.classList.add('open'); viewer.setAttribute('aria-hidden', 'false');
  if (index >= items.length - 5) load('next');
}
function showVideo(item, attempt, tvCompatible = false) {
  const tv = tvCompatible || (galleryTV && attempt > 0);
  const video = document.createElement('video'); video.controls = true; video.autoplay = true; video.playsInline = true; video.preload = galleryTV ? 'auto' : 'metadata'; video.poster = thumb(item.id);
  video.src = videoSource(item.id, tv) + (attempt ? `&t=${attempt}` : '');
  video.onerror = () => waitForVideo(item, attempt, tv);
  media.replaceChildren(video);
}
// Formatos que o navegador não toca (HEVC, AVI, MKV…) são convertidos pelo
// servidor. Enquanto isso, mostra o andamento e toca assim que ficar pronto.
function waitForVideo(item, attempt, tvCompatible = false) {
  const tv = tvCompatible || galleryTV;
  const note = document.createElement('div'); note.className = 'video-wait'; note.textContent = 'Preparando o vídeo para tocar no navegador…'; media.replaceChildren(note);
  const retry = text => {
    note.textContent = text;
    const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Tentar reproduzir novamente';
    button.style.cssText = 'margin-top:10px;padding:9px 14px;border:1px solid #56cde5;border-radius:10px;background:#183450;color:#eef8ff;font:600 14px system-ui;cursor:pointer';
    button.onclick = () => { stopVideoPoll(); showVideo(item, 0, tv); };
    note.append(document.createElement('br'), button);
  };
  const check = async () => {
    if (!viewer.classList.contains('open') || items[current]?.id !== item.id) return;
    try {
      const response = await fetch('/api/video-status?id=' + encodeURIComponent(item.id) + (tv ? '&tv=1' : ''));
      if (!response.ok) {
        if (response.status === 503 || String(item.id).startsWith('g~')) {
          note.textContent = 'Este vídeo precisa do PC ligado para tocar.';
          return;
        }
        if (tv) { retry('Não consegui preparar este vídeo para a TV. Tente reproduzir novamente.'); return; }
        // Servidor ainda na versão antiga (sem conversão): toca o arquivo original.
        const video = document.createElement('video'); video.controls = true; video.autoplay = true; video.playsInline = true; video.src = original(item.id); media.replaceChildren(video); return;
      }
      const status = await response.json();
      if (items[current]?.id !== item.id) return;
      if (status.state === 'ready') { if (attempt < 2) showVideo(item, attempt + 1, tv); else retry('A TV não conseguiu abrir a versão preparada. Tente novamente.'); return; }
      if (status.state === 'error' || status.state === 'missing') { retry('Não consegui preparar este vídeo para reprodução. Tente novamente.'); return; }
      note.textContent = status.state === 'waiting' ? 'Vídeo na fila de conversão…' : `Convertendo vídeo… ${status.progress || 0}%`;
    } catch {}
    videoPoll = setTimeout(check, tv ? 1500 : 2500);
  };
  check();
}
function closeViewer() { stopVideoPoll(); viewer.classList.remove('open'); viewer.setAttribute('aria-hidden', 'true'); media.replaceChildren(); }
async function move(step) {
  let target = current + step;
  if (target >= items.length && hasMore && !loading) { await load('next'); }
  if (target < 0 && startOffset > 0) { const before = items.length; await load('previous'); target += items.length - before; }
  if (target < 0 || target >= items.length) return toast(step > 0 ? 'Este é o último item.' : 'Este é o primeiro item.');
  open(target);
}

// ---------- Envio ----------
async function upload(files) {
  const list = [...files].filter(file => file.type.startsWith('image/') || file.type.startsWith('video/')); if (!list.length) return;
  let done = 0; toast(`Enviando ${list.length} item(ns)…`);
  for (const file of list) { const response = await fetch('/api/upload?name=' + encodeURIComponent(file.name), { method: 'POST', body: file }).catch(() => null); if (!response?.ok) toast(`Não foi possível enviar ${file.name}`); else done++; }
  toast(`${done} item(ns) adicionado(s) à pasta Uploads.`); refresh();
}
function refresh() { hasMore = true; load('reset'); loadTimeline(); }

// ---------- Excluir, corrigir data, duplicidades ----------
function dialogBox(title, text, inputType, placeholder, confirmLabel) {
  const dialog = document.createElement('div'); dialog.className = 'delete-dialog';
  dialog.innerHTML = '<form class="delete-box"><h2></h2><p></p><input><div><button type="button" class="cancel">Cancelar</button><button class="confirm"></button></div></form>';
  dialog.querySelector('h2').textContent = title; dialog.querySelector('p').textContent = text;
  const input = dialog.querySelector('input'); input.type = inputType; if (placeholder) input.placeholder = placeholder; if (inputType === 'password') input.autocomplete = 'current-password';
  dialog.querySelector('.confirm').textContent = confirmLabel; document.body.append(dialog); input.focus();
  dialog.querySelector('.cancel').onclick = () => dialog.remove(); dialog.onclick = event => { if (event.target === dialog) dialog.remove(); };
  return { dialog, input, confirm: dialog.querySelector('.confirm'), form: dialog.querySelector('form') };
}
function removeItem(id) {
  const index = byId.get(id); if (index === undefined) return;
  items.splice(index, 1); reindex(); if (total !== null) total--;
  const tile = gallery.querySelector(`.tile[data-id="${CSS.escape(id)}"]`), section = tile?.closest('section'); tile?.remove(); if (section && !section.querySelector('.tile')) section.remove();
  updateSummary();
  if (viewer.classList.contains('open')) { if (items.length) open(Math.min(index, items.length - 1)); else closeViewer(); }
}
function askDelete(item) {
  const { dialog, input, confirm, form } = dialogBox('Mover para a lixeira?', item.name, 'password', 'Digite a senha', 'Mover');
  form.onsubmit = async event => {
    event.preventDefault(); confirm.disabled = true; confirm.textContent = 'Movendo…';
    try {
      const response = await fetch('/api/photos/delete?id=' + encodeURIComponent(item.id), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: input.value }) }), data = await response.json();
      if (!response.ok) throw Error(data.error);
      dialog.remove(); removeItem(item.id); toast('Item movido para a Lixeira do portal.');
    } catch (error) { confirm.disabled = false; confirm.textContent = 'Mover'; toast(error.message || 'Não foi possível excluir o item.'); }
  };
}
function askDate(item) {
  const { dialog, input, confirm, form } = dialogBox('Corrigir a data', item.name, 'date', '', 'Salvar');
  input.value = keyDay(item.date); input.max = keyDay(Date.now());
  form.onsubmit = async event => {
    event.preventDefault(); if (!input.value) return; confirm.disabled = true; confirm.textContent = 'Salvando…';
    try {
      const response = await fetch('/api/photos/set-date?id=' + encodeURIComponent(item.id), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: input.value }) }), data = await response.json();
      if (!response.ok) throw Error(data.error);
      dialog.remove(); closeViewer(); toast('Data corrigida.');
      if (year.value === 'sem-data' || year.value === 'duplicidades') refresh(); else { loadTimeline(); load('reset', sizeSort() ? '' : input.value.slice(0, 7)); }
    } catch (error) { confirm.disabled = false; confirm.textContent = 'Salvar'; toast(error.message || 'Não foi possível salvar a data.'); }
  };
}
function showHoldMenu(item) {
  if (!item) return;
  const already = markedDuplicates.has(item.id), menu = document.createElement('div'); menu.className = 'hold-menu';
  menu.innerHTML = '<section><h3></h3><button class="preview">Abrir prévia</button><button class="share">Compartilhar pelo WhatsApp</button><button class="date">Corrigir a data</button><button class="mark"></button><button class="cancel">Cancelar</button></section>';
  menu.querySelector('h3').textContent = item.name; menu.querySelector('.mark').textContent = already ? 'Retirar marcação para quarentena' : 'Marcar para quarentena';
  if (!isMaster || !indexed) menu.querySelector('.date').remove();
  if(!isMaster)menu.querySelector('.mark').remove();
  if(isMaster){let seen=false;try{seen=localStorage.getItem('balitu-quarantine-help-v1')==='1'}catch{}if(!seen){const tip=document.createElement('div');tip.setAttribute('role','note');tip.style.cssText='padding:14px;margin:10px 0;background:#2a2410;color:#eaf2ff;border-radius:4px;font:14px/1.5 system-ui';tip.textContent='Marcar para quarentena separa fotos e vídeos para revisão. Nada é apagado agora. Depois, em Status → Quarentena, você pode apagar os arquivos marcados com sua confirmação e senha mestre. Você também pode retirar a marcação.';const ok=document.createElement('button');ok.textContent='Entendi';ok.onclick=()=>{try{localStorage.setItem('balitu-quarantine-help-v1','1')}catch{}tip.remove()};tip.append(ok);menu.querySelector('section').insertBefore(tip,menu.querySelector('.mark'));}}
  document.body.append(menu);
  const close = () => menu.remove();
  menu.onclick = event => { if (event.target === menu) close(); }; menu.querySelector('.cancel').onclick = close;
  menu.querySelector('.preview').onclick = () => { close(); open(byId.get(item.id)); };
  menu.querySelector('.date')?.addEventListener('click', () => { close(); askDate(item); });
  menu.querySelector('.share').onclick = async () => { const url = location.origin + original(item.id); try { if (navigator.share) await navigator.share({ title: item.name, url }); else location.href = 'https://wa.me/?text=' + encodeURIComponent(item.name + ' ' + url); } catch {} close(); };
  if(isMaster)menu.querySelector('.mark').onclick = async () => {
    const button = menu.querySelector('.mark'); button.disabled = true; button.textContent = already ? 'Desmarcando…' : 'Marcando…';
    try {
      const response = await fetch('/api/duplicates/' + (already ? 'unmark' : 'mark') + '?id=' + encodeURIComponent(item.id), { method: 'POST' }), data = await response.json();
      if (!response.ok) throw Error(data.error);
      marksId++;   // uma leitura antiga das marcas que ainda esteja a caminho não desfaz esta
      const tile = gallery.querySelector(`.tile[data-id="${CSS.escape(item.id)}"]`);
      if (already) { markedDuplicates.delete(item.id); tile?.querySelector('.duplicate-badge')?.remove(); if (year.value === 'duplicidades') tile?.remove(); duplicateOption(); toast('Item desmarcado para quarentena.'); }
      else { markedDuplicates.add(item.id); if (tile && !tile.querySelector('.duplicate-badge')) tile.append(duplicateBadge()); duplicateOption(); toast('Marcado para quarentena. ' + data.marked + ' item(ns) aguardando exclusão.'); }
      close();
    } catch (error) { button.disabled = false; button.textContent = error.message || 'Não foi possível atualizar.'; }
  };
}

// ---------- Eventos ----------
let holdTimer = null, held = false;
const cancelHold = () => { clearTimeout(holdTimer); holdTimer = null; };
gallery.addEventListener('click', event => { const tile = event.target.closest('.tile'); if (!tile) return; if (held) { held = false; return; } const index = byId.get(tile.dataset.id); if (index !== undefined) open(index); });
gallery.addEventListener('pointerdown', event => { const tile = event.target.closest('.tile'); held = false; if (!tile || event.pointerType !== 'touch') return; cancelHold(); holdTimer = setTimeout(() => { held = true; showHoldMenu(items[byId.get(tile.dataset.id)]); navigator.vibrate?.(25); }, 550); });
['pointerup', 'pointercancel', 'pointermove', 'pointerleave'].forEach(name => gallery.addEventListener(name, cancelHold));
gallery.addEventListener('contextmenu', event => { const tile = event.target.closest('.tile'); if (!tile) return; event.preventDefault(); showHoldMenu(items[byId.get(tile.dataset.id)]); });
previousButton.onclick = () => load('previous');
if ($('#uploadButton') && picker) { $('#uploadButton').onclick = () => picker.click(); picker.onchange = event => upload(event.target.files); }
mediaType.onchange = refresh; sort.onchange = refresh; month.onchange = () => { hasMore = true; load('reset'); renderTimeline(); };
year.onchange = () => { month.value = ''; month.disabled = !year.value || year.value === 'sem-data' || year.value === 'duplicidades' || year.value === 'favoritas'; refresh(); };
$('#close').onclick = closeViewer; $('#previous').onclick = () => move(-1); $('#next').onclick = () => move(1); $('#zoomIn').onclick = () => setZoom(zoom + .5); $('#zoomOut').onclick = () => setZoom(zoom - .5);
document.addEventListener('keydown', event => { if (!viewer.classList.contains('open') || document.querySelector('.delete-dialog')) return; if (event.key === 'Escape') closeViewer(); if (event.key === 'ArrowLeft') move(-1); if (event.key === 'ArrowRight') move(1); });
let swipeStart = null;
const finishSwipe = endX => { if (swipeStart === null) return; const distance = endX - swipeStart; swipeStart = null; if (zoom === 1 && Math.abs(distance) > 45) move(distance < 0 ? 1 : -1); };
viewer.addEventListener('pointerdown', event => { if (event.pointerType === 'touch' || event.target.closest('button,a,video')) return; if (zoom > 1) { panLast = {x: event.clientX, y: event.clientY}; event.preventDefault(); return; } swipeStart = event.clientX; });
viewer.addEventListener('pointermove', event => { if (event.pointerType === 'touch' || !panLast) return; panX += event.clientX - panLast.x; panY += event.clientY - panLast.y; panLast = {x: event.clientX, y: event.clientY}; applyZoom(); });
viewer.addEventListener('pointerup', event => { if (event.pointerType === 'touch') return; if (panLast) { panLast = null; return; } finishSwipe(event.clientX); });
viewer.addEventListener('pointercancel', () => { swipeStart = null; });
viewer.addEventListener('touchstart', event => { if (event.touches.length === 2) { pinchDistance = Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY); swipeStart = null; } else if (!event.target.closest('button,a')) { if (zoom > 1) { panLast = {x: event.touches[0].clientX, y: event.touches[0].clientY}; swipeStart = null; } else swipeStart = event.touches[0].clientX; } }, { passive: true });
viewer.addEventListener('touchmove', event => { if (event.touches.length === 2 && pinchDistance) { const distance = Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY); setZoom(zoom * (distance / pinchDistance)); pinchDistance = distance; } else if (event.touches.length === 1 && zoom > 1) { const t = event.touches[0]; if (panLast) { panX += t.clientX - panLast.x; panY += t.clientY - panLast.y; applyZoom(); } panLast = {x: t.clientX, y: t.clientY}; swipeStart = null; } }, { passive: true });
viewer.addEventListener('touchend', event => { if (!event.touches.length) { pinchDistance = 0; panLast = null; } if (event.changedTouches.length === 1) finishSwipe(event.changedTouches[0].clientX); }, { passive: true });
viewer.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });
media.addEventListener('dblclick', () => setZoom(zoom > 1 ? 1 : 2.5));
let ultimoToque = 0; media.addEventListener('touchend', event => { if (event.touches.length || event.changedTouches.length !== 1) return; const agora = Date.now(); if (agora - ultimoToque < 300) { setZoom(zoom > 1 ? 1 : 2.5); ultimoToque = 0; } else ultimoToque = agora; }, { passive: true });
addEventListener('resize', applyZoom);
let scrollTick = false;
window.addEventListener('scroll', () => {
  rolouEm = performance.now(); if (scrollTick) return; scrollTick = true;
  requestAnimationFrame(() => { scrollTick = false; if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 3000) load('next'); markActiveMonth(); });
}, { passive: true });
const drop = $('#drop');
['dragenter', 'dragover'].forEach(name => document.addEventListener(name, event => { event.preventDefault(); drop.classList.add('show'); }));
['dragleave', 'drop'].forEach(name => document.addEventListener(name, event => { event.preventDefault(); drop.classList.remove('show'); }));
document.addEventListener('drop', event => upload(event.dataTransfer.files));

// Botões extras do visualizador.
const tools = viewer.querySelector('.zoom-tools');
const viewerButton = (className, label, text, action) => { const button = document.createElement('button'); button.type = 'button'; button.className = className; button.setAttribute('aria-label', label); button.title = label; button.textContent = text; button.onclick = () => { const item = items[current]; if (item) action(item); }; tools.append(button); return button; };
viewerButton('viewer-delete', 'Excluir foto ou vídeo', '🗑', askDelete);
viewerButton('viewer-info', 'Ver origem da foto ou vídeo', 'ⓘ', item => toast(item.origin?.label || 'Origem não identificada para este arquivo.'));
viewerButton('viewer-date', 'Corrigir a data', '📅', item => { if (!isMaster) return toast('Somente o administrador pode corrigir datas.'); if (!indexed) return toast('A correção de datas fica disponível quando o índice da galeria terminar.'); askDate(item); });

favoritesOption();
if (!aiQuery) load('reset');   // com busca no endereço, quem carrega é a própria busca
loadTimeline();
depoisDasFotos.then(() => fetch('/api/years')).then(response => response.json()).then(data => year.insertAdjacentHTML('beforeend', data.years.map(value => `<option value="${Number(value)}">${Number(value)}</option>`).join(''))).catch(() => {});
