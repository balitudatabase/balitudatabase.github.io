// Perfis dos comandos do emulador. Os IDs seguem o RetroPad usado pelo EmulatorJS.
window.BalituControles=(()=>{
  const b=(id,nome,grupo='acoes',extra=false)=>({id,nome,grupo,extra});
  const d=[b(4,'↑','direcao'),b(5,'↓','direcao'),b(6,'←','direcao'),b(7,'→','direcao')];
  const centro=(a='Start',s='Select')=>[...(s?[b(2,s,'centro')]:[]),...(a?[b(3,a,'centro')]:[])];
  const ombros=(l='L',r='R')=>[b(10,l,'ombros'),b(11,r,'ombros')];
  const ab=[b(8,'A'),b(0,'B')];
  const stick=(id,nome,extra=false)=>[b(id+3,nome+' ↑','analogo',extra),b(id+2,nome+' ↓','analogo',extra),b(id+1,nome+' ←','analogo',extra),b(id,nome+' →','analogo',extra)];
  const cpad=[b(23,'C ↑'),b(22,'C ↓'),b(21,'C ←'),b(20,'C →')];
  const sega=[b(1,'A'),b(0,'B'),b(8,'C'),b(10,'X'),b(9,'Y'),b(11,'Z'),...centro('Start','Mode')];
  const arcade=[...Array.from({length:6},(_,i)=>b([0,8,1,9,11,10][i],'Botão '+(i+1))),...centro('Start','Moeda'),b(13,'Botão 7','acoes',true),b(12,'Botão 8','acoes',true)];
  const lutaArcade={itens:[b(1,'Soco fraco'),b(9,'Soco médio'),b(10,'Soco forte'),b(0,'Chute fraco'),b(8,'Chute médio'),b(11,'Chute forte'),...centro('Start','Moeda')],tv:[1,9,10,0,3,2,8,11]};
  let nomeJogo='';
  function definirJogo(jogo){nomeJogo=String(jogo?.name||'')}
  function luta(core){return chave(core)==='arcade'&&/street fighter|marvel (?:vs\.?|super heroes)|x.?men vs\.?/i.test(nomeJogo)}
  function perfil(core){return luta(core)?lutaArcade:perfis[chave(core)]}
  function curto(core,id){return luta(core)?({1:'S1',9:'S2',10:'S3',0:'C1',8:'C2',11:'C3'}[id]||nome(core,id)):nome(core,id)}
  const psx=[b(0,'×'),b(1,'□'),b(8,'○'),b(9,'△'),...ombros('L1','R1'),b(12,'L2','ombros'),b(13,'R2','ombros'),b(14,'L3','ombros'),b(15,'R3','ombros'),...centro(),...stick(16,'Analógico E',true),...stick(20,'Analógico D',true)];
  const perfis={
    nes:{itens:[...ab,...centro(),b(10,'Trocar disco','centro',true),b(11,'Inserir/ejetar disco','centro',true)],tv:[8,0,null,null,3,2]},
    gb:{itens:[...ab,...centro()],tv:[8,0,null,null,3,2]},
    gba:{itens:[...ab,...ombros(),...centro()],tv:[8,0,10,11,3,2]},
    snes:{itens:[...ab,b(9,'X'),b(1,'Y'),...ombros(),...centro()],tv:[8,0,9,1,3,2]},
    segams:{itens:[b(0,'1 / Start'),b(8,'2')],tv:[0,8]},
    segagg:{itens:[b(0,'1'),b(8,'2'),...centro('Start',null)],tv:[8,0,null,null,3]},
    segamd:{itens:sega,tv:[1,0,8,10,3,2]},
    segacd:{itens:sega,tv:[1,0,8,10,3,2]},
    sega32x:{itens:sega,tv:[1,0,8,10,3,2]},
    segasaturn:{itens:[b(1,'A'),b(0,'B'),b(8,'C'),b(9,'X'),b(10,'Y'),b(11,'Z'),b(12,'L','ombros'),b(13,'R','ombros'),...centro('Start',null)],tv:[1,0,8,9,3]},
    atari2600:{itens:[b(0,'Disparo'),...centro('Reset','Select'),b(10,'Dificuldade E A','centro',true),b(12,'Dificuldade E B','centro',true),b(11,'Dificuldade D A','centro',true),b(13,'Dificuldade D B','centro',true),b(14,'Cor','centro',true),b(15,'Preto e branco','centro',true)],tv:[0,3,2]},
    atari7800:{itens:[b(0,'Botão 1'),b(8,'Botão 2'),b(9,'Reset','centro'),...centro('Pausa','Select'),b(10,'Dificuldade E','centro',true),b(11,'Dificuldade D','centro',true)],tv:[0,8,9,null,3,2]},
    psx:{itens:psx,tv:[0,8,1,9,3,2]},
    n64:{itens:[b(0,'A'),b(1,'B'),b(12,'Z','ombros'),...ombros(),...centro('Start',null),...cpad,...stick(16,'Analógico')],tv:[0,1,12,10,3],mov:[19,18,17,16]},
    nds:{itens:[...ab,b(9,'X'),b(1,'Y'),...ombros(),...centro(),b(14,'Microfone','centro',true)],tv:[8,0,9,1,3,2]},
    psp:{itens:[...psx.filter(x=>[0,1,8,9,10,11,2,3,16,17,18,19].includes(x.id))],tv:[0,8,1,9,3,2]},
    lynx:{itens:[...ab,b(10,'Option 1','ombros'),b(11,'Option 2','ombros'),...centro('Start',null)],tv:[8,0,10,11,3]},
    pce:{itens:[b(8,'I'),b(0,'II'),...centro('Run','Select')],tv:[8,0,null,null,3,2]},
    ngp:{itens:[b(0,'A'),b(8,'B'),...centro('Option',null)],tv:[0,8,null,null,3]},
    ws:{itens:[...ab,...centro('Start',null),b(13,'Y ↑','analogo'),b(12,'Y ↓','analogo'),b(10,'Y ←','analogo'),b(11,'Y →','analogo')],tv:[8,0,3]},
    jaguar:{itens:[...ab,b(1,'C'),b(2,'Pausa','centro'),b(3,'Option','centro')],tv:[8,0,1,null,3,2]},
    vb:{itens:[...ab,...ombros(),...centro(),b(19,'Direcional D ↑'),b(18,'Direcional D ↓'),b(17,'Direcional D ←'),b(16,'Direcional D →')],tv:[8,0,10,11,3,2]},
    '3do':{itens:[b(1,'A'),b(0,'B'),b(8,'C'),...ombros(),...centro('P','X')],tv:[1,0,8,10,3,2]},
    pcfx:{itens:[b(8,'I'),b(0,'II'),b(9,'III'),b(1,'IV'),b(10,'V'),b(11,'VI'),...centro('Run','Select'),b(12,'Mode 1'),b(13,'Mode 2')],tv:[8,0,9,1,3,2]},
    coleco:{itens:[b(8,'Botão esquerdo'),b(0,'Botão direito'),...[9,1,11,10,13,12,15,14,2,3].map((id,i)=>b(id,['1','2','3','4','5','6','7','8','*','#'][i],'centro'))],tv:[8,0,9,1]},
    arcade:{itens:arcade,tv:[0,8,1,9,3,2]},
    retro:{itens:[...ab,b(9,'X'),b(1,'Y'),...ombros(),b(12,'L2','ombros'),b(13,'R2','ombros'),b(14,'L3','ombros'),b(15,'R3','ombros'),...centro(),...stick(16,'Analógico E',true),...stick(20,'Analógico D',true)],tv:[8,0,9,1,3,2]}
  };
  function chave(core){
    const c=String(core||'').toLowerCase();
    if(/^(fb[a-z0-9_]*|arcade|mame)/.test(c))return 'arcade';
    if(c==='gbc')return 'gb';
    return Object.prototype.hasOwnProperty.call(perfis,c)?c:'retro';
  }
  function itens(core,extras=false){
    return [...d,...perfil(core).itens].filter(x=>extras||!x.extra);
  }
  function listar(core,extras=false){return itens(core,extras).map(x=>[x.id,x.nome])}
  function nome(core,id){return itens(core,true).find(x=>x.id===Number(id))?.nome||String(id)}
  function tv(core){const p=perfil(core);return {direcoes:p.mov||[4,5,6,7],acoes:p.tv}}
  const teclas={0:'x',1:'s',2:'v',3:'enter',4:'up arrow',5:'down arrow',6:'left arrow',7:'right arrow',8:'z',9:'a',10:'q',11:'e',12:'tab',13:'r',14:'',15:'',16:'h',17:'f',18:'g',19:'t',20:'l',21:'j',22:'k',23:'i',24:'1',25:'2',26:'3',27:'',28:'',29:''};
  const pad={0:'BUTTON_2',1:'BUTTON_4',2:'SELECT',3:'START',4:'DPAD_UP',5:'DPAD_DOWN',6:'DPAD_LEFT',7:'DPAD_RIGHT',8:'BUTTON_1',9:'BUTTON_3',10:'LEFT_TOP_SHOULDER',11:'RIGHT_TOP_SHOULDER',12:'LEFT_BOTTOM_SHOULDER',13:'RIGHT_BOTTOM_SHOULDER',14:'LEFT_STICK',15:'RIGHT_STICK',16:'LEFT_STICK_X:+1',17:'LEFT_STICK_X:-1',18:'LEFT_STICK_Y:+1',19:'LEFT_STICK_Y:-1',20:'RIGHT_STICK_X:+1',21:'RIGHT_STICK_X:-1',22:'RIGHT_STICK_Y:+1',23:'RIGHT_STICK_Y:-1'};
  function controlesPadrao(core){
    const c=chave(core),p={...pad};
    if(c==='snes'||c==='nds'){Object.assign(p,{0:'BUTTON_1',8:'BUTTON_2',1:'BUTTON_3',9:'BUTTON_4'})}
    if(c==='psx'||c==='psp'){Object.assign(p,{0:'BUTTON_1',1:'BUTTON_3',8:'BUTTON_2',9:'BUTTON_4'})}
    if(c==='n64'){Object.assign(p,{0:'BUTTON_1',1:'BUTTON_3',12:'LEFT_BOTTOM_SHOULDER'})}
    if(c==='atari2600')Object.assign(p,{0:'BUTTON_1'});
    if(c==='atari7800')Object.assign(p,{0:'BUTTON_1',8:'BUTTON_2',9:'BUTTON_3'});
    if(c==='segams'||c==='segagg')Object.assign(p,{0:'BUTTON_1',8:'BUTTON_2'});
    if(['segamd','segacd','sega32x','segasaturn'].includes(c)){
      Object.assign(p,{0:'BUTTON_1',1:'BUTTON_3',8:'BUTTON_2',10:'BUTTON_4',9:'LEFT_TOP_SHOULDER',11:'RIGHT_TOP_SHOULDER'});
      if(c==='segasaturn')Object.assign(p,{9:'BUTTON_4',10:'LEFT_TOP_SHOULDER',11:'RIGHT_TOP_SHOULDER',12:'LEFT_BOTTOM_SHOULDER',13:'RIGHT_BOTTOM_SHOULDER'});
    }
    if(c==='jaguar')Object.assign(p,{8:'BUTTON_1',0:'BUTTON_2',1:'BUTTON_3',2:'START',3:'SELECT'});
    if(c==='ngp')Object.assign(p,{0:'BUTTON_1',8:'BUTTON_2'});
    if(c==='3do')Object.assign(p,{1:'BUTTON_1',0:'BUTTON_2',8:'BUTTON_3'});
    if(c==='arcade')Object.assign(p,{0:'BUTTON_1',8:'BUTTON_2',1:'BUTTON_3',9:'BUTTON_4',10:'LEFT_TOP_SHOULDER',11:'RIGHT_TOP_SHOULDER'});
    const ids=new Set([...itens(core,true).map(x=>x.id),24,25,26,27,28,29]);
    const primeiro=Object.fromEntries([...ids].map(id=>[id,{value:teclas[id]||'',...(p[id]?{value2:p[id]}:{})}]));
    return {0:primeiro,1:{},2:{},3:{}};
  }
  function ajustarMenu(emu,core){
    // O EmulatorJS guarda os controles por jogo. Atualize apenas jogadores
    // que ainda usam integralmente os valores originais do EmulatorJS.
    if(emu?.controls&&emu?.defaultControllers&&typeof emu.keyLookup==='function'){
      let alterado=false;
      for(let jogador=0;jogador<4;jogador++){
        const atuais=emu.controls[jogador],novos=emu.defaultControllers[jogador];
        if(!atuais||!novos)continue;
        const entradas=Object.entries(atuais).filter(([id])=>Number(id)<24);
        if(!entradas.length||!entradas.every(([id,v])=>v&&Number(id) in pad&&
          String(emu.keyLookup(v.value))===String(emu.keyLookup(teclas[id]))&&v.value2===pad[id]))continue;
        for(const id of Object.keys(atuais))if(Number(id)<24)delete atuais[id];
        for(const [id,v] of Object.entries(novos))if(Number(id)<24){
          atuais[id]={...v};if(typeof v.value==='string')atuais[id].value=Number(emu.keyLookup(v.value));
        }
        alterado=true;
      }
      if(alterado){emu.checkGamepadInputs?.();emu.saveSettings?.()}
    }
    const menu=emu?.controlMenu;if(!menu)return;
    const nomes=new Map(listar(core,true));
    for(const linha of menu.querySelectorAll('.ejs_control_bar[data-id]')){
      const id=Number(linha.dataset.id);if(id>=24)continue;
      linha.style.display=nomes.has(id)?'':'none';
      if(nomes.has(id)){
        const n=nomes.get(id);linha.dataset.label=n;
        const rotulo=linha.querySelector('label');if(rotulo)rotulo.textContent=n+':';
      }
    }
  }
  function virtual(core){
    const c=chave(core),lista=itens(core).filter(x=>x.grupo!=='direcao'&&x.grupo!=='analogo');
    const saida=[{type:'dpad',id:'dpad',location:'left',left:'50%',top:'50%',joystickInput:false,inputValues:[4,5,6,7]}];
    const a=lista.filter(x=>x.grupo==='acoes'),o=lista.filter(x=>x.grupo==='ombros'),z=lista.filter(x=>x.grupo==='centro');
    const pos=luta(core)?[[0,10],[55,10],[110,10],[0,70],[55,70],[110,70]]:a.length<=4?[[40,80],[0,40],[80,40],[40,0]]:[[0,70],[55,70],[110,70],[0,10],[55,10],[110,10],[0,-50],[55,-50]];
    const criar=(x,extra)=>({type:'button',id:'balitu-'+x.id,text:curto(core,x.id),bold:true,input_value:x.id,...extra});
    a.forEach((x,i)=>{const [left,top]=pos[i]||[55,-50];saida.push(criar(x,{location:'right',left,top}))});
    o.forEach((x,i)=>saida.push(criar(x,{location:'top',left:12+i*58,top:-40,block:true,fontSize:14})));
    z.forEach((x,i)=>saida.push(criar(x,{location:'center',left:-5+i*65,fontSize:14,block:true})));
    if(c==='psx'){
      saida.push({type:'zone',id:'stick-e',location:'left',left:'50%',top:'100%',joystickInput:true,inputValues:[16,17,18,19]});
      saida.push({type:'zone',id:'stick-d',location:'right',left:'50%',top:'100%',joystickInput:true,inputValues:[20,21,22,23]});
    }
    return saida;
  }
  function aplicarEixos(gm,x=0,y=0,jogador=0){
    if(!gm?.simulateInput)return;
    const eixo=n=>Math.max(0,Math.min(32767,Math.round(n)||0));
    for(const [id,v] of [[16,x],[17,-x],[18,y],[19,-y]])gm.simulateInput(jogador,id,eixo(v));
  }
  return {chave,definirJogo,luta,curto,itens,listar,nome,tv,controlesPadrao,ajustarMenu,virtual,aplicarEixos,valor:(id,on)=>on?(id>=16&&id<=23?0x7fff:1):0};
})();
