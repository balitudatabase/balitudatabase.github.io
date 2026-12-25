// Receptor Cast. Recebe apenas a imagem e o som do jogo do celular.
(() => {
  'use strict';
  const NS='urn:x-cast:com.balitu.games.stream';
  const video=document.getElementById('tela'),aviso=document.getElementById('estado');
  let peer=null,midia=null,dono='',pendentes=[],fila=Promise.resolve(),contexto=null;
  function mensagem(texto) { aviso.hidden=false;aviso.querySelector('small').textContent=texto; }
  function enviar(dados,alvo=dono) {
    if(!contexto||!alvo)return;
    try{contexto.sendCustomMessage(NS,alvo,dados)}catch{}
  }
  function limpar() {
    const p=peer;peer=null;pendentes=[];
    if(p){p.onicecandidate=p.ontrack=p.onconnectionstatechange=null;try{p.close()}catch{}}
    if(midia)for(const t of midia.getTracks())try{t.stop()}catch{}
    midia=null;video.srcObject=null;video.muted=false;
  }
  async function receber(evento) {
    const id=evento.senderId;
    let m=evento.data;
    if(typeof m==='string')try{m=JSON.parse(m)}catch{return}
    if(!id||!m||typeof m!=='object')return;
    if(m.tipo==='offer') {
      if(dono&&dono!==id)return;
      dono=id;limpar();
      if(!window.RTCPeerConnection){enviar({tipo:'sem-rtc'});mensagem('Este Chromecast não oferece transmissão em tempo real.');return}
      const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],bundlePolicy:'max-bundle'});peer=p;
      midia=new MediaStream();video.srcObject=midia;
      p.onicecandidate=e=>{if(peer===p&&e.candidate)enviar({tipo:'ice',candidate:e.candidate.toJSON()})};
      p.ontrack=e=>{
        if(peer!==p)return;
        if(!midia.getTracks().some(t=>t.id===e.track.id))midia.addTrack(e.track);
        if(e.track.kind==='video')setTimeout(()=>{
          if(peer!==p)return;
          video.play().catch(erro=>{
            if(peer!==p||erro?.name==='AbortError')return;
            if(erro?.name!=='NotAllowedError'){enviar({tipo:'erro',mensagem:'O Chromecast não conseguiu reproduzir a imagem.'});return}
            video.muted=true;
            video.play().then(()=>enviar({tipo:'aviso',mensagem:'O Chromecast bloqueou o áudio.'})).catch(()=>enviar({tipo:'erro',mensagem:'O Chromecast não conseguiu reproduzir a imagem.'}));
          });
        },0);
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
    } else if(m.tipo==='ice'&&id===dono&&m.candidate) {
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
    fila=fila.then(()=>receber(e)).catch(()=>{
      enviar({tipo:'erro',mensagem:'Não foi possível negociar a transmissão.'});
      limpar();mensagem('Não foi possível iniciar a transmissão.');
    });
  });
  contexto.start({disableIdleTimeout:true,customNamespaces:{[NS]:cast.framework.system.MessageType.JSON}});
})();
