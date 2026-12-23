(()=>{
  let ready=false,context=null;
  const $=selector=>document.querySelector(selector);
  const toast=message=>{
    const box=$('#toast');if(!box)return;
    box.textContent=message;box.hidden=false;setTimeout(()=>box.hidden=true,3500);
  };
  function setup(){
    if(!window.cast||ready)return;
    ready=true;
    context=cast.framework.CastContext.getInstance();
    context.setOptions({receiverApplicationId:chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,autoJoinPolicy:chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED});
    const button=$('#cast-video');if(button){button.hidden=false;button.disabled=false;}
  }
  window.__onGCastApiAvailable=available=>{if(available)setup()};
  const sdk=document.createElement('script');sdk.src='https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';sdk.async=true;document.head.append(sdk);
  function addButton(){
    const video=$('#player');
    if(video&&!video.disableRemotePlayback){video.disableRemotePlayback=true;video.setAttribute('disableremoteplayback','');}
    const actions=$('.player-actions');if(!actions||$('#cast-video'))return;
    const button=document.createElement('button');
    button.id='cast-video';button.type='button';button.className='secondary';button.hidden=true;button.disabled=true;
    button.innerHTML='▣ Transmitir para TV';button.setAttribute('aria-label','Transmitir para televisão');
    button.onclick=castVideo;actions.prepend(button);
  }
  let progressTimer=0,advancing=false;
  function saveProgress(id,time){if(!id||!Number.isFinite(time)||time<0)return;const saved=JSON.parse(localStorage.getItem('locadora-posicoes')||'{}');saved[id]=time;localStorage.setItem('locadora-posicoes',JSON.stringify(saved));try{window.flixGuardarNaConta&&window.flixGuardarNaConta(id,time)}catch{}}
  function clearProgress(id){const saved=JSON.parse(localStorage.getItem('locadora-posicoes')||'{}');delete saved[id];localStorage.setItem('locadora-posicoes',JSON.stringify(saved));}
  let preparedId='',preparingId='';
  const castId=episode=>episode.telegram?String(episode.telegramId||''):String(episode.id||'');
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function warm(episode){
    const response=await fetch('/balituflix/api/cast-warm/'+encodeURIComponent(castId(episode)),{cache:'no-store'});
    if(!response.ok)throw Error('Não foi possível carregar a reserva inicial. Tente novamente.');
    const data=await response.json();if(!data.ready)throw Error('Reserva inicial indisponível.');
  }
  async function prepare(episode,retry=false){
    const id=castId(episode);
    if(!/^(?:[a-f0-9]{16}|[a-f0-9]{24})$/.test(id))throw Error('Vídeo inválido para transmissão.');
    for(let attempt=0;attempt<2400;attempt++){
      const response=await fetch('/balituflix/api/cast-prepare/'+encodeURIComponent(id)+(retry&&attempt===0?'?retry=1':''),{cache:'no-store'});
      if(!response.ok)throw Error('O PC não respondeu ao preparar o vídeo.');
      const data=await response.json();
      if(data.state==='ready'){await warm(episode);return;}
      if(data.state==='unsupported')throw Error('Este vídeo usa um formato que a TV pode não reproduzir.');
      if(data.state==='error'||data.state==='missing')throw Error('Não foi possível preparar este vídeo para a TV.');
      await sleep(5000);
    }
    throw Error('A preparação demorou demais. Tente novamente.');
  }
  function resumePoint(id){const saved=JSON.parse(localStorage.getItem('locadora-posicoes')||'{}');return Number(saved[id]||0);}
  async function loadOnTv(session,episode,startAt=0){
    if(preparedId!==episode.id)await prepare(episode);else await warm(episode);
    const response=await fetch('/balituflix/cast-url?id='+encodeURIComponent(castId(episode)));
    const data=await response.json();if(!response.ok)throw Error(data.error||'Não foi possível preparar a transmissão.');
    const info=new chrome.cast.media.MediaInfo(data.url,'video/mp4');
    info.metadata=new chrome.cast.media.GenericMediaMetadata();info.metadata.title=episode.name||'BalituFlix';
    const request=new chrome.cast.media.LoadRequest(info);request.currentTime=Math.max(0,startAt||0);request.autoplay=false;
    const mediaSession=await session.loadMedia(request);
    toast('Carregando na TV antes de iniciar…');
    const button=$('#cast-video'),label=button?.textContent;
    if(button){button.disabled=true;button.textContent='Carregando na TV…';}
    try{
      await sleep(15000);
      const active=session.getMediaSession?.();
      if(!active||active.mediaSessionId!==mediaSession.mediaSessionId)throw Error('A conexão com a TV foi encerrada.');
      if(active.playerState===chrome.cast.media.PlayerState.IDLE&&active.idleReason===chrome.cast.media.IdleReason.ERROR)throw Error('A TV não conseguiu carregar o vídeo.');
      if(active.playerState!==chrome.cast.media.PlayerState.PLAYING){
        await new Promise((resolve,reject)=>active.play(null,resolve,reject));
      }
    }finally{if(button){button.disabled=false;button.textContent=label||'▣ Conectar à TV';}}
    watchProgress(session,mediaSession,episode);return mediaSession;
  }
  function watchProgress(session,mediaSession,episode){
    clearInterval(progressTimer);advancing=false;
    const check=()=>{
      const current=session.getMediaSession?.()||mediaSession;if(!current)return;
      const time=typeof current.getEstimatedTime==='function'?current.getEstimatedTime():current.currentTime;
      saveProgress(episode.id,Number(time));
      if(current.playerState===chrome.cast.media.PlayerState.IDLE&&current.idleReason===chrome.cast.media.IdleReason.ERROR){
        clearInterval(progressTimer);toast('A TV não conseguiu reproduzir o vídeo. Confira a conexão e tente novamente.');return;
      }
      if(current.playerState===chrome.cast.media.PlayerState.IDLE&&current.idleReason===chrome.cast.media.IdleReason.FINISHED)nextEpisode(session,episode);
    };
    progressTimer=setInterval(check,4000);mediaSession.addUpdateListener(check);check();
  }
  async function nextEpisode(session,episode){
    if(advancing)return;advancing=true;clearInterval(progressTimer);saveProgress(episode.id,0);clearProgress(episode.id);
    if(typeof seen!=='undefined'){seen.add(episode.id);persist();renderEpisodes();render();}
    const episodes=current?.episodes||[],position=episodes.findIndex(item=>item.id===episode.id),next=position>=0?episodes[position+1]:null;
    if(!next){toast('Série concluída.');return;}
    try{
      playing=next;history[current.id]={episode:next.id,time:Date.now()};persist();render();
      $('#player-title').textContent=next.name||'Próximo episódio';
      const phonePlayer=$('#player');phonePlayer.pause();phonePlayer.removeAttribute('src');phonePlayer.load();
      await loadOnTv(session,next,0);toast('Iniciando o próximo episódio…');
    }catch(error){advancing=false;toast(error.message||'Não foi possível iniciar o próximo episódio.');}
  }
  async function castVideo(){
    try{
      if(!ready||!context)throw Error('O Google Cast não está disponível neste navegador.');
      if(!playing?.id)throw Error('Abra um vídeo antes de transmitir.');
      const episode=playing,button=$('#cast-video');
      if(preparedId!==episode.id){
        if(preparingId)return;
        preparingId=episode.id;if(button){button.disabled=true;button.textContent='Preparando vídeo para a TV…';}
        toast('Preparando vídeo para a TV. Isso pode levar alguns minutos.');
        try{
          await prepare(episode,true);preparedId=episode.id;
          if(button)button.textContent='▣ Conectar à TV';
          toast('Vídeo pronto. Toque em Conectar à TV.');
        }finally{preparingId='';if(button){button.disabled=false;if(preparedId!==episode.id)button.textContent='▣ Transmitir para TV';}}
        return;
      }
      await context.requestSession();const session=context.getCurrentSession(),video=$('#player');
      const start=video&&Number.isFinite(video.currentTime)&&video.currentTime>0?(window.flixLiveOffset||0)+video.currentTime:resumePoint(playing.id);
      await loadOnTv(session,episode,start);toast('Vídeo enviado à TV.');
    }catch(error){toast(error.message||'Não foi possível iniciar a transmissão.');}
  }
  const observer=new MutationObserver(addButton);observer.observe(document.documentElement,{childList:true,subtree:true});addButton();
})();
