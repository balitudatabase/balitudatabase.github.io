// Compartilhado pelo servidor e pelo service worker da nuvem.
(() => {
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  const matches = (query, ...fields) => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    const text = normalize(fields.join(' '));
    return words.length > 0 && words.every(word => text.includes(word));
  };
  const pages = [
    ['Xadrez', '/xadrez.html', 'xadrez chess'],
    ['Reader', '/balito-leitor/', 'audiolivros ouvir livros'],
    ['Balitu Books', '/balitu-books.html', 'gibis quadrinhos revistas livros'],
    ['Treino de Inglês', '/ingles.html', 'ingles frases idioma'],
    ['Meu Drive', '/drive.html', 'arquivos pastas'],
    ['Downloads', '/downloads.html', 'baixar videos'],
    ['Galeria', '/fotos.html', 'fotos videos', 'photos'],
    ['BalituFlix', '/balituflix/', 'filmes series animes', 'balituflix'],
    ['Jogos', '/jogos.html', 'videogames consoles', 'games'],
    ['Músicas', '/musicas.html', 'musicas audio', 'files'],
    ['Voice', '/voice.html', 'audios transcricoes', 'streaming'],
    ['Meu status', '/meu-status.html', 'tempo atividades']
  ];
  const searchPages = (query, grants = []) => pages
    .filter(([title, , keywords, grant]) => (!grant || grants.includes(grant)) && matches(query, title, keywords))
    .map(([title, href]) => ({title, href}));
  const searchItems = (query, items, fields, limit = 8) => {
    const found = (Array.isArray(items) ? items : []).filter(item => item && matches(query, ...fields(item)));
    return {total: found.length, items: found.slice(0, limit)};
  };
  globalThis.BalituPortalSearch = {normalize, matches, searchPages, searchItems};
})();
