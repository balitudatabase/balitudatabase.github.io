/* Balitu Online v11: camada RPG Maker 2D sobre o mundo multiplayer v10.
   Usa somente pixels do pacote Ninja Adventure; o protocolo do SERV nao muda. */
(()=>{'use strict';
 const $=s=>document.querySelector(s),palco=$('#palco'),tela=$('#tela');
 const css=`
 #destinoRpg{position:absolute;z-index:4;width:28px;height:28px;margin:-14px 0 0 -14px;pointer-events:none;
  border:3px solid #fff5a8;border-radius:50%;box-shadow:0 0 0 3px #56351f,0 0 12px #ffe05a;animation:destino .68s ease-in-out infinite alternate}
 #destinoRpg:after{content:'';position:absolute;inset:6px;border:2px solid #ffdc4d;border-radius:50%}@keyframes destino{to{transform:translateY(-8px) scale(.72);opacity:.45}}
 #fadeRpg{display:none;position:absolute;z-index:20;inset:0;background:#050914;opacity:0;pointer-events:none;transition:opacity .2s}#fadeRpg.on{display:block;opacity:1}
 #interiorRpg{display:none;position:absolute;z-index:19;inset:0;background:#060c18}#interiorRpg.on{display:block}#interiorRpg canvas{width:100%;height:100%;image-rendering:pixelated}
 #interiorRpg .placaInterior{position:absolute;top:18px;left:50%;transform:translateX(-50%);padding:7px 18px;color:#fff3bd;text-shadow:0 2px #382114;font-weight:900;letter-spacing:.08em;background:#1b2b50 url('/balitu-online-arte/UI/Theme/Theme%20Wood/nine_path_panel.png') center/16px 16px;border:2px solid #f3d389;border-radius:7px}
 #sairInterior{position:absolute;right:12px;bottom:12px;z-index:1}
 #dialogo .rostoRpg{float:left;width:92px;height:92px;margin:0 12px 3px 0;object-fit:cover;object-position:left top;image-rendering:pixelated;border:2px solid #f3d389;background:#101b42}
 #dialogo .textoRpg{min-height:66px;white-space:pre-wrap;line-height:1.42}#dialogo .avancarRpg{float:right;margin-top:5px}
 #menuRpg{display:none;position:absolute;z-index:21;inset:8px;max-width:650px;margin:auto;padding:10px;overflow:auto}#menuRpg.on{display:block}
 #menuRpg h2{margin:0 0 8px}#menuRpg .abasRpg{display:flex;gap:5px;flex-wrap:wrap;border-bottom:1px solid #f6da91;padding-bottom:8px}#menuRpg .abasRpg button{min-width:86px}#menuRpg .corpoRpg{padding:12px 4px}.linhaRpg{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 2px;border-bottom:1px solid #ffffff33}.linhaRpg small{display:block;opacity:.8}@media(max-width:760px){#dialogo .rostoRpg{width:66px;height:66px}.abasRpg button{min-width:70px!important;padding:5px!important}.linhaRpg{font-size:12px}}
 `;
 document.head.insertAdjacentHTML('beforeend','<style>'+css+'</style>');
 palco.insertAdjacentHTML('beforeend','<i id="destinoRpg" hidden></i><div id="fadeRpg"></div><section id="interiorRpg" aria-label="Interior do prédio"><canvas width="640" height="400"></canvas><b class="placaInterior"></b><button id="sairInterior">Sair pela porta</button></section><section id="menuRpg" class="janela" aria-label="Menu do jogo"></section>');
 const marker=$('#destinoRpg'),fade=$('#fadeRpg'),inside=$('#interiorRpg'),ic=inside.querySelector('canvas'),ig=ic.getContext('2d'); let destino=null,interior='';
 const nomes={C:'CINEMA',A:'FLIPERAMA',B:'BIBLIOTECA',E:'ESCOLA',r:'CASA',M:'MUSEU',R:'RÁDIO'},mobiliario={C:'CINEMA',A:'FLIPERAMA',B:'BIBLIOTECA',E:'ESCOLA',r:'CASA'};
 function imagem(src){let i=new Image;i.src='/balitu-online-arte/'+src;return i} const piso=imagem('Backgrounds/Tilesets/TilesetFloor.png'),el=imagem('Backgrounds/Tilesets/TilesetElement.png'),house=imagem('Backgrounds/Tilesets/TilesetHouse.png');
 function tile(im,sx,sy,dx,dy,w=32,h=32){if(im.complete)ig.drawImage(im,sx,sy,16,16,dx,dy,w,h)}
 function desenharInterior(nome){let w=ic.width,h=ic.height;ig.imageSmoothingEnabled=false;ig.clearRect(0,0,w,h);for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32)tile(piso,48,0,x,y);for(let x=0;x<w;x+=32){tile(house,0,32,x,0);tile(house,0,32,x,h-32)}for(let y=32;y<h-32;y+=32){tile(house,0,32,0,y);tile(house,0,32,w-32,y)}
  // móveis do TilesetElement: estantes/mesas, balcão e porta, montados em sprites do pacote.
  for(let x=96;x<w-96;x+=64)tile(el,nome==='B'?96:48,nome==='B'?112:144,x,58,64,64);for(let x=92;x<w-92;x+=96)tile(el,nome==='A'?128:16,nome==='A'?48:0,x,h-126,64,64);tile(house,32,32,w/2-16,h-38);tile(el,16,0,42,154,64,64);tile(el,96,112,w-106,154,64,64);
  ig.font='bold 22px system-ui';ig.textAlign='center';ig.fillStyle='#fff3bd';ig.strokeStyle='#382114';ig.lineWidth=5;ig.strokeText('INTERIOR — '+(nomes[nome]||'CASA'),w/2,120);ig.fillText('INTERIOR — '+(nomes[nome]||'CASA'),w/2,120);
 }
 function transicao(fn){fade.classList.add('on');setTimeout(()=>{fn();setTimeout(()=>fade.classList.remove('on'),100)},210)}
 function entrar(c){if(!nomes[c])return;transicao(()=>{interior=c;desenharInterior(c);inside.querySelector('.placaInterior').textContent=nomes[c];inside.classList.add('on');marker.hidden=true})}
 function sair(){if(!interior)return;transicao(()=>{inside.classList.remove('on');interior=''})} $('#sairInterior').onclick=sair;
 function menu(aba='Itens'){let m=$('#menuRpg');m.innerHTML='<h2>Menu</h2><div class="abasRpg"></div><div class="corpoRpg"></div>';let abas=['Itens','Personagem','Missões','Mapa','Opções'],box=m.querySelector('.abasRpg'),corpo=m.querySelector('.corpoRpg');for(let a of abas){let b=document.createElement('button');b.textContent=a;b.className=a===aba?'on':'';b.onclick=()=>menu(a);box.append(b)}let fechar=document.createElement('button');fechar.textContent='×';fechar.onclick=()=>m.classList.remove('on');box.append(fechar);let linhas={Itens:[['Mochila','Itens coletados e materiais de obra'],['Moedas',String(window.__balituOnline?.eu?.ouro??0)+' moedas']],Personagem:[['Aventureiro',window.__balituOnline?.eu?.nome||'Carregando…'],['Nível','Explorador']],'Missões':[['Missões','Fale com os personagens marcados com !'],['Progresso','As missões do mundo continuam ativas']],Mapa:[['Vila Balitu','Praça, rio, ponte, bosque e prédios'],['Legenda','Portas levam a interiores']],'Opções':[['Gráficos','Pixel art nítida a 60 FPS'],['Controles','WASD/setas; Shift ou dois toques para correr']]};for(let [a,b] of linhas[aba]){let d=document.createElement('div');d.className='linhaRpg';d.innerHTML='<b>'+a+'<small>'+b+'</small></b>';corpo.append(d)}m.classList.add('on')}
 $('#btnMenu').onclick=()=>{let m=$('#menuRpg');m.classList.contains('on')?m.classList.remove('on'):menu()};
 function mostrarMarcador(ev){if(interior||ev.button&&ev.button!==0)return;let r=palco.getBoundingClientRect();marker.style.left=(ev.clientX-r.left)+'px';marker.style.top=(ev.clientY-r.top)+'px';marker.hidden=false}
 tela.addEventListener('pointerdown',mostrarMarcador,true);
 let ultimoToque=0;tela.addEventListener('pointerdown',e=>{let agora=performance.now();if(agora-ultimoToque<300){for(let eu of window.__balituOnline?.ents?.values?.()||[])if(eu.local)eu.correndo=performance.now()+900}ultimoToque=agora},true);
 document.addEventListener('keydown',e=>{if(e.code==='Escape'){if(interior){e.preventDefault();e.stopImmediatePropagation();sair()}else if(!$('#menuRpg').classList.contains('on')){e.preventDefault();e.stopImmediatePropagation();menu()}}if(e.code==='ShiftLeft'||e.code==='ShiftRight'){for(let e of window.__balituOnline?.ents?.values?.()||[])if(e.local)e.correndo=performance.now()+900}},true);
 // O diálogo vindo do porteiro mantém escolhas; aqui recebe rosto e revelação por letras no mesmo painel.
 let ultimoTexto='',timer=0;const observar=new MutationObserver(()=>{let d=$('#dialogo');if(getComputedStyle(d).display==='none')return;let p=d.querySelector('p');if(!p||p.dataset.rpg==='1')return;let completo=p.textContent;if(!completo||completo===ultimoTexto)return;ultimoTexto=completo;p.dataset.rpg='1';let rosto=document.createElement('img');rosto.className='rostoRpg';rosto.src='/balitu-online-arte/Actor/Character/Boy/Faceset.png';rosto.alt='Rosto do personagem';let texto=document.createElement('p');texto.className='textoRpg';texto.dataset.rpg='1';texto.textContent='';p.replaceWith(texto);d.querySelector('h3').after(rosto);let n=0;clearInterval(timer);timer=setInterval(()=>{texto.textContent=completo.slice(0,++n);if(n>=completo.length)clearInterval(timer)},18);let avancar=document.createElement('button');avancar.className='avancarRpg';avancar.textContent='Avançar ▷';avancar.onclick=()=>{if(n<completo.length){n=completo.length;texto.textContent=completo}else d.style.display='none'};d.querySelector('.ops').before(avancar)});observar.observe($('#dialogo'),{childList:true,subtree:true,attributes:true,attributeFilter:['style']});
 // Gancho chamado pelo cliente v10 depois de calcular o tile clicado. Mantém o mapa do servidor imutável.
 window.__balituV11={clicar({x,y}){let a=window.__balituOnline,c=a?.tile?.(x,y);destino={x,y};if(nomes[c]){setTimeout(()=>entrar(c),230);return true}return false},entrar,sair,get interior(){return interior},menu};
 setInterval(()=>{if(!destino)return;let e=[...window.__balituOnline?.ents?.values?.()||[]].find(q=>q.local);if(e&&Math.hypot((e.dx??e.x)-destino.x,(e.dy??e.y)-destino.y)<.45){marker.hidden=true;destino=null}},120);
})();


