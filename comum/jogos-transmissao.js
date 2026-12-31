// A TV executa o emulador. O celular envia uma única foto da partida e depois só os botões.
window.BalituTransmissaoTV=(()=>{
  'use strict';
  const LIMITE=48*1024*1024,PEDACO=12*1024;
  const CHAVE_TVS='balitu-transmissao-tvs-v1',CHAVE_SALA_TV='balitu-transmissao-sala-tv-v1';
  let sessao=null;
  const texto=(el,s)=>{if(el)el.textContent=s};
  const normalizar=s=>String(s||'').toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,10);
  function listarTvs(){
    try{
      const itens=JSON.parse(localStorage.getItem(CHAVE_TVS)||'[]');
      return Array.isArray(itens)?itens.filter(v=>v&&normalizar(v.codigo).length===10&&typeof v.chave==='string'&&/^[a-f0-9]{32,64}$/.test(v.chave)).slice(0,12):[];
    }catch{return []}
  }
  function salvarTv(tv){
    try{
      const itens=[{codigo:tv.codigo,chave:tv.chave,nome:String(tv.nome||'TV').trim().slice(0,32)||'TV'},...listarTvs().filter(v=>v.codigo!==tv.codigo)].slice(0,12);
      localStorage.setItem(CHAVE_TVS,JSON.stringify(itens));
    }catch{}
  }
  function removerTv(codigo){try{localStorage.setItem(CHAVE_TVS,JSON.stringify(listarTvs().filter(v=>v.codigo!==codigo)))}catch{}}
  function chaveTelefone(codigo){
    try{const salva=localStorage.getItem('balitu-transmissao-'+codigo)||sessionStorage.getItem('balitu-transmissao-'+codigo);if(salva&&/^[a-f0-9]{32,64}$/.test(salva)){localStorage.setItem('balitu-transmissao-'+codigo,salva);return salva}}catch{}
    const nova=BalituControleCelular.chave();try{localStorage.setItem('balitu-transmissao-'+codigo,nova);sessionStorage.setItem('balitu-transmissao-'+codigo,nova)}catch{}return nova;
  }
  function salaTvSalva(){
    try{const v=JSON.parse(localStorage.getItem(CHAVE_SALA_TV)||'null');return v&&normalizar(v.codigo).length===10&&typeof v.chave==='string'&&/^[a-f0-9]{32,64}$/.test(v.chave)?v:null}catch{return null}
  }
  function guardarSalaTv(v){try{localStorage.setItem(CHAVE_SALA_TV,JSON.stringify({codigo:v.codigo,chave:v.chave}))}catch{}}
  function apagarSalaTv(codigo){try{const v=salaTvSalva();if(!codigo||v?.codigo===codigo)localStorage.removeItem(CHAVE_SALA_TV)}catch{}}
  function estilos(){
    if(document.getElementById('btv-estilo'))return;
    const s=document.createElement('style');s.id='btv-estilo';s.textContent=
      '.btv-overlay{position:fixed;inset:0;z-index:2147483450;display:grid;place-items:center;background:#081327ed;color:#eff7ff;font:600 16px/1.45 system-ui,sans-serif;padding:14px;box-sizing:border-box}'+
      '.btv-overlay *{box-sizing:border-box}.btv-card{width:min(480px,100%);max-height:95%;overflow:auto;padding:22px;background:#152944;border:1px solid #50779a;border-radius:18px}'+
      '.btv-card h2{margin:0 0 10px}.btv-card p{color:#c2d7ea}.btv-card code,.btv-codigo{display:block;overflow-wrap:anywhere;color:#8feaff;font-size:clamp(18px,3vw,30px)}'+
      '.btv-overlay button,.btv-overlay input{font:700 16px system-ui;color:#fff;border:1px solid #628cb1;border-radius:10px;background:#254568;padding:10px 14px}'+
      '.btv-overlay input{width:100%;background:#0e1c32;text-transform:uppercase;letter-spacing:.13em}.btv-acoes{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}'+
      '.btv-tv-list{display:grid;gap:8px;margin:12px 0}.btv-tv-item{display:flex;gap:8px}.btv-tv-item>button:first-child{flex:1;text-align:left}.btv-tv-item>button:last-child{background:#172338;color:#c2d7ea}.btv-overlay [hidden]{display:none!important}'+
      '.btv-overlay button:disabled{opacity:.5}.btv-joystick{display:block;padding:0;background:radial-gradient(ellipse at top,#20395d,#09152b 80%);touch-action:none;user-select:none}'+
      '.btv-topo{height:50px;padding:5px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#152944}.btv-stage{position:absolute;inset:50px 0 0;touch-action:none}'+
      '.btv-opcoes{position:absolute;right:8px;top:54px;z-index:2;padding:8px;display:flex;gap:8px;background:#152944;border-radius:12px}.btv-opcoes[hidden]{display:none}';
    document.head.append(s);
  }
  function painel(html){
    estilos();const el=document.createElement('section');el.className='btv-overlay';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
    el.innerHTML='<div class="btv-card">'+html+'</div>';(document.fullscreenElement||document.body).append(el);return el;
  }
  async function identidade(){
    const opcoes={cache:'no-store',...(typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(15000)}:{})};
    const r=await fetch('/api/games/identidade',opcoes);
    const j=await r.json().catch(()=>({}));
    if(r.ok&&/^[a-f0-9]{64}$/i.test(j.conta||''))return j.conta;
    // O servidor local mais antigo já fornece a identidade pela rota da conta.
    if(r.status===404){
      const me=await fetch('/api/me',opcoes),conta=await me.json().catch(()=>({}));
      if(me.ok&&typeof conta.user==='string'&&conta.user.trim())return hash(new TextEncoder().encode('balitu-games-tv|'+conta.user.trim().toLowerCase()));
    }
    throw Error('Entre na sua conta do Balitu Games nos dois aparelhos.');
  }
  function jogoValido(g){
    return g&&typeof g.id==='string'&&/^[A-Za-z0-9_-]{1,300}$/.test(g.id)&&typeof g.name==='string'&&g.name.length<=300&&
      typeof g.core==='string'&&/^[a-z0-9_]{1,40}$/i.test(g.core)&&typeof g.console==='string'&&g.console.length<=100&&
      typeof g.format==='string'&&g.format.length<=20;
  }
  function enviar(c,m){if(c?.readyState!=='open')throw Error('A conexão com a TV caiu.');c.send(JSON.stringify(m))}
  async function hash(bytes){
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function guardarNaConta(bytes,salvar){
    if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>LIMITE)throw Error('Ponto da partida indisponível.');
    const assinatura=await hash(bytes),at=await salvar(bytes);return {at,hash:assinatura};
  }
  async function baixarDaConta(id,meta){
    if(!/^[A-Za-z0-9_-]{1,300}$/.test(id||'')||!Number.isSafeInteger(meta?.at)||meta.at<1||!/^[a-f0-9]{64}$/.test(meta?.hash||''))throw Error('Ponto da partida inválido.');
    const q='?id='+encodeURIComponent(id),info=await fetch('/api/games/state-info'+q,{cache:'no-store'}).then(r=>r.json());
    if(!info.exists||Number(info.updatedAt)!==meta.at)throw Error('O salvamento da conta mudou. Tente transmitir novamente.');
    const r=await fetch('/api/games/state'+q,{cache:'no-store'});if(!r.ok)throw Error('Não foi possível baixar a partida.');
    const bytes=new Uint8Array(await r.arrayBuffer());
    if(!bytes.length||bytes.length>LIMITE||await hash(bytes)!==meta.hash)throw Error('O ponto salvo não corresponde à partida.');
    return bytes;
  }
  async function pacote(c,tipo,meta,bytes){
    if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>LIMITE)throw Error('Este jogo não forneceu um ponto de partida compatível.');
    enviar(c,{tipo,meta,tamanho:bytes.length});
    for(let i=0;i<bytes.length;i+=PEDACO){
      const fim=Date.now()+20000;
      while(c.bufferedAmount>256*1024){
        if(c.readyState!=='open'||Date.now()>fim)throw Error('A transferência foi interrompida.');
        await new Promise(r=>setTimeout(r,20));
      }
      if(c.readyState!=='open')throw Error('A conexão com a TV caiu.');
      c.send(bytes.slice(i,i+PEDACO));
    }
    enviar(c,{tipo:'fim-pacote'});
  }
  function ligarPacotes(c,aoMensagem,aoPacote,aoErro){
    c.binaryType='arraybuffer';let pacoteAtual=null;
    c.onmessage=e=>{
      try{
        if(typeof e.data==='string'){
          if(e.data.length>4096)throw Error('Mensagem inválida.');
          const m=JSON.parse(e.data);
          if(m.tipo==='inicio'||m.tipo==='retorno'){
            if(pacoteAtual||!Number.isSafeInteger(m.tamanho)||m.tamanho<1||m.tamanho>LIMITE)throw Error('Partida inválida.');
            pacoteAtual={tipo:m.tipo,meta:m.meta,bytes:new Uint8Array(m.tamanho),pos:0};
          }else if(m.tipo==='fim-pacote'){
            if(!pacoteAtual||pacoteAtual.pos!==pacoteAtual.bytes.length)throw Error('Partida incompleta.');
            const p=pacoteAtual;pacoteAtual=null;Promise.resolve(aoPacote(p.tipo,p.meta,p.bytes)).catch(aoErro);
          }else Promise.resolve(aoMensagem(m)).catch(aoErro);
        }else{
          if(!pacoteAtual||!(e.data instanceof ArrayBuffer)||pacoteAtual.pos+e.data.byteLength>pacoteAtual.bytes.length)throw Error('Partida inválida.');
          pacoteAtual.bytes.set(new Uint8Array(e.data),pacoteAtual.pos);pacoteAtual.pos+=e.data.byteLength;
        }
      }catch(err){pacoteAtual=null;aoErro(err)}
    };
  }
  function abrirEnvio({jogo,emu,estado,salvar,aoTransmitir,aoRetornar,aoCancelar}){
    if(sessao||!jogoValido(jogo)||!emu)return;
    const estavaPausado=!!emu.paused;try{if(!estavaPausado)emu.pause?.()}catch{}
    const el=painel('<h2>Transmitir para TV</h2><p>Selecione uma TV pareada. Para adicionar uma TV pela primeira vez, deixe a tela de recepção aberta nela e informe o código uma vez. Use a mesma conta do Balitu nos dois aparelhos.</p><div class="btv-tv-list" data-lista></div><button type="button" data-adicionar>Adicionar TV</button><form hidden><label>Código exibido na TV<input data-codigo autocomplete="off" maxlength="11" required></label><label>Nome para identificar (opcional)<input data-nome maxlength="32" autocomplete="off" placeholder="Ex.: Sala"></label><div class="btv-acoes"><button type="submit">Conectar</button><button type="button" data-cancelar>Fechar</button></div></form><p role="status"></p>');
    const form=el.querySelector('form'),status=el.querySelector('[role=status]'),input=form.querySelector('[data-codigo]'),nomeInput=form.querySelector('[data-nome]'),lista=el.querySelector('[data-lista]'),adicionar=el.querySelector('[data-adicionar]');
    let rede=null,canal=null,ativo=true,transferido=false,retornando=false,layout=null,opcoes=null,etapa=0,limite=0,esperaRelay=0,usarRelay=false,metaRelay=null,acordado=null,tvAtual=null;
    function renderTvs(){
      const tvs=listarTvs();lista.replaceChildren();
      if(!tvs.length){const vazio=document.createElement('p');vazio.textContent='Nenhuma TV foi pareada neste aparelho ainda.';lista.append(vazio)}
      for(const tv of tvs){
        const linha=document.createElement('div'),botao=document.createElement('button'),remover=document.createElement('button');linha.className='btv-tv-item';botao.type='button';botao.textContent=tv.nome||('TV '+tv.codigo.slice(-4));botao.onclick=()=>conectar(tv.codigo,tv.nome,tv.chave);
        remover.type='button';remover.textContent='Remover';remover.setAttribute('aria-label','Remover '+(tv.nome||'TV'));remover.onclick=()=>{removerTv(tv.codigo);renderTvs()};linha.append(botao,remover);lista.append(linha);
      }
      form.hidden=tvs.length>0;adicionar.hidden=tvs.length===0;adicionar.textContent='Adicionar outra TV';
    }
    renderTvs();adicionar.onclick=()=>{form.hidden=!form.hidden;if(!form.hidden)input.focus()};
    const s={tipo:'envio'};sessao=s;
    function visibilidade(){if(!document.hidden&&transferido)void manter()}
    document.addEventListener('visibilitychange',visibilidade);
    function fechar(retomar){
      if(!ativo)return;ativo=false;clearTimeout(limite);clearTimeout(esperaRelay);layout?.destruir();rede?.fechar();el.remove();sessao=null;
      document.removeEventListener('visibilitychange',visibilidade);
      try{acordado?.release()}catch{}
      if(retomar){aoCancelar?.();if(!estavaPausado)try{emu.play?.()}catch{}}
    }
    async function manter(){try{if(navigator.wakeLock&&!document.hidden)acordado=await navigator.wakeLock.request('screen')}catch{}}
    function joystick(){
      el.className='btv-overlay btv-joystick';el.removeAttribute('aria-modal');
      el.innerHTML='<header class="btv-topo"><strong>🎮 Controle · na TV</strong><button data-menu>Menu</button></header><div class="btv-stage"></div><div class="btv-opcoes" hidden><button data-direcional></button><button data-posicionar>Posicionar botões</button><button data-voltar>Voltar ao celular</button></div><div data-status role="status" style="position:absolute;bottom:2px;left:8px;font-size:12px;pointer-events:none"></div>';
      const stage=el.querySelector('.btv-stage'),menu=el.querySelector('[data-menu]');opcoes=el.querySelector('.btv-opcoes');
      const direcional=el.querySelector('[data-direcional]');
      function montar(){
        layout?.destruir();layout=BalituLayoutControle.montar({raiz:stage,core:jogo.core,grande:true,
          aoEntrada:v=>{if(!retornando)rede?.enviar(v)},aoEixos:(x,y)=>{if(!retornando)rede?.enviarEixos(x,y)}});
        direcional.textContent=BalituLayoutControle.direcionalAtual()==='setas'?'Usar analógico':'Usar setas';
      }
      montar();
      direcional.onclick=()=>{BalituLayoutControle.alternarDirecional();montar();opcoes.hidden=true};
      menu.onclick=()=>{opcoes.hidden=!opcoes.hidden};
      el.querySelector('[data-posicionar]').onclick=()=>{
        opcoes.hidden=true;layout?.limpar();layout?.atualizar();BalituLayoutControle.editar({core:jogo.core,raiz:el,referencia:stage,grande:true,aoSalvar:montar});
      };
      el.querySelector('[data-voltar]').onclick=()=>{
        if(retornando)return;retornando=true;layout?.limpar();rede?.enviarEixos(0,0);rede?.enviar(0);opcoes.hidden=true;
        texto(el.querySelector('[data-status]'),'Recebendo a partida da TV…');
        try{mensagem({tipo:'devolver'})}catch(e){retornando=false;texto(el.querySelector('[data-status]'),e.message)}
      };
      void manter();
    }
    function erro(e){
      if(!ativo)return;clearTimeout(limite);clearTimeout(esperaRelay);
      if(transferido){retornando=false;texto(el.querySelector('[data-status]'),e.message||'Conexão interrompida.');return}
      texto(status,e.message||'Não foi possível transmitir.');form.querySelector('[type=submit]').disabled=false;if(tvAtual){form.hidden=false;input.value=tvAtual.codigo;nomeInput.value=tvAtual.nome||''}rede?.fechar();rede=null;canal=null;usarRelay=false;metaRelay=null;etapa++;
    }
    function mensagem(m){
      if(usarRelay){if(!rede?.enviarPartida(m))throw Error('A conexão com a TV caiu.')}
      else enviar(canal,m);
    }
    function mensagemRecebida(m){
      if(m.tipo==='pronto'){
        clearTimeout(limite);clearTimeout(esperaRelay);
        if(!transferido){mensagem({tipo:'confirmar'});transferido=true;aoTransmitir();joystick()}
        else{mensagem({tipo:'confirmar'});texto(el.querySelector('[data-status]'),'Conectado à TV')}
      }else if(m.tipo==='erro')throw Error(String(m.mensagem||'A TV recusou a partida.').slice(0,200));
    }
    async function usarConta(){
      if(!ativo||transferido||canal?.readyState==='open'||usarRelay)return;
      usarRelay=true;texto(status,'Conexão direta indisponível. Salvando na conta para a TV…');
      try{
        const conta=await identidade(),bytes=await estado(),ponto=await guardarNaConta(bytes,salvar);
        if(!ativo)return;
        metaRelay={jogo:{id:jogo.id,name:jogo.name,core:jogo.core,console:jogo.console,format:jogo.format},conta,...ponto};
        mensagem({tipo:'inicio',meta:metaRelay});texto(status,'Aguardando a TV abrir o jogo…');
      }catch(e){erro(e)}
    }
    async function mensagemRelay(m){
      if(!usarRelay||!ativo)return;
      if(m.tipo==='retorno'&&transferido&&retornando){
        const bytes=await baixarDaConta(jogo.id,m.meta);await aoRetornar(bytes);
        mensagem({tipo:'retorno-ok'});setTimeout(()=>fechar(false),400);
      }else mensagemRecebida(m);
    }
    function canalAberto(c){
      if(usarRelay){c.close();return}
      canal=c;
      ligarPacotes(c,mensagemRecebida,async(tipo,_meta,bytes)=>{
        if(tipo!=='retorno'||!transferido||!retornando)return;
        await aoRetornar(bytes);enviar(c,{tipo:'retorno-ok'});setTimeout(()=>fechar(false),400);
      },erro);
      const aberto=async()=>{
        clearTimeout(esperaRelay);
        try{
          if(transferido){enviar(c,{tipo:'reconectar'});return}
          texto(status,'Preparando a partida…');const conta=await identidade(),bytes=await estado();
          if(!ativo||canal!==c)return;
          await pacote(c,'inicio',{jogo:{id:jogo.id,name:jogo.name,core:jogo.core,console:jogo.console,format:jogo.format},conta},bytes);
          texto(status,'Aguardando a TV abrir o jogo…');
        }catch(e){erro(e)}
      };
      if(c.readyState==='open')void aberto();else c.onopen=aberto;
      c.onclose=()=>{if(ativo&&transferido)texto(el.querySelector('[data-status]'),'Reconectando à TV…')};
    }
    function conectar(codigo,nome='',chaveSalva=''){
      codigo=normalizar(codigo);if(codigo.length!==10){texto(status,'Digite os 10 caracteres do codigo.');form.hidden=false;input.focus();return}
      nome=String(nome||('TV '+codigo.slice(-4))).trim();rede?.fechar();form.querySelector('[type=submit]').disabled=true;texto(status,'Conectando a TV...');const tentativa=++etapa,chave=chaveSalva||chaveTelefone(codigo);tvAtual={codigo,nome};let guardada=false;
      rede=BalituControleCelular.rede({papel:'celular',codigo,chave,maxBits:0xffffff,aoCanalPartida:canalAberto,
        aoPartida:m=>{void mensagemRelay(m).catch(erro)},
        aoEstado:v=>{
          if(!ativo||tentativa!==etapa)return;
          if(v.erro&&/ocupado|vencido|invalido|recusado/i.test(v.erro)){erro(Error(v.erro));return}
          if(v.ligado){
            clearTimeout(limite);limite=setTimeout(()=>{if(!transferido)erro(Error('A partida demorou para abrir na TV.'))},600000);
            if(!guardada){guardada=true;salvarTv({codigo,chave,nome});renderTvs();form.hidden=true}
            if(usarRelay&&transferido){try{mensagem({tipo:'reconectar'})}catch{}}
            else if(usarRelay&&metaRelay){try{mensagem({tipo:'inicio',meta:metaRelay})}catch{}}
            else if(canal?.readyState!=='open'&&!esperaRelay)esperaRelay=setTimeout(()=>{esperaRelay=0;void usarConta()},window.RTCPeerConnection?12000:0);
          }
        }});
      limite=setTimeout(()=>{if(!transferido)erro(Error('A TV nao respondeu. Abra a recepcao nela e tente novamente.'))},45000);
    }
    form.onsubmit=e=>{e.preventDefault();conectar(input.value,nomeInput.value.trim())};
    el.querySelector('[data-cancelar]').onclick=()=>fechar(true);if(!listarTvs().length)input.focus();
    return {fechar:()=>fechar(!transferido)};
  }
  function abrirRecepcao({iniciar,entrada,eixos=()=>{},pausar,estado,salvar,retomar,parar}){
    if(sessao)return;const el=painel('<h2>Balitu Games na TV</h2><p>Use a mesma conta do Balitu Games no celular e na TV. Deixe esta tela aberta e emparelhe o celular uma vez usando o código abaixo.</p><strong class="btv-codigo">..........</strong><p role="status">Preparando recepção...</p><div class="btv-acoes"><button data-novo>Novo código</button><button data-fechar>Fechar</button></div>');
    const status=el.querySelector('[role=status]'),codigo=el.querySelector('.btv-codigo');
    let rede=null,canal=null,ativo=true,rodando=false,preparado=false,carregando=false,devolvendo=false,tentouAbrir=false,retornoPendente=null,conta='',geracao=0,transporte='';
    const s={tipo:'recepcao'};sessao=s;
    function fechar(){
      if(!ativo)return;
      if(carregando){texto(status,'Aguarde o jogo terminar de abrir.');return}
      ativo=false;rede?.fechar();el.remove();sessao=null;entrada(0);
      if(preparado||tentouAbrir){parar();location.replace('/jogos-tv.html')}
    }
    function responder(m){
      if(transporte==='relay'){if(!rede?.enviarPartida(m))throw Error('A conexão com o celular caiu.')}
      else enviar(canal,m);
    }
    function erro(e){try{responder({tipo:'erro',mensagem:e.message||'Não foi possível receber a partida.'})}catch{}texto(status,e.message||'Não foi possível receber a partida.')}
    async function enviarRetorno(){
      if(!retornoPendente)return;
      if(transporte==='relay')responder({tipo:'retorno',meta:retornoPendente});
      else await pacote(canal,'retorno',{},retornoPendente);
    }
    async function processar(m){
      if(m.tipo==='reconectar'&&(rodando||preparado)){if(devolvendo)await enviarRetorno();else responder({tipo:'pronto'});return}
      if(m.tipo==='confirmar'&&preparado){preparado=false;rodando=true;retomar();el.remove();return}
      if(m.tipo==='devolver'&&rodando&&!devolvendo){
        devolvendo=true;entrada(0);pausar();const bytes=estado();
        try{
          retornoPendente=transporte==='relay'?await guardarNaConta(bytes,salvar):bytes;
          await enviarRetorno();
        }catch(e){if(!retornoPendente){devolvendo=false;retomar()}throw e}
      }else if(m.tipo==='retorno-ok'&&devolvendo){rodando=false;parar();fechar();location.replace('/jogos-tv.html')}
    }
    async function receberInicio(meta,bytes,via){
      if(transporte&&transporte!==via)return;
      transporte=via;
      if(rodando||!jogoValido(meta?.jogo))throw Error('Partida inválida.');
      if(meta.conta!==conta)throw Error('Entre na mesma conta do celular na TV.');
      if(preparado){responder({tipo:'pronto'});return}
      if(carregando)return;
      carregando=true;texto(status,'Abrindo a partida na TV…');
      try{
        if(!bytes)bytes=await baixarDaConta(meta.jogo.id,meta);
        tentouAbrir=true;
        iniciar(meta.jogo,bytes,()=>{
          carregando=false;preparado=true;pausar();texto(status,'Aguardando confirmação do celular…');
          try{responder({tipo:'pronto'})}catch{}
        },e=>{carregando=false;parar();el.querySelector('[data-novo]').textContent='Reabrir recepção';erro(e instanceof Error?e:Error('Não foi possível abrir o jogo.'))});
      }catch(e){carregando=false;throw e}
    }
    async function novo(recriar=false){
      if(carregando||preparado)return;
      if(tentouAbrir){parar();location.replace('/jogos-tv.html');return}
      const n=++geracao;rede?.fechar();rede=null;canal=null;texto(codigo,'..........');texto(status,'Preparando recepcao...');
      try{
        conta=await identidade();const guardada=recriar?null:salaTvSalva();const sala=guardada||await BalituControleCelular.criarSala();if(!ativo||n!==geracao)return;
        if(!guardada)guardarSalaTv(sala);
        transporte='';texto(codigo,sala.codigo.slice(0,5)+' '+sala.codigo.slice(5));texto(status,'Aguardando o celular...');
        rede=BalituControleCelular.rede({papel:'tv',codigo:sala.codigo,chave:sala.chave,maxBits:0xffffff,aoEntrada:v=>{if(rodando&&!devolvendo)entrada(v)},
          aoEixos:(x,y)=>{if(rodando&&!devolvendo)eixos(x,y)},
          aoEstado:v=>{
            if(!ativo||n!==geracao)return;
            if(v.erro&&guardada&&/vencido|invalido/i.test(v.erro)){apagarSalaTv(sala.codigo);void novo(true);return}
            if(!v.ligado){entrada(0);texto(status,v.erro||(rodando?'Celular desconectado.':'Aguardando o celular...'))}
          },
          aoPartida:m=>{
            if(transporte&&transporte!=='relay')return;
            if(m.tipo==='inicio')void receberInicio(m.meta,null,'relay').catch(erro);
            else if(transporte==='relay')void processar(m).catch(erro);
          },
          aoCanalPartida:c=>{
            if(transporte==='relay'){c.close();return}
            canal=c;
            ligarPacotes(c,async m=>{
              if(transporte==='direto')await processar(m);
            },async(tipo,meta,bytes)=>{
              if(tipo==='inicio')await receberInicio(meta,bytes,'direto');
            },erro);
          }});
      }catch(e){if(ativo&&n===geracao)texto(status,e.message||'Nao foi possivel preparar a TV.')}
    }
    el.querySelector('[data-novo]').onclick=()=>void novo(true);el.querySelector('[data-fechar]').onclick=fechar;void novo();
    return {fechar};
  }
  return {abrirEnvio,abrirRecepcao};
})();
