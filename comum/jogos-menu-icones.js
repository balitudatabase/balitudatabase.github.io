// Ícones dos comandos do menu do jogo. Os nomes continuam disponíveis ao leitor de tela.
window.BalituMenuIcones=(()=>{
  'use strict';
  const formas={
    fechar:'<path d="M6 6l12 12M18 6 6 18"/>',
    menos:'<path d="M5 12h14"/>',mais:'<path d="M12 5v14M5 12h14"/>',
    fps:'<path d="M4.3 18a9 9 0 1 1 15.4 0M12 13l4-5"/><circle cx="12" cy="14" r="1.5"/>',
    controles:'<path d="M8 8h8c3 0 4.2 2.1 5 6l.7 3.2c.4 2-1.5 3.2-3 1.8l-3.4-2.8H8.7L5.3 19c-1.5 1.4-3.4.2-3-1.8L3 14c.8-3.9 2-6 5-6Z"/><path d="M7 11v5M4.5 13.5h5"/><circle cx="16" cy="12" r=".8"/><circle cx="18.5" cy="14.5" r=".8"/>',
    mapear:'<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    avancado:'<path d="M12 3l2 2 2.8-.2.8 2.7 2.5 1.3-1 2.6 1 2.6-2.5 1.3-.8 2.7-2.8-.2-2 2-2-2-2.8.2-.8-2.7-2.5-1.3 1-2.6-1-2.6 2.5-1.3.8-2.7L10 5Z"/><circle cx="12" cy="12" r="3"/>',
    posicionar:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/>',
    direcional:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/>',
    cast:'<path d="M3 9V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7M3 13a6 6 0 0 1 6 6M3 17a2 2 0 0 1 2 2"/><circle cx="3" cy="21" r=".8"/>',
    celular:'<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10 5h4M11 18.5h2"/>',
    barra:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18m-14 2.5h2m2 0h2"/>',
    continuar:'<path d="M8 5l12 7-12 7Z"/>',
    sair:'<path d="M10 4H5v16h5m4-13 5 5-5 5m-6-5h11"/>',
    pixels:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    pad:'<rect x="3" y="3" width="18" height="15" rx="2"/><path d="M7 21h10M8 7v7m-3-3h6"/><circle cx="16" cy="10" r="2"/>',
    tela:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8m-4-3v3"/>',
    travas:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    destravar:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2m-3.5 9v3"/>',
    gestos:'<path d="M9 12V5a2 2 0 0 1 4 0v6-2a2 2 0 0 1 4 0v2a2 2 0 0 1 3 2v3c0 3-2 5-5 5h-3c-2 0-3-1-5-4l-2-3a2 2 0 0 1 3-2l1 1"/>',
    leve:'<path d="M20 4C11 4 5 6 4 13c-.7 5 5 8 9 5 5-3 7-8 7-14Z"/><path d="M4 21c3-6 7-10 13-13"/>',
    retro:'<path d="M11 6 3 12l8 6V6Zm10 0-8 6 8 6V6Z"/>',
    circulo:'<circle cx="12" cy="12" r="8"/>',
    cruz:'<path d="M6 6l12 12M18 6 6 18"/>',
    quadrado:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
    triangulo:'<path d="M12 4l9 16H3Z"/>',
    esquerda:'<path d="M15 5l-7 7 7 7"/>',
    direita:'<path d="M9 5l7 7-7 7"/>',
    cima:'<path d="M5 15l7-7 7 7"/>',
    baixo:'<path d="M5 9l7 7 7-7"/>',
    iniciar:'<path d="M6 5l11 7-11 7Z"/><path d="M19 5v14"/>',
    selecionar:'<rect x="4" y="7" width="16" height="10" rx="5"/><path d="M8 12h8"/>',
    ombroE:'<path d="M4 16V9l5-3h11v10H4Z"/><path d="M8 12h8"/>',
    ombroD:'<path d="M20 16V9l-5-3H4v10h16Z"/><path d="M8 12h8"/>',
    ombroE2:'<path d="M4 17V9l5-3h11v11H4Z M8 12h8m-8 3h8"/>',
    ombroD2:'<path d="M20 17V9l-5-3H4v11h16Z M8 12h8m-8 3h8"/>',
    ombroE3:'<path d="M4 18V9l5-3h11v12H4Z M8 11h8m-8 3h8m-8 3h8"/>',
    ombroD3:'<path d="M20 18V9l-5-3H4v12h16Z M8 11h8m-8 3h8m-8 3h8"/>'
  };
  const tv={resume:'continuar',fps:'fps',mapear:'mapear',celular:'celular',dupla:'controles',posicionar:'posicionar',
    travas:'travas','soltar-travas':'destravar','fechar-travas':'fechar',avancado:'avancado','barra-avancada':'barra',
    gestos:'gestos',leve:'leve',graficos:'tela',retro:'retro',pixels:'pixels',pad:'pad',exit:'sair'};
  const acoes=['circulo','quadrado','selecionar','iniciar','cima','baixo','esquerda','direita','cruz','triangulo',
    'ombroE','ombroD','ombroE2','ombroD2','ombroE3','ombroD3','direita','esquerda','baixo','cima','direita','esquerda','baixo','cima'];
  const nomes={fechar:'Fechar menu',menos:'Diminuir volume',mais:'Aumentar volume',fps:'FPS',controles:'Meus botões',
    mapear:'Mapear controle',avancado:'Avançado',posicionar:'Posicionar botões',cast:'Transmitir para TV',
    barra:'Abrir barra avançada',continuar:'Continuar',sair:'Sair e salvar',travas:'Segurar botões',tela:'Gráficos compatíveis',
    pixels:'Pixels nítidos',retro:'Retroceder',leve:'Modo leve',gestos:'Gestos do controle',celular:'Jogar com celular',
    destravar:'Soltar todos'};
  const nomesTV={resume:'Continuar',dupla:'Controles dos jogadores',posicionar:'Posicionar botões na tela',
    'fechar-travas':'Fechar lista',pad:'Botões na tela'};
  const rotulos={fechar:'Fechar',menos:'Vol-',mais:'Vol+',fps:'Mostrar FPS',controles:'Controles',mapear:'Mapear',
    avancado:'Mais opções',posicionar:'Mover botões',cast:'TV',barra:'Barra',continuar:'Continuar',sair:'Sair',
    travas:'Segurar',tela:'Gráficos',pixels:'Pixels',retro:'Retroceder',leve:'Modo leve',gestos:'Gestos',
    celular:'Celular',destravar:'Soltar'};
  function acao(b,id){
    const nome=b.textContent.trim();
    const porNome={'×':'cruz','✕':'cruz','□':'quadrado','○':'circulo','△':'triangulo','↑':'cima','↓':'baixo','←':'esquerda','→':'direita',
      A:'circulo',B:'quadrado',X:'triangulo',Y:'cruz',C:'triangulo',Z:'quadrado',Start:'iniciar',Select:'selecionar',
      L:'ombroE',R:'ombroD',L1:'ombroE',R1:'ombroD',L2:'ombroE2',R2:'ombroD2',L3:'ombroE3',R3:'ombroD3'};
    return porNome[nome]||acoes[Number(id)]||'controles';
  }
  function tipo(b){
    if(b.hasAttribute('data-icone-menu'))return b.dataset.iconeMenu;
    if(b.hasAttribute('data-tv'))return tv[b.dataset.tv]||acao(b,b.dataset.tv);
    if(b.hasAttribute('data-trava'))return acao(b,b.dataset.trava);
    if(b.matches('[data-fps],.jj-vol-fps'))return 'fps';
    if(b.matches('[data-botoes],.jj-vol-mb'))return 'controles';
    if(b.hasAttribute('data-avancado'))return 'avancado';
    if(b.hasAttribute('data-barra-avancada'))return 'barra';
    if(b.hasAttribute('data-transmitir-tv'))return 'cast';
    if(b.hasAttribute('data-direcional'))return 'direcional';
    if(b.matches('[data-posicionar-layout],[data-posicionar]'))return 'posicionar';
    if(b.hasAttribute('data-voltar'))return 'sair';
    if(b.hasAttribute('data-fechar'))return 'fechar';
    if(b.hasAttribute('data-menos'))return 'menos';
    if(b.hasAttribute('data-mais'))return 'mais';
    return '';
  }
  function aplicar(b,t=tipo(b)){
    if(!t||!formas[t])return;
    const jaIconizado=!!b.querySelector('.gx-menu-icone-label');
    const texto=jaIconizado?'':b.textContent.trim(),anterior=b.getAttribute('aria-label');
    let nome=texto||anterior||nomes[t]||t;
    if(b.hasAttribute('data-tv')&&!Number.isFinite(Number(b.dataset.tv)))nome=nomesTV[b.dataset.tv]||nomes[t]||texto||anterior||t;
    if(b.matches('[data-transmitir-tv]'))nome=nomes.cast;
    if(b.matches('[data-posicionar-layout],[data-posicionar]'))nome=nomes.posicionar;
    if(b.matches('[data-fechar],[data-menos],[data-mais],[data-fps],.jj-vol-fps,.jj-vol-mb'))nome=nomes[t]||nome;
    if(!texto&&anterior)nome=anterior;
    const tipoAnterior=b.dataset.iconeMenu;
    b.setAttribute('aria-label',nome);b.title=nome;b.dataset.iconeMenu=t;
    b.classList.add('gx-menu-icone');
    if(tipoAnterior!==t||!b.querySelector('svg[data-menu-svg]')){
      b.innerHTML='<svg data-menu-svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+formas[t]+'</svg>';
    }
    let rotulo=b.querySelector('.gx-menu-icone-label');
    if(!rotulo){rotulo=document.createElement('span');rotulo.className='gx-menu-icone-label';rotulo.setAttribute('aria-hidden','true');b.append(rotulo)}
    rotulo.textContent=rotulos[t]||nome;
  }
  function grupo(el){
    if(!el)return;el.classList.add('gx-menu-icones-linha');
    for(const b of el.querySelectorAll('button'))aplicar(b);
  }
  function compartilhado(el){
    if(!el)return;
    const botoes=[...el.querySelectorAll('button')].filter(b=>!!tipo(b));
    if(!botoes.length)return;
    el.classList.add('gx-menu-icones');
    const linha=document.createElement('div');linha.className='gx-menu-icones-linha';
    for(const b of botoes){aplicar(b);linha.append(b)}
    for(const antigo of el.querySelectorAll('.jj-vol-acoes'))if(!antigo.children.length)antigo.remove();
    el.append(linha);
  }
  return {tipo,aplicar,grupo,compartilhado};
})();
