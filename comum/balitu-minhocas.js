(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const API = 'https://balitu-minhocas.alaorfrangullysjunior.workers.dev';
  const W = 1200, H = 600, AGUA = 535, PASSO = 10;
  const cv = $('arena'), g = cv.getContext('2d', {alpha:false});
  const fundo = document.createElement('canvas'); fundo.width = W; fundo.height = H;
  const f = fundo.getContext('2d');
  const cores = ['#ff7979','#69aaff','#ffd166','#80df9c'];
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const altura = (s,x) => {
    const p = clamp(x/PASSO,0,s.terreno.length-1), i = Math.floor(p), j = Math.min(i+1,s.terreno.length-1);
    return s.terreno[i]+(s.terreno[j]-s.terreno[i])*(p-i);
  };
  const preview = {
    terreno: Array.from({length:121},(_,i) => {
      const x=i*10, borda=Math.max(0,1-Math.min(x,W-x)/115);
      return Math.round(375+47*Math.sin(x/116+1.8)+23*Math.sin(x/57+2.2)+12*Math.sin(x/31+1.8)+borda*145);
    }),
    jogadores: [{id:'a',cor:cores[0],nome:'Rosa'},{id:'b',cor:cores[1],nome:'Azul'}],
    unidades: [{dono:'a',x:285,hp:100,direcao:1},{dono:'b',x:895,hp:100,direcao:-1}],
    ativo:0, vento:3, fase:'preview'
  };
  let estado=null, visual=preview, sessao=null, ws=null, reconectar=0, offset=0;
  let direcao=1, ultimoAtivo='', anim=null, chaveFundo='', som=false, audio=null;
  let moverTimer=0, moverDir=0, gesto=null, saiu=false, busy=false, falhas=0;
  const aviso = t => { $('aviso').textContent=t||''; };
  const guardar = (k,v) => { try { localStorage.setItem(k,JSON.stringify(v)); } catch {} };
  const ler = k => { try { return JSON.parse(localStorage.getItem(k)||'null'); } catch { return null; } };
  const apagar = k => { try { localStorage.removeItem(k); } catch {} };
  const nome = () => $('nome').value.trim().slice(0,24) || 'Jogador';
  const somCurto = (hz=440,d=0.07) => {
    if (!som) return;
    try {
      audio ||= new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended') void audio.resume();
      const o=audio.createOscillator(), v=audio.createGain(), t=audio.currentTime;
      o.type='sine'; o.frequency.setValueAtTime(hz,t); o.frequency.exponentialRampToValueAtTime(hz*.78,t+d);
      v.gain.setValueAtTime(.055,t);v.gain.exponentialRampToValueAtTime(.001,t+d);
      o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+d);
    } catch {}
  };
  $('som').onclick=()=>{
    som=!som; $('som').classList.toggle('on',som); $('som').setAttribute('aria-label',som?'Desativar som':'Ativar som');
    $('som').title=som?'Desativar som':'Ativar som'; if(som) somCurto();
  };
  const layout=document.querySelector('.layout');
  function sairImersivo(){
    layout.classList.remove('imersivo');$('expandir').textContent='⛶';
    $('expandir').setAttribute('aria-label','Ampliar arena');
    try{screen.orientation?.unlock?.();}catch{}
  }
  $('expandir').onclick=async()=>{
    if(layout.classList.contains('imersivo')||document.fullscreenElement===layout){
      if(document.fullscreenElement)try{await document.exitFullscreen();}catch{}
      sairImersivo();return;
    }
    layout.classList.add('imersivo');$('expandir').textContent='✕';$('expandir').setAttribute('aria-label','Sair da tela ampliada');
    try{if(layout.requestFullscreen)await layout.requestFullscreen();}catch{}
    if(matchMedia('(pointer:coarse)').matches)try{await screen.orientation?.lock?.('landscape');}catch{}
  };
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)sairImersivo();});
  function forma(ctx,pts,cor) {
    ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);
    ctx.closePath();ctx.fillStyle=cor;ctx.fill();
  }
  function elipse(ctx,x,y,rx,ry,cor) {
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=cor;ctx.fill();
  }
  function ruido(i) { const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n); }
  function montarFundo(s) {
    const k=s.terreno.join(',');
    if(k===chaveFundo)return; chaveFundo=k;
    const sky=f.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#353878');sky.addColorStop(.42,'#9c83b4');sky.addColorStop(.75,'#f2b7a2');sky.addColorStop(1,'#f8d5a1');
    f.fillStyle=sky;f.fillRect(0,0,W,H);
    const halo=f.createRadialGradient(938,112,12,938,112,125);
    halo.addColorStop(0,'#fff1b5bb');halo.addColorStop(1,'#ffdf8b00');f.fillStyle=halo;f.fillRect(800,0,270,245);
    elipse(f,938,112,49,49,'#ffe3a0');elipse(f,928,102,34,34,'#ffedb6');
    for(let i=0;i<45;i++)elipse(f,ruido(i+5)*W,ruido(i+105)*180,1+ruido(i+9)*1.4,1+ruido(i+9)*1.4,'#ffffff99');
    function nuvem(x,y,z) {
      f.save();f.translate(x,y);f.scale(z,z);f.fillStyle='#f8dbd5a8';
      f.beginPath();f.moveTo(-57,10);f.bezierCurveTo(-68,-4,-44,-15,-30,-9);
      f.bezierCurveTo(-23,-31,5,-34,20,-15);f.bezierCurveTo(42,-20,55,-9,59,2);
      f.bezierCurveTo(74,1,76,15,60,17);f.lineTo(-48,17);f.closePath();f.fill();f.restore();
    }
    nuvem(180,101,1.1);nuvem(530,65,.7);nuvem(745,162,.65);nuvem(1120,53,.8);
    for(let camada=0;camada<3;camada++){
      f.beginPath();f.moveTo(0,H);
      for(let x=0;x<=W;x+=8){
        const y=265+camada*38+Math.sin(x/(95-camada*13)+camada*2)*(28+camada*6)+Math.sin(x/48+camada)*12;
        f.lineTo(x,y);
      }
      f.lineTo(W,H);f.closePath();f.fillStyle=['#8276a6','#706c99','#5e6589'][camada];f.fill();
    }
    const agua=f.createLinearGradient(0,AGUA-5,0,H);
    agua.addColorStop(0,'#56c8da');agua.addColorStop(1,'#3269ae');f.fillStyle=agua;f.fillRect(0,AGUA,W,H-AGUA);
    const terreno=()=>{
      f.beginPath();f.moveTo(0,H);s.terreno.forEach((y,i)=>f.lineTo(i*PASSO,y));f.lineTo(W,H);f.closePath();
    };
    terreno();f.save();f.clip();
    const solo=f.createLinearGradient(0,300,0,H);
    solo.addColorStop(0,'#bd805b');solo.addColorStop(.4,'#9b5f4c');solo.addColorStop(1,'#57394a');
    f.fillStyle=solo;f.fillRect(0,280,W,H);
    for(let j=0;j<5;j++){
      f.beginPath();for(let x=0;x<=W;x+=12){const y=420+j*38+Math.sin(x/65+j)*10; x?f.lineTo(x,y):f.moveTo(x,y);}
      f.strokeStyle=j%2?'#d4976970':'#67465c77';f.lineWidth=6-j*.5;f.stroke();
    }
    for(let i=0;i<800;i++){
      const x=ruido(i+800)*W,y=300+ruido(i+1700)*300,r=1+ruido(i+2600)*3;
      elipse(f,x,y,r,r*.52,i%3?'#e3a77560':'#4d354d80');
    }
    f.restore();
    f.beginPath();s.terreno.forEach((y,i)=>i?f.lineTo(i*PASSO,y):f.moveTo(0,y));
    f.strokeStyle='#31564f';f.lineWidth=17;f.lineJoin='round';f.stroke();
    f.strokeStyle='#7ac878';f.lineWidth=10;f.stroke();f.strokeStyle='#b9e58e';f.lineWidth=3;f.stroke();
    for(let x=13;x<W-10;x+=13){
      const y=altura(s,x)-5;if(y>AGUA-5)continue;
      const n=ruido(x+33);
      f.strokeStyle=n>.5?'#8fd784':'#53aa70';f.lineWidth=2;
      f.beginPath();f.moveTo(x,y);f.lineTo(x-3,y-4-n*5);f.moveTo(x,y);f.lineTo(x+4,y-3-n*3);f.stroke();
      if(n>.84){elipse(f,x-1,y-8,3,3,n>.93?'#ffde8c':'#ff99a3');}
    }
  }
  function minhoca(ctx,x,y,cor,dir,ativo,tempo) {
    ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
    if(ativo){ctx.strokeStyle='#ffe38e';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,2,20,5,0,0,Math.PI*2);ctx.stroke();}
    elipse(ctx,0,2,18,5,'#33223f66');
    const balanco=Math.sin(tempo/340+x)*1.2;
    ctx.lineCap='round';ctx.lineJoin='round';
    function corpo(largura,corpo) {
      ctx.beginPath();ctx.moveTo(-15,-2);ctx.bezierCurveTo(-19,-10,-7,-12,-4,-8);
      ctx.bezierCurveTo(1,-5,5,-12,6,-21+balanco);ctx.strokeStyle=corpo;ctx.lineWidth=largura;ctx.stroke();
    }
    corpo(14,'#44304b');corpo(10,cor);
    ctx.strokeStyle='#ffffff55';ctx.lineWidth=2;
    for(const [a,b] of [[-13,-7],[-7,-10],[0,-10],[4,-15]]){
      ctx.beginPath();ctx.moveTo(a-2,b-2);ctx.lineTo(a+2,b+2);ctx.stroke();
    }
    elipse(ctx,7,-23+balanco,10,10,'#44304b');elipse(ctx,7,-24+balanco,8.5,8.5,cor);
    elipse(ctx,9,-26+balanco,3.8,4.6,'#fff9e8');elipse(ctx,10,-26+balanco,1.7,2.6,'#282039');
    elipse(ctx,4,-29+balanco,3,1.5,'#ffffff88');
    ctx.restore();
  }
  function guia(s) {
    const u=s.unidades[s.ativo];if(!u)return;
    const a=Number($('angulo').value)*Math.PI/180,p=Number($('potencia').value);
    let x=u.x+direcao*13,y=altura(s,u.x)-19,vx=direcao*Math.cos(a)*(4+p*.13),vy=-Math.sin(a)*(4+p*.13);
    for(let t=0;t<80;t++){
      x+=vx;y+=vy;vx+=s.vento*.0018;vy+=.19;
      if(x<0||x>W||y>=altura(s,x)-2)break;
      if(t%5===0)elipse(g,x,y,2.7,2.7,'#fff3b9d9');
    }
  }
  function desenhar(t) {
    const s=anim?anim.base:visual; montarFundo(s);g.drawImage(fundo,0,0);
    g.strokeStyle='#b4f7f0aa';g.lineWidth=2;
    for(let i=0;i<22;i++){
      const x=((i*71+t*.015)%W), y=AGUA+5+(i%4)*13;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+9,y-3,x+19,y);g.stroke();
    }
    if(s.fase==='jogo'&&minhaVez()&&!anim)guia(s);
    s.unidades.forEach((u,i)=>{
      if(u.hp<=0)return;
      const p=s.jogadores.find(p=>p.id===u.dono);if(!p)return;
      const y=altura(s,u.x), ativo=s.fase==='jogo'&&s.ativo===i;
      minhoca(g,u.x,y,p.cor,u.direcao||1,ativo,t);
      if(s.fase!=='preview'){
        g.fillStyle='#30213c';g.fillRect(u.x-20,y-45,40,6);
        g.fillStyle=p.cor;g.fillRect(u.x-19,y-44,38*u.hp/100,4);
        g.font='bold 13px system-ui';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#372442';g.strokeText(p.nome,u.x,y-50);
        g.fillStyle='#fff8e5';g.fillText(p.nome,u.x,y-50);
      }
    });
    if(anim){
      const frac=clamp((t-anim.inicio)/1900,0,1), pontos=anim.evento.pontos;
      const n=frac*(pontos.length-1),i=Math.floor(n),a=pontos[i],b=pontos[Math.min(i+1,pontos.length-1)];
      const x=a[0]+(b[0]-a[0])*(n-i),y=a[1]+(b[1]-a[1])*(n-i);
      if(frac<.94||!anim.evento.impacto){
        elipse(g,x,y,13,13,'#ffdb7866');elipse(g,x,y,7,7,'#fff1a0');elipse(g,x-2,y-2,3,3,'#fffef3');
      } else {
        const q=(frac-.94)/.06,r=12+q*45;
        elipse(g,x,y,r,r,'#ffcc70bb');elipse(g,x,y,r*.55,r*.55,'#fff6c4dd');
      }
      if(frac>=1){anim=null;visual=estado;}
    }
    requestAnimationFrame(desenhar);
  }
  function minhaVez() {
    return !!(estado&&sessao&&estado.fase==='jogo'&&estado.unidades[estado.ativo]?.dono===sessao.id);
  }
  function liberado() {return minhaVez()&&!anim&&Date.now()+offset>=estado.pronto&&Date.now()+offset<estado.prazo&&ws?.readyState===1;}
  function enviar(m) {
    if(ws?.readyState===1){ws.send(JSON.stringify(m));return true;}return false;
  }
  function pessoa(p,extra='',atual=false) {
    const el=document.createElement('div');el.className='pessoa'+(atual?' atual':'');
    const bol=document.createElement('i');bol.className='bolinha';bol.style.setProperty('--cor',p.cor);
    const b=document.createElement('b');b.textContent=p.nome+(p.id===sessao?.id?' (você)':'');
    const s=document.createElement('small');s.textContent=extra;el.append(bol,b,s);return el;
  }
  function atualizarUI() {
    if(!estado||!sessao)return;
    const lobby=estado.fase==='lobby', fim=estado.fase==='fim';
    $('inicio').hidden=true;$('sala').hidden=!lobby;$('jogo').hidden=lobby;
    $('codigoSala').textContent=sessao.codigo;
    $('estadoArena').textContent=lobby?'Sala aberta':fim?'Partida encerrada':'Partida online';
    $('jogadoresLobby').replaceChildren(...estado.jogadores.map(p=>pessoa(p,p.online?'Online':'Conectando')));
    $('iniciar').hidden=estado.host!==sessao.id;
    $('iniciar').disabled=estado.jogadores.filter(p=>p.online).length<2;
    const dono=estado.unidades?.[estado.ativo]?.dono;
    const atual=estado.jogadores.find(p=>p.id===dono);
    $('turno').textContent=fim?(estado.vencedor===sessao.id?'Você venceu!':estado.vencedor?'Vitória de '+(estado.jogadores.find(p=>p.id===estado.vencedor)?.nome||'outra equipe'):'Empate'):
      minhaVez()?'Sua vez':'Vez de '+(atual?.nome||'outro jogador');
    $('instrucao').textContent=fim?'Partida encerrada.':minhaVez()?'Mova sua minhoca e ajuste o lançamento.':'Acompanhe a jogada da outra equipe.';
    $('equipes').replaceChildren(...estado.jogadores.map(p=>{
      const hp=(estado.unidades||[]).filter(u=>u.dono===p.id).reduce((a,u)=>a+u.hp,0);
      return pessoa(p,hp+' HP',!fim&&p.id===dono);
    }));
    $('controles').hidden=fim;
    $('reiniciar').hidden=!(fim&&estado.host===sessao.id);
    $('passos').textContent=estado.passos+' passos';
    $('vento').textContent='〰 Vento '+(estado.vento>0?'→':estado.vento<0?'←':'·')+' '+Math.abs(estado.vento);
    const chave=dono+':'+estado.rodada;
    if(chave!==ultimoAtivo){ultimoAtivo=chave;direcao=estado.unidades?.[estado.ativo]?.direcao||1;pararMover();atualizarMira();}
    document.body.classList.toggle('em-jogo',!lobby&&!fim);
    atualizarTempo();
  }
  function atualizarTempo(){
    const ok=liberado();
    for(const id of ['esquerda','direita','pular','dirEsq','dirDir','angulo','potencia','lancar','passar'])$(id).disabled=!ok;
    if(!estado||estado.fase==='lobby'){$('relogio').textContent='Aguardando';return;}
    if(estado.fase==='fim'){$('relogio').textContent='Encerrada';return;}
    const agora=Date.now()+offset, seg=Math.max(0,Math.ceil((estado.prazo-agora)/1000));
    $('relogio').textContent=agora<estado.pronto?'Impacto…':seg+' s';
  }
  function atualizarMira(){
    $('anguloValor').textContent=$('angulo').value+'°';$('potenciaValor').textContent=$('potencia').value+'%';
    $('dirEsq').classList.toggle('on',direcao===-1);$('dirDir').classList.toggle('on',direcao===1);
  }
  $('angulo').oninput=atualizarMira;$('potencia').oninput=atualizarMira;
  $('dirEsq').onclick=()=>{direcao=-1;atualizarMira();};
  $('dirDir').onclick=()=>{direcao=1;atualizarMira();};
  function pararMover(){clearInterval(moverTimer);moverTimer=0;moverDir=0;}
  function passo(dir){
    if(!liberado())return;
    direcao=dir;atualizarMira();enviar({tipo:'mover',direcao:dir});
  }
  function comecarMover(dir){
    if(!liberado()||moverDir===dir)return;pararMover();moverDir=dir;passo(dir);
    moverTimer=setInterval(()=>{if(!liberado()){pararMover();return;}passo(dir);},120);
  }
  for(const [id,dir] of [['esquerda',-1],['direita',1]]){
    const b=$(id);
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);comecarMover(dir);});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,pararMover);
    b.addEventListener('click',e=>{if(e.detail===0)passo(dir);});
  }
  $('pular').onclick=()=>{if(liberado())enviar({tipo:'salto',direcao});};
  function lancar(){
    if(!liberado())return;pararMover();enviar({tipo:'disparar',direcao,angulo:+$('angulo').value,potencia:+$('potencia').value});somCurto(550);
  }
  $('lancar').onclick=lancar;$('passar').onclick=()=>{if(liberado())enviar({tipo:'passar'});};
  const teclas=new Set();
  document.addEventListener('keydown',e=>{
    if(/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)||!liberado())return;
    const k=e.key.toLowerCase();
    if(['arrowleft','a','arrowright','d','arrowup','w','arrowdown','s',' '].includes(k))e.preventDefault();else return;
    if(teclas.has(k))return;teclas.add(k);
    if(k==='arrowleft'||k==='a')comecarMover(-1);
    else if(k==='arrowright'||k==='d')comecarMover(1);
    else if(k===' ' )lancar();
    else {$('angulo').value=clamp(+$('angulo').value+(['arrowup','w'].includes(k)?5:-5),5,85);atualizarMira();}
  });
  document.addEventListener('keyup',e=>{teclas.delete(e.key.toLowerCase());if(['arrowleft','a','arrowright','d'].includes(e.key.toLowerCase()))pararMover();});
  window.addEventListener('blur',()=>{teclas.clear();pararMover();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){teclas.clear();pararMover();}});

  // Arraste na arena para ajustar o ângulo e a potência com o dedo.
  cv.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'||!liberado())return;
    e.preventDefault();cv.setPointerCapture(e.pointerId);
    gesto={id:e.pointerId,x:e.clientX,y:e.clientY,a:+$('angulo').value,p:+$('potencia').value,dir:direcao};
  });
  cv.addEventListener('pointermove',e=>{
    if(!gesto||gesto.id!==e.pointerId)return;
    const dx=e.clientX-gesto.x,dy=e.clientY-gesto.y;
    if(Math.abs(dx)>12)direcao=dx<0?-1:1;
    $('angulo').value=clamp(gesto.a-dy*.45,5,85);
    $('potencia').value=clamp(gesto.p+Math.abs(dx)*.25,15,100);
      atualizarMira();
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,()=>{gesto=null;});

  async function post(path,data){
    const r=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    let d;try{d=await r.json();}catch{throw new Error('O servidor não respondeu.');}
    if(!r.ok)throw new Error(d.erro||'Não foi possível entrar.');return d;
  }
  function conectar(s){
    clearTimeout(reconectar);if(ws){ws.onclose=null;ws.close();}sessao=s;saiu=false;
    $('inicio').hidden=true;$('sala').hidden=false;$('codigoSala').textContent=s.codigo;
    aviso('Conectando à sala…');
    ws=new WebSocket(API.replace(/^https:/,'wss:')+'/salas/'+s.codigo+'/socket');
    ws.onopen=()=>{enviar({tipo:'entrar',token:s.token});};
    ws.onmessage=e=>{
      let m;try{m=JSON.parse(e.data);}catch{return;}
      if(m.tipo==='erro'){aviso(m.texto);return;}
      if(m.tipo!=='estado')return;
      falhas=0;aviso('');offset=m.estado.agora-Date.now();
      const anterior=visual;estado=m.estado;
      if(m.evento?.tipo==='disparo'&&anterior.fase==='jogo'){
        anim={base:anterior,evento:m.evento,inicio:performance.now()};somCurto(180,.2);
      } else if(!anim) visual=estado;
      atualizarUI();
    };
    ws.onclose=e=>{
      pararMover();if(saiu)return;
      if(e.code===1008||e.reason==='Sala expirada'){voltarInicio();aviso('A sala expirou. Crie ou entre em outra.');return;}
      if(++falhas>6){voltarInicio();aviso('Não foi possível reconectar. Entre novamente pelo convite.');return;}
      aviso('Conexão interrompida. Reconectando…');
      reconectar=setTimeout(()=>conectar(s),2500);
    };
    ws.onerror=()=>{try{ws.close();}catch{}};
  }
  function voltarInicio(){
    saiu=true;clearTimeout(reconectar);pararMover();if(ws){ws.onclose=null;ws.close();}ws=null;
    sessao=null;estado=null;visual=preview;anim=null;ultimoAtivo='';
    apagar('balitu-minhocas-sessao');$('inicio').hidden=false;$('sala').hidden=true;$('jogo').hidden=true;
    $('estadoArena').textContent='Arena de treino';$('vento').textContent='〰 Vento suave';$('relogio').textContent='Preparado';
    document.body.classList.remove('em-jogo');aviso('');
  }
  async function entrar(modo){
    if(busy)return;busy=true;aviso('');
    const botoes=[$('criar'),$('entrar'),$('treino')];botoes.forEach(b=>b.disabled=true);
    try{
      const codigo=$('codigo').value.trim().toUpperCase().replace(/[^A-F0-9]/g,'');
      if(modo==='entrar'&&codigo.length!==12)throw new Error('Informe o código de 12 caracteres.');
      const s=await post(modo==='entrar'?'/salas/'+codigo+'/entrar':'/salas',
        {nome:nome(),limite:+$('limite').value,treino:modo==='treino'});
      guardar('balitu-minhocas-sessao',s);guardar('balitu-minhocas-nome',nome());conectar(s);
    }catch(e){aviso(e.message||'Não foi possível conectar.');}
    finally{busy=false;botoes.forEach(b=>b.disabled=false);}
  }
  $('criar').onclick=()=>entrar('criar');$('entrar').onclick=()=>entrar('entrar');$('treino').onclick=()=>entrar('treino');
  $('iniciar').onclick=()=>enviar({tipo:'iniciar'});$('reiniciar').onclick=()=>enviar({tipo:'reiniciar'});
  document.querySelectorAll('.sair').forEach(b=>b.onclick=()=>voltarInicio());
  $('convidar').onclick=async()=>{
    if(!sessao)return;
    const url=new URL(location.href);url.search='';url.searchParams.set('sala',sessao.codigo);
    try{
      if(navigator.share){await navigator.share({title:'Balitu Minhocas',text:'Entre na minha partida',url:url.href});return;}
      await navigator.clipboard.writeText(url.href);aviso('Convite copiado.');
    }catch(e){if(e.name!=='AbortError')window.prompt('Copie o convite',url.href);}
  };
  const convite=new URL(location.href).searchParams.get('sala');
  if(convite&&/^[a-f0-9]{12}$/i.test(convite))$('codigo').value=convite.toUpperCase();
  $('nome').value=ler('balitu-minhocas-nome')||'';
  const salva=ler('balitu-minhocas-sessao');
  if(salva?.codigo&&salva?.token&&(!convite||convite.toUpperCase()===salva.codigo))conectar(salva);
  atualizarMira();setInterval(atualizarTempo,250);requestAnimationFrame(desenhar);
})();
