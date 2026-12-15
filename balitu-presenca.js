/* Presenca leve do Balitu World’s: um POST por minuto, sem WebSocket fora do jogo. */
(()=>{'use strict';
  if(/\/balitu-online\.html?$/i.test(location.pathname))return;
  const caminho=location.pathname.replace(/\/index\.html?$/i,'/')||'/';
  const lugar=(()=>{
    if(/^\/balituflix\b|^\/videos\.html$/i.test(caminho))return'cinema';
    if(/^\/balito-leitor\b|audiolivros\.html$/i.test(caminho))return'biblioteca';
    if(/^\/ingles\.html$/i.test(caminho))return'escola';
    if(/^\/(jogos|xadrez)\.html$|^\/jogar-junto/i.test(caminho))return'fliperama';
    if(/^\/(fotos|galeria|neste-dia)\.html$/i.test(caminho))return'fotos';
    if(/^\/(familia|conversa-familia|pessoas|agenda)\.html$/i.test(caminho))return'praca';
    return'praca';
  })();
  const u=new URL(location.href),servidor=(/^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(u.searchParams.get('servidor')||'')?u.searchParams.get('servidor'):'wss://balitu-porteiro.alaorfrangullysjunior.workers.dev').replace(/\/$/,'');
  const api=servidor.replace(/^ws/,'http')+'/mundo/presenca',titulo=()=>{
    if(lugar==='praca')return'';
    const pl=document.querySelector('#player'),pt=document.querySelector('#pTitle');if(pl&&!pl.hidden&&pt?.textContent.trim())return pt.textContent.replace(/\s+/g,' ').trim().slice(0,80);
    const video=document.querySelector('video'),sel=document.querySelector('select'),h=document.querySelector('h1,h2,[data-title],.title');
    return String(video?.getAttribute('title')||sel?.selectedOptions?.[0]?.textContent||h?.textContent||document.title||'').replace(/\s+/g,' ').trim().slice(0,80);
  };
  let token='',em=0,rel=0;
  async function enviar(forcar=false){
    if(document.hidden||(!forcar&&Date.now()-em<50000))return;
    em=Date.now();
    try{if(!token){const r=await fetch('/api/nuvem/meu-token',{cache:'no-store',credentials:'same-origin'});if(!r.ok)return;token=(await r.json()).token||'';}if(!token)return;
      await fetch(api+'?t='+encodeURIComponent(token),{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({lugar,titulo:titulo()}),keepalive:true,credentials:'omit'});
    }catch(e){console.warn('Presenca do Balitu nao enviada:',e);token='';}
  }
  function atividade(){if(Date.now()-rel>3000){rel=Date.now();enviar(true);}}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)enviar(true)});
  document.addEventListener('play',atividade,true);document.addEventListener('change',atividade,true);document.addEventListener('click',atividade,true);
  new MutationObserver(atividade).observe(document.documentElement,{subtree:true,childList:true,characterData:true});
  enviar(true);setInterval(enviar,20000);
})();


