// Duas coisas em todas as páginas do Balitu (o servidor coloca este arquivo junto com a barra de baixo, lib/nav-html.mjs):
// 1) Bolinhas vermelhas de novidade, do começo até o ponto da novidade: ícone da página inicial → aba da barra de baixo
//    → botão do meio do caminho → o próprio item (audiolivro novo, episódios novos no Flix, perfil atualizado pela IA).
//    A bolinha do item some quando a pessoa abre o item. O que já foi visto fica no aparelho e na conta (/api/novidades).
// 2) Dicas: passar o mouse (computador) ou segurar o dedo (celular) em cima de um botão mostra o que ele faz.
(() => {
  if (window.__balituNovidades || window.top !== window) return; window.__balituNovidades = true;
  const robo = /HeadlessChrome/.test(navigator.userAgent);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const css = document.createElement('style');
  css.textContent = `
.nv-ponto{position:absolute;top:6px;right:6px;width:13px;height:13px;border-radius:50%;background:#e53935;box-shadow:0 0 0 2px #fff,0 1px 4px #0007;z-index:5;pointer-events:none;display:block;animation:nvPulso 2s ease-in-out infinite}
a .ic>.nv-ponto,.ic>.nv-ponto{top:-3px;right:-3px}
#bnav a>.nv-ponto{top:3px;right:auto;left:calc(50% + 5px);width:11px;height:11px}
.nv-pos{position:relative}
@keyframes nvPulso{50%{box-shadow:0 0 0 2px #fff,0 0 0 6px #e5393533}}
#dica-bolha{position:fixed;z-index:2147483600;max-width:min(290px,calc(100vw - 20px));padding:9px 12px;border-radius:10px;background:#0b1030f7;color:#eaf2ff;border:1px solid #3de8ff88;box-shadow:0 6px 24px #000a;font:500 13.5px/1.4 Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;pointer-events:none;opacity:0;transform:translateY(4px);transition:opacity .15s,transform .15s}
#dica-bolha.on{opacity:1;transform:none}
#dica-bolha b{color:#3de8ff;font-weight:600}
[data-dica]{-webkit-touch-callout:none}`;
  (document.head || document.documentElement).append(css);

  // ======================= 1) Novidades =======================
  const VISTOS = 'novidades-vistas';
  const SECOES = [
    {k: 'reader', nome: 'audiolivro novo', nomes: 'audiolivros novos', links: ['/balito-leitor/', '/balito-leitor'], caminho: ['#libraryToggle'],
      url: '/balito-leitor/api/library',
      itens: d => Object.fromEntries((d.items || []).filter(i => i.status === 'ready').map(i => [i.id, 'p' + ((i.parts || []).length || 1)])),
      alvo: '[data-livros]', ids: el => el.dataset.livros.split(' '), abre: el => !el.classList.contains('bl-col-card')},
    {k: 'flix', nome: 'novidade no Flix', nomes: 'novidades no Flix', links: ['/balituflix/', '/balituflix'],
      url: '/balituflix/api/catalog',
      itens: d => Object.fromEntries((d.shows || []).map(s => [s.id, 'e' + (s.episodes || []).length])),
      alvo: '.card[data-show]', ids: el => [el.dataset.show], abre: () => true},
    {k: 'pessoas', nome: 'perfil atualizado', nomes: 'perfis atualizados', links: ['/perfis.html'], url: '/api/perfis', pessoas: true}
  ];
  let estado = {}; // k → Set de ids com novidade
  let lidosConta = {}, versoes = {};

  async function json(url) { const r = await fetch(url, {credentials: 'same-origin', cache: 'no-store'}); if (!r.ok) throw Error(r.status); return r.json(); }
  function marcarConta(secao, itens) {
    if (robo || !Object.keys(itens).length) return;
    fetch('/api/novidades/lido', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({secao, itens})}).catch(() => {});
  }
  async function calcular() {
    const cache = (() => { try { return JSON.parse(sessionStorage.getItem('novidades-cache')); } catch { return null; } })();
    if (cache && Date.now() - cache.t < 180000) { versoes = cache.versoes; lidosConta = cache.lidos; }
    else {
      lidosConta = (await json('/api/novidades/lidos').catch(() => ({}))).secoes || {};
      versoes = {};
      await Promise.all(SECOES.map(async s => {
        try {
          const d = await json(s.url);
          // A lista que acendeu a bolinha já fica guardada: o Reader abre mostrando o áudio novo na hora.
          if (s.k === 'reader' && Array.isArray(d.items) && !d.pcAntigo) { const conta = String(localStorage.getItem('bal-nuvem-email') || window.BALITU_READER_CONTA || '').trim().toLowerCase(); if (conta) gravar('balito-biblioteca', {conta, em: Date.now(), items: d.items}); }
          if (s.pessoas) {
            if (!Array.isArray(d.pessoas)) return;
            versoes[s.k] = {itens: Object.fromEntries(d.pessoas.map(p => [p.id, p.novidade || 0])), lidos: d.lidos || {}};
          } else versoes[s.k] = {itens: s.itens(d)};
        } catch {}
      }));
      try { sessionStorage.setItem('novidades-cache', JSON.stringify({t: Date.now(), versoes, lidos: lidosConta})); } catch {}
    }
    const vistos = ler(VISTOS, {});
    estado = {};
    for (const s of SECOES) {
      const v = versoes[s.k]; if (!v) continue;
      if (s.pessoas) {
        // A página Pessoas tem a sua própria memória do que foi lido (perfis.html); usa a mesma.
        const local = ler('perfis-lidos', {}), m = {...v.lidos};
        for (const [k, x] of Object.entries(local)) m[k] = Math.max(Number(m[k] || 0), Number(x) || 0);
        if (!m._base) {
          const base = {_base: Math.floor(Date.now() / 1000)}; for (const [id, t] of Object.entries(v.itens)) base[id] = t;
          gravar('perfis-lidos', {...local, ...base});
          if (!robo) fetch('/api/perfis/lido', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({lidos: base})}).catch(() => {});
          estado[s.k] = new Set(); continue;
        }
        estado[s.k] = new Set(Object.entries(v.itens).filter(([id, t]) => t > Number(m[id] || 0)).map(([id]) => String(id)));
        continue;
      }
      const meu = vistos[s.k] || {}, conta = lidosConta[s.k] || {};
      if (!meu._base && !conta._base) {
        // Primeira vez: o que já existe conta como visto; só o que chegar daqui para a frente ganha bolinha.
        const base = {_base: '1', ...v.itens}; vistos[s.k] = base; gravar(VISTOS, vistos); marcarConta(s.k, base);
        estado[s.k] = new Set(); continue;
      }
      estado[s.k] = new Set(Object.entries(v.itens).filter(([id, ver]) => meu[id] !== ver && conta[id] !== ver).map(([id]) => id));
    }
    pintar(); avisar();
  }
  const avisar = () => window.dispatchEvent(new Event('balitu-novidades'));
  // Novidade que a pessoa já viu anunciada dentro da seção: o botão e os ícones ficam sem bolinha; o item mantém a dele até ser aberto.
  const AVISTADAS = 'novidades-avistadas';
  function porAvistar(k) { const a = ler(AVISTADAS, {})[k] || {}; return [...(estado[k] || [])].filter(id => a[id] !== versoes[k]?.itens[id]); }
  function avistar(k, ids) {
    if (robo) return;
    const falta = porAvistar(k).filter(id => ids.includes(id)); if (!falta.length) return;
    const t = ler(AVISTADAS, {}), a = t[k] ||= {}; for (const id of falta) a[id] = versoes[k].itens[id]; gravar(AVISTADAS, t); pintar();
  }
  // Aberto por dentro da seção (ex.: áudio que acabou de ficar pronto e já tocou): vale como visto mesmo antes da próxima consulta.
  function abrir(k, id, ver) { const s = SECOES.find(x => x.k === k); if (!s) return; versoes[k] ||= {itens: {}}; versoes[k].itens[id] = ver; if (ler(VISTOS, {})[k]?.[id] === ver && !estado[k]?.has(id)) return; (estado[k] ||= new Set()).add(id); visto(s, [id]); }
  function visto(s, ids) {
    const v = versoes[s.k]; if (!v) return;
    const novos = ids.filter(id => estado[s.k]?.has(String(id))); if (!novos.length) return;
    if (s.pessoas) return; // perfis.html marca a pessoa quando ela é aberta
    const vistos = ler(VISTOS, {}), meu = vistos[s.k] ||= {}, itens = {};
    for (const id of novos) { meu[id] = itens[id] = v.itens[id]; estado[s.k].delete(String(id)); }
    if (!robo) gravar(VISTOS, vistos);
    marcarConta(s.k, itens);
    try { sessionStorage.removeItem('novidades-cache'); } catch {}
    pintar(); avisar();
  }
  const caminho = href => { try { const u = new URL(href, location.href); return u.origin === location.origin ? u.pathname : ''; } catch { return ''; } };
  function ponto(el, titulo, alvo = el) {
    let i = alvo.querySelector(':scope>.nv-ponto');
    if (!titulo) { i?.remove(); return; }
    if (!i) { i = document.createElement('i'); i.className = 'nv-ponto'; alvo.append(i); if (getComputedStyle(alvo).position === 'static') alvo.classList.add('nv-pos'); }
    i.title = titulo; i.setAttribute('aria-label', titulo);
  }
  let pintando = false;
  function pintar() {
    if (pintando) return; pintando = true;
    try {
      const aqui = location.pathname;
      for (const s of SECOES) {
        const n = porAvistar(s.k).length, frase = n ? `${n} ${n > 1 ? s.nomes : s.nome}` : '';
        // Ícones e abas que levam à seção (não na própria página da seção).
        for (const a of $$('a[href]')) {
          if (/^(#|javascript:)/i.test(a.getAttribute('href'))) continue;
          // Só a entrada da seção ganha bolinha; link para um item específico (ex.: perfis.html?id=12, nome de alguém numa tabela) não.
          if (/[?#]./.test(a.getAttribute('href'))) continue;
          const p = caminho(a.getAttribute('href'));
          if (!s.links.includes(p)) continue;
          const onde = a.querySelector(':scope>.ic') || a; ponto(a, frase, onde);
        }
        // Dentro da página: o caminho (ex.: botão Biblioteca) e o próprio item.
        if (!s.links.some(l => aqui.startsWith(l))) continue;
        for (const c of s.caminho || []) for (const el of $$(c)) ponto(el, frase);
        if (s.alvo) for (const el of $$(s.alvo)) {
          const novo = s.ids(el).some(id => estado[s.k]?.has(String(id)));
          ponto(el, novo ? (el.classList.contains('bl-col-card') ? 'Tem audiolivro novo aqui dentro' : 'Novidade: ainda não aberto') : '');
        }
      }
    } finally { setTimeout(() => { pintando = false; }, 0); }
  }
  document.addEventListener('click', e => {
    for (const s of SECOES) {
      if (!s.alvo) continue;
      const el = e.target.closest?.(s.alvo);
      if (el && s.abre(el)) visto(s, s.ids(el));
    }
    // A página Pessoas apaga a bolinha da pessoa sozinha; recalcula para o resto do site acompanhar.
    if (e.target.closest?.('.card[data-p]')) setTimeout(() => { try { sessionStorage.removeItem('novidades-cache'); } catch {} calcular(); }, 1500);
  }, true);

  // ======================= 2) Dicas =======================
  const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9%,× ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const PAGINAS = {
    '/': 'Volta para a página inicial do Balitu.',
    '/fotos.html': 'Galeria: todas as fotos e vídeos da família, organizados por data. Dá para buscar por pessoa, lugar ou assunto.',
    '/balituflix/': 'BalituFlix: filmes, séries, animes e documentários. Continua de onde você parou.',
    '/balito-leitor/': 'Reader: ouça audiolivros, crie o áudio de um texto e acompanhe as produções.',
    '/jogos.html': 'Jogos: jogue os consoles antigos no navegador, sozinho ou com alguém.',
    '/xadrez.html': 'Xadrez do Alisson: jogue xadrez aqui no site.',
    '/perfis.html': 'Pessoas: fichas, vozes reconhecidas nos áudios e o perfil de cada pessoa, que a IA vai atualizando.',
    '/pessoas.html': 'Rostos reconhecidos nas fotos: dê nome, junte repetidos e veja as fotos de cada um.',
    '/familia.html': 'Árvore da família montada a partir das fichas das pessoas.',
    '/musicas.html': 'Músicas: ouça as suas músicas e favoritas.',
    '/drive.html': 'Meus arquivos: navegue pelas pastas guardadas no Drive.',
    '/status.html': 'Status: como estão o servidor, o HD, os celulares, os audiolivros e as placas de vídeo.',
    '/admin.html': 'Painel de gestão: usuários, acessos, espaço de cada conta e autorizações.',
    '/backups-celulares.html': 'Backups dos celulares: fotos, vídeos e áudios copiados de cada celular.',
    '/voice.html': 'Balitu Voice: os áudios gravados e a conversa sobre eles.',
    '/downloads.html': 'Baixe vídeos e músicas colando o link.',
    '/novidades.html': 'O que mudou no site recentemente.',
    '/balitu-trap.html': 'Balitu Trap: jogo de plataforma cheio de armadilhas.',
    '/balitu-online.html': 'Balitu Online: mundo online com todo mundo junto. Explore, cace monstros, faça missões, converse e forme grupo com os amigos.'
  };
  const DICAS = {
    'voltar': 'Volta para a tela anterior.', '← voltar': 'Volta para a tela anterior.', 'portal': 'Volta para a página inicial do Balitu.', '← portal': 'Volta para a página inicial do Balitu.',
    'voltar ao portal': 'Volta para a página inicial do Balitu.', 'balitu database': 'Volta para a página inicial do Balitu.', 'sair': 'Sai da sua conta neste aparelho.',
    'cancelar': 'Fecha sem mudar nada.', 'atualizar': 'Busca de novo as informações mais recentes.', 'entrar': 'Entra no site com o seu usuário e senha.',
    'mostrar': 'Mostra ou esconde a senha digitada.', 'pedir acesso': 'Pede uma conta para entrar no site; o dono precisa aprovar.', 'ja tenho conta': 'Volta para a tela de entrar.',
    'enviar pedido': 'Manda o pedido de acesso para o dono do site aprovar.', 'voltar para entrar': 'Volta para a tela de entrar.', 'entrar com o google': 'Entra usando a sua conta Google.',
    'instalar aplicativo': 'Instala o Balitu como aplicativo neste aparelho (abre mais rápido, sem a barra do navegador).',
    'baixar aplicativo balitu database': 'Baixa o aplicativo do Balitu para celular Android.', 'abrir galeria': 'Abre a galeria de fotos e vídeos.',
    // Galeria
    '×': 'Fecha.', '‹': 'Foto anterior (ou deslize para a direita).', '›': 'Próxima foto (ou deslize para a esquerda).', '+': 'Aproxima a foto. Com zoom, arraste para ver os lados.', '−': 'Afasta a foto.', '-': 'Afasta a foto.',
    'todos': 'Mostra tudo, sem filtro.', 'imagens': 'Mostra só as imagens.', 'videos': 'Mostra só os vídeos.', 'documentos': 'Mostra só os documentos.',
    // Pessoas
    'arvore da familia': 'Mostra a árvore da família montada pelas fichas das pessoas.', 'juntar pessoas repetidas': 'Escolha duas pessoas que são a mesma para juntar as fotos delas.',
    'juntar': 'Junta as pessoas escolhidas em uma só.', 'salvar': 'Guarda o que você escreveu.', 'nao importa': 'Esconde esta voz; ela não aparece mais aqui.', 'ver audios': 'Mostra os áudios em que esta voz aparece.',
    'ouvir': 'Toca um trecho do áudio.', '▶ ouvir': 'Toca um trecho do áudio.', 'ouvir esta voz': 'Toca uma amostra desta voz.',
    // Status
    'armazenamento': 'Quanto espaço está usado no HD e no Drive.', 'celulares': 'Os celulares que fazem backup e quando foi o último.', 'limpeza': 'Arquivos repetidos ou grandes que podem ser apagados.',
    'atividade': 'O que o servidor está fazendo agora.', 'graficos': 'Gráficos de uso ao longo do tempo.', 'audiolivros': 'Audiolivros publicados e produções em andamento: retomar, trocar a placa, renomear, remover.',
    'revisar itens marcados': 'Mostra os itens marcados antes de apagar.', 'apagar itens marcados': 'Manda os itens marcados para a lixeira.', 'apagar em definitivo': 'Apaga para sempre, sem como recuperar.',
    'gerir usuarios': 'Abre o painel para criar e mudar contas.', 'remover da biblioteca': 'Tira o audiolivro da biblioteca (os arquivos ficam guardados).',
    'renomear': 'Muda o nome que aparece no site.', 'remover': 'Tira da lista.', 'excluir': 'Apaga este item.', 'retomar': 'Continua a produção de onde parou e tenta de novo as falas que não ficaram boas.',
    'mp3': 'Baixa o áudio em MP3.', 'baixar mp3': 'Baixa o áudio em MP3.',
    // Painel
    'vincular minha conta google': 'Liga a sua conta Google para entrar sem senha.', 'registrar autorizacao': 'Guarda quem autorizou, quando e como (para usar a voz no site).',
    'por no site': 'Publica no site para todos que têm acesso.', 'gerar senha': 'Cria uma senha forte automaticamente.', 'criar usuario': 'Cria uma conta nova com os acessos escolhidos.',
    // Jogos
    'mostrar mais jogos': 'Carrega mais jogos da lista.', '▶ jogar': 'Começa o jogo.', 'jogar': 'Começa o jogo.', 'jogar em tela cheia': 'Abre o jogo ocupando a tela toda.', '⛶ jogar em tela cheia': 'Abre o jogo ocupando a tela toda.',
    'favoritar': 'Guarda o jogo nos favoritos para achar rápido.', '☆ favoritar': 'Guarda o jogo nos favoritos para achar rápido.', 'sair do jogo': 'Fecha o jogo (o progresso salvo fica guardado).', '✕ sair do jogo': 'Fecha o jogo (o progresso salvo fica guardado).',
    'jogar a 2': 'Joga com outra pessoa pela internet: mande o convite e esperem juntos.', 'convidar amigos': 'Manda um link para alguém jogar com você.', 'pausar': 'Pausa o jogo.', 'outros jogos': 'Volta para a lista de jogos.',
    'tentar salvar novamente': 'Tenta salvar o progresso de novo.', 'nova tentativa do inicio': 'Começa a fase de novo do início.', 'assistir a filmes': 'Abre o BalituFlix.',
    // Músicas e vídeos
    '0,75×': 'Toca mais devagar.', 'normal': 'Velocidade normal.', '1,25×': 'Toca um pouco mais rápido.', '1,5×': 'Toca mais rápido.', '2×': 'Toca no dobro da velocidade.',
    '↶ 15 s': 'Volta 15 segundos.', '30 s ↷': 'Avança 30 segundos.', '↪ continuar de onde parei': 'Continua do ponto em que você parou.', 'continuar de onde parei': 'Continua do ponto em que você parou.',
    // Downloads e conversa
    'colar link copiado': 'Cola o link que você copiou.', '📋 colar link copiado': 'Cola o link que você copiou.', 'preparar download': 'Prepara o arquivo para baixar.', '↓ preparar download': 'Prepara o arquivo para baixar.', 'novo download': 'Começa outro download.',
    'mostrar itens anteriores': 'Carrega as fotos de antes das que estão na tela.', '↑ mostrar itens anteriores': 'Carrega as fotos de antes das que estão na tela.', 'juca play': 'Volta para a página inicial do Balitu.',
    'enviar pergunta': 'Pergunta à IA sobre o que foi dito nos áudios.', 'mostrar mais paginas': 'Carrega mais páginas da lista.',
    // Reader
    'biblioteca': 'Seus audiolivros. A bolinha vermelha mostra os que chegaram desde a última vez.', 'crie seu audio': 'Transforme um texto ou livro em áudio.', 'escrever ou colar um texto': 'Escreva ou cole um texto para virar áudio.',
    'trocar': 'Troca a escolha atual.', 'escolher narrador': 'Escolhe a voz que vai ler.', 'ouvir as vozes e escolher o narrador': 'Ouça as vozes e escolha quem vai ler.',
    'continuar': 'Vai para o próximo passo.', 'continuar para as vozes': 'Vai para a escolha das vozes dos personagens.', 'producao de audiolivros': 'Crie um audiolivro com vozes diferentes para cada personagem.',
    'todas': 'Mostra todas as vozes.', 'homens': 'Mostra só vozes masculinas.', 'mulheres': 'Mostra só vozes femininas.', 'escolha uma voz para continuar': 'Escolha uma das vozes acima para seguir.',
    'tentar preparar a proxima parte': 'Pede de novo a próxima parte do áudio.', 'nova leitura': 'Começa outro texto para virar áudio.', 'abrir': 'Abre para ver os livros.', 'ver livros': 'Abre a coletânea para ver os livros.',
    'pausar producao': 'Pausa a produção; dá para continuar depois.', 'livro individual': 'O livro não faz parte de uma série.',
    // Flix
    'inicio': 'Página inicial.', 'animes': 'Mostra só animes.', 'infantis e familia': 'Mostra os títulos infantis e para a família.', 'documentarios': 'Mostra só documentários.', 'filmes': 'Mostra só filmes.',
    'series': 'Mostra só séries.', 'minha lista': 'Os títulos que você guardou para ver depois.', 'mais videos': 'Mais vídeos guardados no servidor.', 'ver episodios': 'Mostra a lista de episódios.', '▶ ver episodios': 'Mostra a lista de episódios.',
    '＋ minha lista': 'Guarda este título na sua lista.', 'minha lista +': 'Guarda este título na sua lista.', 'marcar como visto': 'Marca como já assistido.', '✓ marcar como visto': 'Marca como já assistido.',
    'tela cheia': 'Mostra o vídeo na tela toda.', 'assistir': 'Começa o vídeo.', 'continuar assistindo': 'Continua do ponto em que você parou.'
  };
  const IDS = {
    '#refresh': 'Procura vídeos novos no servidor.', '#narratorPlay': 'Toca uma amostra do narrador escolhido.', '#zoomIn': 'Aproxima a foto. Com zoom, arraste a foto para ver os lados.', '#zoomOut': 'Afasta a foto.',
    '#close': 'Fecha.', '#previous': 'Foto anterior.', '#next': 'Próxima foto.', '#flix-pp': 'Toca ou pausa o vídeo.', '#flix-volta': 'Volta 10 segundos.', '#flix-frente': 'Avança 10 segundos.', '#flix-fs': 'Tela cheia.',
    '#mediaType': 'Escolhe mostrar fotos, vídeos ou os dois.', '#year': 'Mostra só as fotos de um ano (ou os favoritos).', '#month': 'Mostra só as fotos de um mês.', '#sort': 'Ordem: mais recentes ou mais antigas primeiro.',
    '#category': 'Escolhe o tipo de música.', '#search': 'Digite para buscar.', '#busca': 'Digite para buscar.',
    '#flix-seek': 'Arraste para escolher o ponto do vídeo; o balão mostra onde vai parar.', '#libraryToggle': 'Seus audiolivros. A bolinha vermelha mostra os que chegaram desde a última vez.'
  };
  const ALVOS = 'button,a[href],[role=button],summary,select,input[type=checkbox],input[type=radio],input[type=range],label';
  function dicaDe(el) {
    if (el.title) { const t = el.title; el.dataset.dica = t; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', t); el.removeAttribute('title'); return t; }
    if (el.dataset.dica) return el.dataset.dica;
    if (el.id && IDS['#' + el.id]) return el.dataset.dica = IDS['#' + el.id];
    if (el.tagName === 'A') { const p = caminho(el.getAttribute('href')); if (PAGINAS[p] && (el.closest('#bnav') || el.querySelector('.ic,svg,b,strong') || el.textContent.trim().length > 20)) return el.dataset.dica = PAGINAS[p]; }
    const texto = (el.textContent || '').trim(), k = norm(texto) || texto;
    if (DICAS[k] || DICAS[texto.toLowerCase()]) return el.dataset.dica = DICAS[k] || DICAS[texto.toLowerCase()];
    const aria = el.getAttribute('aria-label');
    if (aria && texto.replace(/[^\p{L}\p{N}]/gu, '').length <= 2) return el.dataset.dica = aria;
    return '';
  }
  function marcarDicas(raiz = document) {
    for (const el of $$(ALVOS, raiz)) if (!el.closest('#dica-bolha')) dicaDe(el);
    for (const el of $$('[title]', raiz)) if (!el.classList.contains('nv-ponto')) dicaDe(el);
  }
  const bolha = document.createElement('div'); bolha.id = 'dica-bolha'; bolha.setAttribute('role', 'tooltip');
  let timer = 0, esconder = 0, aberta = null, pularClique = false, toqueEm = 0;
  function mostrar(el) {
    const t = el.dataset.dica; if (!t) return;
    if (!bolha.isConnected) document.body.append(bolha);
    bolha.textContent = t; aberta = el;
    const r = el.getBoundingClientRect(), b = bolha.getBoundingClientRect(), w = Math.min(b.width || 260, innerWidth - 20);
    let x = r.left + r.width / 2 - w / 2; x = Math.max(10, Math.min(innerWidth - w - 10, x));
    let y = r.top - (b.height || 44) - 10; if (y < 8) y = r.bottom + 10;
    bolha.style.left = x + 'px'; bolha.style.top = y + 'px';
    requestAnimationFrame(() => bolha.classList.add('on'));
  }
  function fechar() { clearTimeout(timer); bolha.classList.remove('on'); aberta = null; }
  document.addEventListener('mouseover', e => {
    if (e.sourceCapabilities?.firesTouchEvents || Date.now() - toqueEm < 1500) return;
    const el = e.target.closest?.('[data-dica]'); if (!el) { if (aberta) fechar(); return; }
    if (el === aberta) return; clearTimeout(timer); timer = setTimeout(() => mostrar(el), 450);
  });
  document.addEventListener('mouseout', e => { const el = e.target.closest?.('[data-dica]'); if (el && !el.contains(e.relatedTarget)) fechar(); });
  // Celular: segurar o dedo uns 0,5 s mostra a dica (e não aperta o botão).
  let inicio = null;
  document.addEventListener('touchstart', e => {
    toqueEm = Date.now(); pularClique = false;
    const el = e.target.closest?.('[data-dica]'); fechar(); if (!el || e.touches.length > 1) return;
    inicio = {x: e.touches[0].clientX, y: e.touches[0].clientY};
    timer = setTimeout(() => { pularClique = true; mostrar(el); navigator.vibrate?.(15); clearTimeout(esconder); esconder = setTimeout(fechar, 4000); }, 500);
  }, {passive: true});
  document.addEventListener('touchmove', e => { if (inicio && Math.hypot(e.touches[0].clientX - inicio.x, e.touches[0].clientY - inicio.y) > 10) clearTimeout(timer); }, {passive: true});
  document.addEventListener('touchend', () => { toqueEm = Date.now(); clearTimeout(timer); inicio = null; }, {passive: true});
  document.addEventListener('click', e => { if (pularClique) { pularClique = false; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('contextmenu', e => { if (aberta || e.target.closest?.('[data-dica]') && matchMedia('(pointer:coarse)').matches) e.preventDefault(); });
  addEventListener('scroll', () => { if (aberta && !matchMedia('(pointer:coarse)').matches) fechar(); }, {passive: true});

  // Aviso único no celular: como ver as dicas.
  function avisoDicas() {
    if (robo || !matchMedia('(pointer:coarse)').matches || localStorage.getItem('dicas-avisado')) return;
    try { localStorage.setItem('dicas-avisado', '1'); } catch {}
    const d = document.createElement('div'); d.id = 'dica-bolha'; d.className = 'on'; d.style.cssText = 'left:50%;bottom:calc(84px + env(safe-area-inset-bottom));top:auto;transform:translateX(-50%);pointer-events:auto';
    d.innerHTML = '<b>Dica:</b> segure o dedo em cima de um botão para ver o que ele faz. A <b style="color:#ff6b66">bolinha vermelha</b> mostra onde tem novidade.';
    document.body.append(d); setTimeout(() => d.remove(), 7000); d.onclick = () => d.remove();
  }

  // ======================= Início e acompanhamento =======================
  let agendado = 0;
  const observar = new MutationObserver(lista => {
    if (pintando) return;
    clearTimeout(agendado);
    agendado = setTimeout(() => { marcarDicas(); pintar(); }, 120);
  });
  function iniciar() {
    marcarDicas(); avisoDicas();
    observar.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['title']});
    calcular().catch(() => {});
    setInterval(() => calcular().catch(() => {}), 300000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') calcular().catch(() => {}); });
  }
  window.BalituNovidades = {novos: k => [...(estado[k] || [])], avistar, abrir, recalcular: () => { try { sessionStorage.removeItem('novidades-cache'); } catch {} return calcular(); }};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
