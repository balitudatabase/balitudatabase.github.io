// Receptor Cast. Recebe apenas a imagem e o som do jogo do celular.
(() => {
  'use strict';
  const NS='urn:x-cast:com.balitu.games.stream';
  const video=document.getElementById('tela'),canvas=document.getElementById('alternativa'),aviso=document.getElementById('estado');
  let peer=null,midia=null,dono='',pendentes=[],fila=Promise.resolve(),contexto=null;
  let compat=false,geracao=0,desenhando=false,seqImagem=0,seqSom=0,primeiro=false,audio=null,proximo=0,avisoSom=false;
  const tocando=new Set();
  function mensagem(texto) { aviso.hidden=false;aviso.querySelector('small').textContent=texto; }
  function enviar(dados,alvo=dono) {
    if(!contexto||!alvo)return;
    try{contexto.sendCustomMessage(NS,alvo,dados)}catch{}
  }
  function limpar() {
    geracao++;compat=false;desenhando=false;seqImagem=seqSom=0;primeiro=false;proximo=0;avisoSom=false;
    for(const fonte of tocando)try{fonte.stop()}catch{}tocando.clear();
    if(audio){try{audio.close().catch(()=>{})}catch{}audio=null}
    video.hidden=false;canvas.hidden=true;
    const p=peer;peer=null;pendentes=[];
    if(p){p.onicecandidate=p.ontrack=p.onconnectionstatechange=null;try{p.close()}catch{}}
    if(midia)for(const t of midia.getTracks())try{t.stop()}catch{}
    midia=null;video.srcObject=null;video.muted=false;
  }
  // Receptores sem WebRTC recebem quadros pequenos e áudio PCM em mensagens limitadas.
  function pacote(m,id) {
    if(!compat||id!==dono)return;
    if(m.tipo==='quadro'){
      if(desenhando||!Number.isSafeInteger(m.seq)||m.seq<=seqImagem||typeof m.imagem!=='string'||m.imagem.length>50000)return;
      seqImagem=m.seq;desenhando=true;const g=geracao,img=new Image();
      img.onload=()=>{
        if(g!==geracao)return;
        try{
          if(img.width>640||img.height>480||!img.width||!img.height)return;
          canvas.width=img.width;canvas.height=img.height;canvas.getContext('2d',{alpha:false}).drawImage(img,0,0);
          if(!primeiro){primeiro=true;aviso.hidden=true;enviar({tipo:'pronto',largura:img.width,altura:img.height})}
        }finally{desenhando=false}
      };
      img.onerror=()=>{if(g===geracao)desenhando=false};
      img.src='data:image/jpeg;base64,'+m.imagem;
    }else if(m.tipo==='som'){
      if(!Number.isSafeInteger(m.seq)||m.seq<=seqSom||typeof m.pcm!=='string'||m.pcm.length>8000)return;
      seqSom=m.seq;
      try{
        const bruto=atob(m.pcm);if(bruto.length!==5760)return;
        const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
        if(!audio){
          audio=new AC({latencyHint:'interactive'});
          audio.resume().catch(()=>{});
          const a=audio;setTimeout(()=>{
            if(audio===a&&a.state!=='running'&&!avisoSom){avisoSom=true;enviar({tipo:'aviso',mensagem:'Áudio bloqueado no Chromecast.'})}
          },2000);
        }
        const b=audio.createBuffer(1,2880,24000),a=b.getChannelData(0);
        for(let i=0;i<a.length;i++)a[i]=((bruto.charCodeAt(i*2)|(bruto.charCodeAt(i*2+1)<<8))<<16>>16)/32768;
        const agora=audio.currentTime;
        if(proximo<agora||proximo>agora+.55){
          for(const fonte of tocando)try{fonte.stop()}catch{}tocando.clear();proximo=agora+.10;
        }
        const fonte=audio.createBufferSource();fonte.buffer=b;fonte.connect(audio.destination);tocando.add(fonte);
        fonte.onended=()=>{tocando.delete(fonte);try{fonte.disconnect()}catch{}};
        fonte.start(proximo);proximo+=b.duration;
      }catch{}
    }
  }
  async function receber(evento) {
    const id=evento.senderId;
    let m=evento.data;
    if(typeof m==='string')try{m=JSON.parse(m)}catch{return}
    if(!id||!m||typeof m!=='object')return;
    if(m.tipo==='offer') {
      if(dono&&dono!==id)return;
      dono=id;limpar();
      if(!window.RTCPeerConnection){enviar({tipo:'sem-rtc'});mensagem('Preparando a transmissão compatível…');return}
      const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],bundlePolicy:'max-bundle'});peer=p;
      midia=new MediaStream();video.srcObject=midia;
      p.onicecandidate=e=>{if(peer===p&&e.candidate)enviar({tipo:'ice',candidate:e.candidate.toJSON()})};
      p.ontrack=e=>{
        if(peer!==p)return;
        if(!midia.getTracks().some(t=>t.id===e.track.id))midia.addTrack(e.track);
        video.play().catch(()=>{
          if(peer!==p)return;
          video.muted=true;
          video.play().then(()=>enviar({tipo:'aviso',mensagem:'O Chromecast bloqueou o áudio.'})).catch(()=>enviar({tipo:'erro',mensagem:'O Chromecast não conseguiu reproduzir a imagem.'}));
        });
      };
      p.onconnectionstatechange=()=>{
        if(peer===p&&p.connectionState==='failed'){
          mensagem('A conexão com o celular foi interrompida.');
          enviar({tipo:'erro',mensagem:'A conexão com o Chromecast falhou.'});
        }
      };
      await p.setRemoteDescription({type:'offer',sdp:m.sdp});
      for(const c of pendentes.splice(0))try{await p.addIceCandidate(c)}catch{}
      const resposta=await p.createAnswer();await p.setLocalDescription(resposta);
      if(peer===p)enviar({tipo:'answer',sdp:p.localDescription.sdp});
    } else if(m.tipo==='compat'&&(!dono||id===dono)) {
      dono=id;limpar();compat=true;video.hidden=true;canvas.hidden=false;
      mensagem('Preparando a imagem…');enviar({tipo:'compat-pronto'});
    } else if(m.tipo==='ice'&&id===dono&&!compat&&m.candidate) {
      if(peer?.remoteDescription)try{await peer.addIceCandidate(m.candidate)}catch{}
      else if(pendentes.length<64)pendentes.push(m.candidate);
    } else if(m.tipo==='fim'&&id===dono) {
      limpar();dono='';mensagem('Transmissão encerrada.');
    }
  }
  function imagemPronta(){
    if(!peer||!video.videoWidth||video.readyState<2)return;
    aviso.hidden=true;enviar({tipo:'pronto',largura:video.videoWidth,altura:video.videoHeight});
  }
  video.addEventListener('playing',imagemPronta);
  video.addEventListener('loadeddata',imagemPronta);
  if(!window.cast?.framework){mensagem('Não foi possível iniciar o receptor Cast.');return}
  contexto=cast.framework.CastReceiverContext.getInstance();
  contexto.addCustomMessageListener(NS,e=>{
    let m=e.data;if(typeof m==='string')try{m=JSON.parse(m)}catch{return}
    if(m?.tipo==='quadro'||m?.tipo==='som'){pacote(m,e.senderId);return}
    fila=fila.then(()=>receber(e)).catch(()=>{
      enviar({tipo:'erro',mensagem:'Não foi possível negociar a transmissão.'});
      limpar();mensagem('Não foi possível iniciar a transmissão.');
    });
  });
  contexto.start({disableIdleTimeout:true,customNamespaces:{[NS]:cast.framework.system.MessageType.JSON}});
})();
