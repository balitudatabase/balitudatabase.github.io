// Posições dos controles de toque, salvas neste aparelho por console e orientação.
window.BalituLayoutControle=(()=>{
  'use strict';
  const memoria=new Map(),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const orientacao=()=>innerWidth>=innerHeight?'paisagem':'retrato';
  const chave=(core,ori=orientacao())=>'balitu-layout-controle-v1:'+String(core||'nes').toLowerCase()+':'+ori;
  const itens=core=>[...new Map((window.BalituControles?.itens(core,true)||[]).filter(i=>i.id>=0&&i.id<24).map(i=>[i.id,i])).values()];
  function ler(core,ori=orientacao()){
    const k=chave(core,ori);let v=memoria.get(k);
    if(!v)try{v=JSON.parse(localStorage.getItem(k)||'null')}catch{}
    if(!v||typeof v!=='object')return null;
    const r={};
    for(const {id} of itens(core)){
      const p=v[id];if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))
        r[id]={x:clamp(p.x,0,100),y:clamp(p.y,0,100),t:clamp(Number(p.t)||100,65,170)};
    }
    return Object.keys(r).length?r:null;
  }
  function gravar(core,ori,layout){
    const k=chave(core,ori);memoria.set(k,JSON.parse(JSON.stringify(layout)));
    try{localStorage.setItem(k,JSON.stringify(layout))}catch{}
  }
  function padrao(core,w=innerWidth,h=innerHeight){
    w=Math.max(180,w||360);h=Math.max(140,h||300);
    const r={},lista=itens(core),d=Math.min(w,h)*.16;
    const por=(id,x,y,t=100)=>{r[id]={x:clamp(x/w*100,4,96),y:clamp(y/h*100,5,95),t}};
    const cx=w*.17,cy=h*.54;
    [[4,0,-1],[5,0,1],[6,-1,0],[7,1,0]].forEach(([id,x,y])=>por(id,cx+x*d,cy+y*d));
    const a=lista.filter(i=>i.grupo==='acoes'&&!i.extra);
    if(a.length<=2){
      a.forEach((b,i)=>por(b.id,w*.86-i*d*.85,h*.43+i*d*.65));
    }else if(a.length<=4){
      const pos=[[1,0],[0,1],[0,-1],[-1,0]];
      a.forEach((b,i)=>por(b.id,w*.82+pos[i][0]*d*.8,h*.52+pos[i][1]*d*.8));
    }else{
      a.forEach((b,i)=>por(b.id,w*.73+(i%3-1)*d*.8,h*.38+Math.floor(i/3)*d*.85));
    }
    const centro=lista.filter(i=>i.grupo==='centro'&&!i.extra),ombros=lista.filter(i=>i.grupo==='ombros'&&!i.extra);
    centro.forEach((b,i)=>por(b.id,w*.5+(i-(centro.length-1)/2)*Math.min(d*1.25,w*.16),h*.88));
    ombros.forEach((b,i)=>por(b.id,w*(i%2?.82:.18),h*.14+Math.floor(i/2)*d*.75));
    const analogos=lista.filter(i=>i.grupo==='analogo'&&!i.extra);
    analogos.forEach((b,i)=>por(b.id,w*.36+(i%4-1.5)*d*.7,h*.20+Math.floor(i/4)*d*.85,80));
    lista.filter(i=>i.extra).forEach((b,i)=>por(b.id,w*.5+(i%4-1.5)*Math.min(d*.8,w*.12),h*.18+Math.floor(i/4)*d*.8,80));
    lista.forEach((b,i)=>{if(!r[b.id])por(b.id,w*.5,h*.25+i*d*.5)});
    return r;
  }
  const chaveDirecional='balitu-direcional-v1';
  function direcionalAtual(){
    try{return localStorage.getItem(chaveDirecional)==='analogico'?'analogico':'setas'}catch{return 'setas'}
  }
  function alternarDirecional(){
    const modo=direcionalAtual()==='setas'?'analogico':'setas';
    try{localStorage.setItem(chaveDirecional,modo)}catch{}
    return modo;
  }
  const unidade=(w,h)=>Math.max(32,Math.min(w*.17,h*.27,112));
  function padraoGrande(core,w=innerWidth,h=innerHeight){
    w=Math.max(180,w||360);h=Math.max(140,h||300);
    const r=padrao(core,w,h),u=unidade(w,h),d=u*.86,cx=w*.23,retrato=h>w;
    const cy=h*(retrato ? .70 : .51),yCentro=h*(retrato ? .82 : .88),yOmbros=h*(retrato ? .58 : .13);
    const por=(id,x,y,t=100)=>{r[id]={x:clamp(x/w*100,3,97),y:clamp(y/h*100,4,96),t}};
    [[4,0,-1],[5,0,1],[6,-1,0],[7,1,0]].forEach(([id,x,y])=>por(id,cx+x*d,cy+y*d));
    const lista=itens(core),acoes=lista.filter(i=>i.grupo==='acoes'&&!i.extra),ax=w*.77;
    if(acoes.length===2)acoes.forEach((b,i)=>por(b.id,ax+(i?-.32:.32)*u,cy+(i?.25:-.25)*u));
    else if(acoes.length<=4){
      const pos=[[1,0],[0,1],[0,-1],[-1,0]];
      acoes.forEach((b,i)=>por(b.id,ax+pos[i][0]*u*.78,cy+pos[i][1]*u*.78));
    }else{
      const cols=acoes.length>6?3:2,rows=Math.ceil(acoes.length/cols);
      acoes.forEach((b,i)=>por(b.id,ax+(i%cols-(cols-1)/2)*u*.92,cy+(Math.floor(i/cols)-(rows-1)/2)*u*.92,85));
    }
    const centro=lista.filter(i=>i.grupo==='centro'&&!i.extra),ombros=lista.filter(i=>i.grupo==='ombros'&&!i.extra);
    centro.forEach((b,i)=>por(b.id,w*.5+(i-(centro.length-1)/2)*Math.min(u*.85,w*.17),yCentro,78));
    if(retrato&&ombros.length>=5){
      ombros.slice(0,4).forEach((b,i)=>por(b.id,w*(i%2?.82:.18),h*(.42+Math.floor(i/2)*.08),78));
      ombros.slice(4).forEach((b,i)=>por(b.id,w*(i%2?.92:.08),h*.84,72));
    }else if(retrato){
      ombros.forEach((b,i)=>por(b.id,w*(i%2?.82:.18),h*(.49+Math.floor(i/2)*.08),78));
    }else{
      ombros.forEach((b,i)=>por(b.id,w*(i%2?.80:.20),yOmbros+Math.floor(i/2)*u*.62,80));
    }
    if(/^(psx|psp)$/i.test(String(core||''))){por(14,w*.36,h*.20,80);por(15,w*.64,h*.20,80)}
    [[19,0,-1],[18,0,1],[17,-1,0],[16,1,0]].forEach(([id,x,y])=>{if(r[id])por(id,cx+x*d,cy+y*d,80)});
    return r;
  }
  function estilos(){
    if(document.getElementById('balitu-layout-estilo'))return;
    const s=document.createElement('style');s.id='balitu-layout-estilo';s.textContent=`
      .bl-stage{position:absolute;inset:0;touch-action:none;user-select:none;-webkit-user-select:none;pointer-events:none;overflow:hidden}
      .bl-key{position:absolute;transform:translate(-50%,-50%);box-sizing:border-box;display:grid;place-items:center;width:calc(var(--bl-base,clamp(42px,10vmin,76px))*var(--bl-scale,1));height:calc(var(--bl-base,clamp(42px,10vmin,76px))*var(--bl-scale,1));padding:2px;border:2px solid #9edaffb8;border-radius:50%;background:#183452bf;color:#eff9ff;font:800 clamp(13px,3.6vmin,25px)/1.05 system-ui,sans-serif;text-align:center;pointer-events:auto;touch-action:none;cursor:grab;appearance:none;-webkit-appearance:none;-webkit-tap-highlight-color:transparent;outline:none}
      .bl-key:focus-visible{outline:3px solid #b8f5ff;outline-offset:3px}
      .bl-key[data-grupo="centro"],.bl-key[data-grupo="ombros"]{--bl-base:clamp(35px,8vmin,62px);border-radius:18px;font-size:clamp(10px,2.5vmin,17px)}
      .bl-key[data-grupo="direcao"],.bl-key[data-grupo="analogo"]{--bl-base:clamp(37px,9vmin,68px);border-radius:12px}
      .bl-key.bl-on,.bl-key.bl-locked{border:3px solid #ffd54a!important;box-shadow:0 0 0 2px #ffd54a55,0 0 14px #ffd54a88!important}
      .bl-key[hidden]{display:none!important}
      .bl-editor{position:fixed;inset:0;height:100vh;height:100dvh;overflow:hidden;z-index:2147483600;background:#0a1428e8;color:#ecf6ff;font:600 15px system-ui,sans-serif;box-sizing:border-box;touch-action:none}
      .bl-editor-head,.bl-editor-foot{position:absolute;left:0;right:0;z-index:2;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;background:#12243eea}
      .bl-editor-head{top:0}.bl-editor-foot{bottom:0}
      .bl-editor-head strong{font-size:19px}.bl-editor-head small{color:#bdcde5;flex:1}
      .bl-editor-area{position:fixed;margin:0;overflow:hidden;touch-action:none}
      .bl-editor-area .bl-stage{pointer-events:auto}
      .bl-editor .bl-key{cursor:grab;pointer-events:auto}
      .bl-editor .bl-key.bl-selected{z-index:4;outline:3px solid #ffcf62;outline-offset:2px}
      .bl-editor button:not(.bl-key){min-height:44px;background:#254466;border:1px solid #6492ba;border-radius:9px;padding:8px 12px;color:white;font:700 14px system-ui;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
      .bl-editor [data-save]{background:#08778b!important}.bl-editor input{accent-color:#52deed;max-width:150px;min-height:40px;touch-action:pan-x}.bl-editor select{min-width:140px;max-width:210px;min-height:44px;padding:8px 10px;border:1px solid #6492ba;border-radius:9px;background:#1b3554;color:#f2f8ff;font:700 14px system-ui,sans-serif;touch-action:manipulation}
      .bl-editor-foot label{display:flex;align-items:center;gap:8px;flex:1}
      .bl-host{position:absolute!important;inset:0;touch-action:none}
      .bl-grande .bl-key{--bl-base:var(--bl-u,58px);border-radius:50%;background:#283c64e8;border:2px solid #94bde9;box-shadow:0 4px 0 #0b162b;color:#f3f8ff;cursor:pointer;font-size:calc(var(--bl-u,58px)*.43)}
      .bl-grande .bl-key[data-grupo="direcao"]{--bl-base:calc(var(--bl-u,58px)*.87);border-radius:14px;background:#283c64ed;font-size:calc(var(--bl-u,58px)*.42)}
      .bl-grande .bl-key[data-grupo="centro"],.bl-grande .bl-key[data-grupo="ombros"]{width:calc(var(--bl-u,58px)*1.12*var(--bl-scale,1));height:calc(var(--bl-u,58px)*.62*var(--bl-scale,1));border-radius:18px;font-size:calc(var(--bl-u,58px)*.21)}
      .bl-grande .bl-key[data-layout-id="8"]{background:#754768e8}
      .bl-grande .bl-key[data-layout-id="0"]{background:#58477be8}
      .bl-key.bl-locked,.bl-grande .bl-key.bl-locked{background:#58e2ed!important;color:#092036!important;border-color:#d8fbff!important;box-shadow:inset 0 0 0 2px #effeff,0 0 18px #58e2edaa!important}
      .bl-grande .bl-stick.bl-on{background:#58e2ed!important;color:#092036!important;box-shadow:0 0 18px #58e2ed99!important}
      .bl-stick{position:absolute;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #7399c7;background:#15233fe8;box-shadow:inset 0 0 18px #080d20;pointer-events:auto;touch-action:none}
      .bl-dpad-bg{position:absolute;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #526f97;background:#14213bc9;box-shadow:inset 0 0 15px #080d20;pointer-events:auto;touch-action:none}
      .bl-editor .bl-dpad-bg{pointer-events:none}
      .bl-stick-knob{position:absolute;left:50%;top:50%;width:43%;height:43%;transform:translate(-50%,-50%);border-radius:50%;background:#496c9c;border:2px solid #a9d1f5;box-shadow:0 3px 0 #0b162b;pointer-events:none}
      .bl-stick.bl-on .bl-stick-knob{background:#58e2ed}
      #gx-tv-pad.bl-host .bl-key{min-width:0;min-height:0;width:calc(var(--bl-base,clamp(42px,10vmin,76px))*var(--bl-scale,1));height:calc(var(--bl-base,clamp(42px,10vmin,76px))*var(--bl-scale,1));border-radius:50%;background:#183452bf}
      #gx-tv-pad.bl-host .bl-key[data-grupo="direcao"],#gx-tv-pad.bl-host .bl-key[data-grupo="analogo"]{--bl-base:clamp(37px,9vmin,68px);border-radius:12px}
      #gx-tv-pad.bl-host .bl-key[data-grupo="centro"],#gx-tv-pad.bl-host .bl-key[data-grupo="ombros"]{--bl-base:clamp(35px,8vmin,62px);border-radius:18px}
      @media (pointer:coarse) and (max-width:700px){
        .bl-editor-head{top:env(safe-area-inset-top,0px);gap:6px;padding:8px 10px}
        .bl-editor-head strong{font-size:16px}
        .bl-editor-head small{flex:1 0 100%;font-size:12px;line-height:1.3}
        .bl-editor-foot{bottom:env(safe-area-inset-bottom,0px);gap:8px;padding:8px 10px}
        .bl-editor-foot label{flex:1 1 100%;min-height:44px;flex-wrap:wrap}
        .bl-editor-foot label input{flex:1;min-width:120px;max-width:none}.bl-editor-foot select{flex:0 1 200px;max-width:none}
        .bl-editor-foot button{flex:1 1 100%;min-height:46px}
      }
    `;document.head.append(s);
  }
  function botao(i){
    const b=document.createElement('button');b.type='button';b.className='bl-key';b.dataset.layoutId=i.id;b.dataset.grupo=i.grupo;
      b.textContent=i.nome;b.setAttribute('aria-label',i.nome);return b;
  }
  function posicionar(b,p){
    if(!p)return;b.style.left=p.x+'%';b.style.top=p.y+'%';b.style.setProperty('--bl-scale',(p.t||100)/100);
  }
  function dimensionar(stage,w,h){stage.style.setProperty('--bl-u',unidade(w||innerWidth,h||innerHeight)+'px')}
  function geometriaStick(base,w,h){
    const ps=[4,5,6,7].map(id=>base[id]).filter(Boolean);
    if(ps.length!==4)return {x:23,y:51,diametro:unidade(w,h)*2.6};
    const x=ps.reduce((s,p)=>s+p.x,0)/4,y=ps.reduce((s,p)=>s+p.y,0)/4;
    const dx=Math.hypot((ps[2].x-ps[3].x)*w/100,(ps[2].y-ps[3].y)*h/100)/2;
    const dy=Math.hypot((ps[0].x-ps[1].x)*w/100,(ps[0].y-ps[1].y)*h/100)/2;
    const escala=ps.reduce((s,p)=>s+(p.t||100),0)/400;
    return {x,y,diametro:clamp(2*(Math.max(dx,dy)+unidade(w,h)*.43)*escala,40,Math.min(w,h)*.92)};
  }
  function posicionarStick(el,base,w,h){
    const p=geometriaStick(base,w,h);el.style.left=p.x+'%';el.style.top=p.y+'%';el.style.width=el.style.height=p.diametro+'px';
  }
  function montar({raiz,core,aoEntrada=()=>{},aoEixos=null,layout=null,grande=false}){
    estilos();const stage=document.createElement('div');stage.className='bl-stage'+(grande?' bl-grande':'');raiz.append(stage);
    let ori=orientacao(),valores=layout||ler(core,ori),mask=0;const dedos=new Map(),botoes=new Map(),stickDedos=new Map(),padDedos=new Map();
    const lista=itens(core),temAnalogico=[16,17,18,19].every(id=>itens(core,true).some(i=>i.id===id&&i.grupo==='analogo'));
    // Pointer Events mantêm um pointerId independente para cada dedo.
    // Use Touch Events apenas em navegadores antigos sem Pointer Events.
    const usarPonteiros=typeof window.PointerEvent==='function';
    const analogico=grande&&direcionalAtual()==='analogico',stickIds=temAnalogico?[19,18,17,16]:[4,5,6,7];
    let stick=null,fundoPad=null,eixos=[0,0],eixosEnviados=[0,0];
    if(analogico){
      stick=document.createElement('div');stick.className='bl-stick';stick.setAttribute('aria-label','Direcional analógico');
      stick.innerHTML='<span class="bl-stick-knob"></span>';stage.append(stick);
    }else if(grande){fundoPad=document.createElement('div');fundoPad.className='bl-dpad-bg';stage.append(fundoPad)}
    for(const i of lista){
      if(i.extra&&!valores?.[i.id])continue;
      if(analogico&&([4,5,6,7].includes(i.id)||temAnalogico&&[16,17,18,19].includes(i.id)))continue;
      if(grande&&temAnalogico&&[16,17,18,19].includes(i.id))continue;
      const b=botao(i);stage.append(b);botoes.set(i.id,b);
      if(grande&&i.grupo==='direcao')b.textContent=({4:'▲',5:'▼',6:'◀',7:'▶'})[i.id]||i.nome;
    }
    function desenhar(){
      const r=stage.getBoundingClientRect(),base=(grande?padraoGrande:padrao)(core,r.width,r.height);
      if(grande)dimensionar(stage,r.width,r.height);
      for(const [id,b] of botoes)posicionar(b,valores?.[id]||base[id]);
      if(stick)posicionarStick(stick,{...base,...valores},r.width,r.height);
      if(fundoPad)posicionarStick(fundoPad,{...base,...valores},r.width,r.height);
    }
    function atualizar(){
      let n=0;for(const v of dedos.values())n|=v.fixo|v.sobre;for(const v of stickDedos.values())n|=v;for(const v of padDedos.values())n|=v;
      for(const [id,b] of botoes)b.classList.toggle('bl-on',!!(n&(1<<id)));
      stick?.classList.toggle('bl-on',stickDedos.size>0);
      const mudou=n!==mask;
      if(mudou){mask=n;aoEntrada(n)}
      if(temAnalogico&&analogico&&aoEixos&&(mudou||eixos[0]!==eixosEnviados[0]||eixos[1]!==eixosEnviados[1])){
        eixosEnviados=[...eixos];aoEixos(...eixos);
      }
    }
    function moverStick(e){
      const r=stick.getBoundingClientRect(),raio=r.width/2;
      let x=(e.clientX-r.left-raio)/raio,y=(e.clientY-r.top-raio)/raio;
      const dist=Math.hypot(x,y);if(dist>1){x/=dist;y/=dist}
      const knob=stick.firstElementChild;knob.style.left=(50+x*27)+'%';knob.style.top=(50+y*27)+'%';
      if(temAnalogico&&aoEixos){
        const intensidade=Math.max(0,Math.min(1,(dist-.12)/.88)),norm=Math.hypot(x,y)||1;
        eixos=[Math.round(x/norm*intensidade*32767),Math.round(y/norm*intensidade*32767)];
      }
      let v=0;if(dist>.22){
        if(y<-.30)v|=1<<stickIds[0];if(y>.30)v|=1<<stickIds[1];
        if(x<-.30)v|=1<<stickIds[2];if(x>.30)v|=1<<stickIds[3];
      }
      stickDedos.set(e.pointerId,v);atualizar();
    }
    function moverPad(e){
      const r=fundoPad.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
      const x=e.clientX-cx,y=e.clientY-cy,dist=Math.hypot(x,y);
      let v=0,melhor=-Infinity,proximo=0;
      if(dist>r.width*.10&&dist<r.width*.70){
        for(const id of [4,5,6,7]){
          const b=botoes.get(id),br=b.getBoundingClientRect(),bx=br.left+br.width/2-cx,by=br.top+br.height/2-cy;
          const ponto=(x*bx+y*by)/(dist*(Math.hypot(bx,by)||1));
          if(ponto>melhor){melhor=ponto;proximo=id}
          if(ponto>.60)v|=1<<id;
        }
        if(!v&&melhor>0)v=1<<proximo;
      }
      padDedos.set(e.pointerId,v);atualizar();
    }
    function toque(e){
      let v=0;
      for(const [id,b] of botoes){
        const r=b.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width/2),dy=(e.clientY-r.top-r.height/2)/(r.height/2);
        const tolerancia=b.dataset.grupo==='acoes'||b.dataset.grupo==='direcao'?1.13:1;
        if(dx*dx+dy*dy<=tolerancia*tolerancia)v|=1<<id;
      }
      return v;
    }
    function atualizarDedo(id,e,fixar=false){
      const v=toque(e),estado=dedos.get(id);
      if(!estado){if(!v)return;dedos.set(id,{fixo:fixar?v:0,sobre:fixar?0:v});atualizar();return}
      if(fixar){estado.fixo|=v;estado.sobre&=~estado.fixo}
      else estado.sobre=v&~estado.fixo;
      atualizar();
    }
    function capturar(e){try{stage.setPointerCapture?.(e.pointerId)}catch{}}
    function down(e){
      if(!usarPonteiros&&e.pointerType==='touch')return;
      if(stick&&e.target.closest('.bl-stick')){
        if(stickDedos.size)return;
        e.preventDefault();e.stopPropagation();capturar(e);
        moverStick(e);return;
      }
      if(fundoPad&&(e.target.closest('.bl-dpad-bg')||e.target.closest('.bl-key[data-grupo="direcao"]'))){
        e.preventDefault();e.stopPropagation();capturar(e);
        moverPad(e);atualizarDedo(e.pointerId,e,true);return;
      }
      if(!e.target.closest('.bl-key'))return;e.preventDefault();e.stopPropagation();
      capturar(e);
      atualizarDedo(e.pointerId,e,true);
    }
    function move(e){
      if(!usarPonteiros&&e.pointerType==='touch')return;
      if(stickDedos.has(e.pointerId)){e.preventDefault();e.stopPropagation();moverStick(e);atualizarDedo(e.pointerId,e);return}
      if(padDedos.has(e.pointerId)){e.preventDefault();e.stopPropagation();moverPad(e);atualizarDedo(e.pointerId,e);return}
      if(!dedos.has(e.pointerId))return;e.preventDefault();e.stopPropagation();
      const alvo=document.elementFromPoint?.(e.clientX,e.clientY)||e.target;
      if(stick&&alvo?.closest?.('.bl-stick'))moverStick(e);
      else if(fundoPad&&(alvo?.closest?.('.bl-dpad-bg')||alvo?.closest?.('.bl-key[data-grupo="direcao"]')))moverPad(e);
      atualizarDedo(e.pointerId,e)
    }
    function centralizarStick(){if(stick){stick.firstElementChild.style.left='50%';stick.firstElementChild.style.top='50%'}}
    function fim(e){
      if(!usarPonteiros&&e.pointerType==='touch')return;
      if(stickDedos.delete(e.pointerId)){if(!stickDedos.size){eixos=[0,0];centralizarStick()}e.stopPropagation();atualizar()}
      if(padDedos.delete(e.pointerId)){e.stopPropagation();atualizar()}
      if(dedos.delete(e.pointerId)){e.stopPropagation();atualizar()}
    }
    function toqueNativo(e){
      e.preventDefault();e.stopPropagation();
      const encerrando=e.type==='touchend'||e.type==='touchcancel',alterados=e.changedTouches;
      const aindaAtivos=new Set(Array.from(e.touches||[],t=>'touch:'+t.identifier));
      for(let i=0;i<alterados.length;i++){
        const t=alterados[i],id='touch:'+t.identifier,p={pointerId:id,clientX:t.clientX,clientY:t.clientY,stopPropagation:()=>{}};
        if(encerrando){if(!aindaAtivos.has(id))fim(p);continue}
        if(e.type==='touchstart'){
          const alvo=document.elementFromPoint(t.clientX,t.clientY)||t.target;
          if(stick&&alvo?.closest?.('.bl-stick')){if(!stickDedos.size)moverStick(p);continue}
          if(fundoPad&&(alvo?.closest?.('.bl-dpad-bg')||alvo?.closest?.('.bl-key[data-grupo="direcao"]'))){moverPad(p);atualizarDedo(id,p,true);continue}
          if(alvo?.closest?.('.bl-key'))atualizarDedo(id,p,true);
          continue;
        }
        const alvo=document.elementFromPoint(t.clientX,t.clientY)||t.target;
        if(stickDedos.has(id)){moverStick(p);atualizarDedo(id,p)}
        else if(padDedos.has(id)){moverPad(p);atualizarDedo(id,p)}
        else if(dedos.has(id)){
          if(stick&&alvo?.closest?.('.bl-stick'))moverStick(p);
          else if(fundoPad&&(alvo?.closest?.('.bl-dpad-bg')||alvo?.closest?.('.bl-key[data-grupo="direcao"]')))moverPad(p);
          atualizarDedo(id,p);
        }
      }
    }
    function limpar(){dedos.clear();stickDedos.clear();padDedos.clear();eixos=[0,0];centralizarStick();atualizar()}
    function resize(){
      const nova=orientacao();if(nova!==ori){ori=nova;limpar();valores=ler(core,ori)}desenhar();
    }
    stage.addEventListener('pointerdown',down);window.addEventListener('pointermove',move,true);
    // A soltura pode chegar fora da camada quando o navegador perde a captura
    // durante multitouch. Escutar no window garante que cada pointerId encerre
    // apenas a entrada que ele próprio abriu.
    const eventosFimPonteiro=['pointerup','pointercancel'];
    for(const t of eventosFimPonteiro)window.addEventListener(t,fim,true);
    if(!usarPonteiros)for(const t of ['touchstart','touchmove','touchend','touchcancel'])stage.addEventListener(t,toqueNativo,{passive:false});
    stage.addEventListener('contextmenu',e=>e.preventDefault());window.addEventListener('resize',resize);window.addEventListener('blur',limpar);
    const observador=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;observador?.observe(stage);
    desenhar();
    return {elemento:stage,limpar,atualizar:resize,destruir(){limpar();observador?.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('blur',limpar);window.removeEventListener('pointermove',move,true);for(const t of eventosFimPonteiro)window.removeEventListener(t,fim,true);stage.remove()}};
  }
  function editar({core,raiz=document.body,referencia=null,grande=false,aoSalvar=()=>{},aoCancelar=()=>{}}){
    estilos();if(document.querySelector('.bl-editor'))return;
    let ori=orientacao(),r=(referencia||raiz).getBoundingClientRect();
    const gerarBase=()=> (grande?padraoGrande:padrao)(core,r.width||innerWidth,r.height||innerHeight);
    const base=gerarBase(),rascunhos={};
    let layout=JSON.parse(JSON.stringify({...base,...(ler(core,ori)||{})})),selecionado=null,arrasto=null;
    const editor=document.createElement('section');editor.className='bl-editor';editor.setAttribute('role','dialog');editor.setAttribute('aria-modal','true');editor.setAttribute('aria-label','Posicionar botões');
    editor.innerHTML='<div class="bl-editor-head"><strong>Posicionar botões</strong><small>Arraste cada botão. Toque para ajustar o tamanho.</small><button type="button" data-cancel>Cancelar</button><button type="button" data-save>Salvar</button></div><div class="bl-editor-area"><div class="bl-stage"></div></div><div class="bl-editor-foot"><label><select data-selecionar aria-label="Selecionar botão"><option value="">Selecione um botão</option></select><input data-tamanho type="range" min="65" max="170" step="5" value="100" disabled aria-label="Tamanho do botão"></label><button type="button" data-reset>Restaurar padrão</button></div>';
    const area=editor.querySelector('.bl-editor-area'),stage=editor.querySelector('.bl-stage'),slider=editor.querySelector('[data-tamanho]'),seletor=editor.querySelector('[data-selecionar]'),botoes=new Map();
    if(grande)stage.classList.add('bl-grande');
    function ajustarArea(){
      r=(referencia||raiz).getBoundingClientRect();
      Object.assign(area.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
      if(grande)dimensionar(stage,r.width,r.height);
    }
    ajustarArea();
    const lista=itens(core),extras=lista.filter(i=>i.extra);
    let mostrarExtras=extras.some(i=>!!ler(core,ori)?.[i.id]);for(const i of lista){const option=document.createElement("option");option.value=String(i.id);option.textContent=i.nome;option.disabled=!!i.extra&&!mostrarExtras;seletor.append(option)}
    if(extras.length){
      const rotulo=document.createElement('label'),opcao=document.createElement('input');
      opcao.type='checkbox';opcao.checked=mostrarExtras;opcao.style.width='auto';
      rotulo.append(opcao,document.createTextNode(' Mostrar botões extras'));
      editor.querySelector('.bl-editor-foot').prepend(rotulo);
      opcao.onchange=()=>{
        mostrarExtras=opcao.checked;
        for(const i of extras){botoes.get(i.id).hidden=!mostrarExtras;const option=seletor.querySelector("option[value=\""+i.id+"\"]");if(option)option.disabled=!mostrarExtras}
        if(!mostrarExtras&&extras.some(i=>i.id===selecionado))selecionar(null);
      };
    }
    stage.style.pointerEvents='auto';
    const temAnalogico=grande&&[16,17,18,19].every(id=>lista.some(i=>i.id===id&&i.grupo==='analogo'));
    let previaStick=null,fundoPad=null;
    if(grande&&direcionalAtual()==='analogico'){
      previaStick=document.createElement('div');previaStick.className='bl-stick';previaStick.dataset.stickPreview='';
      previaStick.innerHTML='<span class="bl-stick-knob"></span>';stage.append(previaStick);const option=document.createElement('option');option.value='stick';option.textContent='Analógico';seletor.append(option);
    }else if(grande){fundoPad=document.createElement('div');fundoPad.className='bl-dpad-bg';stage.append(fundoPad)}
    for(const i of lista){
      const b=botao(i);b.hidden=(!!i.extra&&!mostrarExtras)||(temAnalogico&&[16,17,18,19].includes(i.id))||(!!previaStick&&[4,5,6,7].includes(i.id));
      if(grande&&i.grupo==='direcao')b.textContent=({4:'▲',5:'▼',6:'◀',7:'▶'})[i.id]||i.nome;
      stage.append(b);botoes.set(i.id,b);b.addEventListener('focus',()=>selecionar(i.id));b.onclick=()=>selecionar(i.id);
    }
    const desenhar=()=>{
      for(const [id,b] of botoes)posicionar(b,layout[id]);
      if(previaStick)posicionarStick(previaStick,layout,r.width,r.height);
      if(fundoPad)posicionarStick(fundoPad,layout,r.width,r.height);
    };
    function selecionar(id){
      selecionado=id;seletor.value=id===null?'':String(id);
      for(const [n,b] of botoes){b.classList.toggle('bl-selected',n===id);b.style.zIndex=n===id?'4':''}
      if(previaStick)previaStick.style.outline=id==='stick'?'3px solid #ffcf62':'';
      if(id==='stick'){slider.disabled=false;slider.value=String(layout[4]?.t||100);return}
      const b=botoes.get(id);slider.disabled=!b;slider.value=String(layout[id]?.t||100);
    }
    seletor.onchange=()=>selecionar(seletor.value===''?null:seletor.value==='stick'?'stick':Number(seletor.value));
    stage.addEventListener('pointerdown',e=>{
      if(previaStick&&e.target.closest('[data-stick-preview]')){
        e.preventDefault();e.stopPropagation();selecionar('stick');
        arrasto={stick:true,p:e.pointerId,x:e.clientX,y:e.clientY,origem:[4,5,6,7].map(id=>({...layout[id]}))};
        try{stage.setPointerCapture(e.pointerId)}catch{}return;
      }
      const b=e.target.closest('[data-layout-id]');if(!b)return;e.preventDefault();e.stopPropagation();
      const id=Number(b.dataset.layoutId),br=b.getBoundingClientRect();selecionar(id);
      arrasto={id,p:e.pointerId,dx:e.clientX-(br.left+br.width/2),dy:e.clientY-(br.top+br.height/2)};
      try{stage.setPointerCapture(e.pointerId)}catch{}
    });
    stage.addEventListener('pointermove',e=>{
      if(!arrasto||arrasto.p!==e.pointerId)return;e.preventDefault();e.stopPropagation();
      if(arrasto.stick){
        const sr=stage.getBoundingClientRect(),orig=arrasto.origem;
        const dx=clamp((e.clientX-arrasto.x)/sr.width*100,3-Math.min(...orig.map(p=>p.x)),97-Math.max(...orig.map(p=>p.x)));
        const dy=clamp((e.clientY-arrasto.y)/sr.height*100,4-Math.min(...orig.map(p=>p.y)),96-Math.max(...orig.map(p=>p.y)));
        [4,5,6,7].forEach((id,i)=>{layout[id]={...orig[i],x:orig[i].x+dx,y:orig[i].y+dy}});desenhar();return;
      }
      const sr=stage.getBoundingClientRect(),br=botoes.get(arrasto.id).getBoundingClientRect();
      const mx=Math.min(49,br.width/2/sr.width*100),my=Math.min(49,br.height/2/sr.height*100);
      const p=layout[arrasto.id];p.x=clamp((e.clientX-arrasto.dx-sr.left)/sr.width*100,mx,100-mx);p.y=clamp((e.clientY-arrasto.dy-sr.top)/sr.height*100,my,100-my);
      desenhar();
    });
    for(const t of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(t,e=>{if(arrasto?.p===e.pointerId)arrasto=null});
    slider.oninput=()=>{
      if(selecionado===null)return;
      if(selecionado==='stick'){for(const id of [4,5,6,7])layout[id].t=Number(slider.value);desenhar();return}
      layout[selecionado].t=Number(slider.value);desenhar();
    };
    function redimensionar(){
      ajustarArea();const nova=orientacao();
      if(nova!==ori){
        rascunhos[ori]=layout;ori=nova;
        layout=rascunhos[ori]||JSON.parse(JSON.stringify({...gerarBase(),...(ler(core,ori)||{})}));
        arrasto=null;selecionar(null);
      }
      desenhar();
    }
    function fechar(){editor.remove();document.removeEventListener('keydown',teclas,true);window.removeEventListener('resize',redimensionar)}
    function cancelar(){fechar();aoCancelar()}
    function teclas(e){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancelar();return}
      const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!d||selecionado===null||e.target===slider)return;
      if(selecionado==='stick'){
        e.preventDefault();e.stopImmediatePropagation();
        for(const id of [4,5,6,7]){const p=layout[id];p.x=clamp(p.x+d[0],3,97);p.y=clamp(p.y+d[1],4,96)}
        desenhar();return;
      }
      e.preventDefault();e.stopImmediatePropagation();const p=layout[selecionado],passo=e.shiftKey?3:1;
      p.x=clamp(p.x+d[0]*passo,3,97);p.y=clamp(p.y+d[1]*passo,4,96);desenhar();
    }
    editor.querySelector('[data-cancel]').onclick=cancelar;
    editor.querySelector('[data-save]').onclick=()=>{
      const salvo=Object.fromEntries(lista.filter(i=>!i.extra||mostrarExtras).map(i=>[i.id,layout[i.id]]));
      gravar(core,ori,salvo);fechar();aoSalvar(salvo);
    };
    editor.querySelector('[data-reset]').onclick=()=>{layout=gerarBase();desenhar();selecionar(null)};
    raiz.append(editor);document.addEventListener('keydown',teclas,true);window.addEventListener('resize',redimensionar);
    ajustarArea();desenhar();editor.querySelector('[data-save]').focus({preventScroll:true});
    return {cancelar};
  }
  return {ler,padrao,padraoGrande,montar,editar,direcionalAtual,alternarDirecional};
})();
