// Transmissão direta do jogo em execução para um receptor Cast próprio.
window.BalituCastJogo=(()=>{
  'use strict';
  // Após registrar e publicar o receptor, coloque aqui o ID público fornecido pelo Google.
  const ID_PADRAO='';
  const NS='urn:x-cast:com.balitu.games.stream',CHAVE='balitu-games-cast-app-id';
  const RECEPTOR='https://balitudatabase.github.io/jogos-cast-receptor.html';
  let ativo=null,sdk=null;
  const idValido=s=>/^[A-F0-9]{8}$/.test(String(s||'').toUpperCase());
  function idAtual(){
    let id='';try{id=localStorage.getItem(CHAVE)||''}catch{}
    return idValido(id)?id.toUpperCase():idValido(ID_PADRAO)?ID_PADRAO:'';
  }
  function carregarSdk(){
    if(window.cast?.framework&&window.chrome?.cast?.isAvailable)return Promise.resolve();
    if(sdk)return sdk;
    sdk=new Promise((resolve,reject)=>{
      const anterior=window.__onGCastApiAvailable;
      const fim=setTimeout(()=>{document.querySelector('script[data-balitu-cast-sdk]')?.remove();sdk=null;reject(Error('O Google Cast não respondeu neste navegador.'))},15000);
      window.__onGCastApiAvailable=(ok,...args)=>{
        try{anterior?.(ok,...args)}catch{}
        clearTimeout(fim);
        if(ok&&window.cast?.framework&&window.chrome?.cast?.isAvailable)resolve();
        else{sdk=null;reject(Error('Este navegador não oferece Google Cast. No Android, tente o Chrome.'))}
      };
      if(!document.querySelector('script[data-balitu-cast-sdk]')){
        const el=document.createElement('script');el.dataset.balituCastSdk='';
        el.src='https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
        el.async=true;el.onerror=()=>{clearTimeout(fim);el.remove();sdk=null;reject(Error('Não foi possível carregar o Google Cast.'))};
        document.head.append(el);
      }
    });
    return sdk;
  }
  // Usa a saída do emulador. Não pede acesso ao microfone.
  function capturarSom(emu){
    const atual=()=>emu?.Module?.AL?.currentCtx;
    const ctx=atual()?.audioCtx;
    if(!ctx?.createMediaStreamDestination)return {trilha:null,fechar(){}};
    const destino=ctx.createMediaStreamDestination(),mistura=ctx.createGain(),ligados=new Set();
    mistura.connect(destino);
    let ganho=null,volume=null;
    function atualizar(){
      const c=atual();if(!c||c.audioCtx!==ctx)return;
      if(ctx.__jjPre){
        if(!ligados.has(ctx.__jjPre)){
          try{ctx.__jjPre.connect(mistura);ligados.add(ctx.__jjPre)}catch{}
        }
        if(ctx.__jjGanho&&!ganho){
          ganho=ctx.__jjGanho;volume=ganho.gain.value;ganho.gain.value=0;
        }
        return;
      }
      for(const f of Object.values(c.sources||{})){
        const n=f?.gain;if(!n?.connect||ligados.has(n))continue;
        try{n.connect(mistura);ligados.add(n)}catch{}
      }
    }
    atualizar();const vigia=setInterval(atualizar,500);
    try{ctx.resume?.().catch(()=>{})}catch{}
    return {ctx,no:mistura,trilha:destino.stream.getAudioTracks()[0]||null,fechar(){
      clearInterval(vigia);
      for(const n of ligados)try{n.disconnect(mistura)}catch{}
      try{mistura.disconnect()}catch{}
      if(ganho&&volume!==null)try{ganho.gain.value=volume}catch{}
      for(const t of destino.stream.getTracks())t.stop();
    }};
  }
  function criarMidia(emu){
    const canvas=emu?.canvas||document.querySelector('#game canvas.ejs_canvas')||document.querySelector('#game canvas');
    if(!canvas?.captureStream)throw Error('O navegador não consegue transmitir a imagem deste jogo.');
    const captura=canvas.captureStream(60),video=captura.getVideoTracks()[0];
    if(!video){captura.getTracks().forEach(t=>t.stop());throw Error('A imagem do jogo ainda não está disponível.')}
    try{video.contentHint='motion'}catch{}
    let som;try{som=capturarSom(emu)}catch{som={trilha:null,fechar(){}}}
    const stream=new MediaStream([video,...(som.trilha?[som.trilha]:[])]);
    return {stream,som,temSom:!!som.trilha,fechar(){captura.getTracks().forEach(t=>t.stop());som.fechar()}};
  }
  function base64(bytes){
    let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(s);
  }
  // Alternativa para receptores sem WebRTC. Limita tamanho, fila e frequência.
  function rodarCompat(s,alt){
    const video=document.createElement('video'),canvas=document.createElement('canvas');
    const g=canvas.getContext('2d',{alpha:false});let vivo=true,raf=0,ultimo=0,codificando=false,enviando=false,quadro=null,seq=0;
    const sons=[];let proc=null,silencio=null,ctx=s.midia.som?.ctx,no=s.midia.som?.no;
    video.muted=true;video.playsInline=true;video.srcObject=new MediaStream(s.midia.stream.getVideoTracks());
    video.style.cssText='position:fixed;bottom:0;left:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
    (document.fullscreenElement||document.body).append(video);video.play().catch(()=>{});
    async function bombear(){
      if(enviando||!vivo)return;enviando=true;
      try{
        while(vivo&&(sons.length||quadro)){
          const m=sons.length?sons.shift():quadro;if(m===quadro)quadro=null;
          await enviar(s,m);
        }
      }catch{if(s.alternativo===alt)falhar(s,'A transmissão compatível foi interrompida.')}
      finally{enviando=false}
    }
    function desenhar(t){
      if(!vivo)return;raf=requestAnimationFrame(desenhar);
      if(codificando||!video.videoWidth||t-ultimo<42)return;
      ultimo=t;codificando=true;
      const escala=Math.min(1,640/video.videoWidth,480/video.videoHeight);
      const w=Math.max(1,Math.round(video.videoWidth*escala)),h=Math.max(1,Math.round(video.videoHeight*escala));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;g.imageSmoothingEnabled=false}
      try{g.drawImage(video,0,0,w,h)}catch{codificando=false;return}
      const codificar=q=>canvas.toBlob(async b=>{
        try{
          if(!vivo||!b)return;
          if(b.size>36000){if(q>.35){codificar(q-.2);return}return}
          const bytes=new Uint8Array(await b.arrayBuffer());
          if(vivo){quadro={tipo:'quadro',seq:++seq,imagem:base64(bytes)};void bombear()}
        }finally{if(!b||b.size<=36000||q<=.35)codificando=false}
      },'image/jpeg',q);
      codificar(.8);
    }
    if(ctx?.createScriptProcessor&&no)try{
      proc=ctx.createScriptProcessor(2048,1,1);silencio=ctx.createGain();silencio.gain.value=0;
      no.connect(proc);proc.connect(silencio);silencio.connect(ctx.destination);
      let fase=0,soma=0,n=0,pos=0,buf=new Int16Array(2880),audioSeq=0;
      proc.onaudioprocess=e=>{
        if(!vivo)return;
        const a=e.inputBuffer.getChannelData(0);
        for(let i=0;i<a.length;i++){
          soma+=a[i];n++;fase+=24000;
          if(fase<ctx.sampleRate)continue;
          fase-=ctx.sampleRate;buf[pos++]=Math.max(-32768,Math.min(32767,Math.round(soma/n*32767)));soma=n=0;
          if(pos===buf.length){
            const bytes=new Uint8Array(buf.length*2),dv=new DataView(bytes.buffer);
            for(let j=0;j<buf.length;j++)dv.setInt16(j*2,buf[j],true);
            if(sons.length>=3)sons.shift();
            sons.push({tipo:'som',seq:++audioSeq,pcm:base64(bytes)});void bombear();pos=0;
          }
        }
      };
    }catch{}
    raf=requestAnimationFrame(desenhar);
    return ()=>{
      vivo=false;cancelAnimationFrame(raf);video.pause();video.srcObject=null;video.remove();
      if(proc){proc.onaudioprocess=null;try{no.disconnect(proc)}catch{}try{proc.disconnect()}catch{}}
      try{silencio?.disconnect()}catch{}sons.length=0;quadro=null;
    };
  }
  function iniciarCompat(s){
    if(s.alternativo||!s.sessao||!s.midia)return;
    clearTimeout(s.limite);clearTimeout(s.timerQueda);
    if(s.pc){s.pc.onicecandidate=s.pc.onconnectionstatechange=null;try{s.pc.close()}catch{}s.pc=null}
    const alt={};s.alternativo=alt;s.ice=[];
    const aviso=s.el.querySelector('.bc-top small');if(aviso)aviso.textContent='· conectando em modo compatível';
    void enviar(s,{tipo:'compat'}).catch(()=>{if(s.alternativo===alt)falhar(s,'O Chromecast não aceitou a transmissão compatível.')});
    s.limite=setTimeout(()=>{if(s.alternativo===alt)falhar(s,'A transmissão compatível não exibiu a imagem. Confira a rede.')},20000);
    const status=s.el.querySelector('[data-status]');if(status)status.textContent='Preparando a transmissão compatível…';
  }
  function estilos(){
    if(document.getElementById('bc-estilo'))return;
    const el=document.createElement('style');el.id='bc-estilo';el.textContent=`
      .bc-overlay{position:fixed;inset:0;z-index:2147483450;display:grid;place-items:center;background:#081327ed;color:#eef8ff;font:600 16px/1.45 system-ui,sans-serif;box-sizing:border-box;padding:12px}
      .bc-overlay *{box-sizing:border-box}
      .bc-card{width:min(460px,100%);max-height:95%;overflow:auto;padding:22px;background:#152944;border:1px solid #50779a;border-radius:19px;box-shadow:0 14px 45px #0008}
      .bc-card h2{margin:0 0 10px;font-size:24px}.bc-card p{margin:8px 0 14px;color:#c4d9ec}
      .bc-overlay button,.bc-overlay input{font:700 15px system-ui;color:#fff;border:1px solid #638bad;border-radius:11px;background:#254568;padding:10px 14px}
      .bc-overlay button{cursor:pointer}.bc-overlay button:disabled{opacity:.55;cursor:wait}
      .bc-overlay button.bc-primary{background:#08758a;border-color:#69e3ef}
      .bc-overlay input{width:100%;background:#0e1c32;margin:7px 0}
      .bc-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
      .bc-card a{color:#90ebff;overflow-wrap:anywhere}.bc-card code{font-size:12px;overflow-wrap:anywhere;color:#bcefff}
      .bc-joystick{display:block;padding:0;background:radial-gradient(ellipse at top,#20395d,#09152b 80%);touch-action:none;user-select:none}
      .bc-top{position:absolute;top:0;left:0;right:0;min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px;background:#152944;z-index:2}
      .bc-top small{color:#a9d6e9}.bc-stage{position:absolute;inset:48px 0 0;touch-action:none}
      .bc-options{position:absolute;right:8px;top:52px;z-index:3;display:grid;gap:7px;padding:10px;border-radius:12px;background:#152944;border:1px solid #50779a}
      .bc-options[hidden]{display:none}
    `;document.head.append(el);
  }
  function pausar(s){
    if(s.pausaFeita)return;
    s.estavaPausado=!!s.emu?.paused;
    if(!s.estavaPausado)try{s.emu?.pause?.()}catch{}
    s.pausaFeita=true;
  }
  function retomar(s,forcar=false){
    if(!s.pausaFeita&&!forcar)return;
    if(forcar||!s.estavaPausado)try{s.emu?.play?.()}catch{}
    s.pausaFeita=false;
  }
  function enviar(s,m){
    if(!s.sessao)return Promise.reject(Error('Sessão Cast encerrada.'));
    return Promise.resolve(s.sessao.sendMessage(NS,m));
  }
  function limpar(s,pararCast){
    clearTimeout(s.limite);clearTimeout(s.timerQueda);
    s.editor?.cancelar();s.editor=null;
    s.pararAlternativo?.();s.pararAlternativo=null;s.alternativo=null;
    s.pad?.destruir();s.pad=null;
    if(s.sessao&&s.ouvir)try{s.sessao.removeMessageListener(NS,s.ouvir)}catch{}
    if(s.ctx&&s.evento)try{s.ctx.removeEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED,s.evento)}catch{}
    if(s.sessao)try{void enviar(s,{tipo:'fim'}).catch(()=>{})}catch{}
    const tinhaSessao=!!s.sessao;s.sessao=null;
    if(s.pc){s.pc.onicecandidate=s.pc.onconnectionstatechange=null;try{s.pc.close()}catch{}s.pc=null}
    s.midia?.fechar();s.midia=null;s.ice=[];s.fila=Promise.resolve();s.oferta=false;s.transmitindo=false;
    if(pararCast&&tinhaSessao)try{s.ctx?.endCurrentSession(true)}catch{}
    s.ctx=null;s.evento=null;s.ouvir=null;
  }
  function fechar(s){
    if(ativo!==s)return;
    ativo=null;s.fechado=true;limpar(s,true);retomar(s);s.el.remove();
  }
  function falhar(s,texto){
    if(ativo!==s||s.fechado)return;
    limpar(s,true);pausar(s);mostrar(s,texto||'Não foi possível transmitir.');
  }
  function card(s,html){
    s.el.className='bc-overlay';s.el.innerHTML='<section class="bc-card" role="dialog" aria-modal="true" aria-label="Transmitir jogo">'+html+'</section>';
    return s.el.querySelector('.bc-card');
  }
  function mostrar(s,erro=''){
    if(ativo!==s)return;
    const id=idAtual();
    const c=card(s,`<h2>📺 Jogar no Chromecast</h2>
      <p>A imagem e o som do jogo vão para a TV. Este celular vira o controle.</p>
      ${erro?'<p role="alert" data-erro></p>':''}
      ${id?'<p data-status role="status">Preparando o Google Cast…</p><div class="bc-actions"><button class="bc-primary" data-conectar disabled>Escolher Chromecast</button><button data-fechar>Cancelar</button></div><details><summary>Configuração do receptor</summary><form data-config><label>ID do aplicativo Cast<input name="id" maxlength="8" required></label><button>Salvar ID</button></form></details>':
      '<p>Para transmitir diretamente, cadastre o receptor no Google Cast e informe o ID do aplicativo. O Google pode cobrar uma taxa única de cadastro.</p><p>Endereço do receptor</p><code data-url></code><p><a href="https://cast.google.com/publish/" target="_blank" rel="noopener noreferrer">Abrir console do Google Cast</a></p><form data-config><label>ID do aplicativo Cast<input name="id" maxlength="8" required placeholder="Exemplo: A1B2C3D4"></label><div class="bc-actions"><button class="bc-primary">Salvar ID</button><button type="button" data-fechar>Cancelar</button></div></form>'}
    `);
    if(erro)c.querySelector('[data-erro]').textContent=erro;
    if(!id)c.querySelector('[data-url]').textContent=RECEPTOR;
    const form=c.querySelector('[data-config]');form?.addEventListener('submit',e=>{
      e.preventDefault();const campo=form.elements.id,valor=campo.value.trim().toUpperCase();
      if(!idValido(valor)){campo.setCustomValidity('Informe os 8 caracteres do ID.');campo.reportValidity();return}
      try{localStorage.setItem(CHAVE,valor)}catch{campo.setCustomValidity('Não foi possível guardar o ID neste aparelho.');campo.reportValidity();return}
      mostrar(s);
    });
    form?.elements.id.addEventListener('input',e=>e.target.setCustomValidity(''));
    c.querySelector('[data-fechar]').onclick=()=>fechar(s);
    if(!id)return;
    const botao=c.querySelector('[data-conectar]'),status=c.querySelector('[data-status]');
    carregarSdk().then(()=>{
      if(ativo!==s||!botao.isConnected)return;
      const ctx=cast.framework.CastContext.getInstance();
      ctx.setOptions({receiverApplicationId:id,autoJoinPolicy:chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED});
      s.ctx=ctx;status.textContent='Escolha a TV na mesma rede do celular.';botao.disabled=false;
      botao.onclick=()=>conectar(s,botao,status);
    }).catch(e=>{if(botao.isConnected)status.textContent=e.message||'Google Cast indisponível.'});
  }
  function controles(s){
    if(ativo!==s)return;
    s.el.className='bc-overlay bc-joystick';
    s.el.innerHTML='<header class="bc-top"><span>🎮 Controle <small>· na TV</small></span><button data-menu aria-expanded="false">Menu</button></header><div class="bc-stage"></div><div class="bc-options" hidden><button data-posicionar>Posicionar botões</button><button data-voltar>Voltar ao jogo no celular</button></div>';
    const stage=s.el.querySelector('.bc-stage'),menu=s.el.querySelector('[data-menu]'),op=s.el.querySelector('.bc-options');
    const montar=()=>{s.pad?.destruir();s.pad=BalituLayoutControle.montar({raiz:stage,core:s.jogo.core,aoEntrada:s.entrada})};
    montar();
    menu.onclick=()=>{op.hidden=!op.hidden;menu.setAttribute('aria-expanded',String(!op.hidden))};
    op.querySelector('[data-voltar]').onclick=()=>fechar(s);
    op.querySelector('[data-posicionar]').onclick=()=>{
      op.hidden=true;menu.setAttribute('aria-expanded','false');s.pad?.limpar();pausar(s);
      const fim=()=>{s.editor=null;retomar(s)};
      s.editor=BalituLayoutControle.editar({core:s.jogo.core,raiz:s.el,referencia:stage,aoSalvar:()=>{montar();fim()},aoCancelar:fim});
    };
  }
  async function conectar(s,botao,status){
    if(ativo!==s||!s.ctx)return;
    botao.disabled=true;status.textContent='Escolhendo Chromecast…';
    try{
      // requestSession precisa acontecer diretamente no toque do usuário.
      const contexto=s.ctx,pedido=contexto.requestSession();
      await pedido;
      if(ativo!==s){try{contexto.endCurrentSession(true)}catch{}return}
      const sessao=s.ctx.getCurrentSession();if(!sessao)throw Error('Nenhum Chromecast foi conectado.');
      s.sessao=sessao;
      retomar(s,true);
      s.midia=criarMidia(s.emu);
      s.ice=[];s.oferta=false;s.fila=Promise.resolve();
      s.ouvir=(_ns,dados)=>{
        let m=dados;if(typeof m==='string')try{m=JSON.parse(m)}catch{return}
        if(!m||s.sessao!==sessao)return;
        s.fila=s.fila.then(async()=>{
          if(s.sessao!==sessao)return;
          const pc=s.pc;
          if(m.tipo==='sem-rtc'){
            iniciarCompat(s);
          }else if(m.tipo==='compat-pronto'&&s.alternativo){
            if(!s.pararAlternativo)s.pararAlternativo=rodarCompat(s,s.alternativo);
          }else if(m.tipo==='answer'&&pc&&!s.alternativo){
            await pc.setRemoteDescription({type:'answer',sdp:m.sdp});
            for(const c of s.ice.splice(0))try{await pc.addIceCandidate(c)}catch{}
          }else if(m.tipo==='ice'&&m.candidate&&pc&&!s.alternativo){
            if(pc.remoteDescription)await pc.addIceCandidate(m.candidate);else if(s.ice.length<64)s.ice.push(m.candidate);
          }else if(m.tipo==='pronto'){
            clearTimeout(s.limite);if(!s.transmitindo){s.transmitindo=true;controles(s)}
            const aviso=s.el.querySelector('.bc-top small');
            if(aviso&&s.alternativo)aviso.textContent='· na TV, modo compatível';
            if(aviso&&!s.midia.temSom)aviso.textContent='· na TV, sem áudio disponível';
          }else if(m.tipo==='aviso'){
            const aviso=s.el.querySelector('.bc-top small');if(aviso)aviso.textContent='· áudio bloqueado na TV';
          }else if(m.tipo==='erro')throw Error(m.mensagem||'O Chromecast recusou a transmissão.');
        }).catch(e=>falhar(s,e.message));
      };
      sessao.addMessageListener(NS,s.ouvir);
      s.evento=e=>{
        if(s.sessao===sessao&&e.sessionState===cast.framework.SessionState.SESSION_ENDED)
          falhar(s,'A transmissão foi encerrada.');
      };
      s.ctx.addEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED,s.evento);
      if(!window.RTCPeerConnection){iniciarCompat(s);return}
      const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],bundlePolicy:'max-bundle'});
      s.pc=pc;
      let saida=Promise.resolve(),candidatos=[];
      const sinal=m=>{saida=saida.then(()=>enviar(s,m));saida.catch(()=>falhar(s,'Falha na comunicação com o Chromecast.'))};
      pc.onicecandidate=e=>{
        if(s.pc!==pc||!e.candidate)return;
        const c=e.candidate.toJSON();if(s.oferta)sinal({tipo:'ice',candidate:c});else candidatos.push(c);
      };
      pc.onconnectionstatechange=()=>{
        if(s.pc!==pc)return;
        if(pc.connectionState==='failed')iniciarCompat(s);
        else if(pc.connectionState==='disconnected'){
          clearTimeout(s.timerQueda);s.timerQueda=setTimeout(()=>{if(s.pc===pc&&pc.connectionState==='disconnected')iniciarCompat(s)},5000);
        }else if(pc.connectionState==='connected')clearTimeout(s.timerQueda);
      };
      for(const t of s.midia.stream.getTracks()){
        const tr=pc.addTransceiver(t,{direction:'sendonly',streams:[s.midia.stream]});
        if(t.kind==='video')try{
          const codecs=RTCRtpSender.getCapabilities('video')?.codecs||[];
          const h=codecs.filter(x=>/h264/i.test(x.mimeType)),resto=codecs.filter(x=>!/h264/i.test(x.mimeType));
          if(h.length)tr.setCodecPreferences([...h,...resto]);
        }catch{}
      }
      status.textContent='Conectando a imagem à TV…';
      const oferta=await pc.createOffer();await pc.setLocalDescription(oferta);
      sinal({tipo:'offer',sdp:pc.localDescription.sdp});s.oferta=true;
      for(const c of candidatos)sinal({tipo:'ice',candidate:c});
      s.limite=setTimeout(()=>iniciarCompat(s),20000);
    }catch(e){
      if(ativo!==s)return;
      if(s.sessao)falhar(s,e.message||'Não foi possível transmitir.');
      else{botao.disabled=false;status.textContent='Conexão cancelada ou indisponível. Tente novamente.'}
    }
  }
  function abrir({jogo,emu,entrada}){
    if(ativo||!jogo||!emu||!window.BalituLayoutControle)return;
    estilos();const el=document.createElement('section');el.className='bc-overlay';
    const s={jogo,emu,entrada,el,ice:[],fechado:false};ativo=s;
    (document.fullscreenElement||document.body).append(el);pausar(s);mostrar(s);
  }
  window.addEventListener('pagehide',()=>{if(ativo)fechar(ativo)});
  return {abrir,fechar:()=>{if(ativo)fechar(ativo)}};
})();
