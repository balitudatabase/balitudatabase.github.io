import {WIDTH,HEIGHT,FLOOR,LEVEL_COUNT,createWorld,geometry,step,doorOpen} from './balitu-trap-world.js?v=9';
const $=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d',{alpha:false});
let world=createWorld(0),run=null,state='menu',busy=false,deaths=0,elapsed=0,resumed=0,last=0,accumulator=0,respawn=0,previous={x:48,y:FLOOR-30},pendingCheckpoints=[],saving=null,sound=false,audio=null,wantsLandscape=false;
const keys={left:false,right:false,jump:false,jumpPressed:false};
const coarse=matchMedia('(pointer:coarse)');
const clearKeys=()=>{keys.left=keys.right=keys.jump=keys.jumpPressed=false;};
function time(ms){const s=Math.floor(ms/1000);return (s>=3600?Math.floor(s/3600)+':':'')+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function setBusy(value){busy=value;for(const id of ['play','fresh','retry'])$(id).disabled=value;}
function note(text=''){$('message').textContent=text;}
async function api(action='',input){const response=await fetch('/api/games/trap'+action,{cache:'no-store',...(input?{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{})});let result;try{result=await response.json();}catch{throw Error('Conexão interrompida. Tente novamente.');}if(!response.ok)throw Error(result.error||(response.status===401?'Entre novamente no Balitu.':'Não foi possível salvar a partida.'));return result;}
function applyRun(value){run=value;elapsed=value.elapsedMs;deaths=Math.max(deaths,value.deaths||0);resumed=value.resumedAt===null?0:performance.now();$('stage').textContent='Sala '+Math.min(value.level,LEVEL_COUNT)+' / '+LEVEL_COUNT;$('deaths').textContent=deaths+' quedas';}
function resetLevel(clear=true){world=createWorld(Math.min(run.level-1,LEVEL_COUNT-1));previous={...world.player};accumulator=0;if(clear)clearKeys();else keys.jumpPressed=false;}
function menu(title,description){$('title').textContent=title;$('description').textContent=description;$('panel').hidden=false;const finished=!!run&&run.level>LEVEL_COUNT;$('play').hidden=finished;$('gameExtras').hidden=finished;$('play').textContent=run?'Continuar na sala '+run.level:'Jogar';$('retry').hidden=true;void ranking();}
async function ranking(){try{const data=await api();$('scores').replaceChildren();for(const [i,row] of data.leaderboard.entries()){const p=document.createElement('p'),a=document.createElement('span'),b=document.createElement('span');a.textContent=(i+1)+'. '+row.user;b.textContent=(row.finished?'Concluído':'Fase '+row.level)+' · '+time(row.elapsedMs);p.append(a,b);$('scores').append(p);}if(!data.leaderboard.length)$('scores').textContent='O primeiro resultado aparecerá ao completar uma fase.';}catch(error){note(error.message);}}
function tone(frequency,duration=.08){if(!sound)return;try{audio??=new AudioContext();void audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type='triangle';osc.frequency.value=frequency;gain.gain.setValueAtTime(.08,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration);}catch{}}
async function fullscreen(){
 wantsLandscape=true;document.body.classList.add('game-landscape');resize();
 try{if(coarse.matches&&!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen({navigationUI:'hide'});}catch{}
 try{if(coarse.matches&&screen.orientation?.lock)await screen.orientation.lock('landscape');}catch{}
 resize();
}
async function play(fresh=false){if(busy)return;setBusy(true);note();const display=fullscreen();try{await display;if(pendingCheckpoints.length&&!await checkpoint())return;if(!run||fresh){deaths=0;applyRun(await api('/start',{fresh}));resetLevel();}if(run.level>LEVEL_COUNT){menu('As portas foram vencidas.','Seu resultado está no placar. Comece uma nova tentativa para melhorar o tempo.');return;}applyRun(await api('/resume',{id:run.id}));$('panel').hidden=true;state='playing';last=performance.now();accumulator=0;clearKeys();}catch(error){note(error.message);}finally{setBusy(false);if(state==='playing'&&document.hidden)void pause();}}
function freezeClock(){elapsed+=resumed?performance.now()-resumed:0;resumed=0;}
function rememberCheckpoints(){try{const key='balitu-trap-pending:'+run.id;if(pendingCheckpoints.length)sessionStorage.setItem(key,JSON.stringify(pendingCheckpoints));else sessionStorage.removeItem(key);}catch{}}
async function pause(){
 if(!['playing','dead'].includes(state)||busy)return;
 state='paused';clearKeys();freezeClock();setBusy(true);
 try{if(!await checkpoint())return;applyRun(await api('/pause',{id:run.id}));menu('Uma pausa antes da próxima surpresa.','Seu progresso está salvo na conta. O tempo fica pausado enquanto você estiver neste menu.');}
 catch(error){note(error.message);menu('Partida pausada.','Não foi possível confirmar a pausa no servidor. Verifique a conexão antes de continuar.');}
 finally{setBusy(false);}
}
function completeLevel(){
 const level=run.level;
 pendingCheckpoints.push({id:run.id,level,deaths,keepPlaying:true});rememberCheckpoints();
 run={...run,level:level+1,deaths};
 $('stage').textContent='Sala '+Math.min(run.level,LEVEL_COUNT)+' / '+LEVEL_COUNT;
 tone(660,.08);
 if(run.level<=LEVEL_COUNT){resetLevel(false);state='playing';}
 else{state='finishing';clearKeys();freezeClock();menu('Você atravessou todas as portas.',LEVEL_COUNT+' salas concluídas. Confirmando seu resultado no ranking…');$('play').hidden=true;}
 void checkpoint();
}
async function checkpoint(){
 if(saving)return saving;
 if(!pendingCheckpoints.length&&state!=='syncing')return true;
 saving=(async()=>{
  try{
   let updated;
   while(pendingCheckpoints.length){updated=await api('/checkpoint',pendingCheckpoints[0]);pendingCheckpoints.shift();rememberCheckpoints();}
   if(run.level>LEVEL_COUNT){applyRun(updated||run);state='finished';tone(880,.3);menu('Você atravessou todas as portas.',LEVEL_COUNT+' salas concluídas em '+time(elapsed)+'. Seu resultado foi salvo automaticamente no ranking.');}
   else if(state==='syncing'){applyRun(await api('/pause',{id:run.id}));state='paused';menu('Progresso salvo.','A próxima sala já está pronta. Toque em continuar para jogar.');}
   note();return true;
  }catch(error){
   state='syncing';clearKeys();freezeClock();$('panel').hidden=false;$('title').textContent='Reconecte para salvar o progresso';$('description').textContent='Sua passagem pela porta está guardada neste navegador. Tente salvar novamente para continuar na sala atual.';$('play').hidden=true;$('retry').hidden=false;note(error.message);return false;
  }finally{saving=null;}
 })();
 return saving;
}
$('previousRanking').addEventListener('toggle',async()=>{const box=$('previousScores');if(!$('previousRanking').open||box.dataset.loaded)return;try{const data=await api('/previous');box.replaceChildren();for(const [index,row] of data.leaderboard.entries()){const p=document.createElement('p');p.textContent=(index+1)+'. '+row.user+' · Fase '+row.level+' · '+time(row.elapsedMs);box.append(p);}if(!data.leaderboard.length)box.textContent='Nenhum resultado anterior registrado.';box.dataset.loaded='1';}catch(error){note(error.message);}});
$('play').addEventListener('click',()=>play());$('fresh').addEventListener('click',()=>play(true));$('retry').addEventListener('click',checkpoint);$('pause').addEventListener('click',pause);$('sound').addEventListener('click',()=>{sound=!sound;$('sound').textContent=sound?'Som ligado':'Som desligado';$('sound').setAttribute('aria-label',sound?'Desativar sons':'Ativar sons');tone(440);});
const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ArrowUp:'jump',KeyW:'jump'};
addEventListener('keydown',event=>{if(event.code==='Escape'){void pause();return;}const key=keyMap[event.code];if(!key)return;if(event.target instanceof HTMLInputElement)return;event.preventDefault();if(state!=='playing')return;if(key==='jump'&&!keys.jump){keys.jumpPressed=true;tone(330,.04);}keys[key]=true;});
addEventListener('keyup',event=>{const key=keyMap[event.code];if(key){event.preventDefault();keys[key]=false;}});
for(const id of ['left','right','jump']){const button=$(id);button.addEventListener('pointerdown',event=>{event.preventDefault();button.setPointerCapture(event.pointerId);if(state!=='playing')return;if(id==='jump'&&!keys.jump){keys.jumpPressed=true;tone(330,.04);}keys[id]=true;});const release=()=>keys[id]=false;button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);}
addEventListener('blur',()=>{clearKeys();void pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearKeys();void pause();}});
function resize(){
 const fallback=wantsLandscape&&innerWidth<innerHeight,shell=$('shell'),arena=$('arena');
 document.body.classList.toggle('landscape-fallback',fallback);
 shell.style.width=fallback?innerHeight+'px':'';shell.style.height=fallback?innerWidth+'px':'';
 const rect=arena.getBoundingClientRect(),width=arena.clientWidth||(fallback?rect.height:rect.width),height=arena.clientHeight||(fallback?rect.width:rect.height);
 const scale=Math.min(width/WIDTH,height/HEIGHT),ratio=Math.min(devicePixelRatio||1,2);
 canvas.style.width=Math.floor(WIDTH*scale)+'px';canvas.style.height=Math.floor(HEIGHT*scale)+'px';
 canvas.width=Math.max(1,Math.floor(WIDTH*scale*ratio));canvas.height=Math.max(1,Math.floor(HEIGHT*scale*ratio));ctx.imageSmoothingEnabled=false;
}
addEventListener('resize',resize);screen.orientation?.addEventListener('change',resize);document.addEventListener('fullscreenchange',resize);window.visualViewport?.addEventListener('resize',resize);
// Visual Balitu: cada capítulo usa uma cor do logo (azul, vermelho, verde, laranja).
const LOGO=['#1565c0','#e53935','#00897b','#fb8c00'];
const TEMAS=[
 {room:'#d3e3f7',wall:'#1d4f91',ink:'#0c2a55',void:'#0a1830',text:'#d6e6ff'},
 {room:'#f7d9d5',wall:'#a12e29',ink:'#561410',void:'#2a0b09',text:'#ffe0dc'},
 {room:'#cdebe5',wall:'#0e6b60',ink:'#063a33',void:'#04211d',text:'#d2fff6'},
 {room:'#fbe3c4',wall:'#b2620b',ink:'#5a3104',void:'#2b1802',text:'#ffe9cc'},
];
function logoQuadros(x,y,lado,gap=1){LOGO.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(x+(i%2)*(lado+gap),y+Math.floor(i/2)*(lado+gap),lado,lado);});}
function portaBalitu(d,colors,aberta,trava){
 ctx.fillStyle=colors.ink;ctx.fillRect(d.x-4,d.y-4,d.w+8,d.h+8);ctx.fillStyle=aberta?'#f4f1ea':'#b9ab95';ctx.fillRect(d.x,d.y,d.w,d.h);
 logoQuadros(d.x+8,d.y+(d.y<FLOOR-200?d.h-22:8),6);
 if(trava){ctx.fillStyle=colors.ink;ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.fillText(trava.toUpperCase(),d.x+d.w/2,d.y+38);}
 ctx.fillStyle=colors.ink;ctx.fillRect(d.x+d.w-8,d.y+30,4,4);
}
function espinhos(s,cor){ctx.fillStyle=cor;for(let x=s.x;x<s.x+s.w;x+=14){ctx.beginPath();ctx.moveTo(x,s.flip?s.y:s.y+s.h);ctx.lineTo(x+7,s.flip?s.y+s.h:s.y);ctx.lineTo(Math.min(x+14,s.x+s.w),s.flip?s.y:s.y+s.h);ctx.fill();}}
function draw(alpha){
 ctx.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
 const colors={...TEMAS[(world.level.chapter-1)%4],player:'#1b1a22'},lv=world.level;
 ctx.fillStyle=colors.wall;ctx.fillRect(0,0,WIDTH,HEIGHT);
 ctx.fillStyle=colors.room;ctx.fillRect(20,112,WIDTH-40,FLOOR-112);
 ctx.fillStyle=colors.void;ctx.fillRect(20,FLOOR,WIDTH-40,HEIGHT-FLOOR);
 const g=geometry(world);
 for(const s of g.solids){
  if(s.ghost!==undefined){if(world.traps['ghost'+s.ghost]===undefined){ctx.globalAlpha=.06+.05*Math.sin(world.t*3+s.x);ctx.fillStyle=colors.ink;ctx.fillRect(s.x,s.y,s.w,s.h);ctx.globalAlpha=1;continue;}ctx.fillStyle=colors.wall;ctx.fillRect(s.x,s.y,s.w,s.h);ctx.strokeStyle=colors.ink;ctx.setLineDash([4,3]);ctx.strokeRect(s.x+1,s.y+1,s.w-2,s.h-2);ctx.setLineDash([]);continue;}
  if(s.spring!==undefined){const at=world.traps['spring'+s.spring],k=at!==undefined&&world.t-at<.18?4:0;ctx.strokeStyle=colors.ink;ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<=6;i++){const yy=s.y+2+k+i*(s.h-2-k)/6;ctx.lineTo(s.x+(i%2?s.w-6:6),yy);}ctx.stroke();ctx.fillStyle=LOGO[1];ctx.fillRect(s.x,s.y-2+k,s.w,5);continue;}
  ctx.fillStyle=colors.wall;ctx.fillRect(Math.floor(s.x),Math.floor(s.y),s.w,s.h);ctx.fillStyle=colors.ink;ctx.fillRect(s.x,s.ceiling?s.y+s.h-2:s.y,s.w,2);
 }
 for(const s of g.dangers){if(s.bite){ctx.fillStyle=colors.ink;ctx.fillRect(s.x-4,s.y-4,s.w+8,s.h+8);ctx.fillStyle='#2a0b09';ctx.fillRect(s.x,s.y,s.w,s.h);ctx.fillStyle='#f4f1ea';for(let y=s.y+4;y<s.y+s.h-4;y+=10){ctx.beginPath();ctx.moveTo(s.x,y);ctx.lineTo(s.x+9,y+5);ctx.lineTo(s.x,y+10);ctx.fill();ctx.beginPath();ctx.moveTo(s.x+s.w,y+5);ctx.lineTo(s.x+s.w-9,y+10);ctx.lineTo(s.x+s.w,y+15);ctx.fill();}continue;}espinhos(s,colors.ink);}
 for(const c of g.crush){ctx.fillStyle=colors.wall;ctx.fillRect(c.x,c.y,c.w,c.h);ctx.strokeStyle=colors.ink;ctx.lineWidth=2;ctx.strokeRect(c.x+1,c.y+1,c.w-2,c.h-2);ctx.fillStyle=colors.ink;for(let y=c.y+6;y<c.y+c.h-6;y+=16)ctx.fillRect(c.x+6,y,c.w-12,3);}
 for(const s of g.saws){ctx.save();ctx.translate(s.cx,s.y);ctx.rotate(world.t*5);ctx.fillStyle=colors.ink;ctx.beginPath();for(let i=0;i<24;i++){const angle=i*Math.PI/12,r=i%2?s.r*.65:s.r;ctx.lineTo(Math.cos(angle)*r,Math.sin(angle)*r);}ctx.closePath();ctx.fill();ctx.fillStyle=colors.room;ctx.fillRect(-3,-3,6,6);ctx.restore();}
 for(const s of g.falling){ctx.fillStyle=colors.wall;ctx.fillRect(s.x,s.y,s.w,s.h);ctx.strokeStyle=colors.ink;ctx.lineWidth=2;ctx.strokeRect(s.x+1,s.y+1,s.w-2,s.h-2);}
 for(const [i,zone] of (lv.conveyors||[]).entries()){if(zone.trigger!==undefined&&world.traps['belt'+i]===undefined)continue;ctx.fillStyle=colors.wall;ctx.fillRect(zone.x,FLOOR,zone.w,5);ctx.strokeStyle=colors.text;for(let x=zone.x+12;x<zone.x+zone.w-8;x+=26){const sign=Math.sign(zone.speed);ctx.beginPath();ctx.moveTo(x-sign*4,FLOOR+9);ctx.lineTo(x+sign*4,FLOOR+13);ctx.lineTo(x-sign*4,FLOOR+17);ctx.stroke();}}
 for(const [i,p] of (lv.flips||[]).entries()){const on=world.traps['flip'+i]!==undefined&&world.t-world.traps['flip'+i]<.3;ctx.fillStyle=on?'#fff':LOGO[i%4];ctx.fillRect(p.x,p.y,p.w,p.h);ctx.fillStyle=colors.ink;ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText('⇅',p.x+p.w/2,p.y<FLOOR-200?p.y+p.h+14:p.y-5);}
 for(const plate of lv.switches||[]){const active=world.traps['switch:'+plate.id]!==undefined;ctx.fillStyle=active?LOGO[2]:LOGO[3];ctx.fillRect(plate.x,plate.y,plate.w,plate.h);ctx.fillStyle=colors.ink;ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillText(plate.id.toUpperCase(),plate.x+plate.w/2,plate.y-7);}
 for(const gate of lv.gates||[]){if(world.traps['switch:'+gate.id]!==undefined)continue;ctx.strokeStyle=colors.ink;ctx.lineWidth=4;for(let x=gate.x+3;x<gate.x+gate.w;x+=8){ctx.beginPath();ctx.moveTo(x,gate.y);ctx.lineTo(x,gate.y+gate.h);ctx.stroke();}}
 // Porta falsa: igual à verdadeira até morder.
 for(const [i,d] of (lv.fakeDoors||[]).entries()){const at=world.traps['fake'+i];if(at!==undefined&&world.t-at>(d.delay??.12))continue;portaBalitu({x:d.x,y:d.y??FLOOR-52,w:30,h:52},colors,true);}
 const door=world.door;portaBalitu(door,colors,doorOpen(world),doorOpen(world)?'':door.lock);
 const a=world.player,x=Math.round(previous.x+(a.x-previous.x)*alpha),y=Math.round(previous.y+(a.y-previous.y)*alpha);
 if(!['dead','finishing','finished'].includes(state)){
  const stride=a.grounded&&Math.abs(a.vx)>25?Math.round(Math.sin(world.t*23)*3):0;
  ctx.save();if(world.flipped){ctx.translate(0,2*y+a.h);ctx.scale(1,-1);}
  ctx.fillStyle=colors.player;ctx.fillRect(x+7,y+10,6,12);ctx.fillRect(x+3,y+12,3,10);ctx.fillRect(x+14,y+12,3,10);ctx.fillRect(x+6+stride,y+21,4,9);ctx.fillRect(x+11-stride,y+21,4,9);
  logoQuadros(x+4,y-1,5,1);ctx.fillStyle='#fff';ctx.fillRect(x+(a.vx<0?5:13),y+2,2,2);
  ctx.restore();
 }
 // Sala no escuro: só um círculo de luz em volta do boneco (e um brilho fraco na porta).
 if(lv.dark){const cx=x+a.w/2,cy=y+a.h/2,grad=ctx.createRadialGradient(cx,cy,lv.dark*.45,cx,cy,lv.dark);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(4,6,12,.97)');ctx.fillStyle=grad;ctx.fillRect(20,90,WIDTH-40,HEIGHT-90);
  const dg=ctx.createRadialGradient(door.x+door.w/2,door.y+door.h/2,4,door.x+door.w/2,door.y+door.h/2,46);dg.addColorStop(0,'rgba(255,240,200,.35)');dg.addColorStop(1,'rgba(255,240,200,0)');ctx.fillStyle=dg;ctx.fillRect(door.x-50,door.y-50,door.w+100,door.h+100);}
 ctx.fillStyle=colors.text;ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillText(lv.name,WIDTH/2,65);
 for(let i=0;i<5;i++){ctx.strokeStyle=colors.text;ctx.lineWidth=2;ctx.strokeRect(WIDTH/2-53+i*23,80,16,12);if(i<lv.room){ctx.fillStyle=colors.text;ctx.fillRect(WIDTH/2-50+i*23,83,10,6);}}
}
addEventListener('pagehide',()=>{if(!run)return;rememberCheckpoints();if(resumed||pendingCheckpoints.length)void checkpoint().then(ok=>{if(ok)return fetch('/api/games/trap/pause',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:run.id})});}).catch(()=>{});});
function frame(now){const dt=Math.min(.1,(now-last)/1000||0);last=now;if(state==='playing'){accumulator+=dt;while(accumulator>=1/120){previous={x:world.player.x,y:world.player.y};const outcome=step(world,keys);keys.jumpPressed=false;accumulator-=1/120;if(outcome==='dead'){deaths++;$('deaths').textContent=deaths+' quedas';state='dead';respawn=.32;clearKeys();tone(110,.18);break;}if(outcome==='complete'){completeLevel();break;}}}else if(state==='dead'){respawn-=dt;if(respawn<=0){resetLevel();state='playing';}}draw(state==='playing'?accumulator*120:1);$('time').textContent=time(elapsed+(resumed?performance.now()-resumed:0));requestAnimationFrame(frame);}
resize();requestAnimationFrame(frame);setBusy(true);api().then(data=>{if(data.active){applyRun(data.active);state='paused';try{const saved=JSON.parse(sessionStorage.getItem('balitu-trap-pending:'+run.id)||'[]');if(Array.isArray(saved))pendingCheckpoints=saved.filter((item,i)=>item.id===run.id&&Number.isInteger(item.level)&&item.level>=1&&item.level<=LEVEL_COUNT&&(i===0||item.level===saved[i-1].level+1));}catch{}if(pendingCheckpoints.length){run.level=Math.max(run.level,pendingCheckpoints.at(-1).level+1);resetLevel();return api('/resume',{id:run.id}).then(()=>checkpoint()).then(ok=>{if(!ok||run.level>LEVEL_COUNT)return;return api('/pause',{id:run.id}).then(value=>{applyRun(value);menu('Sua próxima porta está esperando.','Continue pela fase salva ou comece uma nova tentativa.');});});}resetLevel();return api('/pause',{id:run.id}).then(value=>{applyRun(value);menu('Sua próxima porta está esperando.','Continue pela fase salva ou comece uma nova tentativa.');});}void ranking();}).catch(error=>note(error.message)).finally(()=>{setBusy(false);resize();});

// Só na prévia local (balitu-trap-preview.mjs abre com ?sala=N): permite montar uma cena para conferir o desenho.
if(new URLSearchParams(location.search).has('sala')&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname))window.__trapPrevia={get world(){return world;},set world(w){world=w;previous={...w.player};},step,createWorld};

const gameShareUrl='https://is.gd/balitubtrap';
$('shareGame').addEventListener('click',async()=>{try{if(navigator.share){await navigator.share({title:'Balitu Trap',text:'Jogue comigo e dispute o ranking de fases e tempo!',url:gameShareUrl});}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(gameShareUrl);note('Link do jogo copiado. Envie para seus amigos!');}else{note('Convide seus amigos: '+gameShareUrl);}}catch(error){if(error.name!=='AbortError')note('Convide seus amigos: '+gameShareUrl);}});
