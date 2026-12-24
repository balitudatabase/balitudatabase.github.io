// Gestos opcionais do controle da TV. Cada origem conserva seus proprios botoes.
window.criarGestosTV=function({player,acoes,padrao,pulsar,atualizar,abrirMenu,navegar,consumir}){
  const fontes={ok:'OK',cima:'↑',baixo:'↓',esquerda:'←',direita:'→',
    'cima+ok':'↑ + OK','baixo+ok':'↓ + OK','esquerda+ok':'← + OK','direita+ok':'→ + OK'};
  const modos={toque:'Toque',alternar:'Segurar / soltar',enquanto:'Enquanto aperto'};
  const janela=240,chave='balitu-tv-gestos-v1';
  const fixos=new Set(),momentaneos=new Map(),estados=new Map(),capturas=new Map(),direcoesFisicas=new Map();
  let dados={},perfil='',cfg={ativo:false,mapa:{}},caixa=null,retorno=null,etapa='',fonteAtual='',vezes=1,rascunho=null,ultimoFoco='';
  try{dados=JSON.parse(localStorage.getItem(chave)||'{}')||{}}catch{}
  function salvar(){
    if(!perfil)return;
    dados[perfil]=cfg;
    try{localStorage.setItem(chave,JSON.stringify(dados))}catch{}
  }
  function limpar(preservar=false){
    for(const s of estados.values()){clearTimeout(s.espera);clearTimeout(s.segurou)}
    estados.clear();capturas.clear();direcoesFisicas.clear();momentaneos.clear();if(!preservar)fixos.clear();
  }
  function carregar(core){
    limpar();perfil=String(core||'geral').toLowerCase();
    const antigo=dados[perfil],mapa={},permitidos=new Set(acoes().map(([id])=>id));
    for(const [k,v] of Object.entries(antigo?.mapa||{})){
      if(!/^(ok|cima|baixo|esquerda|direita|(?:cima|baixo|esquerda|direita)\+ok):[1-4]$/.test(k)||!Object.prototype.hasOwnProperty.call(modos,v?.modo))continue;
      const a=[...new Set((Array.isArray(v.acoes)?v.acoes:[]).filter(n=>Number.isInteger(n)&&n>=0&&n<24&&permitidos.has(n)))];
      if(a.length)mapa[k]={modo:v.modo,acoes:a};
    }
    cfg={ativo:!!antigo?.ativo,mapa};atualizar();
  }
  function fonte(tokens){
    if(tokens.some(t=>t==='c:13'||t==='k:Enter'||t==='k:NumpadEnter'))return 'ok';
    for(const [f,ts] of Object.entries({cima:['c:38','k:ArrowUp'],baixo:['c:40','k:ArrowDown'],esquerda:['c:37','k:ArrowLeft'],direita:['c:39','k:ArrowRight']}))if(tokens.some(t=>ts.includes(t)))return f;
    return '';
  }
  function executar(f,n,tokens,segurando){
    if(f==='ok'&&n===5){abrirMenu();return}
    const regra=cfg.mapa[f+':'+n];
    const acaoPadrao=n===1&&!f.includes('+')?padrao(tokens):null;
    const a=regra?.acoes||(acaoPadrao!==null&&acaoPadrao!==undefined?[acaoPadrao]:[]);
    const modo=regra?.modo||(segurando?'enquanto':'toque');
    if(!a.length)return;
    if(modo==='alternar'){
      const soltar=a.every(k=>fixos.has(k));for(const k of a)if(soltar)fixos.delete(k);else fixos.add(k);
      atualizar();
    }else if(modo==='enquanto'&&segurando){momentaneos.set(f,new Set(a));atualizar()}
    else for(const k of a)pulsar(k,90);
  }
  function concluir(f,s,segurando=false){
    clearTimeout(s.espera);clearTimeout(s.segurou);
    const n=s.toques+(s.baixo?1:0);
    s.toques=0;s.resolvido=true;
    executar(f,n,s.tokens,segurando);
    if(!s.baixo)estados.delete(f);
  }
  function processar(f,fase,origem,tokens=[]){
    if(!f)return false;
    if(f!=='ok'&&!f.includes('+')){
      if(fase==='down'){if(!direcoesFisicas.has(origem))direcoesFisicas.set(origem,f)}
      else {
        direcoesFisicas.delete(origem);
        if(![...direcoesFisicas.values()].includes(f)&&momentaneos.delete(f+'+ok'))atualizar();
      }
    }
    if(fase!=='down'){
      const c=capturas.get(origem);if(!c)return false;
      capturas.delete(origem);f=c.fonte||f;if(c.duplicado)return c.consumir;
      const s=estados.get(f);if(!s||s.dono!==origem)return c.consumir;
      clearTimeout(s.segurou);s.baixo=false;
      if(fase==='cancelar'){
        clearTimeout(s.espera);estados.delete(f);if(momentaneos.delete(f))atualizar();return c.consumir;
      }
      if(s.resolvido){
        if(momentaneos.delete(f))atualizar();estados.delete(f);return c.consumir;
      }
      if(s.passivo){
        const agora=performance.now();
        s.toques=agora-s.ultimo<=janela?s.toques+1:1;s.ultimo=agora;
        if(s.toques>=5){estados.delete(f);abrirMenu()}
        else {clearTimeout(s.espera);s.espera=setTimeout(()=>estados.delete(f),janela+30)}
        return false;
      }
      s.toques++;
      if(f==='ok'&&s.toques>=5){concluir(f,s);return true}
      if(s.toques>=s.max){concluir(f,s);return true}
      s.espera=setTimeout(()=>concluir(f,s),janela);
      return true;
    }
    if(f==='ok'&&cfg.ativo){
      const direcoes=[...direcoesFisicas.values()].reverse();
      const d=direcoes.find(d=>Object.keys(cfg.mapa).some(k=>k.startsWith(d+'+ok:')));
      if(d)f=d+'+ok';
    }
    const regras=cfg.ativo?Object.keys(cfg.mapa).filter(k=>k.startsWith(f+':')):[];
    const ativo=regras.length>0;
    if(!ativo&&f!=='ok')return false;
    let s=estados.get(f);
    if(s?.baixo){
      if(s.dono!==origem)capturas.set(origem,{fonte:f,duplicado:true,consumir:!s.passivo});
      return !s.passivo;
    }
    if(!s){s={toques:0,baixo:false,ultimo:0,espera:0,segurou:0};estados.set(f,s)}
    clearTimeout(s.espera);clearTimeout(s.segurou);
    s.baixo=true;s.dono=origem;s.tokens=tokens;s.resolvido=false;s.passivo=!ativo;
    s.max=Math.max(f==='ok'?5:1,...regras.map(k=>Number(k.split(':')[1])));
    capturas.set(origem,{fonte:f,consumir:ativo,duplicado:false});
    if(!ativo)return false;
    if(s.max===1){s.toques=0;concluir(f,s,true);return true}
    s.segurou=setTimeout(()=>{
      if(!s.baixo)return;
      if(f==='ok'&&s.toques+1>=5)return;
      concluir(f,s,true);
    },janela);
    return true;
  }
  function botao(texto,acao,ativo){
    const b=document.createElement('button');b.type='button';b.textContent=texto;
    if(ativo!==undefined)b.setAttribute('aria-pressed',String(ativo));
    b.dataset.foco=texto;b.onclick=()=>{ultimoFoco=texto;acao()};return b;
  }
  function grupo(titulo){const g=document.createElement('div');g.className='gx-gestos-grupo';if(titulo){const h=document.createElement('h3');h.textContent=titulo;caixa.append(h)}caixa.append(g);return g}
  function texto(t){const p=document.createElement('p');p.textContent=t;caixa.append(p)}
  function render(){
    if(!caixa)return;
    const pos=caixa.scrollTop;caixa.replaceChildren();const h=document.createElement('h2');h.textContent='Gestos do controle';caixa.append(h);
    if(etapa==='inicio'){
      texto('Escolha uma tecla ou segure uma direção e aperte OK. Configure a quantidade de toques e a ação. Cinco toques só em OK abrem esta tela.');
      const g=grupo();
      g.append(botao(cfg.ativo?'Gestos ligados':'Gestos desligados',()=>{cfg.ativo=!cfg.ativo;limpar();salvar();atualizar();render()},cfg.ativo));
      for(const [f,n] of Object.entries(fontes))g.append(botao(n+' · '+Object.keys(cfg.mapa).filter(k=>k.startsWith(f+':')).length+' gestos',()=>{fonteAtual=f;etapa='vezes';render()}));
      g.append(botao('Soltar gestos segurados',()=>{limpar();atualizar()}),botao('Fechar',fechar));
    }else if(etapa==='vezes'){
      texto(fonteAtual.includes('+')?'Segure a direção e aperte OK a quantidade escolhida.':'Escolha quantas vezes apertar '+fontes[fonteAtual]+' rapidamente.');const g=grupo();
      for(let n=1;n<=4;n++)g.append(botao(n+' toque'+(n>1?'s':'')+(cfg.mapa[fonteAtual+':'+n]?' · configurado':''),()=>{
        vezes=n;const r=cfg.mapa[fonteAtual+':'+n];rascunho=r?{modo:r.modo,acoes:[...r.acoes]}:{modo:'toque',acoes:[]};etapa='editar';render();
      }));
      g.append(botao('Voltar',voltar));
    }else{
      texto(fontes[fonteAtual]+' · '+vezes+' toque(s). Escolha o comportamento e um ou mais botões do jogo.');
      const m=grupo('Comportamento');
      for(const [id,n] of Object.entries(modos))m.append(botao(n,()=>{rascunho.modo=id;render()},rascunho.modo===id));
      texto('Segurar / soltar alterna a trava a cada gesto. Enquanto aperto solta quando você solta a tecla ou a direção.');
      const g=grupo('Botões do jogo');
      for(const [k,n] of acoes())g.append(botao(n,()=>{const a=rascunho.acoes;if(a.includes(k))rascunho.acoes=a.filter(x=>x!==k);else a.push(k);render()},rascunho.acoes.includes(k)));
      const a=grupo();
      a.append(botao('Salvar gesto',()=>{
        if(!rascunho.acoes.length)return;
        cfg.mapa[fonteAtual+':'+vezes]={modo:rascunho.modo,acoes:[...rascunho.acoes]};cfg.ativo=true;
        limpar();salvar();atualizar();etapa='vezes';render();
      }),botao('Apagar gesto',()=>{delete cfg.mapa[fonteAtual+':'+vezes];limpar();salvar();atualizar();etapa='vezes';render()}),botao('Voltar',voltar));
    }
    const foco=[...caixa.querySelectorAll('button')].find(b=>b.dataset.foco===ultimoFoco)||caixa.querySelector('button');
    caixa.scrollTop=pos;foco?.focus({preventScroll:true});foco?.scrollIntoView({block:'nearest'});
  }
  function voltar(){if(etapa==='editar'){etapa='vezes';render()}else if(etapa==='vezes'){etapa='inicio';render()}else fechar()}
  function fechar(){if(!caixa)return;caixa.remove();caixa=null;const fn=retorno;retorno=null;fn?.()}
  function abrir(aoFechar){
    if(caixa)return;
    retorno=aoFechar;etapa='inicio';ultimoFoco='';caixa=document.createElement('section');caixa.id='gx-tv-gestos';
    caixa.setAttribute('role','dialog');caixa.setAttribute('aria-modal','true');caixa.setAttribute('aria-label','Gestos do controle');
    const tela=document.fullscreenElement||document.webkitFullscreenElement;
    (tela&&player.contains(tela)?tela:player).append(caixa);render();
  }
  function tecla(e,k){
    if(!caixa)return false;
    if(k==='Back'||k==='Escape'){consumir(e);voltar();return true}
    navegar(e,k,caixa);return true;
  }
  return {fixos,momentaneos,carregar,limpar,fonte,processar,abrir,tecla,get aberto(){return !!caixa}};
};
