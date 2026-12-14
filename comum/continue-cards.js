(() => {
 if(window.__balituContinueCards||window.top!==window)return;window.__balituContinueCards=true;
 const home=location.pathname==='/'||location.pathname==='/index.html',type=location.pathname==='/jogos.html'?'games':null; // BalituFlix: sem o card 'Continue de onde parou' (pedido do Alaor 2026-12-14)
 if(!home&&!type)return;
 // "Continuar ouvindo": o último audiolivro do Reader neste aparelho, no mesmo padrão dos filmes e jogos.
 function audioCard(){
  const box=document.getElementById('continue-box');if(!box)return;
  let rec=null;try{rec=JSON.parse(localStorage.getItem('balitu-audiolivro-recente')||'null');}catch{}
  let card=document.getElementById('continue-audio');
  if(!rec||!rec.id||!rec.title){if(card)card.hidden=true;return;}
  if(!card){card=document.createElement('a');card.className='cont cont-audio';card.id='continue-audio';box.append(card);}
  const thumb=document.createElement('span');thumb.className='thumb';
  if(rec.cover&&String(rec.cover).startsWith('/balito-leitor/'))thumb.style.backgroundImage="url('"+String(rec.cover).replace(/'/g,'%27')+"')";else thumb.textContent='♪';
  const tx=document.createElement('span');tx.className='tx';const b=document.createElement('b');b.textContent=rec.title;const small=document.createElement('small');small.textContent=rec.subtitle||'Audiolivro';tx.append(b,small);
  const play=document.createElement('span');play.className='play';play.textContent='🎧';
  card.replaceChildren(thumb,tx,play);card.href=String(rec.href||'/balito-leitor/').startsWith('/balito-leitor/')?rec.href:'/balito-leitor/';card.dataset.activityAt=String(rec.at||0);card.hidden=false;box.hidden=false;
 }
 if(home){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',audioCard);else audioCard();window.addEventListener('pageshow',audioCard);}
 const registered=new WeakMap(),entries=new Map();let timer=0,pending=0;
 const request=async(path,body)=>{const response=await fetch('/api/continue-cards'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('Cartão indisponível');return response.json();};
 function payload(card,cardType){
  const href=new URL(card.href,location.origin),thumb=card.querySelector('.thumb');let image='';
  const background=thumb?.style.backgroundImage||'',match=/^url\(["']?(.*?)["']?\)$/.exec(background);
  if(match)try{const url=new URL(match[1],location.origin);if(url.origin===location.origin)image=url.pathname+url.search;}catch{}
  if(image.startsWith('/api/games/boxart?')&&!image.includes('cached='))image+='&cached=1';
  return {type:cardType,href:href.pathname+href.search+href.hash,title:card.querySelector('.tx b')?.textContent||'',subtitle:card.querySelector('.tx small')?.textContent||'',image,activityAt:Number(card.dataset.activityAt||0)};
 }
 function updateHomeSection(){const box=document.getElementById('continue-box');if(box)box.hidden=![...box.querySelectorAll('a.cont')].some(card=>!card.hidden);}
 function schedule(delay){clearTimeout(timer);timer=setTimeout(refresh,Math.max(1000,Math.min(delay||86400000,86400000)));}
 async function register(card,cardType){
  if(!card?.getAttribute('href')||!card.querySelector('.tx b'))return;
  const data=payload(card,cardType),signature=JSON.stringify(data);if(registered.get(card)===signature)return;registered.set(card,signature);
  try{const entry=await request('/expose',data);card.dataset.continueEntry=entry.id;entries.set(entry.id,{entry,card});card.hidden=entry.placement==='section';updateHomeSection();schedule(Math.min(...[...entries.values()].filter(x=>x.entry.placement==='home').map(x=>x.entry.expiresInMs),86400000));}
  catch{registered.delete(card);}
 }
 function scan(){if(!home)return;void register(document.getElementById('continue'),'flix');void register(document.getElementById('continue-game'),'games');}
 function queueScan(){clearTimeout(pending);pending=setTimeout(scan,30);}
 function createSection(){
  let section=document.getElementById('balitu-continue-section');if(section)return section;
  const style=document.createElement('style');style.textContent='.bc-section{margin:16px 5% 22px;padding:15px;border:1px solid #2b3573;border-radius:4px;background:var(--surface,#0e1330);color:inherit;font-family:inherit}.bc-section[hidden]{display:none!important}.gx-home>.bc-section{margin:0 0 18px}.bc-section h2{margin:0 0 12px;font-size:16px}.bc-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}.bc-card{display:flex;align-items:center;gap:12px;min-width:0;padding:10px;border-radius:4px;border:1px solid #2b3573;color:inherit;text-decoration:none;background:#ffffff04}.bc-card:focus-visible{outline:2px solid #3de8ff;outline-offset:3px}.bc-thumb{width:66px;height:54px;border-radius:4px;object-fit:cover;background:#ffffff0a;flex:none}.bc-copy{flex:1;min-width:0}.bc-copy strong{display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bc-copy small{display:block;color:#9fb0d9;font-size:12px;margin-top:3px;line-height:1.4}.bc-action{font-size:12px;white-space:nowrap;color:#3de8ff}@media(max-width:600px){.bc-list{grid-template-columns:1fr}.bc-section{margin:12px 4% 18px}.bc-action{font-size:11px}}';document.head.append(style);
  section=document.createElement('section');section.id='balitu-continue-section';section.className='bc-section';section.setAttribute('aria-label','Continue de onde parou');section.hidden=true;
  const heading=document.createElement('h2');heading.textContent='Continue de onde parou';const list=document.createElement('div');list.className='bc-list';section.append(heading,list);
  const target=type==='games'?document.getElementById('home'):null;if(target)target.prepend(section);else{const header=document.querySelector('body>header');if(header)header.insertAdjacentElement('afterend',section);else document.body.prepend(section);}return section;
 }
 function renderMoved(records){const section=createSection(),list=section.querySelector('.bc-list');list.replaceChildren();for(const entry of records.slice(0,1)){
  const card=document.createElement('a');card.className='bc-card';card.href=entry.href;card.dataset.continueEntry=entry.id;entries.set(entry.id,{entry,card});
  if(entry.image){const image=document.createElement('img');image.className='bc-thumb';image.alt='';image.loading='lazy';image.decoding='async';image.src=entry.image;image.onerror=()=>image.remove();card.append(image);}
  const copy=document.createElement('span');copy.className='bc-copy';const title=document.createElement('strong');title.textContent=entry.title;const subtitle=document.createElement('small');subtitle.textContent=entry.subtitle;copy.append(title,subtitle);const action=document.createElement('span');action.className='bc-action';action.textContent=type==='flix'?'▶ Continuar':'🎮 Continuar';card.append(copy,action);list.append(card);
 }section.hidden=!records.length;}
 async function refresh(){
  try{const data=await request(type?'?type='+type:'');if(home){const moved=new Set(data.moved.map(r=>r.id));for(const [id,item]of entries){item.card.hidden=moved.has(id);item.entry.placement=moved.has(id)?'section':'home';}updateHomeSection();}else renderMoved(data.moved);schedule(data.nextInMs);}
  catch{schedule(60000);}
 }
 function clicked(event){const card=event.target.closest?.('a');if(!card)return;let data;
  if(card.id==='continue'||card.id==='continue-game')data=payload(card,card.id==='continue'?'flix':'games');else{const known=entries.get(card.dataset.continueEntry);if(known)data=known.entry;}
  if(!data)return;const body=JSON.stringify(data);let queued=false;try{queued=!!navigator.sendBeacon?.('/api/continue-cards/click',new Blob([body],{type:'application/json'}));}catch{}
  if(!queued)void fetch('/api/continue-cards/click',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body}).catch(()=>{});
  if(!home){card.remove();const section=document.getElementById('balitu-continue-section');if(section&&!section.querySelector('.bc-card'))section.hidden=true;}
 }
 function start(){document.addEventListener('click',clicked,{capture:true});document.addEventListener('auxclick',clicked,{capture:true});document.addEventListener('visibilitychange',()=>{if(!document.hidden){scan();void refresh();}});if(home){const host=document.getElementById('continue-box');if(!host)return;new MutationObserver(queueScan).observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['href','data-activity-at']});scan();}else void refresh();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
