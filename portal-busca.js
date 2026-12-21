// A busca da página inicial usa a mesma apresentação no PC e na nuvem.
(() => {
  function init() {
    const form = document.querySelector('#buscaTudo'), input = document.querySelector('#buscaTxt'), box = document.querySelector('#buscaRes');
    if (!form || !input || !box || form.dataset.buscaNova) return;
    form.dataset.buscaNova = '1';
    // Os APKs locais só existem no PC. Seus endereços da nuvem não têm arquivo publicado.
    if (location.hostname.endsWith('.github.io')) {
      for (const link of document.querySelectorAll('a[href="/Balitu-App.apk"],a[href="/Bloqueador-Chamadas.apk"]')) {
        const before = link.previousElementSibling, after = link.nextElementSibling;
        if (before?.textContent.trim() === '·') before.remove();
        else if (after?.textContent.trim() === '·') after.remove();
        link.remove();
      }
    }
    const photoCount = document.querySelector('#st-photos');
    if (photoCount) fetch('/api/timeline', {cache:'no-store'}).then(r => {
      if (!r.ok) throw Error();
      return r.json();
    }).then(d => {
      if (Number.isFinite(d.total)) photoCount.textContent = d.total.toLocaleString('pt-BR');
    }).catch(() => {});
    box.setAttribute('aria-live', 'polite');
    let request = 0;
    const el = (tag, text, cls) => {
      const node = document.createElement(tag);
      if (text != null) node.textContent = text;
      if (cls) node.className = cls;
      return node;
    };
    function group(label, items, linkFor, titleFor) {
      if (!Array.isArray(items) || !items.length) return;
      const section = el('div', null, 'grp'), list = el('div', null, 'alist');
      section.append(el('h4', label), list);
      for (const item of items) {
        const href = linkFor(item);
        if (!href || !href.startsWith('/') || href.startsWith('//')) continue;
        const a = el('a', titleFor(item));
        a.href = href;
        list.append(a);
      }
      if (list.childElementCount) box.append(section);
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const q = input.value.trim(), id = ++request;
      if (q.length < 2) { box.replaceChildren(); return; }
      box.replaceChildren(el('p', 'Procurando…'));
      try {
        const response = await fetch('/api/search-all?q=' + encodeURIComponent(q));
        if (!response.ok) throw Error('Busca indisponível');
        const data = await response.json();
        if (id !== request) return;
        box.replaceChildren();
        const enc = encodeURIComponent;
        group('Áreas', data.paginas?.items, x => x.href, x => x.title);
        group('Audiolivros', data.leituras?.items, x => '/balito-leitor/?continuar=' + enc(x.id), x => x.title);
        group('Balitu Books', data.gibis?.items, x => '/balitu-books.html?busca=' + enc(x.title), x => x.title);
        group('Fotos', data.fotos?.items, () => '/fotos.html?ai=' + enc(q), x => x.name);
        group('BalituFlix', data.flix?.items, x => '/balituflix/#show=' + enc(x.id), x => x.title);
        group('Jogos', data.jogos?.items, x => '/jogos.html?busca=' + enc(x.name), x => x.name);
        group('Áudios dos celulares', data.audios?.items, () => '/voice.html?busca=' + enc(q), x => x.snippet);
        group('Músicas', data.musicas?.items, x => '/api/drive/file?id=' + enc(x.id), x => x.name);
        if (!box.childElementCount) box.append(el('p', 'Nenhum resultado disponível para “' + q + '”.'));
        if (data.indisponiveis?.length) box.append(el('p', 'Busca parcial. Indisponível agora · ' + data.indisponiveis.join(', ')));
      } catch {
        if (id === request) box.replaceChildren(el('p', 'Não foi possível buscar agora. Tente novamente.'));
      }
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
