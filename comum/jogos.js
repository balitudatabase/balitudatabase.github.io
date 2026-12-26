// Arcade (FB Alpha/FBNeo) reconhece o jogo pelo NOME do arquivo (ex.: 1944.zip) e o EmulatorJS usa o fim do endereço como nome.
// Por isso o endereço termina com "&n=/1944.zip" (o servidor ignora o "n"); os outros videogames não precisam.
function arcadeNome(g){if(!/^fbalpha|^fbneo|^arcade|^mame/.test(g.core||''))return '';try{const b=String(g.id).replace(/-/g,'+').replace(/_/g,'/');const p=new TextDecoder().decode(Uint8Array.from(atob(b+'==='.slice((b.length+3)%4)),c=>c.charCodeAt(0)));const n=p.split(/[\\/]/).pop();return /^[\w.-]+\.zip$/i.test(n)?'&n=/'+n:''}catch{return ''}}
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={'Super Nintendo':'🟣','Nintendo (NES)':'🔴','Nintendo 64':'🟢','Game Boy':'🟩','Game Boy Color':'🟨','Game Boy Advance':'🟪','Mega Drive':'⚫','PlayStation':'🔵','Sega Game Gear':'⬛','Atari 2600':'🟫','Arcade CPS1':'🕹️','Arcade CPS2':'🕹️','Arcade CPS3':'🕹️'};
let consoleName='',offset=0,total=0,selected=null,searchTimer=null,objectUrl=null,games=new Map();
let gameLibrary={recent:[],favorites:{},dismissed:{}},libraryPromise=null,libraryError='',meusToken=0;
const favs=()=>Object.keys(gameLibrary.favorites||{}),favDados=()=>gameLibrary.favorites||{};
function apiBiblioteca(body){return fetch('/api/games/library',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Não foi possível sincronizar seus jogos.');return d})}
function legadoLocal(){const ler=(key,defaultValue)=>{try{return JSON.parse(localStorage.getItem(key)||JSON.stringify(defaultValue))}catch{return defaultValue}};const recentes=ler('balitu-jogos-recentes',[]),favoritos=ler('balitu-games-favoritos',[]),dados=ler('balitu-games-favoritos-dados',{}),dispensados=ler('balitu-jogos-dispensados',{}),favorites={};for(const id of Array.isArray(favoritos)?favoritos:[])favorites[id]=dados?.[id]||{id};return {recent:Array.isArray(recentes)?recentes:[],favorites,dismissed:dispensados&&typeof dispensados==='object'?dispensados:{}}}
async function carregarBiblioteca(forcar=false){if(libraryPromise&&!forcar)return libraryPromise;libraryPromise=(async()=>{let cloud=await apiBiblioteca();const legado=legadoLocal(),keys=['balitu-jogos-recentes','balitu-games-favoritos','balitu-games-favoritos-dados','balitu-jogos-dispensados'];let hasKeys=false;try{hasKeys=keys.some(k=>localStorage.getItem(k)!==null)}catch{}const temLegado=legado.recent.length||Object.keys(legado.favorites).length||Object.keys(legado.dismissed).length;if(temLegado)cloud=await apiBiblioteca({action:'merge',library:legado});if(hasKeys)try{keys.forEach(k=>localStorage.removeItem(k))}catch{}gameLibrary={recent:Array.isArray(cloud.recent)?cloud.recent:[],favorites:cloud.favorites||{},dismissed:cloud.dismissed||{}};libraryError='';return gameLibrary})().catch(e=>{libraryError=e.message||'Não foi possível sincronizar seus jogos.';throw e});return libraryPromise}
async function setFav(id,on,g){const jogo=g||games.get(id)||favDados()[id];gameLibrary=await apiBiblioteca({action:'favorite',id,on,g:jogo});return true}
async function favoriteGame(g,on){if(!g)return;try{await setFav(g.id,on,g);if(selected?.id===g.id)$('#fav').textContent=on?'★ Favorito':'☆ Favoritar';const playerFav=$('#playerFav');if(currentGame?.id===g.id&&playerFav){playerFav.textContent=on?'★':'☆';playerFav.classList.toggle('is-favorite',on);playerFav.setAttribute('aria-label',on?'Remover dos favoritos':'Adicionar aos favoritos');playerFav.title=on?'Remover dos favoritos':'Favoritar jogo'}const art=document.querySelector(`.gx-tile[data-id="${CSS.escape(g.id)}"] .gx-art`);if(art){art.querySelector('.gx-star')?.remove();if(on)art.insertAdjacentHTML('beforeend','<span class="gx-star">★</span>')}}catch{avisoJogo('Não consegui salvar o favorito na sua conta agora.',true)}}
async function registrarRecente(g){const clean=g.name.replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/,'').replace(/\s*[\[(][^\])]*[\])]/g,'').trim()||g.name;gameLibrary=await apiBiblioteca({action:'play',g,title:clean});return true}
async function migrarEstadosAntigos(){if(!window.indexedDB)return;let db;try{db=await new Promise((resolve,reject)=>{const r=indexedDB.open('balitu-jogos-salvos',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});if(!db.objectStoreNames.contains('s')){db.close();indexedDB.deleteDatabase('balitu-jogos-salvos');return}const entries=await new Promise((resolve,reject)=>{const tx=db.transaction('s','readonly'),st=tx.objectStore('s'),keys=st.getAllKeys(),values=st.getAll();tx.oncomplete=()=>resolve(keys.result.map((id,i)=>({id,item:values.result[i]})));tx.onerror=()=>reject(tx.error)});for(const {id,item} of entries){if(!item?.state)continue;try{const info=await fetch('/api/games/state-info?id='+encodeURIComponent(id),{cache:'no-store'});if(!info.ok)continue;const remote=await info.json();if(remote.exists&&Number(remote.updatedAt)>=Number(item.at||0)){await apagarEstadoAntigo(db,id);continue}const r=await fetch('/api/games/state?id='+encodeURIComponent(id),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:item.state});if(r.ok){const saved=await r.json().catch(()=>({}));if(saved.ok&&!saved.soNoAparelho)await apagarEstadoAntigo(db,id)}}catch{}}const remaining=await new Promise((resolve,reject)=>{const tx=db.transaction('s','readonly'),r=tx.objectStore('s').count();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});db.close();if(!remaining)indexedDB.deleteDatabase('balitu-jogos-salvos')}catch{try{db?.close()}catch{}}}
function apagarEstadoAntigo(db,id){return new Promise((resolve,reject)=>{try{const tx=db.transaction('s','readwrite');tx.objectStore('s').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)}catch(e){reject(e)}})}
let libraryReady=carregarBiblioteca().catch(()=>null),legacySyncReady=libraryReady.then(()=>Promise.all([migrarEstadosAntigos(),fetch('/api/games/state-migrate',{method:'POST',signal:AbortSignal.timeout(30000)}).catch(()=>null)])).catch(()=>null);
function artHtml(g,big){const name=esc(g.name);const src=(g.cover?'/api/games/cover?id='+encodeURIComponent(g.cover):'/api/games/boxart?id='+encodeURIComponent(g.id))+(big?'':'&small=1&cached=1');return `<div class="gx-ph"><b>${icons[g.console]||'🎮'}</b>${esc(g.console)}</div><img src="${src}" alt="Capa de ${name}" loading="${big?'eager':'lazy'}" onerror="this.remove()">`}
const consolesCacheKey='balitu-games-consoles-v1';let consolesSignature='';
function renderConsoles(consoles){
 const signature=JSON.stringify(consoles);if(signature===consolesSignature)return;consolesSignature=signature;
 const all=consoles.reduce((n,c)=>n+c.count,0);buildHome(consoles);window.gxBoot?.pronto();
 $('#consoles').innerHTML='<button class="gx-chip gx-home-chip on" data-home="1">‹ Consoles</button><button type="button" class="gx-meus-btn" data-meus="1">⭐ Meus jogos <small>Continue · Favoritos</small></button>';
 if(!$('#home').hidden)chipOn(x=>x.dataset.home);else chipOn(x=>!x.dataset.home&&x.dataset.c===consoleName);
}
async function loadConsoles(){
 try{const saved=JSON.parse(localStorage.getItem(consolesCacheKey));if(saved&&Date.now()-saved.at<86400000&&Array.isArray(saved.consoles)&&saved.consoles.every(c=>typeof c.name==='string'&&Number.isFinite(c.count)))renderConsoles(saved.consoles);}catch{}
 try{const response=await fetch('/api/games/consoles',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('consoles');const d=await response.json();renderConsoles(d.consoles||[]);try{localStorage.setItem(consolesCacheKey,JSON.stringify({at:Date.now(),consoles:d.consoles||[]}));}catch{}}
 catch{window.gxBoot?.fechar();if(!consolesSignature){$('#consoles').innerHTML='<button class="gx-chip" id="retryConsoles">Tentar carregar consoles novamente</button>';$('#retryConsoles').onclick=loadConsoles;$('#homeSub').textContent="Não foi possível carregar a biblioteca agora. O Balitu World's está disponível abaixo.";}}
}
$('#consoles').addEventListener('click',e=>{if(e.target.closest('[data-meus]')){abrirMeus();return}const h=e.target.closest('[data-home]');if(h){showHome();return}const b=e.target.closest('[data-c]');if(!b)return;openConsole(b.dataset.c)});
function chipOn(match){document.querySelectorAll('.gx-chip').forEach(x=>x.classList.toggle('on',match(x)))}
function showHome(){$('#home').hidden=false;$('#lib').hidden=true;$('#detail').classList.remove('open');chipOn(x=>x.dataset.home);}
function openConsole(name){consoleName=name;selected=null;$('#home').hidden=true;$('#lib').hidden=false;chipOn(x=>!x.dataset.home&&x.dataset.c===name);$('#libTitle').textContent=consoleName||'Todos os jogos';loadGames(true)}
const consolePhotos={'Super Nintendo':'snes','Nintendo (NES)':'nes','Nintendo 64':'n64','Game Boy':'gameboy','Game Boy Color':'gbc','Game Boy Advance':'gba','Sega Game Gear':'gamegear','Mega Drive':'megadrive','PlayStation':'ps1','Atari 2600':'atari2600','Arcade CPS1':'cps','Arcade CPS2':'cps','Arcade CPS3':'cps'};
const makers={'Super Nintendo':'Nintendo','Nintendo (NES)':'Nintendo','Nintendo 64':'Nintendo','Game Boy':'Nintendo','Game Boy Color':'Nintendo','Game Boy Advance':'Nintendo','Sega Game Gear':'SEGA','Mega Drive':'SEGA','PlayStation':'Sony','Atari 2600':'Atari','Arcade CPS1':'Capcom','Arcade CPS2':'Capcom','Arcade CPS3':'Capcom'};
const shortNames={'Super Nintendo':'SNES','Nintendo (NES)':'NES','Nintendo 64':'N64','Game Boy':'Game Boy','Game Boy Color':'GBC','Game Boy Advance':'GBA','Mega Drive':'Mega Drive','PlayStation':'PS1','Sega Game Gear':'Game Gear','Atari 2600':'Atari','Arcade CPS1':'CPS1','Arcade CPS2':'CPS2','Arcade CPS3':'CPS3'};
// Diminui a letra da faixa amarela até o texto caber inteiro no cartão.
function fitBands(){requestAnimationFrame(()=>document.querySelectorAll('.gx-band-text').forEach(el=>{const w=el.clientWidth;if(!w)return;let size=Math.min(44,w/6.5);el.style.fontSize=size+'px';while(el.scrollWidth>w&&size>11){size-=1;el.style.fontSize=size+'px'}}))}
document.fonts?.ready?.then(()=>fitBands());
addEventListener('resize',()=>{clearTimeout(window.__fitT);window.__fitT=setTimeout(fitBands,150)});
const makerColors={Nintendo:'#e60012',SEGA:'#1f6fe5',Sony:'#3b4bd8',Capcom:'#f5a300',Atari:'#d6402b'};
const makerOrder=['Nintendo','Sony','SEGA','Capcom','Atari'];
function buildHome(consoles){const fmt=n=>Number(n).toLocaleString('pt-BR');$('#homeSub').textContent=`${consoles.length} videogames · ${fmt(consoles.reduce((n,c)=>n+c.count,0))} jogos no seu HD. Escolha um para começar.`;
  const groups=new Map();for(const c of consoles){const m=makers[c.name]||'Outros';if(!groups.has(m))groups.set(m,[]);groups.get(m).push(c)}
  const order=[...groups.keys()].sort((a,b)=>(makerOrder.indexOf(a)+1||99)-(makerOrder.indexOf(b)+1||99));
  $('#homeGrid').innerHTML=order.map(m=>{const color=makerColors[m]||'#8a94a8',list=groups.get(m);return `<section class="gx-maker-group" style="--mc:${color}"><h2 class="gx-maker-title"><span>${esc(m)}</span><small>${list.length} ${list.length>1?'videogames':'videogame'} · ${fmt(list.reduce((n,c)=>n+c.count,0))} jogos</small></h2><div class="gx-maker-row">${list.map(c=>`<button class="gx-card" data-con="${esc(c.name)}" aria-label="${esc(c.name)}: ${c.count} jogos"><span class="gx-card-info"><span class="gx-card-maker">${esc(m)}</span><b class="gx-card-name">${esc(c.name)}</b><span class="gx-card-count">${fmt(c.count)} ${c.count===1?'jogo':'jogos'}</span><span class="gx-card-strip" data-collage="${esc(c.name)}">${'<i></i>'.repeat(5)}</span><span class="gx-card-go">Ver jogos ›</span></span><span class="gx-card-stage">${/^arcade/i.test(c.name)?`<img class="gx-arcade" src="/consoles/arcade.svg?v=1" alt="" loading="lazy">`:consolePhotos[c.name]?`<img src="/consoles/${consolePhotos[c.name]}.webp?v=1" alt="" loading="lazy" decoding="async" fetchpriority="low" onerror="if(!this.dataset.p){this.dataset.p=1;this.src=this.src.split('?')[0].replace('.webp','.png');return}if(!this.dataset.j){this.dataset.j=1;this.src=this.src.replace('.png','.jpg');this.classList.add('gx-jpg');return}this.replaceWith(Object.assign(document.createElement('span'),{className:'gx-card-emoji',textContent:'🎮'}))">`:`<span class="gx-card-emoji">${icons[c.name]||'🎮'}</span>`}</span></button>`).join('')}</div></section>`}).join('')||'<p>Nenhum console com jogos encontrado.</p>';
  $('#homeGrid').querySelectorAll('[data-con]').forEach(b=>b.onclick=()=>openConsole(b.dataset.con));botaoMulti();
  // Algumas capas de cada console, uma de cada vez para não sobrecarregar o servidor.
  scheduleCollages();
}
async function loadGames(reset){try{await libraryReady}catch{}if(reset){offset=0;games.clear();$('#grid').innerHTML='<p style="opacity:.7">Carregando jogos…</p>'}try{const q=new URLSearchParams({offset:String(offset),q:$('#search').value.trim(),console:consoleName});const d=await fetch('/api/games?'+q).then(r=>r.json());if(reset)$('#grid').innerHTML='';total=d.total||0;const fav=new Set(favs());const list=d.games||[];if(reset&&!list.length)$('#grid').innerHTML='<p style="opacity:.7">Nenhum jogo encontrado.</p>';$('#grid').insertAdjacentHTML('beforeend',list.map(g=>{games.set(g.id,g);return `<button class="gx-tile${selected?.id===g.id?' sel':''}" data-id="${esc(g.id)}" title="${esc(g.name)}"><div class="gx-art">${artHtml(g)}${fav.has(g.id)?'<span class="gx-star">★</span>':''}</div><b class="gx-name">${esc(g.name)}</b><small class="gx-console-name">${esc(g.console)}</small></button>`}).join(''));offset+=list.length;$('#more').hidden=!d.partial;$('#libCount').textContent=total?`${total} jogo${total>1?'s':''}`:'';if(reset&&list.length&&!selected&&innerWidth>760)select(list[0].id)}catch{$('#grid').innerHTML='<p>Não foi possível ler os jogos.</p>'}}
$('#more').onclick=()=>loadGames(false);
function runSearch(){if(!$('#home').hidden){consoleName='';selected=null;$('#home').hidden=true;$('#lib').hidden=false;chipOn(x=>!x.dataset.home&&x.dataset.c==='');}$('#libTitle').textContent=$('#search').value.trim()?'Resultados da busca':(consoleName||'Todos os jogos');loadGames(true)}
$('#search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(runSearch,250)});
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();clearTimeout(searchTimer);runSearch();$('#search').blur()});
$('#search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(searchTimer);runSearch();$('#search').blur()}});
$('#ptBrGamesBtn').addEventListener('click',()=>{clearTimeout(searchTimer);$('#search').value='PT-BR';runSearch();$('#libTitle').textContent='Jogos em Português · PT-BR'});
$('#grid').addEventListener('click',e=>{const t=e.target.closest('.gx-tile');if(t)select(t.dataset.id,true)});
$('#grid').addEventListener('dblclick',e=>{const t=e.target.closest('.gx-tile');if(t){select(t.dataset.id);play(false)}});
let infoToken=0;
async function select(id,user){const g=games.get(id);if(!g)return;selected=g;document.querySelectorAll('.gx-tile').forEach(x=>x.classList.toggle('sel',x.dataset.id===id));$('#detailEmpty').hidden=true;$('#detailBody').hidden=false;$('#bigCover').innerHTML=artHtml(g,true);$('#dTitle').textContent=g.name.replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/,'').replace(/\s*[\[(][^\])]*[\])]/g,'').trim()||g.name;$('#dConsole').textContent=(icons[g.console]||'🎮')+' '+g.console;$('#dFormat').textContent=g.format;$('#dText').textContent='Buscando a descrição do jogo…';$('#dSource').textContent='';$('#fav').textContent=favs().includes(id)?'★ Favorito':'☆ Favoritar';if(user)$('#detail').classList.add('open');const token=++infoToken;try{const info=await fetch('/api/games/info?id='+encodeURIComponent(id)).then(r=>r.json());if(token!==infoToken)return;$('#dText').textContent=info.text||`Jogo de ${g.console}. Ainda não encontramos uma descrição na internet para este título.`;$('#dSource').innerHTML=info.url?`Fonte: <a href="${esc(info.url)}" target="_blank" rel="noopener">${esc(info.source)}</a>`:''}catch{if(token===infoToken)$('#dText').textContent=`Jogo de ${g.console}.`}}
$('#closeDetail').onclick=()=>$('#detail').classList.remove('open');
$('#fav').onclick=()=>{if(selected)favoriteGame(selected,!favs().includes(selected.id))};
$('#playerFav').onclick=()=>{if(currentGame)favoriteGame(currentGame,!favs().includes(currentGame.id))};
// O estado da partida vai direto para a conta; o aparelho não mantém uma cópia do jogo salvo.
// Se a conta não responder, o jogo avisa e tenta enviar de novo.
// Só começa 5 s depois de o jogo (ou o ponto salvo) ter entrado, para nunca gravar a tela inicial por cima do progresso.
let currentGame=null,saveTimer=0,saving=false,gameStartedAt=0,lastCloudSave=0,saveBlocked=false,avisouConta='';
const urlSalvo=(g,info,extra)=>'/api/games/state'+(info?'-info':'')+'?id='+encodeURIComponent(g.id)+(extra||'');
function estadoDoJogo(){const raw=window.EJS_emulator?.gameManager?.getState?.();if(!raw||!raw.length)return null;return raw instanceof Uint8Array?raw:new Uint8Array(raw)}
async function salvarPontoTransmissao(g,bytes){
  if(!g||!bytes?.length||saveBlocked)throw Error('O salvamento desta partida está protegido.');
  for(let i=0;i<120&&saving;i++)await new Promise(r=>setTimeout(r,250));
  if(saving||currentGame!==g)throw Error('Aguarde o salvamento atual terminar.');
  saving=true;
  try{
    const r=await fetch(urlSalvo(g,0,''),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:bytes});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||!j.ok||!Number.isSafeInteger(Number(j.updatedAt)))throw Error('Não foi possível salvar a partida na conta.');
    return Number(j.updatedAt);
  }finally{saving=false}
}
async function saveGame(cloud){
  if(!currentGame||saving||saveBlocked||!gameStartedAt||Date.now()-gameStartedAt<5000)return false;
  saving=true;const guard=setTimeout(()=>{saving=false},25000),g=currentGame;
  try{
    const state=estadoDoJogo();if(!state)return false;
    const r=await fetch(urlSalvo(g,0,''),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:state,keepalive:state.length<60000});
    if(!r.ok)throw Error(r.status);
    const j=await r.json().catch(()=>({}));
    const ok=!j.soNoAparelho&&j.ok!==false;salvoNaConta(ok,j.updatedAt);return ok;
  }catch{if(currentGame)salvoNaConta(false);return false}finally{clearTimeout(guard);saving=false}
}
// Ao sair, manda a situação atual diretamente à conta. A pausa durante troca de aba continua igual.
let pausouAoSair=false;
function passoA2(){try{return !!window.__jjPasso?.()}catch{return false}}
function emPartidaA2(){try{return passoA2()||!!window.__jjEmPartida?.()}catch{return false}}
function salvarAoSair(){
  if(!currentGame||saveBlocked||!gameStartedAt||Date.now()-gameStartedAt<5000)return;
  const g=currentGame,state=estadoDoJogo();if(!state)return;
  if(!emPartidaA2()&&!pausouAoSair){try{window.EJS_emulator?.pause?.();pausouAoSair=true}catch{}}
  fetch(urlSalvo(g,0,''),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:state,keepalive:state.length<60000})
   .then(r=>r.ok?r.json():null).then(j=>{if(j&&!j.soNoAparelho&&j.ok!==false)salvoNaConta(true,j.updatedAt);else if(currentGame)salvoNaConta(false)}).catch(()=>{if(currentGame)salvoNaConta(false)});
}
function voltouParaPagina(){
  if(pausouAoSair){pausouAoSair=false;try{window.EJS_emulator?.play?.()}catch{}}
  if(currentGame)setTimeout(()=>saveGame(true),1500);
}
// 2026-12-13 Botão "Retroceder": segura o botão e escolhe voltar 5 ou 10 s. TVs guardam fotos a cada 2 s para aliviar o emulador.
// Na partida a 2 só volta se o amigo aceitar (jogar-junto.js, window.__jjRetroceder).
const parametrosTV=new URLSearchParams(location.search),modoChromecast=parametrosTV.get('tela')==='chromecast';
const perfilTVEmulacao=modoChromecast||parametrosTV.get('tela')==='tv'||/(?:web0s|webos|hbbtv|smarttv|smart tv|netcast|lg browser)/i.test(navigator.userAgent||'');
const celularEmulacao=navigator.maxTouchPoints>0||/(?:android|iphone|ipad|ipod)/i.test(navigator.userAgent||'');
const LIMITE_ROM_CELULAR=256*1024*1024;
let modoLeveTV=true,graficosCompatTV=false;
if(perfilTVEmulacao){
  document.documentElement.classList.add('gx-tv');
  const link=document.createElement('link');
  link.rel='preconnect';link.href='https://cdn.emulatorjs.org';link.crossOrigin='anonymous';
  document.head.append(link);
}
const intervaloFotoRetro=perfilTVEmulacao?4000:1000;
const maxFotosRetro=perfilTVEmulacao?5:12;
let retroTVAtivo=true;
let proximaFotoTV=0,custoFotoTV=0;
let fotosRetro=[],fotosT=0;
function tirarFotoRetro(){
  if(perfilTVEmulacao&&!retroTVAtivo)return;
  if(document.hidden||!gameStartedAt||passoA2())return;
  if(perfilTVEmulacao&&(Date.now()<proximaFotoTV||window.EJS_emulator?.paused))return;
  const inicio=performance.now();
  try{const st=estadoDoJogo();if(st){
    fotosRetro.push({t:Date.now(),st});
    while(fotosRetro.length>maxFotosRetro)fotosRetro.shift();
    if(perfilTVEmulacao){
      let bytes=fotosRetro.reduce((n,f)=>n+f.st.byteLength,0);
      while(bytes>96*1024*1024&&fotosRetro.length>2)bytes-=fotosRetro.shift().st.byteLength;
    }
  }}catch{}
  if(perfilTVEmulacao){
    custoFotoTV=performance.now()-inicio;
    proximaFotoTV=Date.now()+Math.min(12000,Math.max(0,custoFotoTV*60-intervaloFotoRetro));
  }
}
function retroceder(s){
  if(emPartidaA2()&&window.__jjRetroceder){window.__jjRetroceder(s);return}   // a 2: só se o amigo aceitar
  retrocederAqui(s);
}
function retrocederAqui(s){
  if(perfilTVEmulacao&&!retroTVAtivo){avisoJogo('Ative Retroceder em Controle da TV para guardar pontos temporários.');return}
  const alvo=Date.now()-s*1000;let i=-1;for(let k=fotosRetro.length-1;k>=0;k--)if(fotosRetro[k].t<=alvo){i=k;break}
  if(i<0)i=0;const f=fotosRetro[i];if(!f){avisoJogo('Ainda não dá para voltar: o jogo acabou de começar.');return}
  try{window.EJS_emulator.gameManager.loadState(f.st);fotosRetro=fotosRetro.slice(0,i+1);fotosRetro[i]={t:Date.now(),st:f.st};
   avisoJogo('⏪ Voltou '+Math.max(1,Math.round((Date.now()-f.t)/1000))+' segundos no jogo.')}catch{avisoJogo('Não consegui voltar agora.',true)}
}
// Segurar o botão abre a escolha; soltar o dedo em cima de uma opção já escolhe (ou toque na opção depois).
function menuRetroceder(btn,fazer){
  // Funciona também com o botão dentro da janelinha do jogo a 2 (outro documento): usa o documento do próprio botão.
  const d=btn.ownerDocument,win=d.defaultView;let menu=null,opcao=0;
  const botoes=()=>menu?[...menu.querySelectorAll('[data-s]')]:[];
  const pintar=()=>botoes().forEach((b,i)=>{const ativa=i===opcao;b.style.background=ativa?'#ffb020':'#ffffff14';b.style.borderColor=ativa?'#ffd45e':'#ffffff55';b.style.color=ativa?'#1a0d00':'#fff';b.setAttribute('aria-checked',String(ativa))});
  const fechar=()=>{if(!menu)return;menu.remove();menu=null;d.removeEventListener('pointerdown',fora,true);d.removeEventListener('keydown',teclas,true)};
  const controles='.bl-key,.bl-stick,.bl-dpad-bg,#gx-tv-pad,#balitu-pad-mobile,.ejs_virtualGamepad_parent,.ejs_virtualGamepad_button';
  const dentroControle=e=>!!(e.target?.closest?.(controles)||e.composedPath?.().some(n=>n?.matches?.(controles)));
  const fora=e=>{if(menu&&!menu.contains(e.target)&&!btn.contains(e.target)&&!dentroControle(e))fechar()};
  const escolher=(b=botoes()[opcao])=>{if(!b)return;const segundos=Number(b.dataset.s);fechar();fazer(segundos)};
  const mover=passo=>{if(!menu)return;const lista=botoes();if(!lista.length)return;opcao=(opcao+passo+lista.length)%lista.length;pintar();lista[opcao].focus({preventScroll:true})};
  const teclas=e=>{if(!menu)return;if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();mover(e.key==='ArrowUp'?-1:1)}else if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();escolher()}else if(e.key==='Escape'){e.preventDefault();fechar()}};
  const abrir=(opcoes={})=>{if(menu)return;menu=d.createElement('div');menu.className='gx-retro-menu';menu.setAttribute('role','menu');
   menu.innerHTML='<b>Voltar quanto tempo?</b><button type="button" data-s="5">⏪ 5 segundos</button><button type="button" data-s="10">⏪⏪ 10 segundos</button>';
    const dica=d.createElement('small');dica.textContent='Solte Select + Start; ↑/↓ escolhe · Start ou ação confirma';dica.style.cssText='display:block;padding:2px 2px 4px;color:#b9c4e8;font:500 11px system-ui,sans-serif';menu.insertBefore(dica,menu.querySelector('[data-s]'));
   const r=btn.getBoundingClientRect(),dono=d.fullscreenElement||d.webkitFullscreenElement||d.body;
   menu.style.cssText='position:fixed;z-index:2147483400;left:'+Math.round(Math.max(8,Math.min(win.innerWidth-208,r.left+r.width/2-100)))+'px;width:180px;display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:12px;background:#0b0f2299;border:1px solid #ffffff30;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font:500 12px system-ui,sans-serif;color:#dfe6ffcc';
   menu.querySelectorAll('button').forEach(b=>b.style.cssText='border:1px solid #ffffff55;border-radius:9px;padding:10px;font:700 14px system-ui,sans-serif;cursor:pointer;background:#ffffff14;color:#fff;text-align:left');
   opcao=0;pintar();menu.onclick=e=>{const b=e.target.closest('[data-s]');if(b){opcao=botoes().indexOf(b);escolher(b)}};
   menu.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});
   dono.append(menu);
   // Botão lá embaixo (perto do controle): a escolha abre para cima.
   const h=menu.offsetHeight||130;menu.style.top=Math.round(r.bottom+6+h>win.innerHeight?Math.max(8,r.top-h-6):r.bottom+6)+'px';
    if(opcoes?.central){menu.style.left='50%';menu.style.top='50%';menu.style.transform='translate(-50%,-50%)';menu.style.width='min(360px,80vw)';menu.style.padding='16px';menu.style.background='#101d33f5';dica.textContent='Solte Select + Start; ↑/↓ escolhe · A ou Start confirma'+(opcoes.aviso?' · '+opcoes.aviso:'')}
   d.addEventListener('keydown',teclas,true);setTimeout(()=>d.addEventListener('pointerdown',fora,true));botoes()[opcao]?.focus({preventScroll:true})};
  btn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(menu)fechar();else abrir()});
  btn.addEventListener('pointerup',e=>{e.stopPropagation();const el=d.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-s]');if(el&&menu&&menu.contains(el))escolher(el)});
  ['touchstart','touchend','mousedown'].forEach(t=>btn.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
  btn.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abrir();menu?.querySelector('button')?.focus()}});
  btn.addEventListener('contextmenu',e=>e.preventDefault());
  btn.style.touchAction='none';btn.style.userSelect='none';btn.style.webkitUserSelect='none';
  const api={open:abrir,close:fechar,move:mover,choose:()=>escolher(),isOpen:()=>!!menu};btn._balituRetroMenu=api;return api;
}
// 2026-12-13 (Alaor): o botão fica no controle da tela, embaixo, entre "Rápido" e "Lento". No PC (sem controle na
// tela) continua na barra de cima. Também serve para a janelinha do jogo a 2 (jogar-junto.js chama com o documento dela).
function retroNoPad(doc,fazer){
  if(perfilTVEmulacao){
    let b=doc.getElementById('gxRetroTrigger');
    if(!b){b=doc.createElement('button');b.id='gxRetroTrigger';b.type='button';b.tabIndex=-1;b.setAttribute('aria-hidden','true');
      b.style.cssText='position:fixed!important;left:-10000px!important;top:-10000px!important;width:1px!important;height:1px!important;padding:0!important;opacity:0!important;pointer-events:none!important';
      (doc.body||doc.documentElement).append(b);menuRetroceder(b,fazer)}
    return true;
  }
  const pai=doc.querySelector('.ejs_virtualGamepad_parent'),bot=doc.querySelector('.ejs_virtualGamepad_bottom');
  if(!pai||!bot||!pai.offsetParent&&doc.defaultView.getComputedStyle(pai).display==='none'||!(doc.querySelector('.ejs_virtualGamepad_left')||{}).offsetWidth){doc.getElementById('gxRetroPad')?.remove();return false}
  let b=doc.getElementById('gxRetroPad');
  if(!b){b=doc.createElement('button');b.id='gxRetroPad';b.type='button';b.textContent='◀◀ Retroceder';b.title='Segure e escolha voltar 5 ou 10 segundos';
   b.style.cssText='position:absolute;z-index:6;height:31px;padding:0 3px;border:1px solid #ffffff55;border-radius:8px;font:500 10px/31px system-ui,sans-serif;letter-spacing:-.2px;overflow:hidden;background:#ffffff14;color:#fff;opacity:.7;pointer-events:auto;white-space:nowrap;box-sizing:border-box';
   bot.append(b);menuRetroceder(b,fazer)}
  const f=bot.querySelector('.b_speed_fast'),l=bot.querySelector('.b_speed_slow');
  // Mesmo visual dos outros botões do controle (transparente, borda clara), copiado do "Rápido" (2026-12-13, pedido do Alaor).
  const modelo=f&&f.offsetWidth?f:bot.querySelector('.ejs_virtualGamepad_button');
  if(modelo){const c=doc.defaultView.getComputedStyle(modelo);Object.assign(b.style,{background:c.backgroundColor,backgroundImage:'none',border:c.border,borderRadius:c.borderRadius,color:c.color,fontFamily:c.fontFamily,fontWeight:'normal',fontSize:'10px',padding:'0 2px',letterSpacing:'0',opacity:String(Number(c.opacity)||.8),boxShadow:'none',lineHeight:'normal',height:(modelo.offsetHeight||31)+'px'})}
  if(f&&l&&f.offsetWidth&&l.offsetWidth){
   const pai=(b.offsetParent||bot).getBoundingClientRect(),fr=f.getBoundingClientRect(),lr=l.getBoundingClientRect(),esq=fr.left<lr.left?fr:lr,dir=fr.left<lr.left?lr:fr,vao=dir.left-esq.right;
   // Deitado o vão fica enorme: o botão tem no máximo a largura de um botão do controle, centralizado no vão (2026-12-14).
   // 2026-12-15 (tela cheia, celular deitado): no meio do vão ele ficava em cima da imagem do jogo e "sumia". Agora fica
   // logo ao lado do botão da esquerda (Rápido), na faixa preta fora da imagem, onde se vê.
   if(vao>=60){const w=Math.round(Math.min(vao-4,Math.max(74,(f.offsetWidth||50)*1.3)));Object.assign(b.style,{position:'absolute',top:Math.round(esq.top-pai.top)+'px',left:Math.round(esq.right-pai.left+6)+'px',width:w+'px',bottom:'',transform:''})}
   // Rápido e Lento juntos (celular em pé): o Retroceder fica logo embaixo dos dois, com a mesma largura.
   else Object.assign(b.style,{position:'absolute',top:Math.round(Math.max(esq.bottom,dir.bottom)-pai.top+6)+'px',left:Math.round(esq.left-pai.left)+'px',width:Math.round(dir.right-esq.left)+'px',bottom:'',transform:''});
  }
  else Object.assign(b.style,{position:'fixed',top:'',left:'50%',bottom:'4px',width:'',transform:'translateX(-50%)'});
  return true;
}
// 2026-12-14: problemas do emulador vão para o PC (Status › Saúde do site), para não depender de alguém descrever.
// Manda erros do emulador, jogo que não começa e jogo que começa parado. No máximo 4 avisos por abertura.
let vjAbertura=0,vjEnviados=0,vjJogo=null;
function avisarProblemaJogo(tipo,detalhe){
  if(!vjJogo||vjEnviados>=4)return;vjEnviados++;
  const g=vjJogo;
  try{fetch('/api/saude/erro-jogo',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,
    body:JSON.stringify({tipo,detalhe:String(detalhe||'').slice(0,300),jogo:String(g.name||'').slice(0,120),core:g.core||'',
      tela:innerWidth+'x'+innerHeight,aparelho:navigator.userAgent.slice(0,160)})}).catch(()=>{})}catch{}
}
addEventListener('error',e=>{if(vjJogo&&currentGame)avisarProblemaJogo('erro',(e.message||'')+(e.filename?' @'+String(e.filename).split('/').pop().slice(0,40):''))});
addEventListener('unhandledrejection',e=>{if(!vjJogo||!currentGame)return;const m=String(e.reason?.message||e.reason||'');if(/Wake Lock|AbortError|NotAllowedError/i.test(m))return;avisarProblemaJogo('erro',m)});
function vigiarJogo(g){
  const minha=++vjAbertura;vjJogo=g;vjEnviados=0;const t0=Date.now();
  const limite=g.core==='psx'?180000:60000;
  setTimeout(()=>{if(minha!==vjAbertura||!currentGame||document.hidden)return;if(!(gameStartedAt>=t0))avisarProblemaJogo('nao-comecou',[modoReserva?'reserva':'normal',window.EJS_emulator?.gameManager?'motor pronto':window.EJS_emulator?'motor carregando':'sem motor',document.querySelector('#game .ejs_loading_text')?.textContent?.slice(0,90)].join(' · '))},limite);
  const olhar=()=>{if(minha!==vjAbertura||!currentGame)return;
    if(!(gameStartedAt>=t0)){if(Date.now()-t0<limite)setTimeout(olhar,3000);return}
    // Atari 2600: a maioria dos jogos fica parada até apertar a chave Reset do console (parecia travado). Aviso nas 3 primeiras vezes.
    if(g.core==='atari2600'&&!/Continuando/.test(document.querySelector('.gx-aviso-jogo')?.textContent||'')){try{   /* jogo salvo: Reset voltaria ao início */const n=+(localStorage.getItem('balitu-dica-reset-atari')||0);if(n<3){localStorage.setItem('balitu-dica-reset-atari',String(n+1));avisoJogo('🕹️ No Atari, aperte "Resetar" (no meio do controle) para o jogo começar.')}}catch{}}
    setTimeout(()=>{try{if(minha!==vjAbertura||document.hidden)return;const emu=window.EJS_emulator,gm=emu?.gameManager;if(!gm||emu.paused)return;
      const f0=gm.getFrameNum();setTimeout(()=>{try{if(minha!==vjAbertura||document.hidden||emu.paused)return;if(gm.getFrameNum()===f0)avisarProblemaJogo('parado','imagem congelada logo depois de abrir')}catch{}},2500)}catch{}},6000)};
  setTimeout(olhar,3000);

}
let retroPadT=0;
function vigiarRetroNoPad(){
  clearInterval(retroPadT);
  const um=()=>{
    const t=document.getElementById('retroceder');
    const ok=retroNoPad(document,retroceder);
    if(t){if(ok)t.style.setProperty('display','none','important');else t.style.removeProperty('display')}
  };
  um();retroPadT=setInterval(um,perfilTVEmulacao?3500:1500);
}
window.balituMenuRetroceder=menuRetroceder;window.balituRetroNoPad=retroNoPad;window.balituRetrocederAqui=retrocederAqui;
(function(){const sair=document.getElementById('exitGame');if(!sair||document.getElementById('retroceder'))return;const b=document.createElement('button');b.id='retroceder';b.type='button';b.title='Segure e escolha voltar 5 ou 10 segundos';b.textContent='⏪ Retroceder';b.style.cssText='border:1px solid #ffffff40;border-radius:999px;padding:7px 12px;font:500 13px system-ui,sans-serif;cursor:pointer;background:#ffffff12;color:#e8ecff;white-space:nowrap';sair.before(b);menuRetroceder(b,retroceder)})();
// ---------- Meus botões (2026-12-13, pedido do Alaor) ----------
// Botões criados pela pessoa para o controle da tela: um toque aperta vários botões juntos (ex.: Y + B + → para o
// Mario correr, pular e voar) ou em turbo (aperta e solta rápido). Ficam onde a pessoa arrastar, guardados por
// videogame neste aparelho. Na partida a 2 o botão vai para o jogo da partida (que manda para o amigo).
const MB_TECLAS=[['↑',4],['↓',5],['←',6],['→',7],['A',8],['B',0],['X',9],['Y',1],['L',10],['R',11],['Start',3],['Select',2]];
const MB_NOME=Object.fromEntries(MB_TECLAS.map(([n,v])=>[v,n]));
const MB_PRONTOS=[{nome:'Voar →',teclas:[1,7],modo:'travar'},{nome:'Voar ←',teclas:[1,6],modo:'travar'},{nome:'Correr + pular',teclas:[1,0]},{nome:'Correr →',teclas:[1,7]},{nome:'Correr ←',teclas:[1,6]},{nome:'Correr + pular →',teclas:[1,0,7]},{nome:'Turbo B',teclas:[0],modo:'turbo'}];
function mbTeclas(){return window.BalituControles?.listar(mbCore(),true)||MB_TECLAS.map(([n,k])=>[k,n])}
function mbNomeBotao(k){return window.BalituControles?.nome(mbCore(),k)||MB_NOME[k]||String(k)}
function mbValor(k,on){return window.BalituControles?.valor(k,on)??(on?1:0)}
function mbProntos(){
 if(String(mbCore()).toLowerCase()==='snes')return MB_PRONTOS;
 const p=window.BalituControles?.tv(mbCore()),a=p?.acoes?.[0];
 if(!Number.isInteger(a))return [];
 const n=mbNomeBotao(a);
 return [{nome:n+' + →',teclas:[a,7]},{nome:'Segurar '+n+' + →',teclas:[a,7],modo:'travar'},{nome:'Turbo '+n,teclas:[a],modo:'turbo'}];
}
let mbMovendo=false;
function mbCore(){if(currentGame?.core)return currentGame.core;try{return document.querySelector('iframe.jj-motor')?.contentWindow?.EJS_core||'geral'}catch{return 'geral'}}
const mbChave=()=>'balitu-meus-botoes-'+mbCore();
function mbLer(){try{const l=JSON.parse(localStorage.getItem(mbChave())||'[]');return Array.isArray(l)?l:[]}catch{return[]}}
function mbGravar(l){try{localStorage.setItem(mbChave(),JSON.stringify(l))}catch{}}
let mbSelectFisico=false,mbSelectEntrada=false,mbSelectToque=false,mbEnviando=0;const mbDocsSelect=new WeakSet();
function mbAtualizarSelect(){mbSelectFisico=mbSelectEntrada||mbSelectToque}
const retroControle={down:new Map(),pending:new Map(),pulse:new Map(),blocked:new Set(),menu:null,esperaSoltar:false,combo:false};
function retroMenuDisponivel(doc){if(!doc)return null;const btn=doc.getElementById('gxRetroTrigger')||doc.getElementById('gxRetroPad')||doc.getElementById('retroceder')||(doc!==document&&(document.getElementById('gxRetroTrigger')||document.getElementById('gxRetroPad')||document.getElementById('retroceder')));return btn?._balituRetroMenu||null}
function retroEnviar(original,player,index,value){if(typeof original!=='function')return;mbEnviando++;try{original(player,index,value)}catch{}finally{mbEnviando--}}
function retroSoltarPulso(index){const pulse=retroControle.pulse.get(index);if(!pulse)return;clearTimeout(pulse.timer);retroControle.pulse.delete(index);retroEnviar(pulse.original,pulse.player,index,0)}
function retroPulso(original,player,index){retroSoltarPulso(index);retroEnviar(original,player,index,1);const pulse={original,player,timer:0};pulse.timer=setTimeout(()=>{if(retroControle.pulse.get(index)!==pulse)return;retroControle.pulse.delete(index);retroEnviar(original,player,index,0)},40);retroControle.pulse.set(index,pulse)}
function retroEntrada(player,index,value,original,doc){
  const p=Number(player),i=Number(index),down=Number(value)>0;if(mbEnviando||p!==0||!currentGame||!gameStartedAt)return false;
  let api=retroControle.menu;
  if(api&&!api.isOpen()){retroControle.menu=null;retroControle.esperaSoltar=false;retroControle.blocked=new Set([...retroControle.down].filter(([,v])=>v).map(([k])=>k));if(!retroControle.down.get(2)&&!retroControle.down.get(3))retroControle.combo=false;api=null}
  if(!api)api=retroMenuDisponivel(doc);
  // If the Retroceder control is absent, leave Select and Start untouched.
  if(!api){for(const pending of retroControle.pending.values())clearTimeout(pending.timer);retroControle.pending.clear();for(const k of retroControle.pulse.keys())retroSoltarPulso(k);retroControle.blocked.clear();retroControle.down.clear();retroControle.combo=false;retroControle.esperaSoltar=false;return false}
  if(api.isOpen())retroControle.menu=api;
  const was=Boolean(retroControle.down.get(i));retroControle.down.set(i,down);
  if(!retroControle.menu?.isOpen()&&!retroControle.down.get(2)&&!retroControle.down.get(3))retroControle.combo=false;
  if(retroControle.blocked.has(i)){if(!down)retroControle.blocked.delete(i);if(!retroControle.down.get(2)&&!retroControle.down.get(3))retroControle.combo=false;return true}
  if(retroControle.menu?.isOpen()){
    if(retroControle.esperaSoltar){if(!retroControle.down.get(2)&&!retroControle.down.get(3))retroControle.esperaSoltar=false;return true}
    if(i===4||i===5){if(down&&!was)retroControle.menu.move(i===4?-1:1);return true}
    if(down&&!was&&[0,1,3,8,9,10,11].includes(i)){retroControle.menu.choose();return true}
    return true;
  }
  if(i!==2&&i!==3)return false;
  if(down&&retroControle.down.get(2)&&retroControle.down.get(3)&&!retroControle.combo){
    api=retroMenuDisponivel(doc);
     if(api){retroControle.combo=true;for(const k of [2,3]){const pending=retroControle.pending.get(k);if(pending){clearTimeout(pending.timer);if(pending.delivered)retroEnviar(pending.original,pending.player,k,0);retroControle.pending.delete(k)}retroSoltarPulso(k)}retroControle.menu=api;retroControle.esperaSoltar=true;api.open({central:true});return true}
  }
  const pending=retroControle.pending.get(i);
  // Select é modificador: sozinho vira um toque ao soltar, sem disparar a ação do jogo durante a combinação.
  if(down&&!was){const event={player:p,original,timer:0,delivered:false};if(i!==2)event.timer=setTimeout(()=>{if(retroControle.pending.get(i)===event&&retroControle.down.get(i)&&!retroControle.menu?.isOpen()&&currentGame){event.delivered=true;retroEnviar(event.original,event.player,i,1)}},180);retroControle.pending.set(i,event)}
  else if(!down&&was&&pending){clearTimeout(pending.timer);if(pending.delivered)retroEnviar(pending.original,p,i,0);else retroPulso(pending.original,p,i);retroControle.pending.delete(i)}
  if(!retroControle.down.get(2)&&!retroControle.down.get(3))retroControle.combo=false;
  return true;
}
// O emulador já traduziu os botões do controle para os índices do console.
// Interceptamos antes da fila de quadros, sem tocar na reprodução da partida em rede.
let mbControle=null;
function mbConsumirSelect(){
  const evento=retroControle.pending.get(2);
  if(!evento)return;
  clearTimeout(evento.timer);
  retroControle.pending.delete(2);
  if(evento.delivered)retroEnviar(evento.original,evento.player,2,0);
}
function mbMostrarTravas(){
  const fixas=new Set(mbControle?.fixos||[]);
  document.querySelectorAll('.bl-key[data-layout-id]').forEach(b=>b.classList.toggle('bl-locked',fixas.has(Number(b.dataset.layoutId))));
  document.getElementById('mbTravas')?.remove();
}
function mbLimparControle(){
  const c=mbControle;
  mbSelectEntrada=mbSelectToque=false;mbAtualizarSelect();
  for(const [k,event] of retroControle.pending){
    clearTimeout(event.timer);
    if(event.delivered)retroEnviar(event.original,event.player,k,0);
  }
  retroControle.pending.clear();retroControle.down.clear();retroControle.blocked.clear();
  retroControle.combo=false;retroControle.esperaSoltar=false;
  for(const k of retroControle.pulse.keys())retroSoltarPulso(k);
  if(!c)return;
  const soltar=new Set([...c.fixos,...c.apertados]);
  c.fixos.clear();c.apertados.clear();c.soltos.clear();
  for(const k of soltar)retroEnviar(c.enviar,0,k,0);
  mbMostrarTravas();
}
function mbObservarSelect(g,doc=document){
  if(!g||typeof g.simulateInput!=='function')return g;
  if(mbControle?.g!==g){
    mbLimparControle();
    mbControle={g,fixos:new Set(),apertados:new Set(),soltos:new Set()};
  }
  const c=mbControle;
  if(g.simulateInput===c.gancho)return g;
  const original=g.simulateInput.bind(g);
  c.enviar=original;
  // O modo solo pode substituir simulateInput depois de o jogo começar.
  // Um gancho antigo ainda na fila só repassa o evento, sem alternar a trava duas vezes.
  const gancho=function(player,index,value){
    const k=Number(index),on=Number(value)>0;
    if(c!==mbControle||c.gancho!==gancho||Number(player)!==0)return original(player,index,value);
    if(mbEnviando){
      if(!on&&c.fixos.has(k))return;
      return original(player,index,value);
    }
    if(k===2){mbSelectEntrada=on;mbAtualizarSelect()}
    const anterior=c.apertados.has(k);
    if(c.soltos.has(k)){if(!on)c.soltos.delete(k);return}
    if(k>=0&&k<16){if(on)c.apertados.add(k);else c.apertados.delete(k)}
    if(retroEntrada(player,index,value,original,doc))return;
    if(k>=0&&k<16&&k!==2&&k!==3&&((currentGame&&gameStartedAt)||passoA2())){
      if(on&&!anterior&&mbSelectFisico&&!retroControle.combo){
        mbConsumirSelect();
        const ligar=!c.fixos.has(k);
        if(ligar)c.fixos.add(k);else {c.fixos.delete(k);c.apertados.delete(k);c.soltos.add(k)}
        mbMostrarTravas();
        return original(player,index,ligar?1:0);
      }
      if(c.fixos.has(k))return;
    }
    return original(player,index,value);
  };
  c.gancho=gancho;g.simulateInput=gancho;
  return g;
}
window.addEventListener('gamepaddisconnected',mbLimparControle);
window.addEventListener('pagehide',mbLimparControle);
document.addEventListener('visibilitychange',()=>{if(document.hidden)mbLimparControle()});
document.addEventListener('fullscreenchange',mbMostrarTravas);
function mbObservarSelectNaTela(doc){
  if(!doc||mbDocsSelect.has(doc))return;mbDocsSelect.add(doc);
  const ehSelect=e=>{const path=e.composedPath?.()||[];return path.some(x=>x?.classList?.contains('b_select'))||e.target?.closest?.('.b_select')};
  doc.addEventListener('pointerdown',e=>{if(ehSelect(e)){mbSelectToque=true;mbAtualizarSelect()}},true);
  const soltar=()=>{if(mbSelectToque){mbSelectToque=false;mbAtualizarSelect()}};
  doc.addEventListener('pointerup',soltar,true);doc.addEventListener('pointercancel',soltar,true);doc.addEventListener('lostpointercapture',soltar,true);
  doc.addEventListener('keydown',e=>{if(e.code==='Select'||e.key==='Select'){mbSelectToque=true;mbAtualizarSelect()}},true);
  doc.addEventListener('keyup',e=>{if(e.code==='Select'||e.key==='Select'){mbSelectToque=false;mbAtualizarSelect()}},true);
}
function mbGm(){
  mbObservarSelectNaTela(document);
  try{mbObservarSelectNaTela(document.querySelector('iframe.jj-motor')?.contentDocument)}catch{}
  try{if(window.__jjPasso?.()){const f=document.querySelector('iframe.jj-motor');const g=f?.contentWindow?.EJS_emulator?.gameManager;if(g)return mbObservarSelect(g,f?.contentDocument||document)}}catch{}
  return mbObservarSelect(window.EJS_emulator?.gameManager||null,document);
}
setInterval(()=>{if(!document.getElementById('player')?.hidden)mbGm()},perfilTVEmulacao?1000:250);
const mbNomeDe=c=>c.nome||c.teclas.map(k=>mbNomeBotao(k)).join(' + ');
function mbMarcar(b,on){b.classList.toggle('mb-ligado',on);b.style.setProperty('box-shadow',on?'0 0 0 2px #ffd54a,0 0 12px #ffd54a88':'none','important');b.style.setProperty('background',b.dataset.fundo||'','important');b.style.setProperty('color',b.dataset.cor||'#fff','important');b.style.setProperty('border-color',on?'#ffd54a':b.dataset.borda||'#ffffffaa','important');b.setAttribute('aria-pressed',String(on))}
// Botões em uso agora (segurando ou travados). O direcional da tela manda as 4 setas a cada toque e soltava o "→"
// travado: por isso o que está ativo é reapertado a cada 40 ms enquanto estiver ativo.
const mbAtivos=new Map(),mbTravados=new WeakSet();let mbReforco=0;
function mbReforcar(){const gm=mbGm();if(!gm||!mbAtivos.size){clearInterval(mbReforco);mbReforco=0;return}for(const c of mbAtivos.values())if(c.modo!=='turbo')c.teclas.forEach(k=>{try{mbEnviando++;gm.simulateInput(0,k,mbValor(k,true))}catch{}finally{mbEnviando--}})}
function mbSoltarTodos(){const gm=mbGm();for(const [el,c] of mbAtivos){clearInterval(el._turbo);if(gm)c.teclas.forEach(k=>{try{mbEnviando++;gm.simulateInput(0,k,mbValor(k,false))}catch{}finally{mbEnviando--}});mbMarcar(el,false)}mbAtivos.clear()}
function mbApertar(el,c,on){
  const gm=mbGm();if(!gm)return;clearInterval(el._turbo);
  if(on)mbAtivos.set(el,c);else mbAtivos.delete(el);
  if(on&&!mbReforco)mbReforco=setInterval(mbReforcar,40);
  if(c.modo==='turbo'&&on){let v=1;const f=()=>{c.teclas.forEach(k=>{try{mbEnviando++;gm.simulateInput(0,k,mbValor(k,v))}catch{}finally{mbEnviando--}});v=v?0:1};f();el._turbo=setInterval(f,50);return}
  c.teclas.forEach(k=>{try{mbEnviando++;gm.simulateInput(0,k,mbValor(k,on))}catch{}finally{mbEnviando--}});
}
function mbCamada(){
  let cam=document.getElementById('mbCamada');
  if(!cam){cam=document.createElement('div');cam.id='mbCamada';cam.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483450'}
  const dono=document.fullscreenElement||document.webkitFullscreenElement||document.body;if(cam.parentNode!==dono)dono.append(cam);
  return cam;
}
function mbDesenhar(){
  mbSoltarTodos();
  const cam=mbCamada(),lista=mbLer(),modelo=document.querySelector('.ejs_virtualGamepad_button');
  cam.replaceChildren();cam.hidden=!(currentGame&&gameStartedAt)&&!emPartidaA2();
  const c0=modelo?getComputedStyle(modelo):null;
  lista.forEach((c,i)=>{
    const b=document.createElement('button');b.type='button';b.className='mb-botao';b.textContent=mbNomeDe(c)+(c.modo==='turbo'?' ⚡':c.modo==='travar'?' 🔒':'');
    b.style.cssText='position:fixed;pointer-events:auto;min-width:58px;height:46px;padding:0 10px;touch-action:none;user-select:none;-webkit-user-select:none;white-space:nowrap;cursor:pointer;'+
     'font:600 14px system-ui,sans-serif;border-radius:12px;'+(c0?'background:'+c0.backgroundColor+';border:'+c0.border+';color:'+c0.color+';opacity:'+c0.opacity:'background:#ffffff1f;border:2px solid #ffffffaa;color:#fff');
    b.dataset.fundo=b.style.background;b.dataset.cor=b.style.color;b.dataset.borda=b.style.borderColor;
    const x=Number.isFinite(c.x)?c.x:[.06,.36,.66][i%3],y=Number.isFinite(c.y)?c.y:Math.min(.9,.63+Math.floor(i/3)*.075);
    b.style.left=Math.round(x*innerWidth)+'px';b.style.top=Math.round(y*innerHeight)+'px';
    if(mbMovendo){b.style.outline='2px dashed #ffd54a';b.style.outlineOffset='2px'}
    let arrasto=null;
    b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId)}catch{}
      if(mbMovendo){const r=b.getBoundingClientRect();arrasto={dx:e.clientX-r.left,dy:e.clientY-r.top};return}
      if(mbSelectFisico||c.modo==='travar'){if(mbSelectFisico)mbConsumirSelect();const liga=!mbAtivos.has(b);if(liga)mbTravados.add(b);else mbTravados.delete(b);mbApertar(b,c,liga);mbMarcar(b,liga);return}
      if(mbTravados.has(b))return;
      b.style.filter='brightness(1.8)';mbApertar(b,c,true)});
    b.addEventListener('pointermove',e=>{if(!arrasto)return;const l=Math.min(innerWidth-b.offsetWidth,Math.max(0,e.clientX-arrasto.dx)),t=Math.min(innerHeight-b.offsetHeight,Math.max(0,e.clientY-arrasto.dy));b.style.left=l+'px';b.style.top=t+'px'});
    const solta=()=>{if((c.modo==='travar'||mbTravados.has(b))&&!arrasto)return;if(arrasto){const l=mbLer();if(l[i]){l[i].x=parseFloat(b.style.left)/innerWidth;l[i].y=parseFloat(b.style.top)/innerHeight;mbGravar(l)}arrasto=null;return}b.style.filter='';mbApertar(b,c,false)};
    ['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,solta));
    ['touchstart','touchmove','touchend'].forEach(t=>b.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
    b.addEventListener('contextmenu',e=>e.preventDefault());
    cam.append(b);
  });
  if(mbMovendo){const ok=document.createElement('button');ok.type='button';ok.textContent='✓ Pronto, guardar lugares';ok.style.cssText='position:fixed;left:50%;top:70px;transform:translateX(-50%);pointer-events:auto;border:0;border-radius:999px;padding:12px 20px;font:800 15px system-ui,sans-serif;background:linear-gradient(135deg,#2ad17a,#1aa0c8);color:#06121a;box-shadow:0 8px 24px #000a';ok.onclick=()=>{mbMovendo=false;mbDesenhar()};cam.append(ok)}
}
// A barra do navegador some e volta ao jogar (muda a altura): com botão travado ou segurado, não redesenha (soltaria).
addEventListener('resize',()=>{if(document.getElementById('mbCamada')&&!mbAtivos.size)mbDesenhar()});
document.addEventListener('fullscreenchange',()=>{if(document.getElementById('mbCamada'))mbDesenhar()});
function mbPainel(){
  document.getElementById('mbPainel')?.remove();
  const p=document.createElement('div');p.id='mbPainel';p.setAttribute('role','dialog');p.setAttribute('aria-label','Meus botões');
  p.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483500;width:min(440px,calc(100vw - 20px));max-height:calc(100vh - 30px);overflow:auto;background:#0b0f22f7;border:1px solid #ffffff2a;border-radius:18px;padding:16px;color:#dfe6ff;font:500 14px/1.45 system-ui,sans-serif;box-shadow:0 20px 50px #000c';
  const escolha=new Set();let modo='junto';
  const btnCss='border:1px solid #ffffff44;background:#ffffff14;color:#fff;border-radius:10px;padding:9px 11px;font:700 14px system-ui,sans-serif;cursor:pointer';
  const desenha=()=>{
    const lista=mbLer();
    p.innerHTML='<div style="display:flex;align-items:center;gap:8px"><b style="flex:1;font-size:17px;color:#fff">🎮 Meus botões</b><button type="button" data-a="fechar" style="'+btnCss+'">✕</button></div>'+
     '<p style="margin:6px 0 12px;color:#aab3d6">Crie um botão que aperta vários de uma vez. Segure <b>Select</b> e aperte um botão no controle ou na tela para travar. Repita para destravar. Select + Start abre Retroceder. Sem Select, ele funciona enquanto você o segura. Para voar no Mario: trave <b>Y + →</b> e toque no <b>B</b>. Vale para todos os jogos deste videogame.</p>'+ 
     '<div style="font-weight:800;color:#fff;margin-bottom:6px">Seus botões</div>'+
     (lista.length?lista.map((c,i)=>'<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:#ffffff0d;margin-bottom:6px"><span style="flex:1">'+esc(mbNomeDe(c))+(c.modo==='turbo'?' ⚡ turbo':c.modo==='travar'?' 🔒 travar':'')+'<br><small style="color:#aab3d6">'+c.teclas.map(k=>mbNomeBotao(k)).join(' + ')+'</small></span><button type="button" data-tirar="'+i+'" style="'+btnCss+';background:#ff5b6e33">Tirar</button></div>').join(''):'<p style="color:#aab3d6;margin:0 0 8px">Nenhum ainda.</p>')+
     (lista.length?'<button type="button" data-a="mover" style="'+btnCss+';width:100%;margin:4px 0 12px">✋ Arrastar os botões para o lugar que eu quiser</button>':'')+
     '<div style="font-weight:800;color:#fff;margin:6px 0">Prontos (um toque cria)</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">'+
     mbProntos().map((c,i)=>'<button type="button" data-pronto="'+i+'" style="'+btnCss+'">'+esc(c.nome)+(c.modo==='turbo'?' ⚡':c.modo==='travar'?' 🔒':'')+'</button>').join('')+'</div>'+
     '<div style="font-weight:800;color:#fff;margin:6px 0">Criar o seu: toque nos botões que ele vai apertar juntos</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">'+
     mbTeclas().map(([v,n])=>'<button type="button" data-tecla="'+v+'" style="'+btnCss+(escolha.has(v)?';background:#ffb020;color:#1a0d00;border-color:#ffb020':'')+'">'+n+'</button>').join('')+'</div>'+
     '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0"><button type="button" data-modo="junto" style="'+btnCss+';flex:1'+(modo==='junto'?';background:#2ad17a;color:#06121a':'')+'">Segurar junto</button><button type="button" data-modo="travar" style="'+btnCss+';flex:1'+(modo==='travar'?';background:#2ad17a;color:#06121a':'')+'">Travar 🔒 (toque liga, toque desliga)</button><button type="button" data-modo="turbo" style="'+btnCss+';flex:1'+(modo==='turbo'?';background:#2ad17a;color:#06121a':'')+'">Turbo ⚡</button></div>'+
     '<input data-nome placeholder="Nome (opcional), ex.: Voar" maxlength="18" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #ffffff44;background:#ffffff10;color:#fff;font:500 15px system-ui,sans-serif;margin-bottom:8px">'+
     '<button type="button" data-a="criar" style="'+btnCss+';width:100%;background:linear-gradient(135deg,#ffb020,#ff6a3d);color:#1a0d00;border:0;padding:12px">＋ Criar botão'+(escolha.size?' ('+[...escolha].map(k=>mbNomeBotao(k)).join(' + ')+')':'')+'</button>';
  };
  p.addEventListener('click',e=>{
    const t=e.target.closest('button');if(!t)return;
    const l=mbLer(),nomeEl=p.querySelector('[data-nome]'),nome=nomeEl?nomeEl.value:'';
    if(t.dataset.a==='fechar'){p.remove();return}
    if(t.dataset.a==='mover'){mbMovendo=true;p.remove();mbDesenhar();avisoJogo('✋ Arraste os seus botões para onde quiser e toque em "Pronto".');return}
    if(t.dataset.tirar!==undefined){l.splice(+t.dataset.tirar,1);mbGravar(l);mbDesenhar();desenha();return}
    if(t.dataset.pronto!==undefined){const c=mbProntos()[+t.dataset.pronto];l.push({nome:c.nome,teclas:c.teclas.slice(),modo:c.modo||'junto'});mbGravar(l);mbDesenhar();desenha();avisoJogo('＋ Botão "'+c.nome+'" criado. Use "Arrastar" para mudar o lugar.');return}
    if(t.dataset.tecla!==undefined){const v=+t.dataset.tecla;escolha.has(v)?escolha.delete(v):escolha.add(v);desenha();p.querySelector('[data-nome]').value=nome;return}
    if(t.dataset.modo){modo=t.dataset.modo;desenha();p.querySelector('[data-nome]').value=nome;return}
    if(t.dataset.a==='criar'){if(!escolha.size){avisoJogo('Escolha pelo menos um botão para ele apertar.',true);return}l.push({nome:nome.trim(),teclas:[...escolha],modo});mbGravar(l);escolha.clear();mbDesenhar();desenha();avisoJogo('＋ Botão criado. Use "Arrastar" para mudar o lugar.')}
  });
  desenha();(document.fullscreenElement||document.webkitFullscreenElement||document.body).append(p);
}
window.balituMeusBotoes=mbPainel;
// Partida a 2 (também quem só foi convidado e não abriu jogo nenhum aqui): os botões aparecem e somem com ela.
let mbA2=false;setInterval(()=>{const a2=emPartidaA2();if(a2!==mbA2){mbA2=a2;mbDesenhar()}},2000);
// 2026-12-15 (pedido do Alaor): "Meus botões" saiu da barra de cima e foi para dentro do "☰ Menu" do jogo, logo depois de
// "Configurações do Controle" (mesmo visual dos outros botões do menu). Na partida a 2 o Menu mostra o volume e o botão vai junto.
function mbNoMenu(){
  if(perfilTVEmulacao)return;
  const barra=document.querySelector('#game .ejs_menu_bar');if(!barra)return;
  const modelo=[...barra.querySelectorAll('.ejs_menu_button')].find(x=>/controle|control/i.test(x.textContent))||barra.querySelector('.ejs_menu_button');
  let b=barra.querySelector('#mbMenuBtn');
  if(!b){
    b=document.createElement('button');b.type='button';b.id='mbMenuBtn';b.className='ejs_menu_button';b.title='Criar botões que apertam vários de uma vez (ex.: correr + pular)';
    b.innerHTML='<span aria-hidden="true" style="display:inline-block;font-size:18px;line-height:1;filter:grayscale(1) brightness(2.2)">🎮</span><span class="ejs_menu_text">Meus botões</span>';
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();try{window.EJS_emulator?.menu?.close?.()}catch{}mbPainel()});
    if(modelo)modelo.after(b);else barra.prepend(b);
  }
  let f=barra.querySelector('#gxFpsMenuBtn');
  if(!f){
    f=document.createElement('button');f.type='button';f.id='gxFpsMenuBtn';f.className='ejs_menu_button';f.title='Mostrar ou ocultar os quadros por segundo do jogo';
    f.innerHTML='<span aria-hidden="true" style="display:inline-block;font-size:18px;line-height:1">◉</span><span class="ejs_menu_text"></span>';
    f.addEventListener('click',e=>{
      e.preventDefault();e.stopPropagation();
      try{window.EJS_emulator?.menu?.close?.()}catch{}
      alternarFps();rotuloFps(f);
    });
    b.after(f);
  }
  rotuloFps(f);
}
setInterval(()=>{if(!document.getElementById('player')?.hidden)mbNoMenu()},perfilTVEmulacao?6000:1000);
// Mostra ao lado do nome do jogo quando foi o último salvamento na conta.
function salvoNaConta(ok,em){
  lastCloudSave=ok?Date.now():Date.now()-40000;
  let n=$('#salvoEm');if(!n){n=document.createElement('small');n.id='salvoEm';n.style.cssText='display:block;font:600 11px/1.3 system-ui,sans-serif;white-space:nowrap';$('#pTitle').append(n)}
  n.textContent=ok?'☁ Salvo na sua conta '+quando(em||Date.now()):'⚠ Ainda não salvou na conta';n.style.color=ok?'#7ff0bd':'#ffb3bd';
  if(!ok&&avisouConta!=='erro'){avisouConta='erro';avisoJogo('⚠ Não consegui salvar na sua conta agora. Vou tentar de novo sozinho.')}
  if(ok&&avisouConta==='erro'){avisouConta='';avisoJogo('☁ Pronto: o jogo foi salvo na sua conta.')}
}
window.balituSalvarJogo=saveGame;
// Espera o jogo rodar de verdade (no celular ele pode ficar parado até o primeiro toque) e só então coloca o ponto salvo.
// O emulador colocava cedo demais, antes do primeiro quadro, e às vezes o jogo começava do início.
async function colocarPonto(state,vale){
  const gm=window.EJS_emulator.gameManager,q=()=>{try{return Number(gm.getFrameNum())||0}catch{return 0}};
  const fim=Date.now()+12000;
  let a=q(),andou=0;while(andou<8){if(!vale())return false;
    if(Date.now()>fim)return false;
    await new Promise(r=>setTimeout(r,60));const b=q();if(b!==a){andou+=Math.max(1,b-a);a=b}}
  gm.loadState(state);return true;
}
// Pergunta antes de abrir: continuar ou começar do início. Responde 'continuar', 'inicio', 'antes' ou 'sair'.
function perguntarContinuar(g,saved,antes){return new Promise(ok=>{
  const cx=document.createElement('div');cx.className='gx-continuar';cx.setAttribute('role','dialog');cx.setAttribute('aria-label','Continuar de onde parou?');
  cx.innerHTML='<h2>Continuar de onde você parou?</h2><p>'+esc(g.name)+'<br>Salvo na sua conta '+esc(quando(saved.updatedAt))+'</p><button type="button" data-r="continuar" class="sim">▶ Continuar</button><button type="button" data-r="inicio">↺ Começar do início</button>'+(antes?'<button type="button" data-r="antes" class="menor">Voltar ao jogo anterior (salvo '+esc(quando(antes))+')</button>':'')+'<button type="button" data-r="sair" class="menor">Escolher outro jogo</button>';
  $('#game').replaceChildren(cx);cx.querySelector('.sim').focus({preventScroll:true});
  cx.onclick=e=>{const b=e.target.closest('[data-r]');if(b){cx.remove();ok(b.dataset.r)}};
})}
function perguntarRomGrande(g,bytes){return new Promise(ok=>{
  const mb=(bytes/1048576).toFixed(0),cx=document.createElement('div');
  cx.className='gx-continuar';cx.setAttribute('role','dialog');cx.setAttribute('aria-label','Jogo grande para celular');
  cx.innerHTML='<h2>Jogo grande para celular</h2><p>'+esc(g.name)+' ocupa '+mb+' MB. O navegador precisa manter o arquivo inteiro na memória para abrir o jogo. Alguns celulares fecham a guia com jogos desse tamanho.</p><button type="button" data-r="voltar" class="sim">Voltar à lista de jogos</button><button type="button" data-r="tentar" class="menor">Tentar mesmo assim</button>';
  $('#game').replaceChildren(cx);cx.querySelector('[data-r="voltar"]').focus({preventScroll:true});
  cx.onclick=e=>{const b=e.target.closest('[data-r]');if(b){cx.remove();ok(b.dataset.r==='tentar')}};
})}
async function permitirRomGrandeNoCelular(g,falhou){
 if(!celularEmulacao||g.core!=='psx')return true;
 try{
   const url='/api/games/file?id='+encodeURIComponent(g.id)+arcadeNome(g)+'&n=/jogo.chd';
   const r=await fetch(url,{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(20000)}),bytes=Number(r.headers.get('Content-Length')||0);
   if(!r.ok||bytes<=LIMITE_ROM_CELULAR)return true;
   falhou.pausar(true);$('#game').replaceChildren();
   const tentar=await perguntarRomGrande(g,bytes);falhou.pausar(false);return tentar;
 }catch{falhou.pausar(false);return true}
}
async function baixarSalvo(g,extra){for(let i=0;i<3;i++){try{const r=await fetch(urlSalvo(g,0,extra),{cache:'no-store',signal:AbortSignal.timeout(20000)});if(r.ok){const b=new Uint8Array(await r.arrayBuffer());if(b.length)return b}}catch{}await new Promise(r=>setTimeout(r,1500))}return null}
// Botões "Salvar" e "Carregar" do menu do emulador: agora também usam a conta (antes gravavam só no navegador do celular).
let pontoManual=null;
async function salvarNoBotao(e){const g=currentGame;if(!g)return;
  if(saveBlocked){avisoJogo('⚠ O seu jogo salvo não abriu agora, por isso não vou gravar por cima dele.',true);return}
  pontoManual=(e?.state||estadoDoJogo()).slice();
  try{const r=await fetch(urlSalvo(g),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:pontoManual});const j=await r.json();if(!r.ok)throw 0;salvoNaConta(!j.soNoAparelho,j.updatedAt);if(!j.soNoAparelho)avisoJogo('☁ Salvo na sua conta.')}catch{salvoNaConta(false)}}
async function carregarNoBotao(){const g=currentGame;if(!g)return;const emu=window.EJS_emulator;
  // Primeiro o ponto que a pessoa salvou no botão; depois o da conta; por último o que ficou no navegador antes de 2026-12-12.
  const b=pontoManual||await baixarSalvo(g,'&v='+Date.now());if(!b){avisoJogo('Não achei um jogo salvo na sua conta.');return}emu.gameManager.loadState(b);avisoJogo('▶ Voltou ao último ponto salvo.')}
function quando(t){const d=new Date(Number(t)||0),h=new Date();const hora=d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});return d.toDateString()===h.toDateString()?'hoje às '+hora:d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' às '+hora}
function avisoJogo(txt,erro){let n=document.querySelector('.gx-aviso-jogo');if(!n){n=document.createElement('div');n.className='gx-aviso-jogo';n.style.cssText='position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:2147483300;max-width:min(560px,calc(100vw - 24px));padding:10px 16px;border-radius:14px;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px #000a;display:flex;gap:10px;align-items:center';document.body.append(n)}n.style.background=erro?'#3a0d16f2':'#0b2a1cf2';n.style.color=erro?'#ffd0d6':'#c9f7de';n.style.border='1px solid '+(erro?'#ff5b6e88':'#2ad17a88');n.textContent=txt;if(erro){const b=document.createElement('button');b.textContent='Tentar de novo';b.style.cssText='border:0;border-radius:99px;padding:6px 12px;font-weight:700;background:#ff5b6e;color:#fff;cursor:pointer;flex:none';b.onclick=()=>{location.href=location.pathname+'?jogar='+encodeURIComponent(currentGame.id)};n.append(b)}else setTimeout(()=>n.remove(),6000)}
// 2026-12-11 Tela cheia do jogo: no celular também tenta virar a tela deitada; onde o navegador não deixa (iPhone), ocupa a tela toda pelo próprio site.
function balituTelaCheia(el){const d=document;if(d.fullscreenElement||d.webkitFullscreenElement){(d.exitFullscreen||d.webkitExitFullscreen).call(d);return}if(el.classList.contains('gx-cheia')){el.classList.remove('gx-cheia');return}const f=el.requestFullscreen||el.webkitRequestFullscreen;const plano=()=>el.classList.add('gx-cheia');if(!f)return plano();try{Promise.resolve(f.call(el,{navigationUI:'hide'})).then(()=>{try{screen.orientation?.lock?.('landscape')?.catch(()=>{})}catch{}}).catch(plano)}catch{plano()}}
window.balituTelaCheia=balituTelaCheia;
// O controle virtual é escolhido antes de iniciar o loader, para o emulador não mostrar um layout genérico
// durante a abertura e trocá-lo depois que o núcleo termina de carregar.
const ESQUEMAS_CONTROLE={snes:'snes',nes:'nes',n64:'n64',gb:'gb',gbc:'gb',gba:'gba',nds:'nds',psp:'psp',segaMD:'segaCD',segaCD:'segaCD',sega32x:'sega32x',segaSaturn:'segaSaturn',segaMS:'segaMS',segaGG:'segaGG',atari2600:'atari2600',atari7800:'atari7800',lynx:'lynx',jaguar:'jaguar',pce:'pce',ngp:'ngp',ws:'ws',vb:'vb',coleco:'coleco',pcfx:'pcfx','3do':'3do'};
function configurarControleVirtual(g){
 const core=g.core,perfil=window.BalituControles;
 perfil?.definirJogo(g);
 if(perfil)window.EJS_defaultControls=perfil.controlesPadrao(core);else delete window.EJS_defaultControls;
 delete window.EJS_VirtualGamepadSettings;
 window.EJS_controlScheme=ESQUEMAS_CONTROLE[core]||(/^(fbalpha|fbneo|arcade|mame)/i.test(core||'')?'arcade':core);
 if(perfil&&/^(psx|arcade|mame|fb[a-z0-9_]*)$/i.test(core||''))window.EJS_VirtualGamepadSettings=perfil.virtual(core);
}
document.addEventListener('click',e=>{if(e.target.closest?.('#telaCheia'))balituTelaCheia(document.getElementById('player'))});
document.addEventListener('keydown',e=>{if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!document.getElementById('player')?.hidden&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')&&!document.querySelector('.jj-tv'))balituTelaCheia(document.getElementById('player'))});
// Um novo carregamento isola o motor anterior e mantém os dados da conta e do aparelho.
const modoReserva=new URLSearchParams(location.search).get('reserva');
// O canvas do emulador ocupa uma imagem opaca. Na TV, evite a composição
// transparente em cada quadro, preservando os contextos dos demais elementos.
function prepararCanvasTV(){
  if(!perfilTVEmulacao||HTMLCanvasElement.prototype.__balituCanvasTV)return;
  const p=HTMLCanvasElement.prototype,original=p.getContext;
  p.getContext=function(tipo,opcoes){
    if(!this.classList.contains('ejs_canvas')||!['webgl','webgl2','experimental-webgl'].includes(tipo))
      return original.apply(this,arguments);
    const ajustes={...(opcoes||{}),alpha:false};
    if(modoLeveTV&&/^(nes|snes|gb|gbc|gba|segaMD|segaMS|segaGG)$/i.test(window.EJS_core||'')){
      ajustes.antialias=false;
      ajustes.powerPreference='high-performance';
    }
    const gl=original.call(this,tipo,ajustes);
    if(gl&&!this.__balituAvisoGL){
      this.__balituAvisoGL=true;
      this.addEventListener('webglcontextlost',e=>{
        e.preventDefault();
        if(gameStartedAt)avisoJogo('A imagem da TV perdeu a conexão gráfica. Abra Controle da TV para escolher gráficos compatíveis.',true);
      });
    }
    return gl;
  };
  p.__balituCanvasTV=true;
}
// Ajustes de áudio aplicados antes de o núcleo escrever a configuração do RetroArch.
function configurarAudioTV(K){
  if(!perfilTVEmulacao||!modoLeveTV||!K?.prototype?.getRetroArchCfg||K.prototype.__balituAudioTV)return;
  const original=K.prototype.getRetroArchCfg;
  K.prototype.getRetroArchCfg=function(){
    let cfg=original.apply(this,arguments);
    const definir=(nome,valor)=>{
      const linha=nome+' = '+valor, re=new RegExp('^'+nome+'\\s*=.*$','m');
      cfg=re.test(cfg)?cfg.replace(re,linha):cfg+'\n'+linha+'\n';
    };
    definir('audio_latency',128);
    definir('audio_resampler_quality',2);
    return cfg;
  };
  K.prototype.__balituAudioTV=true;
}
window.balituConfigurarAudioTV=configurarAudioTV;
function prepararAudioTV(){
  if(!perfilTVEmulacao||!modoLeveTV)return;
  const d=Object.getOwnPropertyDescriptor(window,'EJS_GameManager');
  if(window.EJS_GameManager){configurarAudioTV(window.EJS_GameManager);return}
  if(d&&!d.configurable)return;
  if(d?.set){
    Object.defineProperty(window,'EJS_GameManager',{...d,set(K){d.set.call(window,K);configurarAudioTV(K)}});
  }else if(!d){
    let valor;
    Object.defineProperty(window,'EJS_GameManager',{configurable:true,get(){return valor},set(K){valor=K;configurarAudioTV(K)}});
  }
}
function prepararMotor(g,reserva){
  window.EJS_pathtodata='https://cdn.emulatorjs.org/4.2.3/data/';
  window.EJS_forceLegacyCores=false;
  const navegadorLimitado=perfilTVEmulacao||celularEmulacao;
  // Avoid keeping large ROMs duplicated in EmulatorJS IndexedDB on phones and TVs.
  window.EJS_disableDatabases=navegadorLimitado||reserva;
  window.EJS_disableLocalStorage=!!reserva;
  if(perfilTVEmulacao){
    document.documentElement.classList.toggle('gx-tv-leve',modoLeveTV);
    prepararAudioTV();
    prepararCanvasTV();
    window.EJS_threads=false;
    window.EJS_DEBUG_XX=false;
    // Alguns navegadores de TV não disponibilizam WebGL 2.
    try{
      if(localStorage.getItem('balitu-tv-graficos')==='compatível')window.EJS_forceLegacyCores=true;
      const tela=document.createElement('canvas');tela.width=tela.height=1;
      const gl=window.EJS_forceLegacyCores?null:tela.getContext('webgl2');
      if(!gl)window.EJS_forceLegacyCores=true;
      else gl.getExtension('WEBGL_lose_context')?.loseContext();
    }catch{window.EJS_forceLegacyCores=true}
  }
  if((navigator.maxTouchPoints>0&&/^(nes|snes)$/.test(g.core))||reserva){
    window.EJS_forceLegacyCores=true;
    window.EJS_threads=false;
  }
  if(!reserva)return;
  // O pacote npm fornece os scripts separados e os núcleos em pacotes próprios.
  const base='https://cdn.jsdelivr.net/npm/@emulatorjs/';
  window.EJS_pathtodata=base+'emulatorjs@4.2.3/data/';
  window.EJS_DEBUG_XX=!perfilTVEmulacao;
  const nomes={nes:'fceumm',snes:'snes9x',gb:'gambatte',gbc:'gambatte',gba:'mgba',atari2600:'stella2014',segaMD:'genesis_plus_gx',segaGG:'genesis_plus_gx',n64:'mupen64plus_next',psx:'pcsx_rearmed'};
  const motor=nomes[g.core]||g.core;
  if(!/^[a-z0-9_]+$/i.test(motor))return;
  const pasta=base+'core-'+motor+'@4.2.3/';
  window.EJS_paths={[motor+'.json']:pasta+'reports/'+motor+'.json'};
  for(const sufixo of ['-legacy-wasm.data','-wasm.data'])window.EJS_paths[motor+sufixo]=pasta+motor+sufixo;
}
// A tela acompanha a preparação, os dados do jogo e a restauração do ponto salvo.
function acompanharInicio(g,reserva){
  const player=$('#player'), tela=document.createElement('div');
  player.querySelector('.gx-loading-game')?.remove();
  tela.className='gx-loading-game';
  tela.innerHTML='<div class="gx-load-content"><div class="gx-load-art" aria-hidden="true"><span class="gx-load-star s1">✦</span><span class="gx-load-star s2">✧</span><span class="gx-load-star s3">✦</span><svg viewBox="0 0 140 86" class="gx-load-pad"><path d="M38 15c-12 0-19 9-23 23L7 64c-4 15 10 22 22 13l19-15h44l19 15c12 9 26 2 22-13l-8-26c-4-14-11-23-23-23-10 0-17 5-24 8H62c-7-3-14-8-24-8z" fill="#142640" stroke="#57e4ff" stroke-width="3"/><path d="M32 31h10v10h10v10H42v10H32V51H22V41h10z" fill="#a9f3ff"/><circle cx="104" cy="36" r="5" fill="#ff79b9"/><circle cx="114" cy="47" r="5" fill="#ffb86b"/><circle cx="94" cy="47" r="5" fill="#8c8bff"/><circle cx="104" cy="58" r="5" fill="#62e9a5"/><path d="M63 47h14" stroke="#86a6cb" stroke-width="3" stroke-linecap="round"/></svg></div><div class="gx-load-brand">BALITU <b>GAMES</b></div><strong class="gx-load-title"></strong><div class="gx-load-status" role="status" aria-live="polite"></div><div class="gx-load-track" role="progressbar" aria-label="Carregamento do jogo" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="gx-load-percent"></div><button type="button" class="gx-load-retry" hidden></button></div>';
  tela.querySelector('.gx-load-title').textContent=g.name;
  const status=tela.querySelector('.gx-load-status'), track=tela.querySelector('.gx-load-track'),
    pct=tela.querySelector('.gx-load-percent'), retry=tela.querySelector('.gx-load-retry');
  retry.textContent=reserva?'Tentar novamente':'Tentar outro carregamento';
  retry.onclick=()=>location.replace(location.pathname+'?jogar='+encodeURIComponent(g.id)+(reserva?'':'&reserva='+encodeURIComponent(g.id)));
  player.append(tela);
  const inicio=Date.now(); let etapa='Verificando seu jogo salvo…', falha='',ultimoTexto='',ultimoPct=-1,marcaAvanco='',ultimoAvanco=inicio;
  function progresso(n){
    if(n===null){track.classList.add('indefinido');track.removeAttribute('aria-valuenow');pct.textContent='';ultimoPct=-1;return}
    n=Math.max(0,Math.min(100,n));track.classList.remove('indefinido');
    if(n!==ultimoPct){track.firstElementChild.style.width=n+'%';track.setAttribute('aria-valuenow',String(n));pct.textContent=n+'%';ultimoPct=n}
  }
  function atualizar(){
    if(currentGame!==g||gameStartedAt){fechar();return}
    const texto=document.querySelector('#game .ejs_loading_text')?.textContent?.trim()||'';
    const sinal=texto||etapa, agora=Date.now();
    if(sinal!==marcaAvanco){marcaAvanco=sinal;ultimoAvanco=agora}
    let mensagem=etapa, n=null;
    if(texto){
      const pc=/(\d{1,3})%/.exec(texto), mb=/([\d.]+)\s*MB/i.exec(texto);
      if(/descompact|decompress|extract/i.test(texto))mensagem='Descompactando o jogo…';
      else if(/download|baixando|carregando dados|game data/i.test(texto))mensagem='Baixando o jogo…';
      else mensagem='Preparando o emulador…';
      if(pc)n=Number(pc[1]);else if(mb)mensagem+=' '+Number(mb[1]).toFixed(0)+' MB';
    }
    const travado=!falha&&agora-ultimoAvanco>=90000;
    if(falha)mensagem=falha;
    else if(travado)mensagem='O carregamento parou de avançar. Confira a conexão e tente novamente.';
    if(mensagem!==ultimoTexto){status.textContent=mensagem;ultimoTexto=mensagem}
    if(falha){track.classList.remove('indefinido');track.removeAttribute('aria-valuenow');pct.textContent=''}
    else if(n!==null){if(n<ultimoPct)ultimoPct=-1;progresso(n)}
    else if(ultimoPct!==-1||!track.classList.contains('indefinido'))progresso(null);
    retry.hidden=!falha&&!travado;
  }
  const timer=setInterval(atualizar,perfilTVEmulacao?750:250);
  function fechar(){clearInterval(timer);tela.remove()}
  function erro(msg){falha=msg;atualizar();avisarProblemaJogo('erro',msg)}
  erro.etapa=msg=>{etapa=msg;atualizar()};
  erro.pausar=sim=>{tela.hidden=sim};
  erro.fechar=fechar;
  atualizar();return erro;
}
async function play(full,reserva=selected?.id===modoReserva,transferencia=null){if(!selected)return;const g=selected;window.gxBoot?.fechar();currentGame=g;gameStartedAt=0;const falhou=acompanharInicio(g,reserva);let recenteOk=true;
 $('#player').hidden=false;
 if(full)balituTelaCheia($('#player'));
 registrarRecente(g).catch(()=>{recenteOk=false});
 // Na TV, consulte o ponto salvo enquanto a migração termina.
 const vale=()=>currentGame===g&&!$('#player').hidden,info=async extra=>{
   const r=await fetch(urlSalvo(g,1,extra),{cache:'no-store',signal:AbortSignal.timeout(perfilTVEmulacao?7000:12000)});
   if(!r.ok)throw Error(r.status);return r.json()
 };
 let migracaoTerminou=false,consultaInicial=null,migracaoOk=true,saved={},stateData=null,consultaSalvoOk=true;
 if(perfilTVEmulacao&&!transferencia){
   legacySyncReady.then(()=>{migracaoTerminou=true});
   consultaInicial=info('').then(d=>({d,completa:migracaoTerminou})).catch(()=>null);
 }
  // Uma migração lenta não pode impedir o início da partida. Se passar de 4 s,
  // o jogo abre com o salvamento pausado; ele é liberado quando a checagem da conta terminar.
  if(!transferencia)migracaoOk=await Promise.race([legacySyncReady.then(()=>true),new Promise(r=>setTimeout(()=>r(false),4000))]);
 $('#pTitle').textContent=g.name;const playerFav=$('#playerFav'),isFavorite=favs().includes(g.id);playerFav.textContent=isFavorite?'★':'☆';playerFav.classList.toggle('is-favorite',isFavorite);playerFav.setAttribute('aria-label',isFavorite?'Remover dos favoritos':'Adicionar aos favoritos');playerFav.title=isFavorite?'Remover dos favoritos':'Favoritar jogo';$('#player').style.removeProperty('position');$('#player').hidden=false;$('#game').replaceChildren();saveBlocked=!migracaoOk;$('#game').textContent='Abrindo o seu jogo salvo…';
 if(transferencia){saved={exists:true,updatedAt:Date.now()};stateData=transferencia.estado;saveBlocked=true}
 else {
 // 2026-12-11: o jogo salvo é baixado aqui antes de o jogo começar. Se não der (internet, login vencido), o jogo abre do início mas NÃO salva por cima do seu progresso.
 // O jogo salvo é procurado antes de o jogo começar. Se não der (internet, login vencido), o jogo abre do início mas NÃO salva por cima do seu progresso.
 if(consultaInicial){
   const inicial=await consultaInicial;
   // Se a consulta terminou antes da migração, confira de novo para incluir
   // qualquer ponto antigo que tenha acabado de chegar à conta.
   if(inicial&&(inicial.completa||(!migracaoOk&&inicial.d.exists)))saved=inicial.d;
   else saved=null;
 }
 if(!consultaInicial||!saved){
   for(let i=0;i<(perfilTVEmulacao?2:3);i++){
     if(!vale())return;
     try{saved=await info('');break}catch{saved=null;if(i===0||!perfilTVEmulacao)await new Promise(r=>setTimeout(r,perfilTVEmulacao?600:1200))}
   }
 }
 if(!vale())return;
 if(!saved){saved={};consultaSalvoOk=false;saveBlocked=true}
 if(saved.exists){
  falhou.pausar(true);
  const antes=await info('&antes=1').catch(()=>({})),resp=await perguntarContinuar(g,saved,antes.exists&&antes.updatedAt!==saved.updatedAt?antes.updatedAt:0);
  if(resp==='sair'){falhou.fechar();currentGame=null;location.reload();return}
  falhou.pausar(false);falhou.etapa('Abrindo seu jogo salvo…');
  $('#game').textContent='Abrindo o seu jogo salvo…';
   stateData=await baixarSalvo(g,'&v='+saved.updatedAt);
  if(!stateData)saveBlocked=true;
  else if(resp!=='continuar'){
   // Começar do início (ou voltar ao anterior) não apaga o progresso: ele fica guardado como "jogo anterior".
   const outro=resp==='antes'?await baixarSalvo(g,'&antes=1&v='+antes.updatedAt):null;
   let guardou=false;if(resp!=='antes'||outro)try{const r=await fetch(urlSalvo(g,0,'&antes=1'),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:stateData});guardou=r.ok}catch{}
   if(resp==='antes'&&!outro)avisoJogo('Não consegui abrir o jogo anterior. Continuando do último ponto salvo.');
   else{stateData=outro;saved={...saved,updatedAt:antes.updatedAt};if(!guardou)saveBlocked=true}
  }
 }
 }
 falhou.etapa('Carregando o emulador…');
 if(!await permitirRomGrandeNoCelular(g,falhou)){
   falhou.fechar();currentGame=null;$('#player').hidden=true;$('#game').replaceChildren();return;
 }
 vigiarJogo(g);
 avisouConta='';$('#game').replaceChildren();window.EJS_player='#game';window.EJS_core=g.core;configurarControleVirtual(g);window.EJS_gameUrl='/api/games/file?id='+encodeURIComponent(g.id)+arcadeNome(g)+(g.core==='psx'?'&n=/jogo.chd':'');window.EJS_gameName=g.name;window.EJS_gameID='balitu-'+g.id;delete window.EJS_loadStateURL;   /* vazio ('') quebrava o Atari ao abrir (2026-12-14) */window.EJS_Buttons={...(window.EJS_Buttons||{}),quickSave:false,quickLoad:false,exitEmulation:false};window.EJS_onSaveState=salvarNoBotao;window.EJS_onLoadState=carregarNoBotao;prepararMotor(g,reserva);window.EJS_startOnLoaded=true;window.EJS_language='pt-BR';gameStartedAt=0;lastCloudSave=Date.now();window.EJS_onGameStart=async()=>{
  if(stateData){falhou.etapa('Restaurando seu progresso…');try{if(!await colocarPonto(stateData,vale)){
    saveBlocked=true;
    if(vale())falhou('O jogo não respondeu. Seu progresso foi preservado.');
    transferencia?.falhou(Error('A TV não conseguiu restaurar a partida.'));
    return;
  }if(transferencia)saveBlocked=false;else avisoJogo('▶ Continuando de onde você parou (salvo '+quando(saved.updatedAt)+').')}catch{saveBlocked=true;if(transferencia){transferencia.falhou(Error('Não foi possível restaurar a partida na TV.'));falhou('Não foi possível restaurar a partida.');return}}}
   if(saveBlocked)avisoJogo(migracaoOk?'⚠ Não consegui abrir o seu jogo salvo agora (internet ou login). O jogo não vai salvar por cima do seu progresso.':'A sincronização dos jogos salvos ainda está em andamento. O salvamento automático está pausado nesta sessão para proteger seu progresso.',true);
   if(!recenteOk){avisoJogo('⚠ A lista “Continue” não sincronizou agora. Vou tentar novamente.');registrarRecente(g).catch(()=>{})}
  if(!migracaoOk&&consultaSalvoOk&&(!saved.exists||stateData)){
    legacySyncReady.then(async()=>{
      try{
        const atual=await info('');
        if(currentGame===g&&Boolean(atual.exists)===Boolean(saved.exists)&&
          (!saved.exists||Number(atual.updatedAt)===Number(saved.updatedAt)))saveBlocked=false;
      }catch{}
    });
  }
  gameStartedAt=Date.now();falhou.fechar();mbGm();if(perfilTVEmulacao){const alvo=$('#game');alvo.tabIndex=-1;alvo.focus({preventScroll:true});window.dispatchEvent(new Event('balitu-tv-jogando'))} window.dispatchEvent(new Event('balitu-partida'));lastCloudSave=Date.now()-(perfilTVEmulacao?60000:45000); // o primeiro salvamento na conta sai logo, uns 20 s depois
  // 2026-12-13 (Mario voltou para a tela inicial): os botões "Reiniciar" e "Sair" do próprio emulador reiniciam o jogo
  // e o salvamento automático gravava a tela inicial por cima do progresso. Agora: "Sair" do emulador sumiu (use
  // "Sair do jogo"); "Reiniciar" guarda antes o ponto atual como "jogo anterior" (volta pela pergunta ao abrir).
  try{const emu=window.EJS_emulator,gm=emu.gameManager,r0=gm.restart.bind(gm);
   gm.restart=function(){try{if(gameStartedAt&&!saveBlocked&&currentGame){const st=estadoDoJogo();if(st){fetch(urlSalvo(currentGame,0,'&antes=1'),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:st.slice()}).catch(()=>{});avisoJogo('↺ Jogo reiniciado. O ponto de antes ficou guardado: ao abrir o jogo de novo, escolha "Voltar ao jogo anterior".')}}}catch{}return r0()};
   emu.on?.('exit',()=>{mbLimparControle();clearInterval(saveTimer);gameStartedAt=0});}catch{}
    clearInterval(saveTimer);saveTimer=setInterval(()=>saveGame(false),perfilTVEmulacao?60000:20000);fotosRetro=[];proximaFotoTV=0;clearInterval(fotosT);fotosT=setInterval(tirarFotoRetro,intervaloFotoRetro);vigiarRetroNoPad();setTimeout(mbDesenhar,1500);
    transferencia?.pronto();
 };const s=document.createElement('script');
 s.src=window.EJS_pathtodata+'loader.js';
 s.onerror=()=>{falhou('Não foi possível carregar o emulador.');transferencia?.falhou(Error('Não foi possível carregar o emulador na TV.'))};
 document.body.append(s)}
$('#play').onclick=()=>play(false);$('#playFull').onclick=()=>play(true);
$('#exitGame').onclick=async()=>{const b=$('#exitGame');b.disabled=true;b.title='Salvando o jogo…';for(let i=0;i<40&&saving;i++)await new Promise(r=>setTimeout(r,250));await saveGame(true);clearInterval(saveTimer);gameStartedAt=0;try{if(document.fullscreenElement)document.exitFullscreen()}catch{}location.reload()};document.addEventListener('visibilitychange',()=>{if(document.hidden)salvarAoSair();else voltouParaPagina()});addEventListener('pagehide',salvarAoSair);addEventListener('blur',()=>{if(document.hidden)salvarAoSair()});
document.addEventListener('keydown',e=>{if(!$('#player').hidden||e.target.matches('input'))return;if(e.key==='Enter'&&selected){play(false);return}const tiles=[...document.querySelectorAll('.gx-tile')];if(!tiles.length||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();let i=Math.max(0,tiles.findIndex(t=>t.dataset.id===selected?.id));const cols=Math.max(1,Math.round($('#grid').clientWidth/(tiles[0].offsetWidth+14)));i+= {ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.key];i=Math.min(tiles.length-1,Math.max(0,i));select(tiles[i].dataset.id);tiles[i].scrollIntoView({block:'nearest'})});
let collageObserver=null,collageActive=0,collageQueue=[];
function scheduleCollages(){
 collageObserver?.disconnect();collageQueue=[];
 const enqueue=box=>{if(box.dataset.queued)return;box.dataset.queued='1';collageQueue.push(box);void drainCollages();};
 const ready=()=>{const boxes=[...document.querySelectorAll('[data-collage]')];if('IntersectionObserver'in window){collageObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){collageObserver.unobserve(entry.target);enqueue(entry.target);}},{root:$('#home'),rootMargin:'100px'});boxes.forEach(box=>collageObserver.observe(box));}else boxes.slice(0,2).forEach(enqueue);};
 if('requestIdleCallback'in window)requestIdleCallback(ready,{timeout:1200});else setTimeout(ready,80);
}
async function drainCollages(){
 if(collageActive>=2)return;const box=collageQueue.shift();if(!box)return;collageActive++;
 try{if(!box.isConnected)return;const response=await fetch('/api/games/collage?'+new URLSearchParams({console:box.dataset.collage}),{signal:AbortSignal.timeout(10000)});if(!response.ok)return;const d=await response.json();if(!box.isConnected)return;[...box.children].forEach((cell,i)=>{const g=d.games?.[i];if(!g){cell.remove();return;}const img=new Image();img.loading='lazy';img.decoding='async';img.fetchPriority='low';img.alt='';img.onerror=()=>cell.remove();img.src=(g.cover?'/api/games/cover?id='+encodeURIComponent(g.cover):'/api/games/boxart?id='+encodeURIComponent(g.id))+'&small=1&cached=1';cell.replaceChildren(img);});}catch{}finally{collageActive--;void drainCollages();}
}
loadConsoles();showHome();{const j=new URLSearchParams(location.search).get('jogar');if(j){history.replaceState(null,'',location.pathname);libraryReady.then(()=>{const hit=gameLibrary.recent.find(x=>x&&x.g&&x.g.id===j);if(hit){games.set(hit.g.id,hit.g);selected=hit.g;play(false)}})}const b=new URLSearchParams(location.search).get('busca');if(b){$('#search').value=b;runSearch()}}

// ---------- "Meus jogos" (2026-12-11): um botão no topo abre a aba com Continue de onde parou, Favoritos e Multiplayer ----------
// Nos cartões, arrastar para o lado tira o cartão (igual à página inicial): no "Continue" ele some até você jogar de novo;
// nos Favoritos ele sai dos favoritos (com "Desfazer").
const limpoNome=n=>{const a=String(n||'').replace(/\s*[\[(][^\])]*[\])]/g,'').trim(),b=a.replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/,'').trim();return b||a||n};
function quandoJogou(at){const mins=Math.round((Date.now()-(Number(at)||0))/60000);return mins<60?'agora há pouco':mins<1440?'há '+Math.round(mins/60)+' h':mins<2880?'ontem':'há '+Math.round(mins/1440)+' dias'}
function capaDe(g){return (g.cover?'/api/games/cover?id='+encodeURIComponent(g.cover):'/api/games/boxart?id='+encodeURIComponent(g.id))+'&small=1&cached=1'}
function cartaoMeu(g,tipo,sub){return `<div class="mj-card" data-tipo="${tipo}" data-id="${esc(g.id)}"><span class="mj-thumb"><img src="${esc(capaDe(g))}" alt="" loading="lazy" onerror="this.remove()"><b>${icons[g.console]||'🎮'}</b></span><span class="mj-tx"><b>${esc(limpoNome(g.name))}</b><small>${esc(sub)}</small></span><button type="button" class="mj-play" data-jogar="1">▶ Jogar</button></div>`}
let abaMeus='meus',multiLista=null,multiCarregando=null;
function abrirMeus(aba){let m=$('#meus');if(!m){m=document.createElement('section');m.id='meus';m.className='mj';m.setAttribute('aria-label','Meus jogos');
  m.innerHTML='<div class="mj-top"><div class="mj-abas" role="tablist"><button type="button" data-aba="meus">⭐ Meus jogos</button></div><button type="button" class="mj-fechar" aria-label="Fechar">✕</button></div><div class="mj-corpo" id="meusCorpo"></div><div class="mj-toast" id="meusToast" hidden></div>';
  document.body.append(m);ligarMeus(m)}
 if(m.hidden!==false||!history.state?.mj)try{history.pushState({mj:1},'')}catch{}m.hidden=false;document.body.classList.add('mj-aberto');desenharMeus(aba||abaMeus)}
function fecharMeus(doVoltar){const m=$('#meus');if(!m||m.hidden)return;m.hidden=true;document.body.classList.remove('mj-aberto');if(!doVoltar&&history.state?.mj)try{history.back()}catch{}}
function desenharMeus(aba){abaMeus=aba;const m=$('#meus');if(!m)return;m.querySelectorAll('[data-aba]').forEach(b=>b.classList.toggle('on',b.dataset.aba===aba));const corpo=$('#meusCorpo');
 if(aba==='multi'){corpo.innerHTML='<p class="mj-sub">Jogos para jogar em 2 (Super Nintendo, Nintendo e Arcade). Abra o jogo e toque em <b>👥 Jogar a 2</b> para chamar alguém.</p><div class="gx-grid mj-multi" id="multiGrid"><p class="mj-vazio">Procurando os jogos de 2…</p></div>';carregarMulti().then(l=>{if(abaMeus!=='multi'||!$('#multiGrid'))return;$('#multiGrid').innerHTML=l.length?l.map(g=>`<button class="gx-tile" data-multi="${esc(g.id)}" title="${esc(g.name)}"><div class="gx-art">${artHtml(g)}</div><b class="gx-name">${esc(limpoNome(g.name))}</b><small class="gx-sub">${esc(shortNames[g.console]||g.console)}</small></button>`).join(''):'<p class="mj-vazio">Não achei jogos de 2 agora. Tente de novo mais tarde.</p>'});return}
  const token=++meusToken;corpo.innerHTML='<p class="mj-vazio">Carregando a lista da sua conta…</p>';carregarBiblioteca(true).then(()=>{if(token===meusToken&&abaMeus==='meus'&&!m.hidden)renderizarMeus()}).catch(()=>{if(token===meusToken&&abaMeus==='meus'&&!m.hidden)corpo.innerHTML='<p class="mj-vazio">'+esc(libraryError||'Não consegui carregar seus jogos da nuvem.')+'</p><button type="button" data-retry-library="1">Tentar novamente</button>'})}
function renderizarMeus(){const corpo=$('#meusCorpo');if(!corpo)return;const rec=gameLibrary.recent.filter(r=>r&&r.g&&r.g.id&&gameLibrary.dismissed?.[r.g.id]!==r.at),fd=favDados(),ids=favs(),fv=ids.map(id=>fd[id]).filter(g=>g?.name);
  let h='<h3>Continue de onde parou</h3>';h+=rec.length?'<div class="mj-lista">'+rec.map(r=>cartaoMeu(r.g,'cont',(shortNames[r.g.console]||r.g.console)+' · jogou '+quandoJogou(r.at))).join('')+'</div>':'<p class="mj-vazio">Nada para continuar. Os jogos que você abrir aparecem aqui.</p>';
  h+='<h3>Favoritos</h3>';h+=fv.length?'<div class="mj-lista">'+fv.map(g=>cartaoMeu(g,'fav',shortNames[g.console]||g.console)).join('')+'</div>':'';
  const faltam=ids.filter(id=>!fd[id]?.name);if(faltam.length)h+='<p class="mj-vazio" id="favFaltam">Buscando '+faltam.length+' favorito(s)…</p>';else if(!fv.length)h+='<p class="mj-vazio">Nenhum favorito ainda. Abra um jogo e toque em ☆ Favoritar.</p>';
  h+='<p class="mj-dica">Dica: arraste um cartão para o lado para tirar ele daqui.</p>';corpo.innerHTML=h;if(faltam.length)acharFavoritos(faltam)}
// Resolve IDs migrados sem dados do cartão e grava o resultado na conta.
let achandoFav=false;async function acharFavoritos(ids){if(achandoFav)return;achandoFav=true;for(const id of ids){try{const cam=decodeURIComponent(escape(atob(id.replace(/-/g,'+').replace(/_/g,'/'))));const arq=cam.split(/[\\/]/).pop().replace(/\.[^.]+$/,'');const r=await fetch('/api/games?'+new URLSearchParams({q:limpoNome(arq)})).then(x=>x.json());const g=(r.games||[]).find(x=>x.id===id);await setFav(id,true,g||{id,name:arq,console:'',core:'',cover:'',perdido:true})}catch{}}achandoFav=false;if(abaMeus==='meus'&&$('#meus')&&!$('#meus').hidden)renderizarMeus()}
// Jogos de 2: Super Nintendo e Nintendo pela lista de jogos conhecidos de 2 jogadores; Arcade (Capcom) são todos de 2.
const MULTI={snes:/^(goof troop|contra iii|super probotector|battletoads|double dragon|super double dragon|final fight (2|3)|(super )?street fighter|street fighter alpha|x-men vs\.? street|mortal kombat|ultimate mortal kombat|killer instinct|teenage mutant ninja turtles|nba jam|nba hang time|nba live|nba give|super bomberman|super mario kart|super mario world$|super mario all-stars|kirby super star|kirby's avalanche|kirby's dream course|super puyo|tetris attack|tetris & dr|panel de pon|pocky & rocky|legend of the mystical ninja|sunset riders|knights of the round|king of dragons|captain commando|zombies ate my neighbors|wild guns|super smash t\.?v|joe & mac|combatribes|rushing beat|brawl brothers|secret of mana|seiken densetsu 3|lost vikings|uniracers|rock n'? roll racing|micro machines|top gear|donkey kong country|mega man soccer|fatal fury|art of fighting|world heroes|samurai shodown|clay fighter|primal rage|tekken|dragon ball z - (super buto|hyper|legend|a lenda)|mighty morphin power rangers|power rangers$|king of fighters|saturday night slam|wwf|nhl|fifa|international superstar soccer|super soccer|madden|super tennis|smash tennis|bust-a-move|puzzle bobble|pac-attack|dr\. mario|yoshi's cookie|wario's woods|pop'n twinbee|twinbee|darius twin|aero fighters|gunforce|metal warriors|captain america and the avengers|justice league task force|tiny toon adventures - (wacky|wild)|looney tunes b-ball|sanrio world smash|street racer|super off road|rival turf|peace keepers|sonic blast man ii|t2 - the arcade|lethal enforcers|total carnage|revolution x|chaos engine|nightmare busters|ghoul patrol|biker mice|power instinct|fighter's history|weaponlord|brutal|ranma|gundam wing|shin kidou senki gundam w|jojo|street combat|tuff e nuff|ballz|shaq-fu|bomberman|kunio|super dunk|hyper v-ball|battle cars|bubble bobble|the great battle|great battle|run saber|pieces|magical drop|ninjas kick back|tecmo super (bowl|nba)|nba showdown|virtual soccer|goal!|super goal|head-on soccer|world cup|striker|dino dini|sensible soccer|super ice hockey|hit the ice|sports illustrated|bill laimbeer|barkley|rap jam|street sports|nickelodeon guts|american gladiators|family feud|jeopardy|wheel of fortune|monopoly|clue)/i,
 nes:/^(contra|super c|probotector|double dragon (ii|iii|2|3)|battletoads|teenage mutant ninja turtles (ii|iii|2|3|- tournament)|river city ransom|street gangs|super mario bros\.?( 3|$| -)|mario bros|ice climber|balloon fight|bomberman ii|tecmo (super )?bowl|tecmo nba|chip '?n dale|ikari warriors|guerrilla war|jackal|life force|salamander|twinbee|bubble bobble|rush'?n attack|nintendo world cup|dr\. mario|rc pro-am ii|micro machines|smash t\.?v|double dribble|ice hockey|blades of steel|pro wrestling|tag team|snow bros|super dodge ball|nekketsu|kunio|crash 'n|track & field|tetris 2|spy vs|wrecking crew|clu clu|tennis|golf|baseball|soccer|volleyball|urban champion|joust|mario open|world champ|street fighter|mortal kombat|tiny toon adventures 2|p\.o\.w|operation wolf|gauntlet|trojan|heavy barrel|mighty bomb jack|parodius|gradius|1943|1942|galaga|galaxian|mappy|dig dug|pac-man|ms\. pac-man|pac-mania|archon|cobra triangle|nightmare on elm|monster in my pocket|rampart|arch rivals|tecmo world wrestling|wwf|kings of the beach|rbi|bases loaded|nes open|super spike|ninja kun|adventures of bayou|downtown|elevator action)/i};
function carregarMulti(){if(multiLista)return Promise.resolve(multiLista);if(multiCarregando)return multiCarregando;
 try{const c=JSON.parse(localStorage.getItem('balitu-jogos-multi-v1')||'null');if(c&&Date.now()-c.at<86400000&&Array.isArray(c.l)){multiLista=c.l;return Promise.resolve(multiLista)}}catch{}
 multiCarregando=(async()=>{const pegar=async(con,off)=>{try{return await fetch('/api/games?'+new URLSearchParams({offset:String(off),console:con})).then(r=>r.json())}catch{return {games:[],total:0}}};const todos=[];
  for(const con of ['Super Nintendo','Nintendo (NES)','Arcade CPS1','Arcade CPS2','Arcade CPS3']){const p1=await pegar(con,0);let l=p1.games||[];const extra=[];for(let o=120;o<(p1.total||0);o+=120)extra.push(pegar(con,o));(await Promise.all(extra)).forEach(r=>{l=l.concat(r.games||[])});todos.push(...l)}
  // Um por nome (prefere a versão brasileira, depois a americana).
  const nota=g=>/\b(BR|Brazil|Brasil|PT)\b/i.test(g.name)?0:/\b(USA|U)\b/.test(g.name)?1:2,por=new Map();
  for(const g of todos){const ok=/^fbalpha|^arcade/.test(g.core)||(MULTI[g.core]&&MULTI[g.core].test(limpoNome(g.name)));if(!ok)continue;const k=(g.core==='snes'?'s':g.core==='nes'?'n':'a')+limpoNome(g.name).toLowerCase().replace(/[^a-z0-9]/g,'');const j=por.get(k);if(!j||nota(g)<nota(j))por.set(k,g)}
  const l=[...por.values()].sort((a,b)=>limpoNome(a.name).localeCompare(limpoNome(b.name),'pt-BR')).map(g=>({id:g.id,name:g.name,console:g.console,core:g.core,cover:g.cover||'',format:g.format||''}));
  if(l.length){multiLista=l;try{localStorage.setItem('balitu-jogos-multi-v1',JSON.stringify({at:Date.now(),l}))}catch{}}multiCarregando=null;return l})();return multiCarregando}
function jogarDaqui(g){games.set(g.id,g);selected=g;fecharMeus();play(false)}
function verMulti(id,grupo){const lista=grupo?(multiLista||[]).filter(x=>grupoMulti(x)===grupo):(multiLista||[]);const g=id?lista.find(x=>x.id===id):lista[0];if(!g)return;fecharMeus();consoleName='';$('#search').value='';$('#home').hidden=true;$('#lib').hidden=false;chipOn(x=>false);$('#libTitle').textContent='👥 Multiplayer · '+(grupo?MULTI_GRUPOS[grupo]:'jogos de 2');$('#libCount').textContent=lista.length+' jogos para jogar online em 2';$('#more').hidden=true;games.clear();const fav=new Set(favs());$('#grid').innerHTML=lista.map(x=>{games.set(x.id,x);return `<button class="gx-tile" data-id="${esc(x.id)}" title="${esc(x.name)}"><div class="gx-art">${artHtml(x)}${fav.has(x.id)?'<span class="gx-star">★</span>':''}</div><b class="gx-name">${esc(limpoNome(x.name))}</b><small class="gx-sub">${esc(shortNames[x.console]||x.console)}</small></button>`}).join('');if(id){select(id,true);document.querySelector(`.gx-tile[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({block:'center'})}else{$('#detail').classList.remove('open');window.scrollTo(0,0)}}
function avisoMeus(txt,desfazer){const t=$('#meusToast');if(!t)return;t.innerHTML=esc(txt)+(desfazer?' <button type="button">Desfazer</button>':'');t.hidden=false;clearTimeout(t._t);t._t=setTimeout(()=>{t.hidden=true},5000);const b=t.querySelector('button');if(b)b.onclick=()=>{t.hidden=true;desfazer()}}
async function tirarCartao(c){const id=c.dataset.id;try{if(c.dataset.tipo==='cont'){gameLibrary=await apiBiblioteca({action:'dismiss',id});avisoMeus('Tirado do Continue.',async()=>{gameLibrary=await apiBiblioteca({action:'restore',id});renderizarMeus()})}
 else{const g=favDados()[id];await setFav(id,false);avisoMeus('Tirado dos favoritos.',async()=>{await setFav(id,true,g);renderizarMeus()})}renderizarMeus()}catch{avisoMeus('Não consegui atualizar a lista na nuvem. Tente novamente.')}}
function ligarMeus(m){
  m.addEventListener('click',e=>{if(e.target.closest('.mj-fechar')){fecharMeus();return}if(e.target.closest('[data-retry-library]')){desenharMeus('meus');return}const a=e.target.closest('[data-aba]');if(a){desenharMeus(a.dataset.aba);return}const t=e.target.closest('[data-multi]');if(t){verMulti(t.dataset.multi);return}
   const c=e.target.closest('.mj-card');if(!c||c.dataset.arrastado)return;const id=c.dataset.id;let g=null;if(c.dataset.tipo==='fav')g=favDados()[id];else{const r=gameLibrary.recent.find(x=>x&&x.g&&x.g.id===id);g=r&&r.g}if(g&&!g.perdido)jogarDaqui(g);else if(g)avisoMeus('Esse jogo não está mais no HD.')});
 // Arrastar para o lado (mesmo jeito da página inicial): passou de 90 px, o cartão sai.
 let st=null;m.addEventListener('dragstart',e=>e.preventDefault());
 m.addEventListener('pointerdown',e=>{const c=e.target.closest('.mj-card');if(!c||(e.pointerType==='mouse'&&e.button!==0))return;st={c,x:e.clientX,y:e.clientY,dx:0,on:false,id:e.pointerId}});
 m.addEventListener('pointermove',e=>{if(!st||e.pointerId!==st.id)return;const dx=e.clientX-st.x,dy=e.clientY-st.y;if(!st.on){if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.5)return;st.on=true;try{st.c.setPointerCapture(e.pointerId)}catch{}st.c.style.transition='none'}st.dx=dx;st.c.style.transform='translateX('+dx+'px)';st.c.style.opacity=String(Math.max(.25,1-Math.abs(dx)/260))});
 const fim=e=>{if(!st||e.pointerId!==st.id)return;const s=st,c=s.c;st=null;if(!s.on)return;c.dataset.arrastado='1';setTimeout(()=>{delete c.dataset.arrastado},400);c.style.transition='transform .18s ease,opacity .18s ease';
  if(e.type==='pointerup'&&Math.abs(s.dx)>90){c.style.transform='translateX('+(s.dx>0?110:-110)+'%)';c.style.opacity='0';setTimeout(()=>tirarCartao(c),190)}else{c.style.transform='';c.style.opacity=''}};
 m.addEventListener('pointerup',fim);m.addEventListener('pointercancel',fim);
 m.addEventListener('click',e=>{const c=e.target.closest('.mj-card');if(c&&c.dataset.arrastado){e.preventDefault();e.stopImmediatePropagation()}},true);
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden)fecharMeus()})}
// Botão Voltar do celular fecha a aba.
addEventListener('popstate',()=>{if($('#meus')&&!$('#meus').hidden)fecharMeus(true)});
if(new URLSearchParams(location.search).get('aba')==='multi')setTimeout(()=>escolherMulti(),300);

// ---------- Botão "Multiplayer" na página dos videogames (2026-12-13) ----------
// Mostra só jogos que dá para jogar online em 2 (👥 Jogar a 2): Super Nintendo, Nintendo e Arcade.
// Game Boy, GBA e Game Gear ficam de fora (um jogador por aparelho). Primeiro pergunta de qual videogame.
const MULTI_GRUPOS={snes:'Super Nintendo',nes:'Nintendo (NES)',arcade:'Arcade (Capcom)'};
const grupoMulti=g=>g.core==='snes'?'snes':g.core==='nes'?'nes':'arcade';
function botaoMulti(){if($('#multiBtn'))return;const b=document.createElement('button');b.type='button';b.id='multiBtn';b.className='gx-mini-game gx-multi-btn';b.setAttribute('aria-label','Multiplayer: jogos para jogar online em 2');
 b.innerHTML='<span class="gx-mini-game-icon" aria-hidden="true">👥</span><span><strong>Multiplayer</strong><small>Jogos para jogar online em 2 · escolha o videogame</small></span><span class="gx-mini-game-arrow" aria-hidden="true">›</span>';
 b.onclick=()=>escolherMulti();$('#homeGrid').before(b);
 if(!$('#multiEstilo')){const s=document.createElement('style');s.id='multiEstilo';s.textContent='.gx-multi-btn{width:100%;border:1px solid #3de8ff77;background:linear-gradient(90deg,#10204a,#0b1230);font:inherit;color:inherit;text-align:left;cursor:pointer;-webkit-appearance:none;appearance:none}.mp-fundo{position:fixed;inset:0;z-index:60;background:rgba(3,6,18,.78);display:grid;place-items:center;padding:16px}.mp-caixa{width:min(440px,100%);background:#0d1430;border:1px solid #2a3a6a;border-radius:14px;padding:18px;color:#eaf2ff;box-shadow:0 10px 40px #0008}.mp-caixa h2{margin:0 0 4px;font-size:20px}.mp-caixa p{margin:0 0 14px;opacity:.8;font-size:14px}.mp-op{display:flex;justify-content:space-between;align-items:center;width:100%;margin:8px 0;padding:14px 16px;border:1px solid #3de8ff55;border-radius:10px;background:#111c40;color:#eaf2ff;font:700 16px system-ui;cursor:pointer;text-align:left}.mp-op:hover,.mp-op:focus-visible{background:#18285a;border-color:#3de8ff}.mp-op small{font-weight:400;opacity:.75}.mp-fechar{margin-top:6px;width:100%;padding:10px;border:0;background:none;color:#9fb3d9;font:600 15px system-ui;cursor:pointer}';document.head.append(s)}}
function escolherMulti(){let f=$('#multiEscolha');if(f)f.remove();f=document.createElement('div');f.id='multiEscolha';f.className='mp-fundo';f.setAttribute('role','dialog');f.setAttribute('aria-modal','true');f.setAttribute('aria-label','Escolha o videogame');
 f.innerHTML='<div class="mp-caixa"><h2>👥 Multiplayer</h2><p>De qual videogame você quer ver os jogos para jogar online em 2?</p>'+Object.entries(MULTI_GRUPOS).map(([k,n])=>'<button type="button" class="mp-op" data-grupo="'+k+'"><span>'+(icons[n]||(k==='arcade'?'🕹️':'🎮'))+' '+esc(n)+'</span><small data-conta="'+k+'">contando…</small></button>').join('')+'<button type="button" class="mp-fechar">Fechar</button></div>';
 document.body.append(f);f.querySelector('.mp-op')?.focus();
 const fechar=()=>{f.remove();document.removeEventListener('keydown',esc_)},esc_=e=>{if(e.key==='Escape')fechar()};document.addEventListener('keydown',esc_);
 f.addEventListener('click',async e=>{if(e.target===f||e.target.closest('.mp-fechar')){fechar();return}const o=e.target.closest('[data-grupo]');if(!o)return;o.querySelector('small').textContent='abrindo…';const l=await carregarMulti();fechar();if(!l.some(x=>grupoMulti(x)===o.dataset.grupo)){alert('Não achei jogos de 2 desse videogame agora. Veja se o PC está ligado e tente de novo.');return}verMulti('',o.dataset.grupo)});
 carregarMulti().then(l=>{for(const k of Object.keys(MULTI_GRUPOS)){const el=f.querySelector('[data-conta="'+k+'"]');if(el){const n=l.filter(x=>grupoMulti(x)===k).length;el.textContent=n+(n===1?' jogo':' jogos')}}})}

// O medidor só trabalha enquanto estiver ligado e houver um jogo aberto.
let fpsAtivo=false,fpsQuadro=0,fpsElemento=null,fpsInicio=0,fpsBase=null,fpsPinturas=0;
try{fpsAtivo=localStorage.getItem('balitu-games-fps')==='1'}catch{}
function pararFps(){
  if(fpsQuadro)cancelAnimationFrame(fpsQuadro);
  fpsQuadro=0;fpsInicio=0;fpsBase=null;fpsPinturas=0;
  fpsElemento?.remove();fpsElemento=null;
}
function iniciarFps(){
  if(!fpsAtivo||!gameStartedAt||fpsQuadro||document.hidden)return;
  fpsElemento=document.createElement('div');fpsElemento.id='gx-fps';fpsElemento.textContent='FPS · medindo…';
  $('#player').append(fpsElemento);
  function medir(t){
    if(!fpsAtivo||!gameStartedAt||document.hidden){pararFps();return}
    if(!fpsInicio){fpsInicio=t;try{fpsBase=window.EJS_emulator?.gameManager?.getFrameNum?.()??null}catch{fpsBase=null}}
    fpsPinturas++;
    if(t-fpsInicio>=1000){
      let n=null;try{n=window.EJS_emulator?.gameManager?.getFrameNum?.()??null}catch{}
      const ms=t-fpsInicio,valor=Number.isFinite(n)&&Number.isFinite(fpsBase)?(n-fpsBase)*1000/ms:null;
      const tela=Math.round(fpsPinturas*1000/ms);
      fpsElemento.textContent='Jogo '+(valor!==null&&valor>=0&&valor<=240?Math.round(valor):'—')+' FPS · Navegador '+tela+' Hz';
      fpsInicio=t;fpsBase=n;fpsPinturas=0;
    }
    fpsQuadro=requestAnimationFrame(medir);
  }
  fpsQuadro=requestAnimationFrame(medir);
}
function alternarFps(){
  fpsAtivo=!fpsAtivo;
  try{localStorage.setItem('balitu-games-fps',fpsAtivo?'1':'0')}catch{}
  if(fpsAtivo)iniciarFps();else pararFps();
  return fpsAtivo;
}
window.balituFpsAtivo=()=>fpsAtivo;
window.balituAlternarFps=alternarFps;
function rotuloFps(b){if(!b)return;const alvo=b.querySelector?.('.ejs_menu_text')||b,label='FPS '+(fpsAtivo?'· ligado':'· desligado');if(alvo.textContent!==label)alvo.textContent=label;b.setAttribute('aria-pressed',String(fpsAtivo))}

// O menu basico pertence ao jogador e fica disponivel mesmo sem os recursos sociais.
(function prepararMenuDoJogo(){
  const player=document.getElementById('player'),barra=player?.querySelector('.gx-player-top');
  if(!barra)return;
  let botao=document.getElementById('menuJogo');
  if(!botao){
    botao=document.createElement('button');botao.type='button';botao.id='menuJogo';
    botao.className='jj-menu-ejs gx-menu-jogo';botao.textContent='\u2630 Menu';
    botao.setAttribute('aria-expanded','false');botao.setAttribute('aria-controls','gxMenuJogoPainel');
    const antigo=barra.querySelector('.jj-menu-ejs');
    if(antigo)antigo.replaceWith(botao);else barra.insertBefore(botao,document.getElementById('exitGame'));
  }
  let painel=null,avancado=false;
  try{avancado=localStorage.getItem('balitu-games-avancado')==='1'}catch{}
  function aplicarAvancado(){
    player.classList.toggle('gx-avancado',avancado&&!!gameStartedAt);
    if(avancado&&gameStartedAt)try{window.EJS_emulator?.menu?.open(true)}catch{}
  }
  function rotuloAvancado(b){
    b.textContent='Avan\u00e7ado '+(avancado?'\u00b7 ligado':'\u00b7 desligado');
    b.setAttribute('aria-pressed',String(avancado));
  }
  function alternarAvancado(){
    avancado=!avancado;
    try{localStorage.setItem('balitu-games-avancado',avancado?'1':'0')}catch{}
    aplicarAvancado();
    if(!avancado)try{window.EJS_emulator?.menu?.close()}catch{}
    if(avancado&&perfilTVEmulacao)requestAnimationFrame(()=>focarBarraAvancada());
    else if(perfilTVEmulacao)requestAnimationFrame(()=>document.getElementById('game')?.focus({preventScroll:true}));
    return avancado;
  }
  function focarBarraAvancada(){
    const botoes=window.EJS_emulator?.elements?.bottomBar?.playPause||[];
    const b=botoes.find(el=>el.getClientRects().length&&getComputedStyle(el).display!=='none')||
      [...player.querySelectorAll('.ejs_menu_bar .ejs_menu_button')].find(el=>el.getClientRects().length);
    b?.focus({preventScroll:true});
  }
  window.balituFocarBarraAvancada=focarBarraAvancada;
  window.balituAvancadoAtivo=()=>avancado;
  window.balituAlternarAvancado=alternarAvancado;
  aplicarAvancado();
  window.addEventListener('balitu-partida',aplicarAvancado);
  window.addEventListener('balitu-partida',()=>window.BalituControles?.ajustarMenu(window.EJS_emulator,currentGame?.core));
  function lerVolume(){
    const emu=window.EJS_emulator;
    if(emu&&Number.isFinite(Number(emu.volume)))return emu.muted?0:Math.round(Math.max(0,Math.min(1,Number(emu.volume)))*100);
    try{const v=localStorage.getItem('balitu-games-volume');if(v!==null&&Number.isFinite(Number(v)))return Math.max(0,Math.min(100,Number(v)))}catch{}
    return 50;
  }
  function aplicarVolume(n,guardar){
    n=Math.max(0,Math.min(100,Math.round(n)));
    if(guardar)try{localStorage.setItem('balitu-games-volume',String(n))}catch{}
    const emu=window.EJS_emulator;if(!emu)return;
    const v=n/100;emu.volume=v;emu.muted=v===0;
    try{emu.setVolume?.(v)}catch{}
    try{
      const fontes=emu.Module?.AL?.currentCtx?.sources;
      if(fontes)Object.values(fontes).forEach(f=>{try{if(f?.gain?.gain)f.gain.gain.value=v}catch{}});
    }catch{}
  }
  function fechar(focar){
    if(!painel)return;
    painel.remove();painel=null;botao.setAttribute('aria-expanded','false');
    document.removeEventListener('pointerdown',fora,true);
    if(focar)botao.focus();
  }
  function fora(e){if(painel&&!painel.contains(e.target)&&!botao.contains(e.target))fechar(false)}
  function abrir(){
    if(painel){fechar(false);return}
    if(window.balituAbrirMenuCompartilhado?.(botao)){
      const volume=document.getElementById('jj-volume');
      if(volume&&window.balituTransmitirTV&&gameStartedAt&&!volume.querySelector('[data-transmitir-tv]')){
        const b=document.createElement('button');b.type='button';b.dataset.transmitirTv='';b.textContent='Transmitir para TV';
        b.style.cssText='display:block;width:100%;margin-top:10px;min-height:40px;border:1px solid #6a91b4;border-radius:999px;background:#192b43;color:#fff;font:800 14px system-ui;cursor:pointer';
        b.onclick=e=>{e.stopPropagation();volume.fechar?.();window.balituTransmitirTV()};volume.append(b);
      }
      if(volume&&window.balituEditarLayout&&!volume.querySelector('[data-posicionar-layout]')){
        const b=document.createElement('button');b.type='button';b.dataset.posicionarLayout='';b.textContent='Posicionar botões';
        b.style.cssText='display:block;width:100%;margin-top:10px;min-height:40px;border:1px solid #6a91b4;border-radius:999px;background:#192b43;color:#fff;font:800 14px system-ui;cursor:pointer';
        b.onclick=e=>{e.stopPropagation();volume.fechar?.();window.balituEditarLayout()};volume.append(b);
      }
      if(volume&&!volume.querySelector('[data-avancado]')){
        const b=document.createElement('button');b.type='button';b.dataset.avancado='';rotuloAvancado(b);
        b.style.cssText='display:block;width:100%;margin-top:10px;min-height:40px;border:1px solid #ffb02e;border-radius:999px;background:#19223b;color:#fff;font:800 14px system-ui,sans-serif;cursor:pointer';
        b.onclick=e=>{e.stopPropagation();volume.fechar?.();alternarAvancado()};
        volume.append(b);
        if(avancado){
          const acesso=document.createElement('button');acesso.type='button';acesso.textContent='Abrir barra avan\u00e7ada';acesso.style.cssText=b.style.cssText;
          acesso.onclick=e=>{e.stopPropagation();volume.fechar?.();focarBarraAvancada()};volume.append(acesso);
          acesso.dataset.iconeMenu='barra';
        }
      }
      window.BalituMenuIcones?.compartilhado(volume);
      return;
    }
    painel=document.createElement('div');painel.id='gxMenuJogoPainel';
    painel.className='gx-menu-painel';painel.setAttribute('role','dialog');painel.setAttribute('aria-label','Menu do jogo');
    painel.innerHTML='<div class="gx-menu-titulo"><strong>Menu do jogo</strong><button type="button" data-fechar aria-label="Fechar menu">\u2715</button></div><label for="gxVolumeJogo">Volume do jogo <output></output></label><div class="gx-volume-controle"><button type="button" data-menos aria-label="Diminuir volume">\u2212</button><input id="gxVolumeJogo" type="range" min="0" max="100" step="5"><button type="button" data-mais aria-label="Aumentar volume">+</button></div><div class="gx-menu-acoes"><button type="button" data-fps hidden>FPS</button><button type="button" data-botoes hidden>Meus bot\u00f5es</button><button type="button" data-avancado>Avan\u00e7ado</button><button type="button" data-barra-avancada hidden>Abrir barra avan\u00e7ada</button></div>';
    barra.append(painel);botao.setAttribute('aria-expanded','true');
    const faixa=painel.querySelector('input'),saida=painel.querySelector('output');
    function mostrar(v,guardar){faixa.value=String(v);saida.textContent=v+'%';if(guardar)aplicarVolume(v,true)}
    mostrar(lerVolume(),false);
    faixa.addEventListener('input',()=>mostrar(Number(faixa.value),true));
    painel.querySelector('[data-menos]').onclick=()=>mostrar(Math.max(0,Number(faixa.value)-5),true);
    painel.querySelector('[data-mais]').onclick=()=>mostrar(Math.min(100,Number(faixa.value)+5),true);
    painel.querySelector('[data-fechar]').onclick=()=>fechar(true);
    const av=painel.querySelector('[data-avancado]'),barraAv=painel.querySelector('[data-barra-avancada]');rotuloAvancado(av);
    barraAv.hidden=!avancado;
    av.onclick=()=>{fechar(false);alternarAvancado()};
    barraAv.onclick=()=>{fechar(false);focarBarraAvancada()};
    const fps=painel.querySelector('[data-fps]'),botoes=painel.querySelector('[data-botoes]');
    if(window.balituAlternarFps){
      const atualizar=()=>{fps.textContent='FPS '+(window.balituFpsAtivo?.()?' \u00b7 ligado':' \u00b7 desligado');fps.setAttribute('aria-pressed',String(!!window.balituFpsAtivo?.()))};
      fps.hidden=false;atualizar();fps.onclick=()=>{window.balituAlternarFps();atualizar()};
    }
    if(window.balituMeusBotoes){botoes.hidden=false;botoes.onclick=()=>{fechar(false);window.balituMeusBotoes()}};
    if(window.balituEditarLayout){
      const b=document.createElement('button');b.type='button';b.dataset.posicionarLayout='';b.textContent='Posicionar botões';b.onclick=()=>{fechar(false);window.balituEditarLayout()};painel.querySelector('.gx-menu-acoes').append(b);
    }
    if(window.balituAlternarDirecional){
      const b=document.createElement('button');b.type='button';b.dataset.direcional='';b.textContent=BalituLayoutControle.direcionalAtual()==='setas'?'Usar analógico':'Usar setas';
      b.onclick=()=>{fechar(false);window.balituAlternarDirecional()};painel.querySelector('.gx-menu-acoes').append(b);
    }
    if(window.balituTransmitirTV&&gameStartedAt){
      const b=document.createElement('button');b.type='button';b.dataset.transmitirTv='';b.textContent='Transmitir para TV';b.onclick=()=>{fechar(false);window.balituTransmitirTV()};painel.querySelector('.gx-menu-acoes').append(b);
    }
    const icones=window.BalituMenuIcones;
    icones?.grupo(painel.querySelector('.gx-menu-acoes'));
    if(icones)for(const b of painel.querySelectorAll('[data-fechar],[data-menos],[data-mais]'))icones.aplicar(b);
    if(icones&&window.balituAlternarFps){
      const alternar=fps.onclick;fps.onclick=()=>{alternar();icones.aplicar(fps,'fps')};
    }
    painel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fechar(true)}});
    document.addEventListener('pointerdown',fora,true);
  }
  botao.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();abrir()});
  window.addEventListener('balitu-partida',()=>{
    try{const v=localStorage.getItem('balitu-games-volume');if(v!==null&&Number.isFinite(Number(v)))aplicarVolume(Number(v),false)}catch{}
  });
})();

window.addEventListener('balitu-partida',iniciarFps);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pararFps();else iniciarFps()});
window.addEventListener('pagehide',pararFps);
if(!perfilTVEmulacao&&window.BalituTransmissaoTV){
  window.balituTransmitirTV=()=>{
    const emu=window.EJS_emulator,g=currentGame,bloqueioAnterior=saveBlocked;if(!g||!gameStartedAt||!emu)return;
    clearInterval(saveTimer);
    window.BalituTransmissaoTV.abrirEnvio({jogo:g,emu,estado:async()=>{
      for(let i=0;i<120&&saving;i++)await new Promise(r=>setTimeout(r,250));
      if(saving||currentGame!==g)throw Error('Aguarde o salvamento atual terminar.');
      return estadoDoJogo()?.slice();
    },salvar:bytes=>salvarPontoTransmissao(g,bytes),aoCancelar:()=>{if(currentGame===g){clearInterval(saveTimer);saveTimer=setInterval(()=>saveGame(false),20000)}},aoTransmitir:()=>{saveBlocked=true;clearInterval(saveTimer)},aoRetornar:bytes=>{
      if(currentGame!==g)throw Error('O jogo no celular mudou.');
      emu.gameManager.loadState(bytes);saveBlocked=bloqueioAnterior;gameStartedAt=Date.now()-5000;
      clearInterval(saveTimer);saveTimer=setInterval(()=>saveGame(false),20000);emu.play?.();
    }});
  };
}
// No celular, o controle personalizado substitui o controle virtual do emulador.
if(!perfilTVEmulacao&&window.BalituLayoutControle){
  let controleMovel=null,elementoMovel=null,reforcoMovel=0;const pressionadosMovel=new Set();
  function reenviarMoveis(){
    if(!pressionadosMovel.size){clearInterval(reforcoMovel);reforcoMovel=0;return}
    const gm=window.EJS_emulator?.gameManager;if(!gm)return;
    for(const k of pressionadosMovel){if(k===2||k===3)continue;try{mbEnviando++;gm.simulateInput(0,k,window.BalituControles?.valor(k,true)??1)}catch{}finally{mbEnviando--}}
  }
  function entradasMoveis(mask){
    const gm=window.EJS_emulator?.gameManager;
    for(let k=0;k<24;k++){
      const on=!!(mask&(1<<k)),antes=pressionadosMovel.has(k);if(on===antes)continue;
      if(on)pressionadosMovel.add(k);else pressionadosMovel.delete(k);
      const observarSelect=k===2||k===3||mbSelectFisico;if(!observarSelect)mbEnviando++;
      try{gm?.simulateInput(0,k,window.BalituControles?.valor(k,on)??Number(on))}catch{}finally{if(!observarSelect)mbEnviando--}
    }
    if(pressionadosMovel.size&&!reforcoMovel)reforcoMovel=setInterval(reenviarMoveis,40);
    else if(!pressionadosMovel.size&&reforcoMovel){clearInterval(reforcoMovel);reforcoMovel=0}
    if(pressionadosMovel.size)reenviarMoveis();
  }
  function montarIconeRetro(pai){
    const b=document.createElement('button');b.type='button';b.id='balitu-retro-movel';b.textContent='⏪';
    b.title='Toque para voltar no tempo · arraste para posicionar';b.setAttribute('aria-label','Voltar no tempo. Arraste para posicionar.');
    b.style.cssText='position:absolute;z-index:60;left:54%;top:72%;transform:translate(-50%,-50%);display:grid;place-items:center;width:48px;height:48px;min-width:48px;min-height:48px;padding:0;border:2px solid #ffd54a;border-radius:50%;background:#182b45ed;color:#ffdf79;font:800 21px/1 system-ui,sans-serif;box-shadow:0 4px 0 #0b162b;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;pointer-events:auto;cursor:grab';
    const limitar=(x,y)=>{const r=pai.getBoundingClientRect(),q=b.getBoundingClientRect(),mx=r.width?Math.min(49,(q.width/2+4)/r.width*100):4,my=r.height?Math.min(49,(q.height/2+4)/r.height*100):5;return{x:Math.max(mx,Math.min(100-mx,x)),y:Math.max(my,Math.min(100-my,y))}};
    const colocar=(x,y)=>{const p=limitar(x,y);b.style.left=p.x+'%';b.style.top=p.y+'%'};
    try{const p=JSON.parse(localStorage.getItem('balitu-retro-pos-v1')||'null');if(Number.isFinite(p?.x)&&Number.isFinite(p?.y))colocar(p.x,p.y)}catch{}
    let menu=null,gesto=null;
    const salvar=()=>{const r=pai.getBoundingClientRect(),q=b.getBoundingClientRect();if(!r.width||!r.height)return;try{localStorage.setItem('balitu-retro-pos-v1',JSON.stringify({x:(q.left+q.width/2-r.left)/r.width*100,y:(q.top+q.height/2-r.top)/r.height*100}))}catch{}};
    b.addEventListener('pointerdown',e=>{if(e.button!==undefined&&e.button!==0)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();if(menu?.isOpen())menu.close();const r=pai.getBoundingClientRect(),q=b.getBoundingClientRect();gesto={id:e.pointerId,x:e.clientX,y:e.clientY,baseX:q.left+q.width/2-r.left,baseY:q.top+q.height/2-r.top,movido:false};try{b.setPointerCapture(e.pointerId)}catch{}},true);
    b.addEventListener('pointermove',e=>{if(!gesto||gesto.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const dx=e.clientX-gesto.x,dy=e.clientY-gesto.y;if(!gesto.movido&&Math.hypot(dx,dy)<8)return;gesto.movido=true;const r=pai.getBoundingClientRect();colocar((gesto.baseX+dx)/r.width*100,(gesto.baseY+dy)/r.height*100)},true);
    b.addEventListener('pointerup',e=>{if(!gesto||gesto.id!==e.pointerId)return;const movido=gesto.movido;gesto=null;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();if(movido)salvar();else if(menu?.isOpen())menu.close();else menu?.open()},true);
    const cancelar=e=>{if(!gesto||gesto.id!==e.pointerId)return;const movido=gesto.movido;gesto=null;if(movido)salvar()};
    b.addEventListener('pointercancel',cancelar,true);b.addEventListener('lostpointercapture',cancelar,true);
    pai.append(b);menu=menuRetroceder(b,retroceder);
  }
  function removerControleMovel(){
    controleMovel?.destruir();controleMovel=null;elementoMovel?.remove();elementoMovel=null;
    entradasMoveis(0);document.getElementById('player')?.classList.remove('bl-controle-personalizado');
  }
  function montarControleMovel(){
    removerControleMovel();
    if(!gameStartedAt||!currentGame||!navigator.maxTouchPoints)return;
    const p=document.getElementById('player');elementoMovel=document.createElement('div');elementoMovel.className='bl-host';elementoMovel.id='balitu-pad-mobile';p.append(elementoMovel);
    p.classList.add('bl-controle-personalizado');controleMovel=BalituLayoutControle.montar({raiz:elementoMovel,core:currentGame.core,grande:true,aoEntrada:entradasMoveis,
      aoEixos:(x,y)=>{try{mbEnviando++;BalituControles.aplicarEixos(window.EJS_emulator?.gameManager,x,y)}catch{}finally{mbEnviando--}}});
    montarIconeRetro(elementoMovel);
  }
  if(navigator.maxTouchPoints>0)window.balituAlternarDirecional=()=>{BalituLayoutControle.alternarDirecional();montarControleMovel()};
  if(navigator.maxTouchPoints>0)window.balituEditarLayout=()=>{
    if(!currentGame||!gameStartedAt)return;
    const p=document.getElementById('player'),emu=window.EJS_emulator,pausado=!!emu?.paused;
    controleMovel?.limpar();controleMovel?.atualizar();if(!pausado)try{emu?.pause?.()}catch{}
    const voltar=()=>{if(!pausado)try{emu?.play?.()}catch{}};
    BalituLayoutControle.editar({core:currentGame.core,raiz:document.fullscreenElement||p,referencia:elementoMovel||p,grande:true,
      aoSalvar:()=>{montarControleMovel();voltar()},aoCancelar:voltar});
  };
  window.addEventListener('balitu-partida',montarControleMovel);
  window.addEventListener('pagehide',removerControleMovel);
}
/* Navegação e controles para TVs com webOS. */
if(perfilTVEmulacao){
  const player=$('#player'),jogo=$('#game'),teclaMenu=document.createElement('button');
  teclaMenu.type='button';teclaMenu.id='gx-tv-open';teclaMenu.textContent='Controle da TV';
  teclaMenu.title='Abrir controles da TV';$('#exitGame').before(teclaMenu);
  let painel=null,estavaPausado=false,anterior=null,travasSuspensas=false,avisoTravas=null;
  let controleCelular=null,celularBits=0,celularUsando=false,celularGenerico=false,controleFisicoConectado=false;
  let controleCast=null,castBits=[0,0],castUsando=false,padAntesCast=null,padLayout=null,layoutBits=0;const castAtivos2=new Set();
  let celularEixos=[0,0],castEixos=[[0,0],[0,0]],eixosAplicados=[[0,0],[0,0]];
  const atalhoRetroCelular=window.BalituControleCelular?.criarAtalhoRetro({abrir:abrirRetroCelular});
  const pressionadas=new Map(),acoesPorTecla=new Map(),ativas=new Set(),travadas=new Set(),ponteirosPad=new Map(),ponteirosJogo=new Map(),pulsos=new Map(),ponteirosTeste=new Map();
  let contadorPulso=0;
  const direcionais=[[4,'Cima'],[5,'Baixo'],[6,'Esquerda'],[7,'Direita']];
  const gestos=window.criarGestosTV?.({
    player,
    acoes:()=>window.BalituControles?.listar(currentGame?.core,true)||acoesDoJogo(),
    padrao:t=>acaoDaTecla(t,modificadorAtivo()),pulsar:(k,ms)=>pulsarTV(k,ms),
    atualizar:()=>{atualizarEntradas();atualizarAvisoTravas()},
    abrirMenu:()=>{if(!painel&&!mapeador){abrir();gestos?.abrir(()=>fechar())}},
    navegar:(e,k,r)=>navegarPainel(e,k,r),consumir:e=>consumir(e)
  })||null;
  const naLGTv=/(?:web0s|webos|netcast|lg browser)/i.test(navigator.userAgent||'');
  let padroes={};
  function prepararPadroes(){
    const perfil=window.BalituControles,p=perfil?.tv(currentGame?.core)||{direcoes:[4,5,6,7],acoes:[8,0,9,1,3,2]};
    padroes={};
    for(const [id] of perfil?.listar(currentGame?.core,true)||[...direcionais,[8],[0],[9],[1],[2],[3],[10],[11],[12],[13],[14],[15]])padroes[id]=[];
    const adicionar=(id,...tokens)=>{if(Number.isInteger(id)&&padroes[id])padroes[id].push(...tokens)};
    const setas=[['c:38','k:ArrowUp'],['c:40','k:ArrowDown'],['c:37','k:ArrowLeft'],['c:39','k:ArrowRight']];
    p.direcoes.forEach((id,i)=>adicionar(id,...setas[i]));
    [['c:13','k:Enter','c:404','k:Green'],['c:403','k:Red'],['c:406','k:Blue'],['c:405','k:Yellow']].forEach((tokens,i)=>adicionar(p.acoes[i],...tokens));
    p.acoes.forEach((id,i)=>{const n=i+1;adicionar(id,'c:'+(48+n),'k:'+n)});
  }
  let vinculos={},modificador='',perfis={},legado={},teclasControle=new Map(),teclasCombinadas=new Map();
  let mapeador=null,aguardaAcao=null,capturada=[],modoTeste=false,camadaMapa=false,guia=null,indiceGuia=0,conflito=null,mensagemMapa='';
  let mostrarExtras=false,teclasTeste=new Map(),perfilAtual='',restauroPendente=false;
  try{
    legado=JSON.parse(localStorage.getItem('balitu-tv-teclas')||'{}')||{};
    perfis=JSON.parse(localStorage.getItem('balitu-tv-perfis-controle')||'{}')||{};
  }catch{}
  function acoesDoJogo(){
    return window.BalituControles?.listar(currentGame?.core,mostrarExtras)||[...direcionais,[8,'A'],[0,'B'],[9,'X'],[1,'Y'],[10,'L'],[11,'R'],[2,'Select'],[3,'Start']];
  }
  function nomeAcao(k){return window.BalituControles?.nome(currentGame?.core,k)||acoesDoJogo().find(([n])=>n===k)?.[1]||String(k)}
  function normalizarToken(t){
    if(typeof t!=='string')return '';
    const nomes={'c:13':'k:Enter','c:37':'k:ArrowLeft','c:38':'k:ArrowUp','c:39':'k:ArrowRight','c:40':'k:ArrowDown',
      'c:403':'k:Red','c:404':'k:Green','c:405':'k:Yellow','c:406':'k:Blue',
      'k:ColorF0Red':'k:Red','k:ColorF1Green':'k:Green','k:ColorF2Yellow':'k:Yellow','k:ColorF3Blue':'k:Blue',
      'k:Digit0':'k:0','k:Digit1':'k:1','k:Digit2':'k:2','k:Digit3':'k:3','k:Digit4':'k:4','k:Digit5':'k:5','k:Digit6':'k:6','k:Digit7':'k:7','k:Digit8':'k:8','k:Digit9':'k:9'};
    return nomes[t]||t;
  }
  function tokensEvento(e){
    const t=[];
    if(e.keyCode&&e.keyCode!==229)t.push('c:'+e.keyCode);
    if(e.key&&e.key!=='Unidentified'&&e.key!=='Process')t.push('k:'+e.key);
    if(e.code&&e.code!=='Unidentified')t.push('k:'+e.code);
    return [...new Set([...t,...t.map(normalizarToken)])];
  }
  function vinculoDe(acao){
    return Object.prototype.hasOwnProperty.call(vinculos,acao)?vinculos[acao]:(padroes[acao]?.[0]||null);
  }
  function atualizarVinculos(){
    teclasControle=new Map();teclasCombinadas=new Map();
    for(const [acao,lista] of Object.entries(padroes)){
      const valor=vinculoDe(acao);
      if(Array.isArray(valor)){
        if(modificador&&normalizarToken(valor[0])===modificador&&typeof valor[1]==='string')teclasCombinadas.set(normalizarToken(valor[1]),Number(acao));
      }else if(typeof valor==='string'){
        const tokens=Object.prototype.hasOwnProperty.call(vinculos,acao)?[valor]:lista;
        for(const t of tokens)if(normalizarToken(t)!==modificador)teclasControle.set(normalizarToken(t),Number(acao));
      }
    }
  }
  function numeroDaTv(t){
    return typeof t==='string'&&/^(?:c:(?:4[89]|5[0-7]|9[6-9]|10[0-5])|k:(?:[0-9]|Digit[0-9]|Numpad[0-9]))$/.test(t);
  }
  function backupNumeros(){
    try{return JSON.parse(localStorage.getItem('balitu-tv-perfis-controle-antes-numeros')||'{}')||{}}catch{return {}}
  }
  function migracaoAnterior(origem){
    const v={...origem.vinculos},originalMod=origem.modificador||'';
    let mod=originalMod;
    const listaAntiga=a=>(padroes[a]||[]).filter(t=>!numeroDaTv(t));
    const obter=a=>Object.prototype.hasOwnProperty.call(v,a)?v[a]:(listaAntiga(a)[0]||null);
    const alterados=Object.entries(v).filter(([,x])=>Array.isArray(x)?x.some(numeroDaTv):numeroDaTv(x));
    const ocupados=new Set(),combos=new Set();
    for(const a of Object.keys(padroes)){
      const x=obter(a);
      if(Array.isArray(x)){if(!numeroDaTv(x[1]))combos.add(normalizarToken(x[1]));continue}
      if(typeof x!=='string'||numeroDaTv(x))continue;
      for(const t of Object.prototype.hasOwnProperty.call(v,a)?[x]:listaAntiga(a))ocupados.add(normalizarToken(t));
    }
    if(numeroDaTv(mod)){
      mod=['k:Blue','k:Yellow','k:Red','k:Green','k:Enter'].find(t=>!ocupados.has(t)&&!combos.has(t))||'';
      for(const [a,x] of Object.entries(v))if(Array.isArray(x))v[a]=mod?[mod,x[1]]:null;
    }
    for(const [a,x] of alterados){
      if(Array.isArray(x)){
        if(!numeroDaTv(x[1])){v[a]=mod?[mod,x[1]]:null;continue}
        const t=listaAntiga(a).map(normalizarToken).find(k=>k!==mod&&!combos.has(k));
        v[a]=mod&&t?[mod,t]:null;if(t)combos.add(t);
      }else{
        const t=listaAntiga(a).map(normalizarToken).find(k=>k!==mod&&!ocupados.has(k));
        v[a]=t||null;if(t)ocupados.add(t);
      }
    }
    return {vinculos:v,modificador:mod};
  }
  function mesmoPerfil(a,b){
    if((a?.modificador||'')!==(b?.modificador||''))return false;
    const x=a?.vinculos||{},y=b?.vinculos||{},ks=new Set([...Object.keys(x),...Object.keys(y)]);
    return [...ks].every(k=>JSON.stringify(x[k])===JSON.stringify(y[k]));
  }
  function restaurarBackupAutomatico(){
    const antigo=backupNumeros()[perfilAtual],atual={vinculos,modificador};
    if(!antigo?.vinculos||!perfis[perfilAtual]||mesmoPerfil(atual,antigo))return false;
    if(!mesmoPerfil(atual,migracaoAnterior(antigo)))return false;
    vinculos={...antigo.vinculos};modificador=normalizarToken(antigo.modificador||'');
    return true;
  }
  function carregarPerfil(){
    prepararPadroes();
    perfilAtual=String(currentGame?.core||'geral').toLowerCase();
    const p=perfis[perfilAtual];
    vinculos={...(p?.vinculos&&typeof p.vinculos==='object'?p.vinculos:legado)};
    modificador=typeof p?.modificador==='string'?normalizarToken(p.modificador):'';
    if(restaurarBackupAutomatico()){
      salvarPerfil();avisoJogo('Mapeamento anterior restaurado. Os n\u00fameros podem ser usados com toque r\u00e1pido.');
    }else atualizarVinculos();
  }
  function salvarPerfil(){
    perfis[perfilAtual]={vinculos:{...vinculos},modificador};
    try{localStorage.setItem('balitu-tv-perfis-controle',JSON.stringify(perfis))}
    catch{mensagemMapa='N\u00e3o foi poss\u00edvel salvar neste navegador.'}
    atualizarVinculos();
  }
  carregarPerfil();
  function nomeVinculo(t){
    if(Array.isArray(t))return t.map(nomeVinculo).join(' + ');
    if(!t)return 'Sem bot\u00e3o';
    const nomes={37:'\u2190',38:'\u2191',39:'\u2192',40:'\u2193',13:'OK',173:'Mudo',174:'Volume \u2212',175:'Volume +',403:'Vermelho',404:'Verde',405:'Amarelo',406:'Azul',49:'1',50:'2',51:'3',52:'4',53:'5',54:'6'};
    const teclas={Enter:'OK',ArrowLeft:'\u2190',ArrowUp:'\u2191',ArrowRight:'\u2192',ArrowDown:'\u2193',Red:'Vermelho',Green:'Verde',Yellow:'Amarelo',Blue:'Azul'};
    return t.startsWith('c:')?(nomes[t.slice(2)]||'Tecla '+t.slice(2)):(teclas[t.slice(2)]||t.slice(2));
  }
  function fecharMapa(){
    mapeador?.remove();mapeador=null;aguardaAcao=null;modoTeste=false;teclasTeste.clear();ponteirosTeste.clear();
    guia=null;conflito=null;capturada=[];painel?.querySelector('[data-tv="mapear"]')?.focus();
  }
  function desenharMapa(){
    if(!mapeador)return;
    const lista=mapeador.querySelector('.gx-map-lista');lista.replaceChildren();
    for(const [acao,nome] of acoesDoJogo()){
      const b=document.createElement('button');b.type='button';b.dataset.acao=String(acao);
      const t=vinculoDe(acao);
      b.textContent=nome+' \u00b7 '+(t&&!Array.isArray(t)&&normalizarToken(t)===modificador?'Tecla reservada':nomeVinculo(t));
      b.classList.toggle('gx-map-pressionado',modoTeste&&acaoTeste().has(acao));
      lista.append(b);
    }
    const status=mapeador.querySelector('[role="status"]');
    if(modoTeste)status.textContent='Teste os bot\u00f5es. Voltar encerra o teste.';
    else if(conflito)status.textContent='Este bot\u00e3o j\u00e1 est\u00e1 em uso por '+conflito.outros.map(nomeAcao).join(', ')+'. Confirme para mov\u00ea-lo.';
    else if(aguardaAcao==='modificador')status.textContent='Pressione o bot\u00e3o que vai segurar para fazer combina\u00e7\u00f5es. Voltar cancela.';
    else if(aguardaAcao!==null)status.textContent=(guia?'Etapa '+(indiceGuia+1)+' de '+guia.length+'. ':'')+'Pressione o bot\u00e3o para '+nomeAcao(aguardaAcao)+(camadaMapa?' junto da tecla de combina\u00e7\u00e3o.':'.')+' Voltar cancela.';
    else status.textContent=mensagemMapa||'Escolha uma a\u00e7\u00e3o ou inicie a configura\u00e7\u00e3o guiada.';
    const areaTeste=mapeador.querySelector('.gx-map-ponteiro-teste');if(areaTeste)areaTeste.hidden=!modoTeste;
    const combo=mapeador.querySelector('[data-mapa="modificador"]');
    combo.textContent='Tecla de combina\u00e7\u00e3o \u00b7 '+(modificador?nomeVinculo(modificador):'nenhuma');
    const camada=mapeador.querySelector('[data-mapa="camada"]');
    camada.disabled=!modificador;camada.textContent='Atribuir por '+(camadaMapa?'combina\u00e7\u00e3o':'bot\u00e3o simples');
    camada.setAttribute('aria-pressed',String(camadaMapa));
    mapeador.querySelector('[data-mapa="confirmar"]').hidden=!conflito;
    mapeador.querySelector('[data-mapa="pular"]').hidden=!guia||aguardaAcao===null;
    mapeador.querySelector('[data-mapa="cancelar"]').hidden=aguardaAcao===null&&!conflito;
    mapeador.querySelector('[data-mapa="remover-modificador"]').disabled=!modificador;
    const restaurar=mapeador.querySelector('[data-mapa="restaurar-antes"]'),backup=backupNumeros()[perfilAtual];
    restaurar.hidden=!backup||mesmoPerfil({vinculos,modificador},backup);
    restaurar.textContent=restauroPendente?'Confirmar restaura\u00e7\u00e3o':'Restaurar mapa anterior';
    mapeador.querySelector('[data-mapa="teste"]').textContent=modoTeste?'Voltar ao mapa':'Testar bot\u00f5es';
    mapeador.querySelector('[data-mapa="extras"]').textContent=mostrarExtras?'Ocultar extras':'Mais bot\u00f5es';
    mapeador.classList.toggle('gx-map-testando',modoTeste);
  }
  function fontesTeste(){return [...teclasTeste.values(),...ponteirosTeste.values()]}
  function acaoTeste(){
    const fontes=fontesTeste(),r=new Set(),mod=!!modificador&&fontes.some(t=>t.includes(modificador));
    for(const tokens of fontes)for(const t of tokens){
      if(normalizarToken(t)===modificador)continue;
      const a=(mod?teclasCombinadas:teclasControle).get(normalizarToken(t));
      if(a!==undefined){r.add(a);break}
    }
    return r;
  }
  function atualizarTeste(){
    if(!mapeador||!modoTeste)return;
    const ativos=acaoTeste();
    for(const b of mapeador.querySelectorAll('[data-acao]'))b.classList.toggle('gx-map-pressionado',ativos.has(Number(b.dataset.acao)));
    const nomes=new Map();
    for(const t of fontesTeste()){const n=normalizarToken(t[0]);if(n)nomes.set(n,nomeVinculo(n))}
    mapeador.querySelector('[role="status"]').textContent=nomes.size+' bot\u00e3o(\u00f5es) recebido(s) agora'+(nomes.size?' \u00b7 '+[...nomes.values()].join(' + '):'')+'. Voltar encerra o teste.';
  }
  function abrirMapa(){
    soltar(true);aguardaAcao=null;modoTeste=false;camadaMapa=false;guia=null;conflito=null;mensagemMapa='';mostrarExtras=false;restauroPendente=false;
    mapeador=document.createElement('div');mapeador.id='gx-tv-map';mapeador.setAttribute('role','dialog');
    mapeador.setAttribute('aria-modal','true');mapeador.setAttribute('aria-label','Mapear controle da TV');
    mapeador.innerHTML='<div class="gx-tv-card"><h2>Mapear controle da TV</h2><p role="status"></p><small>Use as setas, OK e cores que o navegador reconhecer. Voltar permanece reservado. Na LG, os n\u00fameros funcionam com toque r\u00e1pido. Segur\u00e1-los pode abrir atalhos da TV. Para combina\u00e7\u00f5es, escolha uma tecla extra e segure-a junto da outra.</small><div class="gx-map-acoes"><button type="button" data-mapa="guia">Configura\u00e7\u00e3o guiada</button><button type="button" data-mapa="teste">Testar bot\u00f5es</button><button type="button" data-mapa="modificador">Tecla de combina\u00e7\u00e3o</button><button type="button" data-mapa="camada">Bot\u00e3o simples</button><button type="button" data-mapa="confirmar" hidden>Usar aqui</button><button type="button" data-mapa="pular" hidden>Pular</button><button type="button" data-mapa="cancelar" hidden>Cancelar captura</button></div><div class="gx-map-lista"></div><div class="gx-map-acoes"><button type="button" data-mapa="remover-modificador">Remover combina\u00e7\u00e3o</button><button type="button" data-mapa="extras">Mais bot\u00f5es</button><button type="button" data-mapa="limpar">Limpar a\u00e7\u00e3o</button><button type="button" data-mapa="restaurar-antes" hidden>Restaurar mapa anterior</button><button type="button" data-mapa="reset">Restaurar padr\u00e3o</button><button type="button" data-mapa="fechar">Concluir</button></div><p class="gx-map-ajuda"></p></div>';
    if(gestos){
      const b=document.createElement('button');b.type='button';b.dataset.mapa='gestos';b.textContent='Gestos do controle';
      mapeador.querySelector('.gx-map-acoes').prepend(b);
    }
    mapeador.querySelector('h2').textContent='Mapear controle · '+String(currentGame?.console||currentGame?.core||'jogo');
    const areaTeste=document.createElement('div');areaTeste.className='gx-map-ponteiro-teste';areaTeste.hidden=true;
    areaTeste.textContent='\u00c1rea para testar o OK pelo ponteiro da TV';
    mapeador.querySelector('[role="status"]').after(areaTeste);
    areaTeste.addEventListener('pointerdown',e=>{
      if(!modoTeste||e.pointerType==='touch'||e.button!==0)return;
      e.preventDefault();e.stopPropagation();
      ponteirosTeste.set(e.pointerId,['c:13','k:Enter']);try{areaTeste.setPointerCapture(e.pointerId)}catch{}
      atualizarTeste();
    });
    const soltarTeste=e=>{if(ponteirosTeste.delete(e.pointerId))atualizarTeste()};
    for(const tipo of ['pointerup','pointercancel','lostpointercapture'])areaTeste.addEventListener(tipo,soltarTeste);
    player.append(mapeador);desenharMapa();mapeador.querySelector('button')?.focus();
    mapeador.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.acao!==undefined){
        if(modoTeste)return;
        guia=null;conflito=null;aguardaAcao=Number(b.dataset.acao);mensagemMapa='';desenharMapa();
        mapeador.querySelector('[data-mapa="cancelar"]')?.focus();return;
      }
      const a=b.dataset.mapa;
      if(a==='gestos'&&gestos){gestos.abrir(()=>mapeador?.querySelector('[data-mapa="gestos"]')?.focus());return}
      if(a==='fechar'){fecharMapa();return}
      if(a==='teste'){
        modoTeste=!modoTeste;teclasTeste.clear();ponteirosTeste.clear();aguardaAcao=null;guia=null;conflito=null;mensagemMapa='';
        desenharMapa();b.focus();return;
      }
      if(modoTeste)return;
      if(a==='guia'){
        guia=acoesDoJogo().map(([k])=>k);indiceGuia=0;aguardaAcao=guia[0];conflito=null;mensagemMapa='';
      }else if(a==='modificador'){
        guia=null;conflito=null;aguardaAcao='modificador';mensagemMapa='';
      }else if(a==='remover-modificador'){
        for(const [k,v] of Object.entries(vinculos))if(Array.isArray(v))vinculos[k]=null;
        modificador='';camadaMapa=false;aguardaAcao=null;guia=null;conflito=null;
        mensagemMapa='Combina\u00e7\u00f5es removidas. As a\u00e7\u00f5es correspondentes ficaram sem bot\u00e3o.';salvarPerfil();
      }else if(a==='camada'){
        camadaMapa=!camadaMapa;guia=null;aguardaAcao=null;conflito=null;mensagemMapa='';
      }else if(a==='confirmar'&&conflito){
        for(const k of conflito.outros)vinculos[k]=null;
        const c=conflito;conflito=null;atribuir(c.acao,c.token);
        return;
      }else if(a==='pular'&&guia){avancarGuia();return}
      else if(a==='extras'){mostrarExtras=!mostrarExtras;guia=null;aguardaAcao=null;conflito=null}
      else if(a==='limpar'){
        if(typeof aguardaAcao==='number'){vinculos[aguardaAcao]=null;salvarPerfil();mensagemMapa='A\u00e7\u00e3o sem bot\u00e3o.'}
        else mensagemMapa='Escolha uma a\u00e7\u00e3o primeiro para limp\u00e1-la.';
        aguardaAcao=null;guia=null;conflito=null;
      }else if(a==='restaurar-antes'){
        const backup=backupNumeros()[perfilAtual];if(!backup)return;
        if(!restauroPendente){restauroPendente=true;mensagemMapa='Confirme para substituir o mapa atual pelo anterior.'}
        else{vinculos={...backup.vinculos};modificador=normalizarToken(backup.modificador||'');restauroPendente=false;aguardaAcao=null;guia=null;conflito=null;salvarPerfil();mensagemMapa='Mapa anterior restaurado.'}
      }else if(a==='reset'){
        vinculos={};modificador='';camadaMapa=false;aguardaAcao=null;guia=null;conflito=null;
        mensagemMapa='Padr\u00e3o restaurado para este console.';salvarPerfil();
      }else if(a==='cancelar'){
        aguardaAcao=null;guia=null;conflito=null;mensagemMapa='Captura cancelada.';
      }
      desenharMapa();
      if(aguardaAcao!==null)mapeador.querySelector('[data-mapa="cancelar"]')?.focus();
    });
  }
  function avancarGuia(){
    if(guia&&++indiceGuia<guia.length){aguardaAcao=guia[indiceGuia];mensagemMapa=''}
    else{guia=null;aguardaAcao=null;mensagemMapa='Configura\u00e7\u00e3o salva. Voc\u00ea pode testar os bot\u00f5es.'}
    desenharMapa();
    if(aguardaAcao===null)mapeador?.querySelector('[data-mapa="teste"]')?.focus();
  }
  function atribuir(acao,t){
    vinculos[acao]=camadaMapa?[modificador,t]:t;
    conflito=null;mensagemMapa=naLGTv&&numeroDaTv(t)?'Bot\u00e3o salvo. Na LG, toque rapidamente no n\u00famero para evitar o atalho do sistema.':'Bot\u00e3o salvo.';salvarPerfil();
    if(guia){avancarGuia();return}
    aguardaAcao=null;desenharMapa();mapeador?.querySelector('[data-acao="'+acao+'"]')?.focus();
  }
  function vincularTecla(e){
    if(e.repeat)return;
    const tokens=tokensEvento(e),t=normalizarToken(tokens[0]);if(!t)return;
    capturada=tokens;setTimeout(()=>{if(capturada===tokens)capturada=[]},1500);
    if(aguardaAcao==='modificador'){
      if(Object.values(vinculos).some(v=>Array.isArray(v)&&normalizarToken(v[1])===t)){
        mensagemMapa='Essa tecla j\u00e1 \u00e9 usada em uma combina\u00e7\u00e3o. Escolha outra.';desenharMapa();return;
      }
      modificador=t;
      for(const [a,v] of Object.entries(vinculos))if(Array.isArray(v))vinculos[a]=[t,v[1]];
      aguardaAcao=null;mensagemMapa='Tecla de combina\u00e7\u00e3o salva. Ative a atribui\u00e7\u00e3o por combina\u00e7\u00e3o para us\u00e1-la.';
      salvarPerfil();desenharMapa();mapeador?.querySelector('[data-mapa="camada"]')?.focus();return;
    }
    if(t===modificador){mensagemMapa='Escolha outra tecla para a a\u00e7\u00e3o.';desenharMapa();return}
    const outros=[];
    for(const [a,lista] of Object.entries(padroes)){
      const n=Number(a);if(n===aguardaAcao)continue;
      const v=vinculoDe(a);
      const iguais=camadaMapa?Array.isArray(v)&&normalizarToken(v[0])===modificador&&tokens.includes(normalizarToken(v[1])):
        typeof v==='string'&&(Object.prototype.hasOwnProperty.call(vinculos,a)?tokens.includes(normalizarToken(v)):lista.some(x=>tokens.includes(normalizarToken(x))));
      if(iguais)outros.push(n);
    }
    if(outros.length){conflito={acao:aguardaAcao,token:t,outros};aguardaAcao=null;desenharMapa();mapeador?.querySelector('[data-mapa="confirmar"]')?.focus();return}
    atribuir(aguardaAcao,t);
  }
  function tokenVinculado(e){
    return tokensEvento(e).map(normalizarToken).find(t=>t===modificador||teclasControle.has(t)||teclasCombinadas.has(t))||'';
  }
  function teclaPressionada(tokens,mapa){
    for(const [t,valor] of mapa){const aliases=Array.isArray(valor)?valor:valor.tokens;if(aliases.some(a=>tokens.includes(a))||tokens.includes(t))return t}
    return '';
  }
  function acaoDaTecla(tokens,mod){
    if(tokens.some(t=>normalizarToken(t)===modificador))return null;
    if(mod)for(const t of tokens){const n=teclasCombinadas.get(normalizarToken(t));if(n!==undefined)return n}
    for(const t of tokens){const n=teclasControle.get(normalizarToken(t));if(n!==undefined)return n}
    return null;
  }
  function modificadorAtivo(){return !!modificador&&(pressionadas.has(modificador)||[...ponteirosJogo.values()].some(p=>p.modificador))}
  function atualizarAvisoTravas(){
    const fixas=new Set([...travadas,...(gestos?.fixos||[])]);
    if(travasSuspensas||!fixas.size){avisoTravas?.remove();avisoTravas=null;return}
    if(!avisoTravas){avisoTravas=document.createElement('div');avisoTravas.id='gx-tv-travas';player.append(avisoTravas)}
    const texto='Segurando: '+[...fixas].map(nomeAcao).join(' + ');
    if(avisoTravas.textContent!==texto)avisoTravas.textContent=texto;
  }
  function atualizarEntradas(){
    // Cada origem mantem seus botoes ate a propria soltura.
    const novas=new Set(travasSuspensas?[]:travadas);
    if(celularUsando&&!travasSuspensas&&!atalhoRetroCelular?.bloqueado){
      if(celularGenerico){for(let k=0;k<24;k++)if(celularBits&(1<<k))novas.add(k)}
      else {const ids=window.BalituControleCelular?.entradas||[];ids.forEach((id,i)=>{if(celularBits&(1<<i))novas.add(id)})}
    }
    if(castUsando&&!travasSuspensas)for(let k=0;k<24;k++)if(castBits[0]&(1<<k))novas.add(k);
    if(!travasSuspensas)for(let k=0;k<24;k++)if(layoutBits&(1<<k))novas.add(k);
    if(!travasSuspensas)for(const n of gestos?.fixos||[])novas.add(n);
    for(const a of gestos?.momentaneos.values()||[])for(const n of a)novas.add(n);
    for(const n of acoesPorTecla.values())if(n!==null)novas.add(n);
    for(const p of ponteirosPad.values())novas.add(p.acao);
    for(const p of ponteirosJogo.values())if(p.acao!==null)novas.add(p.acao);
    for(const n of pulsos.values())novas.add(n);
    for(const k of ativas)if(!novas.has(k)){enviar(k,0);ativas.delete(k)}
    for(const k of novas)if(!ativas.has(k)){enviar(k,1);ativas.add(k)}
    for(let k=0;k<24;k++){
      const on=castUsando&&!travasSuspensas&&!!(castBits[1]&(1<<k));
      if(on&&!castAtivos2.has(k)){enviar(k,1,1);castAtivos2.add(k)}
      else if(!on&&castAtivos2.has(k)){enviar(k,0,1);castAtivos2.delete(k)}
    }
    const eixos=[!travasSuspensas?(castUsando?castEixos[0]:celularUsando&&!atalhoRetroCelular?.bloqueado?celularEixos:[0,0]):[0,0],
      castUsando&&!travasSuspensas?castEixos[1]:[0,0]];
    for(let j=0;j<2;j++){
      if(eixos[j].some(Boolean)||eixosAplicados[j].some(Boolean)){
        try{mbEnviando++;BalituControles.aplicarEixos(motor()?.gameManager,...eixos[j],j)}catch{}finally{mbEnviando--}
      }
      eixosAplicados[j]=[...eixos[j]];
    }
  }
  function pulsarTV(k,duracao=140){
    const id=++contadorPulso;pulsos.set(id,k);atualizarEntradas();
    setTimeout(()=>{if(pulsos.delete(id))atualizarEntradas()},duracao);
  }
  const codigos={37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',13:'Enter',403:'Red',404:'Green',405:'Yellow',406:'Blue',461:'Back'};
  const nomeTecla=e=>codigos[e.keyCode]||((e.key==='GoBack'||e.key==='BrowserBack')?'Back':e.key);
  const consumir=e=>{e.preventDefault();e.stopImmediatePropagation()};
  const motor=()=>window.EJS_emulator;
  const enviar=(k,v,jogador=0)=>{
    // Select, Start e ações enquanto Select está segurado passam pelo gancho comum
    // para manter o modificador e o atalho Select + Start em controles virtuais.
    const observarSelect=Number(jogador)===0&&(Number(k)===2||Number(k)===3||mbSelectFisico);
    const pularGancho=!observarSelect;if(pularGancho)mbEnviando++;
    try{motor()?.gameManager?.simulateInput(jogador,k,window.BalituControles?.valor(k,v)??v)}catch{}finally{if(pularGancho)mbEnviando--}
  };
  function teclaNativaDoJogo(e){
    const controles=motor()?.controls?.[0],codigo=e.keyCode;
    if(!controles||!codigo)return false;
    for(let i=0;i<24;i++)if(controles[i]?.value===codigo)return true;
    return false;
  }
  const soltar=(preservarTravas=false)=>{
    atalhoRetroCelular?.limpar();celularBits=0;castBits=[0,0];padLayout?.limpar();
    pressionadas.clear();acoesPorTecla.clear();ponteirosJogo.clear();pulsos.clear();gestos?.limpar(preservarTravas);
    for(const p of ponteirosPad.values())p.botao.classList.remove('ativo');
    ponteirosPad.clear();teclasTeste.clear();ponteirosTeste.clear();if(modoTeste)atualizarTeste();
    if(!preservarTravas)travadas.clear();
    atualizarEntradas();atualizarAvisoTravas();capturada=[];
  };
  const focarJogo=()=>{jogo.tabIndex=-1;jogo.focus({preventScroll:true})};
  function abrirRetroCelular(){
    const api=retroMenuDisponivel(document);if(!api)return null;
    let aviso='';
    if(!retroTVAtivo){
      retroTVAtivo=true;try{localStorage.setItem('balitu-tv-retro','1')}catch{}
      proximaFotoTV=0;tirarFotoRetro();vigiarRetroNoPad();
      aviso='Histórico ativado agora. Continue jogando para criar pontos.';
    }
    api.open({central:true,aviso});return api.isOpen()?api:null;
  }
  function bitsRetroCelular(v){
    if(!celularGenerico)return v;
    const a=window.BalituControles?.tv(currentGame?.core)?.acoes||[],ids=[4,5,6,7,a[0],a[1],3,2];
    return ids.reduce((n,id,i)=>n|(Number.isInteger(id)&&(v&(1<<id))?1<<i:0),0);
  }
  let nitido=true,padAtivo=false,pad=null;
  try{nitido=localStorage.getItem('balitu-tv-pixels')!=='off';padAtivo=localStorage.getItem('balitu-tv-pad')==='on'}catch{}
  function atualizarPad(){
    if(pad){
      padLayout?.destruir();padLayout=null;layoutBits=0;
      for(const [id,p] of ponteirosPad)if(pad.contains(p.botao))ponteirosPad.delete(id);
      atualizarEntradas();pad.remove();pad=null;
    }
    if(!padAtivo||!gameStartedAt||controleFisicoConectado||celularUsando||castUsando)return;
    pad=document.createElement('div');pad.id='gx-tv-pad';
    if(window.BalituLayoutControle?.ler(currentGame?.core)){
      pad.classList.add('bl-host');player.append(pad);
      padLayout=window.BalituLayoutControle.montar({raiz:pad,core:currentGame?.core,aoEntrada:v=>{layoutBits=v;atualizarEntradas()}});
      return;
    }
    const pressionar=(b,k)=>{
      b.tabIndex=-1;b.type='button';
      b.addEventListener('pointerdown',e=>{
        e.preventDefault();e.stopPropagation();
        try{b.setPointerCapture(e.pointerId)}catch{}
        ponteirosPad.set(e.pointerId,{acao:k,botao:b});b.classList.add('ativo');atualizarEntradas();
      });
      const soltarBotao=e=>{
        const p=ponteirosPad.get(e.pointerId);if(!p||p.botao!==b)return;
        ponteirosPad.delete(e.pointerId);
        if(![...ponteirosPad.values()].some(x=>x.botao===b))b.classList.remove('ativo');
        atualizarEntradas();
      };
      b.addEventListener('pointerup',soltarBotao);b.addEventListener('pointercancel',soltarBotao);b.addEventListener('lostpointercapture',soltarBotao);
    };
    const perfil=window.BalituControles;
    const lista=perfil?.itens(currentGame?.core,true)||[];
    for(const grupo of ['direcao','acoes','centro','ombros','analogo']){
      let itens=lista.filter(x=>x.grupo===grupo);
      if(grupo==='direcao')itens=[4,6,5,7].map(id=>itens.find(x=>x.id===id)).filter(Boolean);
      if(!itens.length)continue;
      const caixa=document.createElement('div');caixa.className='gx-tv-pad-'+grupo;
      if(grupo==='acoes'&&perfil?.luta(currentGame?.core))caixa.classList.add('gx-tv-pad-luta');
      for(const {nome,id} of itens){const b=document.createElement('button');b.textContent=perfil?.curto(currentGame?.core,id)||nome;b.title=nome;b.setAttribute('aria-label',nome);pressionar(b,id);caixa.append(b)}
      pad.append(caixa);
    }
    player.append(pad);
  }
  function atualizarControleExterno(){
    const externo=controleFisicoConectado||celularUsando||castUsando;
    player.classList.toggle('gx-controle-externo',externo);
    atualizarPad();
  }
  function verificarControleFisico(){
    let conectado=false;
    try{conectado=Array.from(navigator.getGamepads?.()||[]).some(g=>g?.connected)}catch{}
    if(conectado===controleFisicoConectado)return;
    controleFisicoConectado=conectado;atualizarControleExterno();
  }
  window.addEventListener('gamepadconnected',verificarControleFisico);
  window.addEventListener('gamepaddisconnected',verificarControleFisico);
  const vigiaGamepad=setInterval(verificarControleFisico,1200);
  window.addEventListener('pagehide',()=>clearInterval(vigiaGamepad),{once:true});
  function aplicarImagem(){
    const core=currentGame?.core||'';
    player.classList.toggle('gx-tv-pixel',nitido&&/^(nes|snes|gb|gbc|gba|segaMD|segaGG|atari2600)$/i.test(core));
  }
  function fechar(retomar=true){
    if(!painel)return;
    painel._pararIcones?.();
    painel.remove();painel=null;
    if(retomar&&!estavaPausado){try{motor()?.play?.()}catch{}}
    if(!retomar)travadas.clear();
    travasSuspensas=false;atualizarEntradas();atualizarAvisoTravas();
    if(retomar)focarJogo();
    else if(anterior?.isConnected)anterior.focus({preventScroll:true});
  }
  function abrir(){
    if(painel||!gameStartedAt)return;
    travasSuspensas=true;soltar(true);anterior=document.activeElement;estavaPausado=!!motor()?.paused;
    if(!estavaPausado)try{motor()?.pause?.()}catch{}
    painel=document.createElement('div');painel.id='gx-tv-menu';painel.setAttribute('role','dialog');
    painel.setAttribute('aria-modal','true');painel.setAttribute('aria-label','Controle da TV');
    painel.innerHTML='<div class="gx-tv-card"><h2>Controle da TV</h2><p>Configure os bot\u00f5es do controle e teste cada a\u00e7\u00e3o no mapa. Voltar abre ou fecha este menu.</p><div class="gx-tv-actions"><button data-tv="resume">\u25b6 Continuar</button><button data-tv="pixels">Pixels n\u00edtidos</button><button data-tv="pad">Bot\u00f5es na tela</button><button data-tv="exit">Sair e salvar</button></div></div>';
    const acoes=painel.querySelector('.gx-tv-actions');
    const ancora=acoes.querySelector('[data-tv="pixels"]');
    for(const [id,nome] of acoesDoJogo().filter(([id])=>id<4||id>7)){
      const b=document.createElement('button');b.type='button';b.dataset.tv=String(id);b.textContent=nome;ancora.before(b);
    }
    const fps=document.createElement('button');fps.type='button';fps.dataset.tv='fps';rotuloFps(fps);
    acoes.querySelector('[data-tv="resume"]').after(fps);
    const mapear=document.createElement('button');mapear.type='button';mapear.dataset.tv='mapear';mapear.textContent='Mapear controle';fps.after(mapear);
    if(currentGame?.core&&window.BalituControleCelular){
      const b=document.createElement('button');b.type='button';b.dataset.tv='celular';b.textContent=controleCelular?'Controle do celular':'Jogar com celular';mapear.after(b);
    }
    if(window.BalituControleCelular?.abrirDupla){
      const b=document.createElement('button');b.type='button';b.dataset.tv='dupla';b.textContent='Controles dos jogadores';mapear.after(b);
    }
    if(window.BalituLayoutControle){
      const b=document.createElement('button');b.type='button';b.dataset.tv='posicionar';b.textContent='Posicionar botões na tela';mapear.after(b);
    }
    const segurar=document.createElement('button');segurar.type='button';segurar.dataset.tv='travas';segurar.textContent='Segurar bot\u00f5es';mapear.after(segurar);
    const av=document.createElement('button');av.type='button';av.dataset.tv='avancado';av.textContent='Avan\u00e7ado';av.setAttribute('aria-pressed',String(!!window.balituAvancadoAtivo?.()));segurar.after(av);
    if(gestos){
      const b=document.createElement('button');b.type='button';b.dataset.tv='gestos';b.textContent='Gestos do controle';av.after(b);
    }
    if(window.balituAvancadoAtivo?.()){
      const barra=document.createElement('button');barra.type='button';barra.dataset.tv='barra-avancada';barra.textContent='Abrir barra avan\u00e7ada';av.after(barra);
    }
    const leve=document.createElement('button');leve.type='button';leve.dataset.tv='leve';
    const nomeLeve=()=>{leve.textContent='Modo leve '+(modoLeveTV?'· ligado':'· desligado');leve.setAttribute('aria-pressed',String(modoLeveTV))};
    nomeLeve();acoes.append(leve);
    const grafico=document.createElement('button');grafico.type='button';grafico.dataset.tv='graficos';
    const nomeGrafico=()=>{grafico.textContent='Gráficos compatíveis '+(graficosCompatTV?'· ligados':'· desligados');grafico.setAttribute('aria-pressed',String(graficosCompatTV))};
    nomeGrafico();acoes.append(grafico);
    const retro=document.createElement('button');retro.type='button';retro.dataset.tv='retro';
    const nomeRetro=()=>{retro.textContent='Retroceder '+(retroTVAtivo?'· ligado':'· desligado');retro.setAttribute('aria-pressed',String(retroTVAtivo))};
    nomeRetro();acoes.append(retro);
    const dados=document.createElement('p');dados.setAttribute('role','status');
    dados.textContent='O modo leve e os gráficos compatíveis entram em vigor ao abrir o jogo novamente.';
    acoes.after(dados);
    const area=document.createElement('section');area.className='gx-tv-travas-area';area.hidden=true;
    area.innerHTML='<h3>Segurar bot\u00f5es</h3><p>Escolha os bot\u00f5es que devem ficar pressionados ao continuar o jogo. Voc\u00ea pode selecionar mais de um.</p><div class="gx-tv-actions"></div><div class="gx-tv-actions"><button type="button" data-tv="soltar-travas">Soltar todos</button><button type="button" data-tv="fechar-travas">Fechar lista</button></div>';
    const listaTravas=area.querySelector('.gx-tv-actions');
    for(const [k,nome] of window.BalituControles?.listar(currentGame?.core,true)||acoesDoJogo()){
      const b=document.createElement('button');b.type='button';b.dataset.trava=String(k);b.textContent=nome;listaTravas.append(b);
    }
    const atualizarTravas=()=>{
      for(const b of listaTravas.querySelectorAll('[data-trava]'))b.setAttribute('aria-pressed',String(travadas.has(Number(b.dataset.trava))));
      segurar.textContent='Segurar bot\u00f5es'+(travadas.size?' \u00b7 '+travadas.size+' ativo(s)':'');
      segurar.setAttribute('aria-expanded',String(!area.hidden));
    };
    atualizarTravas();dados.after(area);
    player.append(painel);
    const px=painel.querySelector('[data-tv="pixels"]');px.setAttribute('aria-pressed',String(nitido));px.textContent='Pixels nítidos '+(nitido?'· ligado':'· desligado');
    const pb=painel.querySelector('[data-tv="pad"]');pb.setAttribute('aria-pressed',String(padAtivo));pb.textContent='Botões na tela '+(padAtivo?'· ligados':'· desligados');
    if(window.BalituMenuIcones){
      const decorar=()=>{if(painel)for(const linha of painel.querySelectorAll('.gx-tv-actions'))window.BalituMenuIcones.grupo(linha)};
      decorar();
      const vigia=new MutationObserver(decorar);
      vigia.observe(painel,{childList:true,characterData:true,subtree:true});
      painel._pararIcones=()=>vigia.disconnect();
    }
    painel.addEventListener('click',e=>{
      const trava=e.target.closest('[data-trava]');
      if(trava){
        const k=Number(trava.dataset.trava);if(travadas.has(k))travadas.delete(k);else travadas.add(k);
        atualizarTravas();return;
      }
      const b=e.target.closest('[data-tv]');if(!b)return;
      const a=b.dataset.tv;
      if(a==='resume'){fechar();return}
      if(a==='fps'){alternarFps();rotuloFps(b);fechar();return}
      if(a==='mapear'){abrirMapa();return}
      if(a==='celular'){
        controleCast?.desconectar();
        if(controleCelular){controleCelular.mostrar();return}
        celularGenerico=String(currentGame?.core).toLowerCase()!=='nes';
        controleCelular=window.BalituControleCelular.abrirTV({
          raiz:player,core:currentGame?.core||'nes',aoEntrada:v=>{celularBits=v;if(celularUsando&&!travasSuspensas)atalhoRetroCelular?.receber(bitsRetroCelular(v));atualizarEntradas()},
          aoEixos:(x,y)=>{celularEixos=[x,y];atualizarEntradas()},
          aoJogar:()=>{celularUsando=true;fechar()},
          aoFim:()=>{controleCelular=null;celularUsando=false;celularBits=0;celularEixos=[0,0];celularGenerico=false;atalhoRetroCelular?.limpar();atualizarEntradas();const b=painel?.querySelector('[data-tv="celular"]');if(b)b.textContent='Jogar com celular'}
        });return;
      }
      if(a==='dupla'){
        controleCelular?.desconectar();
        if(controleCast){controleCast.mostrar();return}
        controleCast=window.BalituControleCelular.abrirDupla({raiz:player,core:currentGame?.core||'nes',permitirLocal:navigator.maxTouchPoints>0,
          aoEntrada:(j,v)=>{castBits[j]=v;atualizarEntradas()},
          aoEixos:(j,x,y)=>{castEixos[j]=[x,y];atualizarEntradas()},
          aoJogar:local=>{castUsando=true;player.classList.toggle('gx-chromecast-local',local);if(local&&padAntesCast===null){padAntesCast=padAtivo;padAtivo=true;atualizarPad()}else if(!local&&padAntesCast!==null){padAtivo=padAntesCast;padAntesCast=null;atualizarPad()}fechar();atualizarEntradas()},
          aoFim:()=>{controleCast=null;castUsando=false;castBits=[0,0];castEixos=[[0,0],[0,0]];player.classList.remove('gx-chromecast-local');if(padAntesCast!==null){padAtivo=padAntesCast;padAntesCast=null;atualizarPad()}atualizarEntradas()}});return;
      }
      if(a==='posicionar'){
        window.BalituLayoutControle.editar({core:currentGame?.core||'nes',raiz:document.fullscreenElement||player,referencia:pad||player,
          aoSalvar:()=>{
            if(!modoChromecast){padAtivo=true;try{localStorage.setItem('balitu-tv-pad','on')}catch{}}
            atualizarPad();const b=painel?.querySelector('[data-tv="pad"]');if(b){b.setAttribute('aria-pressed',String(padAtivo));b.textContent='Botões na tela '+(padAtivo?'· ligados':'· desligados')}
          }});
        return;
      }
      if(a==='gestos'&&gestos){gestos.abrir(()=>painel?.querySelector('[data-tv="gestos"]')?.focus());return}
      if(a==='travas'){area.hidden=!area.hidden;atualizarTravas();if(!area.hidden)listaTravas.querySelector('button')?.focus();return}
      if(a==='fechar-travas'){area.hidden=true;atualizarTravas();segurar.focus();return}
      if(a==='soltar-travas'){travadas.clear();atualizarTravas();return}
      if(a==='avancado'){fechar();window.balituAlternarAvancado?.();return}
      if(a==='barra-avancada'){fechar();window.balituFocarBarraAvancada?.();return}
      if(a==='leve'){
        try{localStorage.setItem('balitu-tv-modo-leve',modoLeveTV?'0':'1');modoLeveTV=!modoLeveTV;nomeLeve();dados.textContent='Preferência salva. Saia e abra o jogo novamente para aplicar.'}
        catch{dados.textContent='Não foi possível salvar a preferência neste navegador.'}
        return;
      }
      if(a==='graficos'){
        try{localStorage.setItem('balitu-tv-graficos',graficosCompatTV?'auto':'compatível');graficosCompatTV=!graficosCompatTV;nomeGrafico();dados.textContent='Preferência salva. Saia e abra o jogo novamente para aplicar.'}
        catch{dados.textContent='Não foi possível salvar a preferência neste navegador.'}
        return;
      }
      if(a==='retro'){
        try{
          localStorage.setItem('balitu-tv-retro',retroTVAtivo?'0':'1');
          retroTVAtivo=!retroTVAtivo;
          if(!retroTVAtivo)fotosRetro=[];
          nomeRetro();vigiarRetroNoPad();
          dados.textContent=retroTVAtivo?'Retroceder ligado. Os pontos temporários serão guardados ao continuar.':'Retroceder desligado para poupar memória. Os salvamentos da conta continuam ativos.';
        }catch{dados.textContent='Não foi possível salvar a preferência neste navegador.'}
        return;
      }
      if(a==='pixels'){nitido=!nitido;try{localStorage.setItem('balitu-tv-pixels',nitido?'on':'off')}catch{}aplicarImagem();b.setAttribute('aria-pressed',String(nitido));b.textContent='Pixels nítidos '+(nitido?'· ligado':'· desligado');return}
      if(a==='pad'){padAtivo=!padAtivo;try{localStorage.setItem('balitu-tv-pad',padAtivo?'on':'off')}catch{}atualizarPad();b.setAttribute('aria-pressed',String(padAtivo));b.textContent='Botões na tela '+(padAtivo?'· ligados':'· desligados');return}
      if(a==='exit'){controleCelular?.desconectar();controleCast?.desconectar();soltar();fechar(false);$('#exitGame').click();return}
      const k=Number(a);fechar();pulsarTV(k);
    });
    painel.querySelector('button').focus();
  }
  teclaMenu.onclick=abrir;
  window.addEventListener('balitu-tv-jogando',()=>{soltar();gestos?.carregar(currentGame?.core);player.classList.add('gx-tv-jogo-ativo');carregarPerfil();aplicarImagem();atualizarPad()});
  window.addEventListener('pagehide',()=>{controleCelular?.desconectar();controleCast?.desconectar()});
  const jogoEmFoco=()=>!!gameStartedAt&&!player.hidden&&!painel&&!mapeador&&!gestos?.aberto&&!document.getElementById('jj-volume')&&!document.getElementById('gxMenuJogoPainel');
  // O OK do controle pode chegar como ponteiro no navegador da TV.
  // Cada ponteiro e cada tecla mantem sua propria acao ate a soltura.
  const coresDigitaisTV=/^(nes|snes|gb|gbc|gba|segaMD|segaMS|segaGG|atari2600)$/i;
  if(window.PointerEvent){
    document.addEventListener('pointerdown',e=>{
      if(!jogoEmFoco()||!motor()?.gameManager||e.button!==0||e.pointerType==='touch'||!jogo.contains(e.target)||!e.target.closest?.('canvas'))return;
      const tokens=['c:13','k:Enter'];
      if(gestos?.processar('ok','down','p:'+e.pointerId,tokens)){
        try{e.target.setPointerCapture(e.pointerId)}catch{}
        consumir(e);return;
      }
      if(!coresDigitaisTV.test(currentGame?.core||''))return;
      const ehMod=!!modificador&&tokens.some(t=>normalizarToken(t)===modificador);
      const acao=acaoDaTecla(tokens,modificadorAtivo());
      if(!ehMod&&acao===null)return;
      if(!ponteirosJogo.has(e.pointerId)){ponteirosJogo.set(e.pointerId,{acao,modificador:ehMod});atualizarEntradas()}
      e.preventDefault();e.stopImmediatePropagation();
    },true);
    const soltarPonteiro=e=>{
      if(gestos?.processar('ok',e.type==='pointerup'?'up':'cancelar','p:'+e.pointerId)){consumir(e);return}
      if(!ponteirosJogo.delete(e.pointerId))return;
      atualizarEntradas();e.preventDefault();e.stopImmediatePropagation();
    };
    window.addEventListener('pointerup',soltarPonteiro,true);
    window.addEventListener('pointercancel',soltarPonteiro,true);
    window.addEventListener('lostpointercapture',soltarPonteiro,true);
  }
  document.addEventListener('contextmenu',e=>{
    if(jogoEmFoco()&&(player.contains(e.target)||e.target===document.body)){e.preventDefault();e.stopImmediatePropagation()}
  },true);
  for(const tipo of ['selectstart','dragstart'])document.addEventListener(tipo,e=>{
    if(jogoEmFoco()&&jogo.contains(e.target)){e.preventDefault();e.stopImmediatePropagation()}
  },true);
  let perdaFocoTimer=0;
  window.addEventListener('blur',()=>{clearTimeout(perdaFocoTimer);perdaFocoTimer=setTimeout(()=>{if(document.hidden||!document.hasFocus())soltar()},100)});
  window.addEventListener('focus',()=>clearTimeout(perdaFocoTimer));
  window.addEventListener('pagehide',()=>soltar());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)soltar()});
  function navegarPagina(e,k){
    const ativo=document.activeElement;
    if(ativo?.matches('input,textarea,select,[contenteditable="true"]'))return;
    const escopo=player.hidden?document:(document.querySelector('.gx-continuar')||
      (!gameStartedAt?player:(document.activeElement?.closest('.gx-player-top')||player)));
    const lista=[...escopo.querySelectorAll('a[href],button:not([disabled]),summary')].filter(el=>{
      if(el.closest('#gx-tv-pad'))return false;
      const r=el.getBoundingClientRect(),css=getComputedStyle(el);
      return r.width>0&&r.height>0&&css.visibility!=='hidden'&&css.display!=='none'&&!el.closest('[hidden]');
    });
    if(k==='Enter'){
      if(lista.includes(ativo)){consumir(e);if(!e.repeat)ativo.click()}
      return;
    }
    if(!k.startsWith('Arrow')||!lista.length)return;
    const r=ativo?.getBoundingClientRect(),dx=k==='ArrowRight'?1:k==='ArrowLeft'?-1:0,dy=k==='ArrowDown'?1:k==='ArrowUp'?-1:0;
    let destino=null,melhor=Infinity;
    if(!lista.includes(ativo)){
      destino=lista.find(el=>{const b=el.getBoundingClientRect();return b.right>0&&b.left<innerWidth&&b.bottom>0&&b.top<innerHeight});
    }else{
      const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
      for(const el of lista){
        if(el===ativo)continue;
        const b=el.getBoundingClientRect(),vx=(b.left+b.right)/2-x,vy=(b.top+b.bottom)/2-y;
        const frente=vx*dx+vy*dy,lado=Math.abs(vx*dy-vy*dx);
        if(frente<4)continue;
        const nota=frente+lado*3+lado*lado/Math.max(30,frente);
        if(nota<melhor){melhor=nota;destino=el}
      }
    }
    if(destino){consumir(e);destino.focus({preventScroll:true});destino.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'})}
  }
  function navegarPainel(e,k,raiz){
      if(document.activeElement?.matches('input[type="range"]')&&(k==='ArrowLeft'||k==='ArrowRight')){
        e.stopImmediatePropagation();return;
      }
      if(k==='Enter'){consumir(e);if(!e.repeat)document.activeElement?.click();return}
      if(k?.startsWith('Arrow')){
        consumir(e);
        const bs=[...raiz.querySelectorAll('button:not([disabled]):not([hidden]),input:not([type="hidden"]):not([disabled]),select:not([disabled]),a.ejs_button,.ejs_settings_main_bar,.ejs_option_row')].filter(b=>!b.closest('[hidden]')&&b.getClientRects().length),atual=document.activeElement,r=atual?.getBoundingClientRect();
        for(const b of bs)if(!b.matches('button,input,select,a[href]')&&!b.hasAttribute('tabindex'))b.tabIndex=-1;
        if(!bs.includes(atual)||!r){bs[0]?.focus();return}
        const dx=k==='ArrowRight'?1:k==='ArrowLeft'?-1:0,dy=k==='ArrowDown'?1:k==='ArrowUp'?-1:0;
        let destino=null,nota=Infinity;
        for(const b of bs){
          if(b===atual)continue;
          const s=b.getBoundingClientRect(),vx=(s.left+s.right-r.left-r.right)/2,vy=(s.top+s.bottom-r.top-r.bottom)/2;
          const frente=vx*dx+vy*dy,lado=Math.abs(vx*dy-vy*dx);
          if(frente<4)continue;
          const custo=frente+lado*3;
          if(custo<nota){nota=custo;destino=b}
        }
        destino?.focus({preventScroll:true});destino?.scrollIntoView({block:'nearest',inline:'nearest'});return;
      }
  }
  function painelNativoAvancado(){
    if(!window.balituAvancadoAtivo?.())return null;
    const emu=motor();if(!emu)return null;
    if(emu.settingsMenuOpen)return emu.settingsMenu;
    return [emu.currentPopup,emu.controlMenu,emu.cheatMenu,emu.netplayMenu].find(el=>el?.getClientRects().length&&getComputedStyle(el).display!=='none')||null;
  }
  function focarPainelNativo(raiz){
    const b=[...raiz.querySelectorAll('button:not([disabled]),input:not([type="hidden"]):not([disabled]),a.ejs_button,.ejs_settings_main_bar,.ejs_option_row')].find(el=>!el.closest('[hidden]')&&el.getClientRects().length);
    if(b){if(!b.matches('button,input,a[href]'))b.tabIndex=-1;b.focus({preventScroll:true})}
  }
  document.addEventListener('click',e=>{
    if(!window.balituAvancadoAtivo?.()||!e.target.closest?.('.ejs_menu_bar,.ejs_popup_container,.ejs_settings_parent'))return;
    const antes=painelNativoAvancado();
    requestAnimationFrame(()=>{
      const depois=painelNativoAvancado();
      if(depois&&(depois!==antes||!document.activeElement?.getClientRects().length))focarPainelNativo(depois);
      else if(antes&&!depois)window.balituFocarBarraAvancada?.();
    });
  },true);
  window.addEventListener('keydown',e=>{
    if(e.target?.closest?.('.bl-editor'))return;
    const k=nomeTecla(e),tokens=tokensEvento(e);
    if(controleCast?.elemento){
      if(k==='Back'||k==='Escape'){consumir(e);controleCast.fecharTela();painel?.querySelector('[data-tv="dupla"]')?.focus();return}
      navegarPainel(e,k,controleCast.elemento);return;
    }
    if(controleCelular?.elemento){
      if(k==='Back'||k==='Escape'){consumir(e);controleCelular.fecharTela();painel?.querySelector('[data-tv="celular"]')?.focus();return}
      navegarPainel(e,k,controleCelular.elemento);return;
    }
    if(gestos?.tecla(e,k))return;
    if(jogoEmFoco()&&(k==='ContextMenu'||k==='Apps'||e.keyCode===93||(e.shiftKey&&k==='F10'))){consumir(e);return}
    if(capturada.some(t=>tokens.includes(t))){consumir(e);return}
    const capturaNativa=motor()?.controlPopup?.parentElement?.parentElement;
    if(capturaNativa&&!capturaNativa.hasAttribute('hidden')&&capturaNativa.getClientRects().length)return;
    const nativo=painelNativoAvancado();
    if(nativo&&!painel&&!mapeador){
      if(k==='Back'||k==='Escape'){
        consumir(e);const emu=motor();
        if(emu.settingsMenuOpen)emu.closeSettingsMenu?.();
        else if(emu.currentPopup)emu.closePopup?.();
        else [...nativo.querySelectorAll('a.ejs_button')].at(-1)?.click();
        requestAnimationFrame(()=>window.balituFocarBarraAvancada?.());return;
      }
      navegarPainel(e,k,nativo);return;
    }
    const barraAvancada=e.target?.closest?.('#player.gx-avancado .ejs_menu_bar');
    if(barraAvancada&&!painel&&!mapeador){
      if(k==='Back'||k==='Escape'){consumir(e);focarJogo();return}
      navegarPainel(e,k,barraAvancada);return;
    }
    const volume=document.getElementById('jj-volume');
    if(volume){
      if(k==='Back'||k==='Escape'){consumir(e);volume.fechar?.();document.querySelector('.jj-menu-ejs')?.focus();return}
      navegarPainel(e,k,volume);return;
    }
    if(mapeador){
      if(k==='Back'||k==='Escape'){
        consumir(e);
        if(modoTeste){modoTeste=false;teclasTeste.clear();ponteirosTeste.clear();desenharMapa();mapeador.querySelector('[data-mapa="teste"]')?.focus()}
        else if(aguardaAcao!==null||conflito){aguardaAcao=null;guia=null;conflito=null;mensagemMapa='Captura cancelada.';desenharMapa();mapeador.querySelector('[data-mapa="guia"]')?.focus()}
        else fecharMapa();
        return;
      }
      if(modoTeste){
        consumir(e);if(!e.repeat&&tokens.length){teclasTeste.set(normalizarToken(tokens[0]),tokens);atualizarTeste()}
        return;
      }
      if(aguardaAcao!==null){consumir(e);vincularTecla(e);return}
      navegarPainel(e,k,mapeador);return;
    }
    if(painel){
      if(k==='Back'||k==='Escape'){consumir(e);fechar();return}
      navegarPainel(e,k,painel);return;
    }
    if(player.hidden){if(typeof k==='string')navegarPagina(e,k);return}
    if(!gameStartedAt){if(typeof k==='string')navegarPagina(e,k);return}
    if(k==='Back'||k==='Escape'){consumir(e);if(!e.repeat)abrir();return}
    if(!acoesPorTecla.size&&!ponteirosJogo.size&&e.target?.closest?.('.gx-player-top')){if(typeof k==='string')navegarPagina(e,k);return}
    if(jogoEmFoco()&&!e.target?.closest?.('.gx-player-top,.ejs_menu_bar,.ejs_popup_container,.ejs_settings_parent')){
      const f=gestos?.fonte(tokens);
      if(f&&gestos.processar(f,'down','t:'+f,tokens)){consumir(e);return}
    }
    const tecla=tokenVinculado(e);
    if(!tecla||!motor()?.gameManager){
      if(teclaNativaDoJogo(e))consumir(e);
      return;
    }
    consumir(e);
    if(!pressionadas.has(tecla)){
      const mod=modificadorAtivo();
      pressionadas.set(tecla,tokens);
      acoesPorTecla.set(tecla,acaoDaTecla(tokens,mod));
      atualizarEntradas();
    }
  },true);
  window.addEventListener('keyup',e=>{
    const k=nomeTecla(e),tokens=tokensEvento(e);
    const f=gestos?.fonte(tokens);
    if(f&&gestos.processar(f,'up','t:'+f,tokens)){consumir(e);return}
    if(gestos?.aberto&&['Enter','Back','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){consumir(e);return}
    if(capturada.some(t=>tokens.includes(t))){consumir(e);capturada=[];return}
    if(mapeador&&modoTeste){
      consumir(e);const t=teclaPressionada(tokens,teclasTeste);if(t)teclasTeste.delete(t);atualizarTeste();return;
    }
    const t=teclaPressionada(tokens,pressionadas);
    if(t){consumir(e);pressionadas.delete(t);acoesPorTecla.delete(t);atualizarEntradas()}
    else if(gameStartedAt&&!painel&&!mapeador&&!e.target?.closest?.('.gx-player-top')&&tokenVinculado(e))consumir(e);
    else if(gameStartedAt&&!painel&&!mapeador&&!e.target?.closest?.('.gx-player-top')&&teclaNativaDoJogo(e))consumir(e);
    else if(painel&&['Enter','Back','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))consumir(e);
  },true);
}

// Recepção iniciada explicitamente no navegador da TV. O progresso só é liberado após a restauração.
if(perfilTVEmulacao&&window.BalituTransmissaoTV&&parametrosTV.get('receber')==='1'){
  const pressionados=new Set();
  const entrada=mask=>{
    const gm=window.EJS_emulator?.gameManager;
    for(let k=0;k<24;k++){
      const on=!!(mask&(1<<k));if(on===pressionados.has(k))continue;
      if(on)pressionados.add(k);else pressionados.delete(k);
      try{mbEnviando++;gm?.simulateInput(0,k,window.BalituControles?.valor(k,on)??Number(on))}catch{}finally{mbEnviando--}
    }
  };
  setTimeout(()=>window.BalituTransmissaoTV.abrirRecepcao({
    iniciar:(g,estado,pronto,falhou)=>{
      if(currentGame){falhou(Error('Feche a partida atual antes de receber outra.'));return}
      selected=g;games.set(g.id,g);void play(false,false,{estado,pronto,falhou}).catch(falhou);
    },entrada,eixos:(x,y)=>{try{mbEnviando++;BalituControles.aplicarEixos(window.EJS_emulator?.gameManager,x,y)}catch{}finally{mbEnviando--}},
    salvar:bytes=>salvarPontoTransmissao(currentGame,bytes),pausar:()=>{entrada(0);try{BalituControles.aplicarEixos(window.EJS_emulator?.gameManager,0,0)}catch{}clearInterval(saveTimer);window.EJS_emulator?.pause?.()},
    estado:()=>estadoDoJogo()?.slice(),retomar:()=>{window.EJS_emulator?.play?.();clearInterval(saveTimer);saveTimer=setInterval(()=>saveGame(false),60000)},
    parar:()=>{entrada(0);try{BalituControles.aplicarEixos(window.EJS_emulator?.gameManager,0,0)}catch{}saveBlocked=true;clearInterval(saveTimer);gameStartedAt=0;window.EJS_emulator?.pause?.()}
  }),0);
}
