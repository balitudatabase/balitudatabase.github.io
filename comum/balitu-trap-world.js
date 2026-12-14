import {ROOMS} from './balitu-trap-levels.js?v=9';
export const WIDTH=960,HEIGHT=540,FLOOR=440,LEVEL_COUNT=ROOMS.length;
const platform=(x,y,w,h=22)=>({x,y,w,h});
export function definition(index){
 if(!Number.isInteger(index)||index<0||index>=LEVEL_COUNT)throw Error('Sala inválida');
 return {pits:[],hiddenPits:[],spikes:[],chapter:Math.floor(index/5)+1,room:index%5+1,...structuredClone(ROOMS[index])};
}
export function createWorld(index){
 const level=definition(index);
 return {index,level,t:0,player:{x:level.start?.x??48,y:level.start?.y??FLOOR-30,w:20,h:30,vx:0,vy:0,grounded:true,coyote:.095,jumpBuffer:0},traps:{},door:{x:864,y:FLOOR-52,w:30,h:52,...level.door},doorMoved:false,doorStep:0,flipped:false,pad:-1,reversed:false,wasGrounded:true};
}
export const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
export const doorOpen=world=>!world.door.lock||world.traps['switch:'+world.door.lock]!==undefined;
// Posição de uma prensa (parede que anda): vai de x,y até toX,toY; com loop vai e volta sem parar.
export function crusherAt(world,c,i){
 const at=world.traps['crush'+i];if(at===undefined&&c.trigger!==undefined)return {x:c.x,y:c.y};
 const age=Math.max(0,world.t-(at??0)-(c.delay??0)),dx=(c.toX??c.x)-c.x,dy=(c.toY??c.y)-c.y,dist=Math.hypot(dx,dy)||1;
 const k=c.loop?.5-.5*Math.cos(age*c.speed/dist*Math.PI):Math.min(1,age*c.speed/dist);
 return {x:c.x+dx*k,y:c.y+dy*k};
}
function isActive(world,trap,key){
 const at=world.traps[key];if(at===undefined)return false;
 const age=world.t-at;return age>(trap.delay??.1)&&(trap.duration===undefined||age<(trap.delay??.1)+trap.duration);
}
export function geometry(world){
 const {level,t,traps}=world;
 const gaps=[...level.pits,...level.hiddenPits.filter((_,i)=>traps['hole'+i]!==undefined)].sort((a,b)=>a.x-b.x);
 let cursor=20;const solids=[];
 for(const gap of gaps){if(gap.x>cursor)solids.push(platform(cursor,FLOOR,gap.x-cursor,110));cursor=Math.max(cursor,gap.x+gap.w);}
 if(cursor<WIDTH-20)solids.push(platform(cursor,FLOOR,WIDTH-20-cursor,110));
 solids.push(...(level.platforms||[]));
 if(level.ceiling)solids.push({x:20,y:90,w:WIDTH-40,h:22,ceiling:true});
 (level.ghosts||[]).forEach((b,i)=>solids.push({...b,ghost:i}));
 (level.springs||[]).forEach((b,i)=>solids.push({x:b.x,y:b.y??FLOOR-10,w:b.w,h:10,spring:i}));
 for(const gate of level.gates||[])if(traps['switch:'+gate.id]===undefined)solids.push({...gate,gate:true});
 (level.bridges||[]).forEach((b,i)=>{const at=traps['bridge'+i];if(at===undefined||t-at<b.delay)solids.push(b);});
 const dangers=[...level.spikes];
 (level.pop||[]).forEach((s,i)=>{if(isActive(world,s,'pop'+i))dangers.push(s);});
 (level.pulseSpikes||[]).forEach((s,i)=>{const at=traps['pulse'+i];if(s.trigger!==undefined&&at===undefined)return;const age=at===undefined?t+(s.phase||0):t-at;if((at===undefined||age>=.06)&&(age%s.period)<s.on)dangers.push(s);});
 (level.movingSpikes||[]).forEach(s=>dangers.push({...s,x:s.x+Math.sin(t*s.speed)*s.range}));
 const saws=(level.saws||[]).filter((s,i)=>s.trigger===undefined||traps['saw'+i]!==undefined).map(s=>({...s,cx:s.x+Math.sin(t*s.speed)*s.range}));
 const falling=(level.falling||[]).map((s,i)=>{const at=traps['fall'+i],age=at===undefined?0:Math.max(0,t-at-(s.delay??.24));return {...s,y:at===undefined?s.y:(s.pass?s.y+2400*age*age:Math.min(FLOOR-s.h,s.y+2400*age*age)),visible:(!s.hidden||at!==undefined)&&(s.duration===undefined||at===undefined||t-at<s.duration)};}).filter(s=>s.visible&&s.y<HEIGHT+60);
 (level.fakeDoors||[]).forEach((d,i)=>{const at=traps['fake'+i];if(at!==undefined&&t-at>(d.delay??.12))dangers.push({x:d.x,y:d.y??FLOOR-52,w:30,h:52,bite:true});});
 const crush=(level.crushers||[]).map((c,i)=>({...c,...crusherAt(world,c,i)}));
 return {solids,dangers,saws,falling,crush};
}
export function enteredDoor(player,door){
 const center=player.x+player.w/2,doorCenter=door.x+door.w/2;
 return Math.abs(center-doorCenter)<=3&&player.y+player.h>door.y&&player.y<door.y+door.h;
}
function activated(trap,player,input,landed){
 if(trap.side==='left'){if(player.x>(trap.trigger??trap.x)||player.x+player.w<(trap.triggerMin??0))return false;}else if(player.x+player.w<(trap.trigger??trap.x)||player.x>(trap.triggerMax??WIDTH))return false;
 if(trap.when==='jump')return !!input.jumpPressed;
 if(trap.when==='land')return landed;
 return true;
}
export function step(world,input,dt=1/120){
 const a=world.player;world.t+=dt;
 const landed=a.grounded&&!world.wasGrounded;world.wasGrounded=a.grounded;
 for(const [kind,key] of [['bridges','bridge'],['pop','pop'],['falling','fall'],['hiddenPits','hole'],['pulseSpikes','pulse'],['saws','saw'],['conveyors','belt'],['crushers','crush'],['fakeDoors','fake']]){
  (world.level[kind]||[]).forEach((trap,i)=>{if(world.traps[key+i]===undefined&&activated(trap,a,input,landed))world.traps[key+i]=world.t;});
 }
 for(const plate of world.level.switches||[]){if(overlap(a,plate))world.traps['switch:'+plate.id]??=world.t;}
 if(world.level.reverseAt&&a.x>world.level.reverseAt)world.reversed=true;
 if(world.level.jumpBoostAt!==undefined&&a.x>world.level.jumpBoostAt)world.traps.boost??=world.t;
 const move=world.level.doorMove;
 if(move&&!world.doorMoved&&activated(move,a,input,landed)){world.doorMoved=true;world.door.x=Math.max(20,Math.min(WIDTH-20-world.door.w,move.x));if(move.y!==undefined)world.door.y=move.y;}
 const moves=world.level.doorMoves,next=moves?.[world.doorStep];
 if(next&&activated(next,a,input,landed)){world.doorStep++;world.door.x=Math.max(20,Math.min(WIDTH-20-world.door.w,next.x));if(next.y!==undefined)world.door.y=next.y;}
 // Placas de gravidade: ao pisar, o chão vira teto (e volta na próxima placa).
 const pad=(world.level.flips||[]).findIndex(p=>overlap(a,p));
 if(pad>=0&&pad!==world.pad){world.flipped=!world.flipped;a.grounded=false;a.coyote=0;a.vy=0;world.traps['flip'+pad]=world.t;world.flips=(world.flips||0)+1;}
 world.pad=pad;
 const G=world.flipped?-1:1;
 a.coyote=a.grounded?.095:Math.max(0,a.coyote-dt);
 a.jumpBuffer=input.jumpPressed?.13:Math.max(0,a.jumpBuffer-dt);
 const direction=((input.right?1:0)-(input.left?1:0))*(world.reversed?-1:1),target=direction*260,acceleration=(a.grounded?2600:1700)*dt;
 a.vx+=Math.max(-acceleration,Math.min(acceleration,target-a.vx));
 if(a.jumpBuffer>0&&a.coyote>0){a.vy=(world.level.jumpBoostAt!==undefined&&a.x>world.level.jumpBoostAt?-650:-560)*G;a.grounded=false;a.coyote=0;a.jumpBuffer=0;}
 if(a.springing&&a.vy*G>=0)a.springing=false;
 if(!input.jump&&!a.springing&&a.vy*G<-220)a.vy+=1900*dt*G;
 let belt=0;if(a.grounded)for(const [i,zone] of (world.level.conveyors||[]).entries())if((zone.trigger===undefined||world.traps['belt'+i]!==undefined)&&a.x+a.w>zone.x&&a.x<zone.x+zone.w)belt+=zone.speed;
 const before={...a};a.vy=G>0?Math.min(880,a.vy+1700*dt):Math.max(-880,a.vy-1700*dt);const g=geometry(world);
 a.x=Math.max(20,Math.min(WIDTH-20-a.w,a.x+(a.vx+belt)*dt));
 for(const s of g.solids){if(overlap(a,s)){if(s.ghost!==undefined)world.traps['ghost'+s.ghost]??=world.t;if(before.x+before.w<=s.x+.5){a.x=s.x-a.w;a.vx=0;}else if(before.x>=s.x+s.w-.5){a.x=s.x+s.w;a.vx=0;}}}
 a.y+=a.vy*dt;a.grounded=false;
 for(const s of g.solids){if(!overlap(a,s))continue;if(s.ghost!==undefined)world.traps['ghost'+s.ghost]??=world.t;
  if(G>0){if(before.y+before.h<=s.y+1&&a.vy>=0){a.y=s.y-a.h;a.vy=0;a.grounded=true;if(s.spring!==undefined){a.vy=-(world.level.springs[s.spring].power??760);a.grounded=false;a.coyote=0;a.springing=true;world.traps['spring'+s.spring]=world.t;}}else if(before.y>=s.y+s.h-1&&a.vy<0){a.y=s.y+s.h;a.vy=0;}}
  else{if(before.y>=s.y+s.h-1&&a.vy<=0){a.y=s.y+s.h;a.vy=0;a.grounded=true;}else if(before.y+before.h<=s.y+1&&a.vy>0){a.y=s.y-a.h;a.vy=0;}}}
 // A porta nunca deve conter uma armadilha. A confirmação vem da posição física real.
 for(const hazard of [...g.dangers,...g.falling]){const hit={x:hazard.x+4,y:hazard.y+(hazard.flip?0:5),w:Math.max(1,hazard.w-8),h:hazard.h-5};if(overlap(a,hit))return 'dead';}
 for(const c of g.crush)if(overlap(a,{x:c.x+2,y:c.y+2,w:c.w-4,h:c.h-4}))return 'dead';
 for(const saw of g.saws){const x=Math.max(a.x,Math.min(saw.cx,a.x+a.w)),y=Math.max(a.y,Math.min(saw.y,a.y+a.h));if(Math.hypot(x-saw.cx,y-saw.y)<saw.r-3)return 'dead';}
 if(a.y>HEIGHT+40||a.y<-80)return 'dead';if(doorOpen(world)&&enteredDoor(a,world.door))return 'complete';return 'playing';
}
