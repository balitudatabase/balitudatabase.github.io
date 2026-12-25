// Controle NES pelo celular. O estado completo dos botões é reenviado periodicamente.
window.BalituControleCelular=(()=>{
  const BASE='https://balitu-porteiro.alaorfrangullysjunior.workers.dev/controle-tv';
  const bits={cima:1,baixo:2,esquerda:4,direita:8,a:16,b:32,start:64,select:128};
  const entradas=[4,5,6,7,8,0,3,2];
  function chave(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')}
  async function criarSala(){
    const r=await fetch(BASE+'/criar',{method:'POST'}),j=await r.json();
    if(!r.ok)throw Error(j.erro||'Não foi possível criar o código da TV.');return j;
  }
  // Duas áreas de toque se sobrepõem entre A e B. O polegar pode rolar
  // de uma para a outra mantendo ambos durante a passagem pelo meio.
  function bitsDaFace(x,y,larguraToque=0,alturaToque=0,largura=1){
    if(x<-.1||x>1.1||y<-.1||y>1.1)return 0;
    const a=Math.hypot(x-.75,y-.34),b=Math.hypot(x-.25,y-.54);
    const raio=.40+Math.min(.05,Math.max(0,Math.max(larguraToque,alturaToque)/Math.max(1,largura)-.05)*.45);
    if(a<=raio&&b<=raio)return 48;
    if(Math.min(a,b)>.57)return 0;
    return a<b?16:32;
  }
  // Start + Select abre o menu de retrocesso. Enquanto ele estiver aberto,
  // os botões do celular navegam pelo menu e não chegam ao jogo.
  function criarAtalhoRetro({abrir}){
    let anterior=0,menu=null,bloqueio=false;
    function receber(v){
      v&=255;const novos=v&~anterior;anterior=v;
      if(menu&&!menu.isOpen()){menu=null;bloqueio=true}
      if(bloqueio){if(!v)bloqueio=false;return}
      if(!menu&&(v&192)===192){menu=abrir();if(menu){bloqueio=true;return}}
      if(!menu)return;
      if(novos&1)menu.move(-1);
      if(novos&2)menu.move(1);
      if(novos&(16|64)){menu.choose();menu=null;bloqueio=true}
      else if(novos&(32|128)){menu.close();menu=null;bloqueio=true}
    }
    function limpar(){menu?.close();menu=null;anterior=0;bloqueio=false}
    return {receber,limpar,get bloqueado(){return !!menu||bloqueio}};
  }
  function rede({papel,codigo,chave:segredo,aoEstado=()=>{},aoEntrada=()=>{},aoEixos=()=>{},aoCanalPartida=null,aoPartida=null,base=BASE,maxBits=255}){
    let ws=null,pc=null,dc=null,par=false,pronto=false,encerrada=false,tentativa=0,reconectar=0,renegociar=0;
    let pendentes=[],cadeia=Promise.resolve(),seq=0,ultimaSeq=-1,ultimoBits=0,recebidoEm=0,bitsAtuais=0,ofertando=false;
    let eixosAtuais=[0,0],ultimosEixos=[0,0],timerEixos=0,ultimoEixoEm=0;
    const estado=(erro='')=>aoEstado({ligado:pronto&&par,direto:dc?.readyState==='open',erro});
    const mandar=m=>{if(ws?.readyState===1)try{ws.send(JSON.stringify(m))}catch{}};
    function liberar(){
      ultimaSeq=-1;recebidoEm=0;if(ultimoBits){ultimoBits=0;aoEntrada(0)}
      if(ultimosEixos.some(Boolean)){ultimosEixos=[0,0];aoEixos(0,0)}
    }
    function fecharPeer(){
      clearTimeout(renegociar);const velho=pc;pc=null;const canal=dc;dc=null;ofertando=false;
      if(canal){canal.onclose=canal.onmessage=canal.onopen=null;try{canal.close()}catch{}}
      if(velho){velho.onicecandidate=velho.onconnectionstatechange=velho.ondatachannel=null;try{velho.close()}catch{}}
    }
    function receber(m){
      if(papel!=='tv'||!pronto||!par||!m||!Number.isSafeInteger(m.seq)||m.seq<=ultimaSeq||!Number.isInteger(m.bits)||m.bits<0||m.bits>maxBits)return;
      const e=Array.isArray(m.eixos)&&m.eixos.length===2&&m.eixos.every(v=>Number.isInteger(v)&&Math.abs(v)<=32767)?m.eixos:[0,0];
      ultimaSeq=m.seq;recebidoEm=Date.now();const mudou=m.bits!==ultimoBits;
      if(mudou){ultimoBits=m.bits;aoEntrada(ultimoBits)}
      if(e[0]!==ultimosEixos[0]||e[1]!==ultimosEixos[1]||mudou&&e.some(Boolean)){
        ultimosEixos=[...e];aoEixos(...e);
      }
    }
    function ligarCanal(c){
      dc=c;c.onopen=()=>{if(dc!==c)return;estado();if(papel==='celular')enviar(bitsAtuais)};
      c.onmessage=e=>{if(dc!==c||typeof e.data!=='string'||e.data.length>120)return;try{receber(JSON.parse(e.data))}catch{}};
      c.onclose=()=>{if(dc===c){dc=null;estado()}};
    }
    function novoPeer(){
      const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'},{urls:'stun:stun.l.google.com:19302'}]});pc=p;
      p.onicecandidate=e=>{if(pc===p&&e.candidate)mandar({t:'sinal',dados:{tipo:'ice',candidate:e.candidate.toJSON()}})};
      p.ondatachannel=e=>{if(pc!==p)return;if(e.channel.label==='partida'){if(aoCanalPartida)aoCanalPartida(e.channel);else e.channel.close()}else if(e.channel.label==='botoes')ligarCanal(e.channel);else e.channel.close()};
      p.onconnectionstatechange=()=>{
        if(pc!==p)return;
        if(p.connectionState==='failed'||p.connectionState==='disconnected'){
          fecharPeer();estado();if(papel==='tv'&&par)renegociar=setTimeout(oferecer,2500);
        }
      };return p;
    }
    async function oferecer(){
      if(encerrada||!par||!pronto||papel!=='tv'||!window.RTCPeerConnection||ofertando||pc)return;
      ofertando=true;
      try{
        const p=novoPeer();ligarCanal(p.createDataChannel('botoes',{ordered:false,maxRetransmits:0}));
        if(aoCanalPartida)aoCanalPartida(p.createDataChannel('partida',{ordered:true}));
        const oferta=await p.createOffer();await p.setLocalDescription(oferta);
        if(pc===p)mandar({t:'sinal',dados:{tipo:'offer',sdp:p.localDescription.sdp}});
      }catch{fecharPeer()}finally{ofertando=false}
    }
    async function sinal(d){
      if(!window.RTCPeerConnection||!d||!par)return;
      if(d.tipo==='offer'&&papel==='celular'){
        fecharPeer();const p=novoPeer();await p.setRemoteDescription({type:'offer',sdp:d.sdp});
        for(const c of pendentes.splice(0))try{await p.addIceCandidate(c)}catch{}
        const resposta=await p.createAnswer();await p.setLocalDescription(resposta);
        if(pc===p)mandar({t:'sinal',dados:{tipo:'answer',sdp:p.localDescription.sdp}});
      }else if(d.tipo==='answer'&&papel==='tv'&&pc){
        await pc.setRemoteDescription({type:'answer',sdp:d.sdp});for(const c of pendentes.splice(0))try{await pc.addIceCandidate(c)}catch{}
      }else if(d.tipo==='ice'&&d.candidate){
        if(pc?.remoteDescription)try{await pc.addIceCandidate(d.candidate)}catch{}else if(pendentes.length<64)pendentes.push(d.candidate);
      }
    }
    function enviar(v){
      bitsAtuais=v&maxBits;if(papel!=='celular'||!pronto||!par)return;
      seq=Math.max(seq+1,Date.now()*1024);const m={t:'entrada',seq,bits:bitsAtuais,...(eixosAtuais.some(Boolean)?{eixos:eixosAtuais}:{})};
      if(dc?.readyState==='open'&&dc.bufferedAmount<4096){try{dc.send(JSON.stringify(m));return}catch{}}
      mandar(m);
    }
    function enviarEixos(x,y){
      eixosAtuais=[x,y].map(v=>Math.max(-32767,Math.min(32767,Math.round(v)||0)));
      const transmitir=()=>{timerEixos=0;ultimoEixoEm=Date.now();enviar(bitsAtuais)};
      if(!eixosAtuais.some(Boolean)){clearTimeout(timerEixos);transmitir();return}
      const espera=12-(Date.now()-ultimoEixoEm);
      if(espera<=0){clearTimeout(timerEixos);transmitir()}
      else if(!timerEixos)timerEixos=setTimeout(transmitir,espera);
    }
    function conectar(){
      if(encerrada)return;
      try{ws=new WebSocket(base.replace(/^http/,'ws')+'/sala/'+codigo)}catch{estado('Não foi possível conectar.');return}
      const atual=ws;
      atual.onopen=()=>mandar({t:'entrar',papel,chave:segredo});
      atual.onmessage=e=>{
        let m;try{m=JSON.parse(e.data)}catch{return}
        if(m.t==='erro'){
          encerrada=true;clearInterval(batida);clearInterval(vigia);pronto=false;par=false;fecharPeer();liberar();estado(m.erro||'Pareamento recusado.');
          try{atual.close(1000,'Recusado')}catch{}return;
        }
        if(m.t==='pronto'){pronto=true;tentativa=0;estado()}
        if(m.t==='par'){
          const mudou=par!==!!m.ligado;par=!!m.ligado;
          if(!par){fecharPeer();pendentes=[];liberar()}
          if(mudou&&par){liberar();if(papel==='tv')oferecer();else enviar(bitsAtuais)}
          estado();
        }
        if(m.t==='entrada')receber(m);
        if(m.t==='partida'&&aoPartida)try{aoPartida(m.dados)}catch{}
        if(m.t==='sinal')cadeia=cadeia.then(()=>sinal(m.dados)).catch(()=>{fecharPeer();estado()});
      };
      atual.onclose=e=>{
        if(ws!==atual)return;ws=null;pronto=false;par=false;fecharPeer();pendentes=[];liberar();
        if(encerrada)return;
        if(e.code===1008||e.reason==='Código vencido'||e.reason==='Reconectado'){
          encerrada=true;clearInterval(batida);clearInterval(vigia);estado(e.reason||'Pareamento recusado.');return;
        }
        estado('Conexão interrompida. Tentando novamente.');
        reconectar=setTimeout(conectar,Math.min(15000,700*2**Math.min(tentativa++,5))+Math.random()*350);
      };
      atual.onerror=()=>{try{atual.close()}catch{}};
    }
    const batida=setInterval(()=>{if(papel==='celular'&&par&&pronto)enviar(bitsAtuais)},180);
    const vigia=setInterval(()=>{
      if((ultimoBits||ultimosEixos.some(Boolean))&&Date.now()-recebidoEm>800){
        if(ultimoBits){ultimoBits=0;aoEntrada(0)}
        if(ultimosEixos.some(Boolean)){ultimosEixos=[0,0];aoEixos(0,0)}
      }
    },100);
    conectar();
    function fechar(){encerrada=true;clearTimeout(reconectar);clearTimeout(renegociar);clearTimeout(timerEixos);clearInterval(batida);clearInterval(vigia);if(papel==='celular'){eixosAtuais=[0,0];enviar(0)}fecharPeer();liberar();try{ws?.close(1000,'Encerrado')}catch{}ws=null}
    function enviarPartida(dados){
      if(!pronto||!par||ws?.readyState!==1)return false;
      try{ws.send(JSON.stringify({t:'partida',dados}));return true}catch{return false}
    }
    return {enviar,enviarEixos,enviarPartida,fechar};
  }
  function abrirTV({raiz,core='nes',aoEntrada,aoEixos=()=>{},aoJogar,aoFim}){
    const generico=String(core).toLowerCase()!=='nes';
    let sessao=null,conexao=null,tela=null,ligado=false,direto=false,geracao=0,erro='';
    function esconder(){tela?.remove();tela=null}
    function atualizar(){
      if(!tela)return;
      const status=tela.querySelector('[role="status"]');
      status.textContent=erro||(ligado?'Celular conectado · '+(direto?'conexão direta':'via servidor'):'Aguardando o celular…');
      tela.querySelector('[data-jogar]').disabled=!ligado;
    }
    async function criar(){
      const minha=++geracao;conexao?.fechar();conexao=null;sessao=null;ligado=direto=false;erro='Criando código…';aoEntrada(0);atualizar();
      if(tela){tela.querySelector('.gx-celular-qr').replaceChildren();tela.querySelector('.gx-celular-codigo').textContent='····· ·····'}
      try{
        const r=await fetch(BASE+'/criar',{method:'POST'}),j=await r.json();if(!r.ok)throw Error(j.erro||'Não foi possível criar o código.');
        if(minha!==geracao)return;sessao=j;erro='';
        if(tela){
          tela.querySelector('.gx-celular-codigo').textContent=j.codigo.slice(0,5)+' '+j.codigo.slice(5);
          const caminho=generico?'controle-chromecast.html?core='+encodeURIComponent(core):'controle-tv.html';
          const url='https://balitudatabase.github.io/'+caminho+'#'+j.codigo;
          tela.querySelector('.gx-celular-link').textContent='balitudatabase.github.io/'+caminho;
          if(window.qrcode){const qr=qrcode(0,'M');qr.addData(url);qr.make();const img=document.createElement('img');img.src=qr.createDataURL(5,20);img.alt='QR para abrir o controle no celular';tela.querySelector('.gx-celular-qr').append(img)}
        }
        conexao=rede({papel:'tv',codigo:j.codigo,chave:j.chave,maxBits:generico?0xffffff:255,aoEntrada,aoEixos,aoEstado:s=>{if(minha!==geracao)return;ligado=s.ligado;direto=s.direto;erro=s.erro;atualizar()}});atualizar();
      }catch(e){if(minha===geracao){erro=e.message||'Falha ao conectar.';atualizar()}}
    }
    function mostrar(){
      if(tela)return;
      tela=document.createElement('section');tela.id='gx-celular-tv';tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-label','Jogar com celular');
      tela.innerHTML='<div class="gx-tv-card gx-celular-card"><h2>Celular como controle</h2><p>Abra o leitor de QR do celular ou acesse o endereço e digite o código.</p><div class="gx-celular-qr"></div><strong class="gx-celular-codigo">····· ·····</strong><p class="gx-celular-link">balitudatabase.github.io/controle-tv.html</p><p role="status"></p><div class="gx-tv-actions"><button type="button" data-jogar disabled>▶ Jogar</button><button type="button" data-novo>Novo código</button><button type="button" data-voltar>Voltar</button><button type="button" data-desconectar>Desconectar</button></div></div>';
      raiz.append(tela);tela.querySelector('[data-novo]').onclick=criar;
      tela.querySelector('[data-voltar]').onclick=()=>{esconder();if(!ligado)desconectar()};
      tela.querySelector('[data-desconectar]').onclick=desconectar;
      tela.querySelector('[data-jogar]').onclick=()=>{if(!ligado)return;esconder();aoJogar()};
      atualizar();if(!sessao)criar();tela.querySelector('[data-voltar]')?.focus();
    }
    function desconectar(){++geracao;conexao?.fechar();conexao=null;sessao=null;ligado=false;aoEntrada(0);esconder();aoFim()}
    mostrar();return {mostrar,desconectar,get elemento(){return tela},get conectado(){return ligado},fecharTela:()=>{esconder();if(!ligado)desconectar()}};
  }
  // Cada jogador recebe uma sala independente. O jogo roda no aparelho que exibe a tela.
  function abrirDupla({raiz,core,permitirLocal=false,aoEntrada,aoEixos=()=>{},aoJogar,aoFim}){
    const salas=[0,1].map(j=>({j,rede:null,ligado:false,erro:'',codigo:'',url:'',criando:false,geracao:0}));
    let tela=null,encerrado=false,localMarcado=false;
    function atualizar(){
      if(!tela)return;
      for(const s of salas){
        const card=tela.querySelector('[data-jogador="'+s.j+'"]');
        if(!card)continue;
        card.querySelector('[role="status"]').textContent=s.erro||(s.ligado?'Controle conectado':'Aguardando o celular…');
        card.querySelector('[data-codigo]').textContent=s.codigo?s.codigo.slice(0,5)+' '+s.codigo.slice(5):'····· ·····';
      }
      tela.querySelector('[data-dupla-jogar]').disabled=!localMarcado&&!salas[0].ligado;
      tela.querySelector('[data-jogador="0"]').hidden=localMarcado;
    }
    function desenharCodigo(s){
      const card=tela?.querySelector('[data-jogador="'+s.j+'"]');if(!card||!s.url)return;
      const qr=card.querySelector('[data-qr]');qr.replaceChildren();
      if(window.qrcode){const q=qrcode(0,'M');q.addData(s.url);q.make();const img=document.createElement('img');img.src=q.createDataURL(4,12);img.alt='QR do jogador '+(s.j+1);qr.append(img)}
      const link=card.querySelector('[data-link]');link.href=s.url;link.hidden=false;
    }
    async function criar(s){
      const geracao=++s.geracao;s.rede?.fechar();s.rede=null;s.ligado=false;s.codigo=s.url='';s.criando=true;s.erro='Criando código…';aoEntrada(s.j,0);atualizar();
      const qr=tela?.querySelector('[data-jogador="'+s.j+'"] [data-qr]');qr?.replaceChildren();
      try{
        const r=await fetch(BASE+'/criar',{method:'POST'}),v=await r.json();if(!r.ok)throw Error(v.erro||'Falha ao criar código.');
        if(encerrado||geracao!==s.geracao)return;
        s.codigo=v.codigo;s.erro='';
        s.url='https://balitudatabase.github.io/controle-chromecast.html?core='+encodeURIComponent(core)+'#'+v.codigo;desenharCodigo(s);
        s.rede=rede({papel:'tv',codigo:v.codigo,chave:v.chave,maxBits:0xffffff,
          aoEntrada:b=>{if(!encerrado&&geracao===s.geracao)aoEntrada(s.j,b)},
          aoEixos:(x,y)=>{if(!encerrado&&geracao===s.geracao)aoEixos(s.j,x,y)},
          aoEstado:e=>{if(encerrado||geracao!==s.geracao)return;s.ligado=e.ligado;s.erro=e.erro;atualizar()}});
        atualizar();
      }catch(e){if(!encerrado&&geracao===s.geracao){s.erro=e.message||'Falha ao conectar.';atualizar()}}
      finally{if(geracao===s.geracao)s.criando=false}
    }
    function esconder(){tela?.remove();tela=null}
    function mostrar(){
      if(tela||encerrado)return;
      tela=document.createElement('section');tela.id='gx-celular-tv';tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-label','Controles da TV');
      tela.innerHTML='<div class="gx-celular-card" style="width:min(760px,100%)"><h2>Controles da TV</h2><p>Escaneie um QR Code em cada celular. O jogo continua no aparelho que exibe a tela.</p><label data-local-opcao hidden style="margin:12px"><input type="checkbox" data-local> Usar este celular como jogador 1</label><div data-dupla-grade style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px"></div><p>Para jogar a dois, conecte também o jogador 2.</p><div class="gx-tv-actions"><button type="button" data-dupla-jogar disabled>▶ Jogar</button><button type="button" data-dupla-voltar>Voltar</button><button type="button" data-dupla-sair>Desconectar</button></div></div>';
      const local=tela.querySelector('[data-local]');tela.querySelector('[data-local-opcao]').hidden=!permitirLocal;local.checked=localMarcado;local.onchange=()=>{localMarcado=permitirLocal&&local.checked;atualizar()};
      const grade=tela.querySelector('[data-dupla-grade]');
      for(const s of salas){
        const c=document.createElement('div');c.dataset.jogador=String(s.j);c.style.cssText='background:#182b46;border:1px solid #416789;border-radius:12px;padding:12px';
        c.innerHTML='<strong>Jogador '+(s.j+1)+'</strong><div data-qr style="display:grid;place-items:center;min-height:140px"></div><strong data-codigo style="display:block;letter-spacing:.1em"></strong><p role="status"></p><a data-link hidden target="_blank" rel="noopener" style="color:#9deeff">Abrir controle</a> <button type="button" data-novo>Novo código</button>';
        grade.append(c);c.querySelector('[data-novo]').onclick=()=>criar(s);
        if(s.codigo)desenharCodigo(s);else if(!s.criando)criar(s);
      }
      raiz.append(tela);tela.querySelector('[data-dupla-jogar]').onclick=()=>{if(localMarcado||salas[0].ligado){esconder();aoJogar(localMarcado)}};
      tela.querySelector('[data-dupla-voltar]').onclick=esconder;tela.querySelector('[data-dupla-sair]').onclick=desconectar;atualizar();
    }
    function desconectar(){if(encerrado)return;encerrado=true;for(const s of salas){++s.geracao;s.rede?.fechar();aoEntrada(s.j,0)}esconder();aoFim()}
    mostrar();return {mostrar,desconectar,get elemento(){return tela},fecharTela:esconder};
  }
  return {bits,entradas,chave,criarSala,rede,abrirTV,abrirDupla,criarAtalhoRetro,bitsDaFace};
})();
