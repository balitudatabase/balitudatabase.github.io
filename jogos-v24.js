// Arcade (FB Alpha/FBNeo) reconhece o jogo pelo NOME do arquivo (ex.: 1944.zip) e o EmulatorJS usa o fim do endereço como nome.
// Por isso o endereço termina com "&n=/1944.zip" (o servidor ignora o "n"); os outros videogames não precisam.
function arcadeNome(g){if(!/^fbalpha|^fbneo|^arcade|^mame/.test(g.core||''))return '';try{const b=String(g.id).replace(/-/g,'+').replace(/_/g,'/');const p=new TextDecoder().decode(Uint8Array.from(atob(b+'==='.slice((b.length+3)%4)),c=>c.charCodeAt(0)));const n=p.split(/[\\/]/).pop();return /^[\w.-]+\.zip$/i.test(n)?'&n=/'+n:''}catch{return ''}}
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={'Super Nintendo':'🟣','Nintendo (NES)':'🔴','Nintendo 64':'🟢','Game Boy':'🟩','Game Boy Color':'🟨','Game Boy Advance':'🟪','Mega Drive':'⚫','PlayStation':'🔵','Sega Game Gear':'⬛','Atari 2600':'🟫','Arcade CPS1':'🕹️','Arcade CPS2':'🕹️','Arcade CPS3':'🕹️'};
let consoleName='',offset=0,total=0,selected=null,searchTimer=null,objectUrl=null,games=new Map();
let gameLibrary={recent:[],favorites:{},dismissed:{}},libraryPromise=null,libraryError='',meusToken=0;
const favs=()=>Object.keys(gameLibrary.favorites||{}),favDados=()=>gameLibrary.favorites||{};
function apiBiblioteca(body){return fetch('/api/games/library',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Não foi possível sincronizar seus jogos.');return d})}
function legadoLocal(){const ler=(key,defaultValue)=>{try{return JSON.parse(localStorage.getItem(key)||JSON.stringify(defaultValue))}catch{return defaultValue}};const recentes=ler('balitu-jogos-recentes',[]),favoritos=ler('balitu-games-favoritos',[]),dados=ler('balitu-games-favoritos-dados',{}),dispensados=ler('balitu-jogos-dispensados',{}),favorites={};for(const id of favoritos)favorites[id]=dados[id]||{id};return {recent:Array.isArray(recentes)?recentes:[],favorites,dismissed:dispensados&&typeof dispensados==='object'?dispensados:{}}}
async function carregarBiblioteca(forcar=false){if(libraryPromise&&!forcar)return libraryPromise;libraryPromise=(async()=>{let cloud=await apiBiblioteca();const legado=legadoLocal(),temLegado=legado.recent.length||Object.keys(legado.favorites).length||Object.keys(legado.dismissed).length;if(temLegado){cloud=await apiBiblioteca({action:'merge',library:legado});['balitu-jogos-recentes','balitu-games-favoritos','balitu-games-favoritos-dados','balitu-jogos-dispensados'].forEach(k=>localStorage.removeItem(k))}gameLibrary={recent:Array.isArray(cloud.recent)?cloud.recent:[],favorites:cloud.favorites||{},dismissed:cloud.dismissed||{}};libraryError='';return gameLibrary})().catch(e=>{libraryError=e.message||'Não foi possível sincronizar seus jogos.';throw e});return libraryPromise}
async function setFav(id,on,g){const jogo=g||games.get(id)||favDados()[id];gameLibrary=await apiBiblioteca({action:'favorite',id,on,g:jogo});return true}
async function registrarRecente(g){const clean=g.name.replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/,'').replace(/\s*[\[(][^\])]*[\])]/g,'').trim()||g.name;gameLibrary=await apiBiblioteca({action:'play',g,title:clean});return true}
async function migrarEstadosAntigos(){
  if(!window.indexedDB)return;let db;
  try{db=await new Promise((resolve,reject)=>{const r=indexedDB.open('balitu-jogos-salvos',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
    if(!db.objectStoreNames.contains('s')){db.close();indexedDB.deleteDatabase('balitu-jogos-salvos');return}
    const entries=await new Promise((resolve,reject)=>{const tx=db.transaction('s','readonly'),st=tx.objectStore('s'),keys=st.getAllKeys(),values=st.getAll();tx.oncomplete=()=>resolve(keys.result.map((id,i)=>({id,item:values.result[i]})));tx.onerror=()=>reject(tx.error)});
    for(const {id,item} of entries){if(!item?.state)continue;try{const info=await fetch('/api/games/state-info?id='+encodeURIComponent(id),{cache:'no-store'});if(!info.ok)continue;const remote=await info.json();if(remote.exists&&Number(remote.updatedAt)>=Number(item.at||0)){await apagarEstadoAntigo(db,id);continue}const r=await fetch('/api/games/state?id='+encodeURIComponent(id),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:item.state});if(r.ok){const saved=await r.json().catch(()=>({}));if(saved.ok&&!saved.soNoAparelho)await apagarEstadoAntigo(db,id)}}catch{}}
    const remaining=await new Promise((resolve,reject)=>{const tx=db.transaction('s','readonly'),r=tx.objectStore('s').count();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});db.close();if(!remaining)indexedDB.deleteDatabase('balitu-jogos-salvos');
  }catch{try{db?.close()}catch{}}
}
function apagarEstadoAntigo(db,id){return new Promise((resolve,reject)=>{try{const tx=db.transaction('s','readwrite');tx.objectStore('s').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)}catch(e){reject(e)}})}
let libraryReady=carregarBiblioteca().catch(()=>null);libraryReady.then(()=>migrarEstadosAntigos()).catch(()=>{});
function artHtml(g,big){const name=esc(g.name);const src=(g.cover?'/api/games/cover?id='+encodeURIComponent(g.cover):'/api/games/boxart?id='+encodeURIComponent(g.id))+(big?'':'&small=1&cached=1');return `<div class="gx-ph"><b>${icons[g.console]||'🎮'}</b>${esc(g.console)}</div><img src="${src}" alt="Capa de ${name}" loading="${big?'eager':'lazy'}" onerror="this.remove()">`}
const consolesCacheKey='balitu-games-consoles-v1';let consolesSignature='';
function renderConsoles(consoles){
 const signature=JSON.stringify(consoles);if(signature===consolesSignature)return;consolesSignature=signature;
 const all=consoles.reduce((n,c)=>n+c.count,0);buildHome(consoles);
 $('#consoles').innerHTML='<button class="gx-chip gx-home-chip on" data-home="1">‹ Consoles</button><button type="button" class="gx-meus-btn" data-meus="1">⭐ Meus jogos <small>Continue · Favoritos · 👥 Multiplayer</small></button>';
 if(!$('#home').hidden)chipOn(x=>x.dataset.home);else chipOn(x=>!x.dataset.home&&x.dataset.c===consoleName);
}
async function loadConsoles(){
 try{const saved=JSON.parse(localStorage.getItem(consolesCacheKey));if(saved&&Date.now()-saved.at<86400000&&Array.isArray(saved.consoles)&&saved.consoles.every(c=>typeof c.name==='string'&&Number.isFinite(c.count)))renderConsoles(saved.consoles);}catch{}
 try{const response=await fetch('/api/games/consoles',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('consoles');const d=await response.json();renderConsoles(d.consoles||[]);try{localStorage.setItem(consolesCacheKey,JSON.stringify({at:Date.now(),consoles:d.consoles||[]}));}catch{}}
 catch{if(!consolesSignature){$('#consoles').innerHTML='<button class="gx-chip" id="retryConsoles">Tentar carregar consoles novamente</button>';$('#retryConsoles').onclick=loadConsoles;$('#homeSub').textContent='Não foi possível carregar a biblioteca agora. O Balitu Online está disponível abaixo.';}}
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
  $('#homeGrid').querySelectorAll('[data-con]').forEach(b=>b.onclick=()=>openConsole(b.dataset.con));
  // Algumas capas de cada console, uma de cada vez para não sobrecarregar o servidor.
  scheduleCollages();
}
async function loadGames(reset){if(reset){offset=0;games.clear();$('#grid').innerHTML='<p style="opacity:.7">Carregando jogos…</p>'}try{const q=new URLSearchParams({offset:String(offset),q:$('#search').value.trim(),console:consoleName});const d=await fetch('/api/games?'+q).then(r=>r.json());if(reset)$('#grid').innerHTML='';total=d.total||0;const fav=new Set(favs());const list=d.games||[];if(reset&&!list.length)$('#grid').innerHTML='<p style="opacity:.7">Nenhum jogo encontrado.</p>';$('#grid').insertAdjacentHTML('beforeend',list.map(g=>{games.set(g.id,g);return `<button class="gx-tile${selected?.id===g.id?' sel':''}" data-id="${esc(g.id)}" title="${esc(g.name)}"><div class="gx-art">${artHtml(g)}${fav.has(g.id)?'<span class="gx-star">★</span>':''}</div><b class="gx-name">${esc(g.name)}</b></button>`}).join(''));offset+=list.length;$('#more').hidden=!d.partial;$('#libCount').textContent=total?`${total} jogo${total>1?'s':''}`:'';if(reset&&list.length&&!selected&&innerWidth>760)select(list[0].id)}catch{$('#grid').innerHTML='<p>Não foi possível ler os jogos.</p>'}}
$('#more').onclick=()=>loadGames(false);
function runSearch(){if(!$('#home').hidden){consoleName='';selected=null;$('#home').hidden=true;$('#lib').hidden=false;chipOn(x=>!x.dataset.home&&x.dataset.c==='');}$('#libTitle').textContent=$('#search').value.trim()?'Resultados da busca':(consoleName||'Todos os jogos');loadGames(true)}
$('#search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(runSearch,250)});
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();clearTimeout(searchTimer);runSearch();$('#search').blur()});
$('#search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(searchTimer);runSearch();$('#search').blur()}});
$('#grid').addEventListener('click',e=>{const t=e.target.closest('.gx-tile');if(t)select(t.dataset.id,true)});
$('#grid').addEventListener('dblclick',e=>{const t=e.target.closest('.gx-tile');if(t){select(t.dataset.id);play(false)}});
let infoToken=0;
async function select(id,user){const g=games.get(id);if(!g)return;selected=g;document.querySelectorAll('.gx-tile').forEach(x=>x.classList.toggle('sel',x.dataset.id===id));$('#detailEmpty').hidden=true;$('#detailBody').hidden=false;$('#bigCover').innerHTML=artHtml(g,true);$('#dTitle').textContent=g.name.replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/,'').replace(/\s*[\[(][^\])]*[\])]/g,'').trim()||g.name;$('#dConsole').textContent=(icons[g.console]||'🎮')+' '+g.console;$('#dFormat').textContent=g.format;$('#dText').textContent='Buscando a descrição do jogo…';$('#dSource').textContent='';$('#fav').textContent=favs().includes(id)?'★ Favorito':'☆ Favoritar';if(user)$('#detail').classList.add('open');const token=++infoToken;try{const info=await fetch('/api/games/info?id='+encodeURIComponent(id)).then(r=>r.json());if(token!==infoToken)return;$('#dText').textContent=info.text||`Jogo de ${g.console}. Ainda não encontramos uma descrição na internet para este título.`;$('#dSource').innerHTML=info.url?`Fonte: <a href="${esc(info.url)}" target="_blank" rel="noopener">${esc(info.source)}</a>`:''}catch{if(token===infoToken)$('#dText').textContent=`Jogo de ${g.console}.`}}
$('#closeDetail').onclick=()=>$('#detail').classList.remove('open');
$('#fav').onclick=async()=>{if(!selected)return;const g=selected,on=!favs().includes(g.id);try{await setFav(g.id,on,g);$('#fav').textContent=on?'★ Favorito':'☆ Favoritar';const tile=document.querySelector(`.gx-tile[data-id="${CSS.escape(g.id)}"] .gx-art`);if(tile){tile.querySelector('.gx-star')?.remove();if(on)tile.insertAdjacentHTML('beforeend','<span class="gx-star">★</span>')}}catch{avisoJogo('Não consegui salvar o favorito na sua conta agora.',true)}};
// O estado da partida é enviado à conta. O aparelho não mantém uma cópia do jogo salvo.
// Se a conta não responder, o jogo avisa e tenta enviar de novo.
// Só começa 5 s depois de o jogo (ou o ponto salvo) ter entrado, para nunca gravar a tela inicial por cima do progresso.
let currentGame=null,saveTimer=0,saving=false,gameStartedAt=0,lastCloudSave=0,saveBlocked=false,avisouConta='';
const urlSalvo=(g,info,extra)=>'/api/games/state'+(info?'-info':'')+'?id='+encodeURIComponent(g.id)+(extra||'');
function estadoDoJogo(){const raw=window.EJS_emulator?.gameManager?.getState?.();if(!raw||!raw.length)return null;return raw instanceof Uint8Array?raw:new Uint8Array(raw)}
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
  let a=q(),andou=0;while(andou<8){if(!vale())return false;await new Promise(r=>setTimeout(r,60));const b=q();if(b!==a){andou+=Math.max(1,b-a);a=b}}
  gm.loadState(state);return true;
}
// Pergunta antes de abrir: continuar ou começar do início. Responde 'continuar', 'inicio', 'antes' ou 'sair'.
function perguntarContinuar(g,saved,antes){return new Promise(ok=>{
  const cx=document.createElement('div');cx.className='gx-continuar';cx.setAttribute('role','dialog');cx.setAttribute('aria-label','Continuar de onde parou?');
  cx.innerHTML='<h2>Continuar de onde você parou?</h2><p>'+esc(g.name)+'<br>Salvo na sua conta '+esc(quando(saved.updatedAt))+'</p><button type="button" data-r="continuar" class="sim">▶ Continuar</button><button type="button" data-r="inicio">↺ Começar do início</button>'+(antes?'<button type="button" data-r="antes" class="menor">Voltar ao jogo anterior (salvo '+esc(quando(antes))+')</button>':'')+'<button type="button" data-r="sair" class="menor">Escolher outro jogo</button>';
  $('#game').replaceChildren(cx);cx.querySelector('.sim').focus({preventScroll:true});
  cx.onclick=e=>{const b=e.target.closest('[data-r]');if(b){cx.remove();ok(b.dataset.r)}};
})}
async function baixarSalvo(g,extra){for(let i=0;i<3;i++){try{const r=await fetch(urlSalvo(g,0,extra),{cache:'no-store'});if(r.ok){const b=new Uint8Array(await r.arrayBuffer());if(b.length)return b}}catch{}await new Promise(r=>setTimeout(r,1500))}return null}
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
function avisoJogo(txt,erro){let n=document.querySelector('.gx-aviso-jogo');if(!n){n=document.createElement('div');n.className='gx-aviso-jogo';n.style.cssText='position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:2147483300;max-width:min(560px,calc(100vw - 24px));padding:10px 16px;border-radius:14px;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px #000a;display:flex;gap:10px;align-items:center';document.body.append(n)}n.style.background=erro?'#3a0d16f2':'#0b2a1cf2';n.style.color=erro?'#ffd0d6':'#c9f7de';n.style.border='1px solid '+(erro?'#ff5b6e88':'#2ad17a88');n.textContent=txt;if(erro){const b=document.createElement('button');b.textContent='Tentar de novo';b.style.cssText='border:0;border-radius:99px;padding:6px 12px;font-weight:700;background:#ff5b6e;color:#fff;cursor:pointer;flex:none';b.onclick=()=>{try{sessionStorage.setItem('gx-reabrir',currentGame.id)}catch{}location.href=location.pathname+'?jogar='+encodeURIComponent(currentGame.id)};n.append(b)}else setTimeout(()=>n.remove(),6000)}
// 2026-12-11 Tela cheia do jogo: no celular também tenta virar a tela deitada; onde o navegador não deixa (iPhone), ocupa a tela toda pelo próprio site.
function balituTelaCheia(el){const d=document;if(d.fullscreenElement||d.webkitFullscreenElement){(d.exitFullscreen||d.webkitExitFullscreen).call(d);return}if(el.classList.contains('gx-cheia')){el.classList.remove('gx-cheia');return}const f=el.requestFullscreen||el.webkitRequestFullscreen;const plano=()=>el.classList.add('gx-cheia');if(!f)return plano();try{Promise.resolve(f.call(el,{navigationUI:'hide'})).then(()=>{try{screen.orientation?.lock?.('landscape')?.catch(()=>{})}catch{}}).catch(plano)}catch{plano()}}
window.balituTelaCheia=balituTelaCheia;
document.addEventListener('click',e=>{if(e.target.closest?.('#telaCheia'))balituTelaCheia(document.getElementById('player'))});
document.addEventListener('keydown',e=>{if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!document.getElementById('player')?.hidden&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'')&&!document.querySelector('.jj-tv'))balituTelaCheia(document.getElementById('player'))});
async function play(full){if(!selected)return;const g=selected;currentGame=g;try{const clean=g.name.replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/,'').replace(/\s*[\[(][^\])]*[\])]/g,'').trim()||g.name;const list=(JSON.parse(localStorage.getItem('balitu-jogos-recentes')||'[]')||[]).filter(x=>x&&x.g&&x.g.id!==g.id);list.unshift({g,title:clean,at:Date.now()});localStorage.setItem('balitu-jogos-recentes',JSON.stringify(list.slice(0,8)))}catch{}if(full){try{($('#player').requestFullscreen||$('#player').webkitRequestFullscreen)?.call($('#player'))?.catch?.(()=>{})}catch{}try{screen.orientation?.lock?.('landscape').catch(()=>{})}catch{}}$('#pTitle').textContent=g.name;$('#player').hidden=false;$('#game').replaceChildren();let saved={},stateData=null;saveBlocked=false;$('#game').textContent='Abrindo o seu jogo salvo…';
 // 2026-12-11: o jogo salvo é baixado aqui antes de o jogo começar. Se não der (internet, login vencido), o jogo abre do início mas NÃO salva por cima do seu progresso.
 // O jogo salvo é procurado antes de o jogo começar. Se não der (internet, login vencido), o jogo abre do início mas NÃO salva por cima do seu progresso.
 const vale=()=>currentGame===g&&!$('#player').hidden,info=async extra=>{const r=await fetch(urlSalvo(g,1,extra),{cache:'no-store'});if(!r.ok)throw Error(r.status);return r.json()};
 for(let i=0;i<3;i++){try{saved=await info('');break}catch{saved=null;await new Promise(r=>setTimeout(r,1200))}}
 if(!saved){saved={};saveBlocked=true}
 if(saved.exists){
  const antes=await info('&antes=1').catch(()=>({})),resp=await perguntarContinuar(g,saved,antes.exists&&antes.updatedAt!==saved.updatedAt?antes.updatedAt:0);
  if(resp==='sair'){currentGame=null;location.reload();return}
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
 avisouConta='';$('#game').replaceChildren();window.EJS_player='#game';window.EJS_core=g.core;window.EJS_gameUrl='/api/games/file?id='+encodeURIComponent(g.id)+arcadeNome(g);window.EJS_gameName=g.name;window.EJS_gameID='balitu-'+g.id;window.EJS_loadStateURL='';window.EJS_Buttons={...(window.EJS_Buttons||{}),quickSave:false,quickLoad:false};window.EJS_onSaveState=salvarNoBotao;window.EJS_onLoadState=carregarNoBotao;window.EJS_pathtodata='https://cdn.emulatorjs.org/stable/data/';window.EJS_startOnLoaded=true;window.EJS_language='pt-BR';gameStartedAt=0;lastCloudSave=Date.now();window.EJS_onGameStart=async()=>{
  if(stateData){try{if(!await colocarPonto(stateData,vale))return;avisoJogo('▶ Continuando de onde você parou (salvo '+quando(saved.updatedAt)+').')}catch{saveBlocked=true}}
  if(saveBlocked)avisoJogo('⚠ Não consegui abrir o seu jogo salvo agora (internet ou login). O jogo começou do início e não vai salvar por cima do seu progresso.',true);
  gameStartedAt=Date.now();lastCloudSave=Date.now()-45000; // o primeiro salvamento na conta sai logo, uns 20 s depois
   clearInterval(saveTimer);saveTimer=setInterval(()=>saveGame(false),20000);
 };const s=document.createElement('script');s.src='https://cdn.emulatorjs.org/stable/data/loader.js';s.onerror=()=>$('#game').textContent='Não foi possível carregar o emulador. Verifique a conexão e tente de novo.';document.body.append(s)}
$('#play').onclick=()=>play(false);$('#playFull').onclick=()=>play(true);
$('#exitGame').onclick=async()=>{const b=$('#exitGame');b.disabled=true;b.textContent='💾 Salvando…';for(let i=0;i<40&&saving;i++)await new Promise(r=>setTimeout(r,250));await saveGame(true);clearInterval(saveTimer);gameStartedAt=0;try{if(document.fullscreenElement)document.exitFullscreen()}catch{}location.reload()};document.addEventListener('visibilitychange',()=>{if(document.hidden)saveGame(true)});addEventListener('pagehide',()=>saveGame(true));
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
loadConsoles();showHome();{const j=new URLSearchParams(location.search).get('jogar');if(j){try{const hit=(JSON.parse(localStorage.getItem('balitu-jogos-recentes')||'[]')||[]).find(x=>x&&x.g&&x.g.id===j);history.replaceState(null,'',location.pathname);if(hit){games.set(hit.g.id,hit.g);selected=hit.g;play(false)}}catch{}}const b=new URLSearchParams(location.search).get('busca');if(b){$('#search').value=b;runSearch()}}

// ---------- "Meus jogos" (2026-12-11): um botão no topo abre a aba com Continue de onde parou, Favoritos e Multiplayer ----------
// Nos cartões, arrastar para o lado tira o cartão (igual à página inicial): no "Continue" ele some até você jogar de novo;
// nos Favoritos ele sai dos favoritos (com "Desfazer").
const limpoNome=n=>{const a=String(n||'').replace(/\s*[\[(][^\])]*[\])]/g,'').trim(),b=a.replace(/^\s*\d{1,5}\s*[-._)]?\s+(?=\S)/,'').trim();return b||a||n};
const dispKey='balitu-jogos-dispensados';
const lerDisp=()=>{try{return JSON.parse(localStorage.getItem(dispKey)||'{}')||{}}catch{return {}}};
function quandoJogou(at){const mins=Math.round((Date.now()-(Number(at)||0))/60000);return mins<60?'agora há pouco':mins<1440?'há '+Math.round(mins/60)+' h':mins<2880?'ontem':'há '+Math.round(mins/1440)+' dias'}
function capaDe(g){return (g.cover?'/api/games/cover?id='+encodeURIComponent(g.cover):'/api/games/boxart?id='+encodeURIComponent(g.id))+'&small=1&cached=1'}
function cartaoMeu(g,tipo,sub){return `<div class="mj-card" data-tipo="${tipo}" data-id="${esc(g.id)}"><span class="mj-thumb"><img src="${esc(capaDe(g))}" alt="" loading="lazy" onerror="this.remove()"><b>${icons[g.console]||'🎮'}</b></span><span class="mj-tx"><b>${esc(limpoNome(g.name))}</b><small>${esc(sub)}</small></span><button type="button" class="mj-play" data-jogar="1">▶ Jogar</button></div>`}
let abaMeus='meus',multiLista=null,multiCarregando=null;
function abrirMeus(aba){let m=$('#meus');if(!m){m=document.createElement('section');m.id='meus';m.className='mj';m.setAttribute('aria-label','Meus jogos');
  m.innerHTML='<div class="mj-top"><div class="mj-abas" role="tablist"><button type="button" data-aba="meus">⭐ Meus jogos</button><button type="button" data-aba="multi">👥 Multiplayer</button></div><button type="button" class="mj-fechar" aria-label="Fechar">✕</button></div><div class="mj-corpo" id="meusCorpo"></div><div class="mj-toast" id="meusToast" hidden></div>';
  document.body.append(m);ligarMeus(m)}
 if(m.hidden!==false||!history.state?.mj)try{history.pushState({mj:1},'')}catch{}m.hidden=false;document.body.classList.add('mj-aberto');desenharMeus(aba||abaMeus)}
function fecharMeus(doVoltar){const m=$('#meus');if(!m||m.hidden)return;m.hidden=true;document.body.classList.remove('mj-aberto');if(!doVoltar&&history.state?.mj)try{history.back()}catch{}}
function desenharMeus(aba){abaMeus=aba;const m=$('#meus');if(!m)return;m.querySelectorAll('[data-aba]').forEach(b=>b.classList.toggle('on',b.dataset.aba===aba));const corpo=$('#meusCorpo');
 if(aba==='multi'){corpo.innerHTML='<p class="mj-sub">Jogos para jogar em 2 (Super Nintendo, Nintendo e Arcade). Abra o jogo e toque em <b>👥 Jogar a 2</b> para chamar alguém.</p><div class="gx-grid mj-multi" id="multiGrid"><p class="mj-vazio">Procurando os jogos de 2…</p></div>';carregarMulti().then(l=>{if(abaMeus!=='multi'||!$('#multiGrid'))return;$('#multiGrid').innerHTML=l.length?l.map(g=>`<button class="gx-tile" data-multi="${esc(g.id)}" title="${esc(g.name)}"><div class="gx-art">${artHtml(g)}</div><b class="gx-name">${esc(limpoNome(g.name))}</b><small class="gx-sub">${esc(shortNames[g.console]||g.console)}</small></button>`).join(''):'<p class="mj-vazio">Não achei jogos de 2 agora. Tente de novo mais tarde.</p>'});return}
 let rec=[];try{rec=(JSON.parse(localStorage.getItem('balitu-jogos-recentes')||'[]')||[]).filter(x=>x&&x.g&&x.g.id)}catch{}
 const disp=lerDisp();rec=rec.filter(r=>disp[r.g.id]!==r.at);
 const fd=favDados(),fl=favs().map(id=>fd[id]||null);
 let h='<h3>Continue de onde parou</h3>';h+=rec.length?'<div class="mj-lista">'+rec.map(r=>cartaoMeu(r.g,'cont',(shortNames[r.g.console]||r.g.console)+' · jogou '+quandoJogou(r.at))).join('')+'</div>':'<p class="mj-vazio">Nada para continuar. Os jogos que você abrir aparecem aqui.</p>';
 h+='<h3>Favoritos</h3>';const fv=fl.filter(Boolean);h+=fv.length?'<div class="mj-lista">'+fv.map(g=>cartaoMeu(g,'fav',shortNames[g.console]||g.console)).join('')+'</div>':'';
 const faltam=favs().filter(id=>!fd[id]);if(faltam.length)h+='<p class="mj-vazio" id="favFaltam">Buscando '+faltam.length+' favorito(s)…</p>';else if(!fv.length)h+='<p class="mj-vazio">Nenhum favorito ainda. Abra um jogo e toque em ☆ Favoritar.</p>';
 h+='<p class="mj-dica">Dica: arraste um cartão para o lado para tirar ele daqui.</p>';corpo.innerHTML=h;if(faltam.length)acharFavoritos(faltam)}
// Favoritos antigos (só com o código do jogo): o código é o caminho do arquivo; procura o jogo pelo nome.
let achandoFav=false;async function acharFavoritos(ids){if(achandoFav)return;achandoFav=true;try{const d=favDados();for(const id of ids){try{const cam=decodeURIComponent(escape(atob(id.replace(/-/g,'+').replace(/_/g,'/'))));const arq=cam.split(/[\\/]/).pop().replace(/\.[^.]+$/,'');const r=await fetch('/api/games?'+new URLSearchParams({q:limpoNome(arq)})).then(x=>x.json());const g=(r.games||[]).find(x=>x.id===id);if(g)d[id]={id:g.id,name:g.name,console:g.console,core:g.core,cover:g.cover||'',format:g.format||''};else d[id]={id,name:arq,console:'',core:'',cover:'',perdido:true}}catch{}}localStorage.setItem(favDadosKey,JSON.stringify(d))}catch{}achandoFav=false;if(abaMeus==='meus'&&$('#meus')&&!$('#meus').hidden)desenharMeus('meus')}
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
function verMulti(id){const g=(multiLista||[]).find(x=>x.id===id);if(!g)return;fecharMeus();consoleName='';$('#search').value='';$('#home').hidden=true;$('#lib').hidden=false;chipOn(x=>false);$('#libTitle').textContent='👥 Multiplayer · jogos de 2';$('#libCount').textContent=multiLista.length+' jogos';$('#more').hidden=true;games.clear();const fav=new Set(favs());$('#grid').innerHTML=multiLista.map(x=>{games.set(x.id,x);return `<button class="gx-tile" data-id="${esc(x.id)}" title="${esc(x.name)}"><div class="gx-art">${artHtml(x)}${fav.has(x.id)?'<span class="gx-star">★</span>':''}</div><b class="gx-name">${esc(limpoNome(x.name))}</b><small class="gx-sub">${esc(shortNames[x.console]||x.console)}</small></button>`}).join('');select(id,true);document.querySelector(`.gx-tile[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({block:'center'})}
function avisoMeus(txt,desfazer){const t=$('#meusToast');if(!t)return;t.innerHTML=esc(txt)+(desfazer?' <button type="button">Desfazer</button>':'');t.hidden=false;clearTimeout(t._t);t._t=setTimeout(()=>{t.hidden=true},5000);const b=t.querySelector('button');if(b)b.onclick=()=>{t.hidden=true;desfazer()}}
function tirarCartao(c){const id=c.dataset.id;if(c.dataset.tipo==='cont'){let rec=[];try{rec=JSON.parse(localStorage.getItem('balitu-jogos-recentes')||'[]')||[]}catch{}const r=rec.find(x=>x&&x.g&&x.g.id===id);if(r){const d=lerDisp();d[id]=r.at;localStorage.setItem(dispKey,JSON.stringify(d));avisoMeus('Tirado do Continue.',()=>{const d2=lerDisp();delete d2[id];localStorage.setItem(dispKey,JSON.stringify(d2));desenharMeus('meus')})}}
 else{const g=favDados()[id];setFav(id,false);avisoMeus('Tirado dos favoritos.',()=>{setFav(id,true,g);desenharMeus('meus')})}desenharMeus('meus')}
function ligarMeus(m){
 m.addEventListener('click',e=>{if(e.target.closest('.mj-fechar')){fecharMeus();return}const a=e.target.closest('[data-aba]');if(a){desenharMeus(a.dataset.aba);return}const t=e.target.closest('[data-multi]');if(t){verMulti(t.dataset.multi);return}
  const c=e.target.closest('.mj-card');if(!c||c.dataset.arrastado)return;const id=c.dataset.id;let g=null;if(c.dataset.tipo==='fav')g=favDados()[id];else{try{const r=(JSON.parse(localStorage.getItem('balitu-jogos-recentes')||'[]')||[]).find(x=>x&&x.g&&x.g.id===id);g=r&&r.g}catch{}}if(g&&!g.perdido)jogarDaqui(g);else if(g)avisoMeus('Esse jogo não está mais no HD.')});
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
if(new URLSearchParams(location.search).get('aba')==='multi')setTimeout(()=>abrirMeus('multi'),300);
