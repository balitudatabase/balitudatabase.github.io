const phases={queued:'Na fila',analysis:'Analisando o livro',casting:'Escolha as vozes',remote_queued:'Na fila Premium · RTX 5080',remote_generating:'Produzindo Premium na RTX 5080',voice:'Produzindo o audiolivro',paused:'Pausado',needs_review:'Revisão de falas',failed:'Produção interrompida',published:'Publicado'};
const duration=seconds=>{const minutes=Math.floor(seconds/60);return minutes>=60?Math.floor(minutes/60)+'h '+minutes%60+'min':minutes+' min';};
const node=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};

const ACTIVE=['analysis','voice','remote_generating'],WAITING=['queued','remote_queued'];
export function cardStyle(){
 if(document.getElementById('prodCardsStyle'))return;
 const st=document.createElement('style');st.id='prodCardsStyle';
 st.textContent=`#productionItems{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
#productionItems .production-card{position:relative;display:flex;flex-direction:column;gap:6px;padding:0 0 14px;overflow:hidden;border-radius:18px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.10)}
#productionItems .production-card>*:not(.pc-cover){margin-left:14px;margin-right:14px}
.pc-cover{height:118px;display:flex;flex-direction:column;justify-content:flex-end;padding:12px 14px;background:linear-gradient(135deg,#1b2a1f,#3c2a12 60%,#120c06);color:#fff;margin-bottom:4px}
.pc-cover b{font-size:34px;line-height:1;font-weight:800;letter-spacing:-1px;text-shadow:0 2px 12px rgba(0,0,0,.6)}
.pc-cover span{font-size:12px;opacity:.85;text-transform:uppercase;letter-spacing:.08em}
.production-card.pc-ativo .pc-cover{background:linear-gradient(135deg,#071a2e,#3b0d5c 55%,#0b0614)}
.production-card h3{font-size:16px;margin:4px 0 0}
.production-card .production-delete{position:absolute;top:8px;right:8px;margin:0!important;background:rgba(0,0,0,.45);border:0;border-radius:10px;color:#fff;padding:4px 8px}
.pc-barra{position:relative;height:22px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:4px}
.pc-barra i{position:absolute;inset:0 auto 0 0;border-radius:999px;background:rgba(255,255,255,.28)}
.pc-barra em{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:12px;font-weight:700;letter-spacing:.06em;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.pc-barra.pc-fila{background:repeating-linear-gradient(45deg,rgba(255,255,255,.06) 0 10px,rgba(255,255,255,.11) 10px 20px)}
.pc-barra.pc-fila em{text-transform:uppercase;color:rgba(255,255,255,.8)}
.pc-barra.pc-neon{overflow:visible;background:rgba(0,170,255,.08);box-shadow:0 0 0 1px rgba(0,170,255,.45) inset,0 0 14px rgba(0,255,106,.25)}
.pc-barra.pc-neon i{min-width:22px;background:linear-gradient(90deg,#00ff6a,#00aaff,#ff2a3d,#00ff6a);background-size:300% 100%;box-shadow:0 0 10px #00ff6a,0 0 22px rgba(0,170,255,.85),0 0 36px rgba(255,42,61,.55);animation:pcNeon 2.4s linear infinite,pcPulse 1.6s ease-in-out infinite}
@keyframes pcNeon{from{background-position:0 0}to{background-position:300% 0}}
@keyframes pcPulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}
@media (prefers-reduced-motion:reduce){.pc-barra.pc-neon i{animation:none}}
.pc-barra.pc-erro{background:rgba(255,60,80,.18);box-shadow:0 0 0 1px rgba(255,90,110,.7) inset}.pc-barra.pc-erro i{background:rgba(255,90,110,.55)}
.pc-barra[data-dica]{cursor:pointer}.pc-barra em{display:block;text-align:center;line-height:22px;padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.02em}
.pc-dica{margin-top:6px;padding:9px 11px;border-radius:12px;background:#0b0f22f2;border:1px solid rgba(255,255,255,.16);font:500 12px/1.45 system-ui,sans-serif;color:#dfe6ff;text-align:left;white-space:normal}.pc-dica div+div{margin-top:3px}.pc-dica div:first-child{font-weight:800;color:#fff}`;
 document.head.append(st);
}
// 2026-12-13 (Alaor): TUDO o que está acontecendo fica escrito dentro da barrinha; o detalhe completo abre num balão
// ao tocar na barra (no PC também aparece ao passar o mouse).
const dicasAbertas=new Set();
const hora=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})};
export function dicaToque(alvo,linhas,chave){
 linhas=linhas.filter(Boolean).map(String);if(!linhas.length)return alvo;
 alvo.title=linhas.join('\n');alvo.dataset.dica='1';alvo.tabIndex=0;alvo.setAttribute('aria-expanded','false');
 const abrir=()=>{const d=node('div',undefined,'pc-dica');for(const l of linhas)d.append(node('div',l));alvo.after(d);alvo.setAttribute('aria-expanded','true');};
 const trocar=e=>{e.stopPropagation();e.preventDefault();const d=alvo.nextElementSibling;if(d&&d.classList.contains('pc-dica')){d.remove();dicasAbertas.delete(chave);alvo.setAttribute('aria-expanded','false');}else{abrir();if(chave)dicasAbertas.add(chave);}};
 alvo.addEventListener('click',trocar);alvo.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')trocar(e)});
 // A biblioteca se redesenha sozinha: o balão aberto continua aberto.
 if(chave&&dicasAbertas.has(chave))queueMicrotask(()=>{if(alvo.isConnected&&!alvo.nextElementSibling?.classList.contains('pc-dica'))abrir();else if(!alvo.isConnected)setTimeout(()=>{if(alvo.isConnected)abrir()},0)});
 return alvo;
}
export function barraProducao(job){
 cardStyle();
 const b=node('div',undefined,'pc-barra'),fill=node('i'),label=node('em');b.append(fill,label);
 let max=0,val=0;
 if((job.phase==='analysis'||!job.total)&&job.analysisTotal){max=job.analysisTotal;val=job.analysisDone||0;}
 else if(job.total){max=job.total;val=job.done||0;}
 const exato=max?Math.min(100,val/max*100):0,pct=exato>0&&exato<10?Math.round(exato*10)/10:Math.round(exato),pt=String(pct).replace('.',',')+'%';
 b.setAttribute('role','progressbar');b.setAttribute('aria-valuemin','0');b.setAttribute('aria-valuemax','100');b.setAttribute('aria-valuenow',String(pct));
 const n=x=>Number(x||0).toLocaleString('pt-BR');
 const linhas=[(phases[job.phase]||job.phase||'Produção')+(max?' · '+pt:''),job.message,detalheProducao(job),
  job.readyParts&&job.partCount?n(job.readyParts)+' de '+n(job.partCount)+' partes já dá para ouvir na biblioteca':'',
  job.reviewCount?n(job.reviewCount)+' falas difíceis: entram com a melhor gravação, sem parar o livro':'',
  job.etaSeconds>0&&ACTIVE.includes(job.phase)?'Previsão para terminar: cerca de '+duration(job.etaSeconds):'',
  job.remoteNotice,job.pauseRequested?'Pausa pedida: termina a fala atual e para.':'',
  job.updatedAt?'Atualizado às '+hora(job.updatedAt*(job.updatedAt<1e12?1000:1)):''];
 fill.style.width=pct+'%';
 if(WAITING.includes(job.phase)){b.classList.add('pc-fila');label.textContent=(job.phase==='remote_queued'?'Fila RTX 5080':'Na fila')+(pct?' · '+pt+' feito':'')+' ⓘ';}
 else if(job.phase==='failed'){b.classList.add('pc-erro');fill.style.width=Math.max(pct,100)+'%';label.textContent='Erro · toque para ver ⓘ';}
 else if(job.phase==='paused'){label.textContent='Pausado · '+pt+' ⓘ';}
 else if(job.phase==='casting'){b.classList.add('pc-fila');label.textContent='Esperando escolher as vozes ⓘ';}
 else if(job.phase==='needs_review'&&job.reviewCount){const f=Math.min(99.9,pct);fill.style.width=f+'%';label.textContent='Terminando · '+String(Math.floor(f*10)/10).replace('.',',')+'% ⓘ';}
 else if(job.phase==='published'){fill.style.width='100%';label.textContent=(job.polishing?'Refinando o áudio':'Pronto')+' · 100% ⓘ';}
 else{if(ACTIVE.includes(job.phase)){b.classList.add('pc-neon');fill.style.width=Math.max(pct,3)+'%';}label.textContent=(job.phase==='analysis'?'Analisando':'Produzindo')+' · '+pt+(job.remote5080?' · 5080':'')+' ⓘ';}
 b.setAttribute('aria-label',linhas.filter(Boolean).join('. '));
 return dicaToque(b,linhas,'job:'+job.id);
}

export const fasesProducao=phases;
// 2026-12-13: o que está acontecendo, com números (antes só dava para ver no PC Control).
export function detalheProducao(job){const n=x=>Number(x||0).toLocaleString('pt-BR');if((job.phase==='analysis'||!job.total)&&job.analysisTotal)return 'lendo o livro: trecho '+n(job.analysisDone)+' de '+n(job.analysisTotal);if(job.total)return n(job.done)+' de '+n(job.total)+' falas prontas'+(job.remote5080?' · RTX 5080':' · RTX 3070');return '';}

// Excluir e MP3 (baixar ou enviar) ficam só na página Status do site, que só o administrador abre (pedido de 2026-12-05).

const IDADES={child:'criança',teenager:'adolescente','young adult':'jovem','middle-aged':'meia-idade',elderly:'idade avançada'};
const GENEROS={male:'Voz masculina',female:'Voz feminina'};
function castingStyle(){
 if(document.getElementById('castingStyle'))return;
 const st=document.createElement('style');st.id='castingStyle';
 // Cores derivadas do texto da página: acompanham qualquer tema do Reader.
 st.textContent=`#castingPanel{color:var(--bn-text,inherit)}
#castingPanel h1{text-align:center;margin-bottom:12px}
#castingPanel .cv-intro{text-align:center;line-height:1.6;margin:0 auto 26px;max-width:52ch}
.cv-pessoa{border:1px solid color-mix(in srgb,currentColor 20%,transparent);background:color-mix(in srgb,currentColor 5%,transparent);border-radius:16px;padding:20px;margin:0 0 18px;text-align:left}
.cv-pessoa h2{margin:0;font-size:20px;font-weight:700;line-height:1.25;overflow-wrap:anywhere}
.cv-uso{margin:4px 0 12px;font-size:13px;opacity:.75}
.cv-texto{margin:0 0 10px;font-size:15px;line-height:1.6;max-width:65ch}
.cv-fala{margin:0 0 4px;font-size:14px;line-height:1.55;font-style:italic;opacity:.85;max-width:65ch}
.cv-opcoes{border:0;padding:0;margin:16px 0 0;min-width:0}
.cv-opcoes legend{font-size:13px;font-weight:650;padding:0;margin-bottom:8px}
.cv-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:8px}
.cv-voz{display:flex;align-items:center;gap:4px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:12px;padding:2px 4px 2px 12px}
.cv-voz:has(input:checked){border-color:#35b46b;background:color-mix(in srgb,#35b46b 18%,transparent)}
.cv-voz label{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:48px;cursor:pointer}
.cv-voz input{flex:none;width:17px;height:17px;margin:0;accent-color:#35b46b}
.cv-voz b,.cv-voz small{display:block;line-height:1.3}
.cv-voz b{font-size:14px;font-weight:650}
.cv-voz small{font-size:12px;opacity:.75}
#castingPanel .cv-ouvir{all:unset;box-sizing:border-box;flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:10px;cursor:pointer;font-size:15px;color:inherit}
#castingPanel .cv-ouvir:hover{background:color-mix(in srgb,currentColor 12%,transparent)}
#castingPanel .cv-ouvir:focus-visible{outline:2px solid #35b46b;outline-offset:1px}
#castingPanel .cv-mais>summary{color:inherit;font-size:13px;text-align:left;padding:13px 0;text-decoration:underline;text-underline-offset:3px;opacity:.85}
.cv-aviso{margin:10px 0 0;font-size:13px;font-weight:600}
.cv-falas{border:1px solid color-mix(in srgb,currentColor 20%,transparent);background:color-mix(in srgb,currentColor 5%,transparent);border-radius:16px;padding:6px 20px;margin:0 0 18px;text-align:left}
#castingPanel .cv-falas>summary{color:inherit;font-size:17px;font-weight:700;padding:14px 0;text-align:left}
.cv-falas ol{list-style:none;margin:0;padding:0}
.cv-falas li{display:grid;grid-template-columns:minmax(0,1fr) minmax(130px,190px);gap:14px;align-items:center;padding:10px 0;border-top:1px solid color-mix(in srgb,currentColor 12%,transparent)}
.cv-falas li span{font-size:15px;line-height:1.45;overflow-wrap:anywhere}
.cv-falas select{width:100%;min-height:44px;font-size:15px}
@media(max-width:520px){.cv-falas li{grid-template-columns:1fr;gap:8px}}
.cv-espera{text-align:center}.cv-espera .pc-barra{margin:22px 0 14px}`;
 document.head.append(st);
}
export function mountDrama({api,post,stage,setBusy,status,pause,listenTo}) {
 const $=id=>document.getElementById(id);
 let draft=null,config=null,jobs=[],timer=null,refreshing=false,lost=false,castingId=null,castingShown=null,catalog=null;
 const selected=()=>document.querySelector('input[name="creation-mode"]:checked')?.value==='drama';
 for(const radio of document.querySelectorAll('input[name="creation-mode"]'))radio.addEventListener('change',()=>{window.dispatchEvent(new Event('balito-modo'));});
 const standalone=()=>$('dramaSeries').value==='avulsa';
 function seriesName(){return standalone()?'':$('dramaSeries').value==='custom'?$('dramaSeriesName').value.trim():$('dramaSeries').selectedOptions[0]?.textContent||'';}
 function updateSeries(){const custom=$('dramaSeries').value==='custom';$('dramaCustomSeries').hidden=!custom;$('dramaSeriesName').required=custom;if($('dramaVolumeBox'))$('dramaVolumeBox').hidden=standalone();$('dramaVolume').disabled=standalone();const hint=$('dramaSeriesHint');if(hint)hint.textContent=standalone()?'Aparece sozinho na biblioteca, como um livro normal.':'Fica na biblioteca junto com os outros livros da série “'+(seriesName()||'…')+'”, numa coletânea.';if(standalone()){if($('dramaAuthor').value==='John Flanagan')$('dramaAuthor').value='';}else if(!custom){const known=jobs.filter(j=>j.series===seriesName());$('dramaVolume').value=Math.max($('dramaSeries').value==='rangers'?1:0,...known.map(j=>j.volume))+1;$('dramaAuthor').value=$('dramaSeries').value==='rangers'?'John Flanagan':'';}}
 $('dramaSeries').addEventListener('change',updateSeries);$('dramaSeriesName').addEventListener('input',updateSeries);
 function updateRuntimeHint(){
  if(!config)return;
  const rem=placaEscolhida()==='5080';
  $('dramaRuntime').textContent=!config.ready
   ?'Instalando o analisador local. Aguarde a instalação terminar.'
   :rem?'Roteiro preparado neste PC (rápido) e áudio Premium gerado automaticamente na RTX 5080 do PC do Alisson.'
   :'Análise e vozes processadas localmente na GPU deste computador (RTX 3070).';
 }
 function placaEscolhida(){return document.querySelector('input[name=dramaPlaca]:checked')?.value||'3070';}
 function placa5080(){return (config?.placas||[]).find(p=>p.id==='5080');}
 function escolherPlaca(id){const r=document.querySelector('input[name=dramaPlaca][value="'+id+'"]');if(r)r.checked=true;}
 // A RTX 5080 só aparece para escolher quando o programa dela está respondendo; senão o livro ficaria parado na fila (2026-12-12).
 function mostrarPlacas(){const r=document.querySelector('input[name=dramaPlaca][value="5080"]'),livre=placa5080()?.online===true;if(r){r.disabled=!livre;r.closest('label').hidden=!livre;if(!livre&&r.checked)escolherPlaca('3070');}
  for(const p of config?.placas||[]){for(const b of document.querySelectorAll('.bolinha[data-placa="'+p.id+'"]')){b.classList.toggle('on',p.online);b.classList.toggle('off',!p.online);b.title=p.online?'Online':'Offline';}for(const e of document.querySelectorAll('.placa-estado[data-placa="'+p.id+'"]'))e.textContent=p.online?'· online':'· offline — '+p.nota;}}
 document.querySelectorAll('input[name=dramaPlaca]').forEach(r=>r.addEventListener('change',updateRuntimeHint));
 async function loadConfig(){config=await api('/drama/config');const select=$('dramaSeries'),old=select.value;select.replaceChildren();for(const series of config.series){const option=node('option',series.name);option.value=series.id;select.append(option);}const alone=node('option','Livro individual (sem série)');alone.value='avulsa';const custom=node('option','Outra série');custom.value='custom';select.prepend(alone);select.append(custom);if([...select.options].some(o=>o.value===old))select.value=old;updateSeries();updateRuntimeHint();$('dramaSubmit').disabled=!config.ready;}
 async function open(doc){draft=doc;pause();setBusy(false);await loadConfig();
  // Texto curto: história avulsa, feita neste computador, sem esperar a fila da outra placa.
  const short=doc.characters<=(config.short||0),help=$('dramaHelp'),before=standalone();
  if(help){help.dataset.long=help.dataset.long||help.textContent;help.textContent=short?'No próximo passo você escolhe a voz do narrador e de cada personagem e confere quem fala cada frase. O áudio sai em uma faixa só e também fica na biblioteca de todos os usuários; o MP3 para baixar ou enviar fica na página Status.':help.dataset.long;}
  if(short!==before){$('dramaSeries').value=short?'avulsa':config.series[0].id;}escolherPlaca(short||placa5080()?.online!==true?'3070':'5080');mostrarPlacas();updateSeries();updateRuntimeHint();
  $('dramaTitle').value=doc.title||'';$('dramaSource').textContent=(doc.pages?doc.pages+' páginas · ':'')+doc.characters.toLocaleString('pt-BR')+' caracteres';stage('dramaSetup');status();$('dramaSetup').scrollIntoView({block:'start'});}
 $('dramaCancel').addEventListener('click',()=>{draft=null;stage('start');status();});
 $('dramaForm').addEventListener('submit',async event=>{
  event.preventDefault();if(!draft)return;
  $('dramaSubmit').disabled=true;
  try{
   const remote5080=placaEscolhida()==='5080';
   const data=await post('/drama/jobs',{sourceId:draft.sourceId,title:$('dramaTitle').value,author:$('dramaAuthor').value,seriesId:$('dramaSeries').value==='rangers'?'rangers':undefined,...(standalone()?{standalone:true}:{series:seriesName(),volume:Number($('dramaVolume').value)}),effects:$('dramaEffects').checked,privado:document.querySelector('input[name=dramaQuem]:checked')?.value==='eu',allowProvisional:$('dramaProvisional').checked,remote5080,chooseVoices:true});
   draft=null;
   if(data.choosingVoices){jobs=[data,...jobs.filter(j=>j.id!==data.id)];openCasting(data.id);void refresh();return;}
   (window.balituIrParaBiblioteca||(m=>{stage('start');status(m)}))(remote5080?'“'+data.title+'” enviado para a fila automática Premium (RTX 5080). Ele aparece aqui na biblioteca enquanto é produzido.':'“'+data.title+'” entrou na produção deste computador. Ele aparece aqui na biblioteca enquanto é produzido.');await refresh();
  }catch(error){status(error.message);}
  finally{$('dramaSubmit').disabled=!config?.ready;}
 });
 // Escolha das vozes: primeiro a espera (leitura do livro), depois um cartão por personagem.
 const sample=new Audio();let playing=null;
 function stopSample(){sample.pause();if(playing){playing.textContent='▶';playing.setAttribute('aria-label',playing.dataset.label);playing=null;}}
 sample.addEventListener('ended',stopSample);
 async function listen(button,url){
  if(playing===button){stopSample();return;}
  stopSample();pause();playing=button;button.textContent='Ⅱ';button.setAttribute('aria-label','Parar amostra');sample.src=url;
  try{await sample.play();}catch{if(playing===button){stopSample();status('Não foi possível ouvir esta amostra. Tente novamente.');}}
 }
 function closeCasting(){stopSample();castingId=castingShown=null;stage('start');status();}
 function openCasting(id){castingId=id;castingShown=null;castingStyle();cardStyle();$('library').hidden=true;$('libraryToggle').setAttribute('aria-expanded','false');stage('castingPanel');status();paintCasting();$('castingPanel').scrollIntoView({block:'start'});}
 function paintCasting(){
  if(!castingId||$('castingPanel').hidden){castingId=castingShown=null;stopSample();return;}
  const job=jobs.find(j=>j.id===castingId);
  if(!job||!job.choosingVoices){closeCasting();return;}
  if(job.phase==='casting'){if(castingShown!==job.id){castingShown=job.id;void showCasting(job);}return;}
  const box=node('div',undefined,'cv-espera'),stopped=['failed','paused'].includes(job.phase);
  box.append(node('h1',stopped?phases[job.phase]:job.standalone?'Lendo o texto':'Lendo o livro'),node('p',job.message||''));
  if(!stopped)box.append(barraProducao(job),node('p','Leva alguns minutos.'+' Se você sair desta página, a escolha das vozes fica esperando em “Produção de audiolivros”.','muted'));
  const back=node('button','Voltar','quiet under');back.type='button';back.addEventListener('click',closeCasting);box.append(back);
  $('castingPanel').replaceChildren(box);
 }
 async function showCasting(job){
  const panel=$('castingPanel');
  try{
   const [data,voices]=await Promise.all([api('/drama/jobs/'+job.id+'/casting'),catalog||api('/voices')]);catalog=voices;
   if(castingId!==job.id)return;
   const people=[data.narrator,...data.characters],form=node('form'),warnings=new Map(),lines=data.lines||[];
   const heading=node('h1','Escolha as vozes');heading.tabIndex=-1;
   form.append(heading,node('p',lines.length
    ?job.title+' · O narrador e '+(data.characters.length===1?'o único personagem':'os '+data.characters.length+' personagens')+' da história. Ouça as opções e marque a voz de cada um.'
    :data.characters.length
    ?job.title+' · O narrador e '+(data.characters.length===1?'o personagem que mais fala':'os '+data.characters.length+' personagens que mais falam')+'. Ouça as opções e marque a voz de cada um.'
    :job.title+' · Não encontrei personagens com falas neste livro. Escolha só a voz do narrador.','cv-intro'));
   const check=()=>{const picked=new Map(people.map(p=>[p.id,form.elements['voz-'+p.id].value]));
    for(const p of people){const voice=picked.get(p.id),same=voice==='atual'?null:people.find(o=>o!==p&&picked.get(o.id)===voice),warning=warnings.get(p.id);
     warning.hidden=!same;warning.textContent=same?'Mesma voz de '+same.name+'. Fica mais difícil saber quem está falando.':'';}};
   for(const person of people)form.append(personCard(person,voices.voices.filter(v=>!v.quickOnly),warnings,lines.length>0));
   if(lines.length)form.append(linesList(lines,people));
   form.addEventListener('change',check);
   const send=node('button','Usar estas vozes e começar a produção','primary');send.type='submit';
   const back=node('button','Escolher depois','quiet under');back.type='button';back.addEventListener('click',closeCasting);
   form.append(send,back);
   form.addEventListener('submit',async event=>{
    event.preventDefault();stopSample();send.disabled=true;
    try{
     await post('/drama/jobs/'+job.id+'/voices',{choices:Object.fromEntries(people.map(p=>[p.id,form.elements['voz-'+p.id].value])),lines:Object.fromEntries(lines.map(l=>[l.id,form.elements['fala-'+l.id].value]))});
     closeCasting();await refresh();(window.balituIrParaBiblioteca||status)('Vozes escolhidas. A produção de “'+job.title+'” começou e aparece aqui na biblioteca.');
    }catch(error){send.disabled=false;status(error.message);}
   });
   panel.replaceChildren(form);check();panel.scrollIntoView({block:'start'});heading.focus({preventScroll:true});
  }catch(error){castingShown=null;status(error.message);}
 }
 // História curta: o computador adivinha quem fala cada frase e às vezes erra; aqui a pessoa corrige.
 function linesList(lines,people){
  const box=node('details',undefined,'cv-falas'),list=node('ol');
  box.append(node('summary','Conferir quem fala cada frase ('+lines.length+')'),node('p','O computador descobriu sozinho quem diz cada frase e pode ter errado em algumas. Se alguma estiver trocada, escolha a pessoa certa.','cv-texto'),list);
  for(const line of lines){
   const row=node('li'),select=node('select');select.name='fala-'+line.id;select.setAttribute('aria-label','Quem diz: '+line.text.slice(0,80));
   for(const person of people)select.append(new Option(person.name,person.id,false,person.id===line.who));
   row.append(node('span','“'+line.text+'”'),select);list.append(row);
  }
  return box;
 }
 function personCard(person,voices,warnings,story=false){
  const narrator=person.id==='narrador',card=node('section',undefined,'cv-pessoa'),title=node('h2',person.name);
  card.append(title);
  const profile=[GENEROS[person.gender],IDADES[person.maturity]].filter(Boolean).join(' · ');
  card.append(node('p',narrator?'Lê cerca de '+person.share+'% '+(story?'da história':'do livro'):[person.lines?(story?'':'Cerca de ')+person.lines.toLocaleString('pt-BR')+(person.lines===1?' fala':' falas'):'Aparece bastante na história',profile].filter(Boolean).join(' · '),'cv-uso'));
  card.append(node('p',narrator?'Conta a história e faz as descrições entre as falas. É a voz que você mais vai ouvir.':person.description,'cv-texto'));
  if(person.voiceHint)card.append(node('p','Como deve soar: '+person.voiceHint[0].toLowerCase()+person.voiceHint.slice(1),'cv-texto'));
  if(person.quote)card.append(node('p','“'+person.quote+'”','cv-fala'));
  const set=node('fieldset',undefined,'cv-opcoes');set.append(node('legend','Voz '+(narrator?'do narrador':'de '+person.name)));
  const option=(id,name,detail,url)=>{
   const row=node('div',undefined,'cv-voz'),label=node('label'),radio=node('input'),text=node('span');
   radio.type='radio';radio.name='voz-'+person.id;radio.value=id;radio.required=true;radio.checked=id===person.default;
   text.append(node('b',name),node('small',detail));label.append(radio,text);row.append(label);
   if(url){const play=node('button','▶','cv-ouvir');play.type='button';play.dataset.label='Ouvir '+name;play.setAttribute('aria-label',play.dataset.label);play.addEventListener('click',()=>listen(play,url));row.append(play);}
   return row;
  };
  const fromCatalog=v=>option(v.id,v.name.split(' · ')[0],v.description||(v.referenceType==='recorded'?v.gender+' · gravação brasileira':[v.gender,v.name.split(' · ')[1]].filter(Boolean).join(' · ')),v.sampleReady?v.sampleUrl:null);
  const main=node('div',undefined,'cv-grade'),rest=node('div',undefined,'cv-grade');
  if(person.current)main.append(option('atual',...({series:['Voz atual da série','A mesma dos outros livros'],default:['Narrador padrão','Masculina · grave e calma']}[person.current.kind]||['Voz criada para '+person.name,'Feita a partir da descrição']),person.sampleUrl));
  for(const id of person.suggested){const voice=voices.find(v=>v.id===id);if(voice)main.append(fromCatalog(voice));}
  for(const voice of voices)if(!person.suggested.includes(voice.id))rest.append(fromCatalog(voice));
  const more=node('details',undefined,'cv-mais');more.append(node('summary','Ver as outras '+rest.childElementCount+' vozes'),rest);
  const warning=node('p','','cv-aviso');warning.setAttribute('role','status');warning.hidden=true;warnings.set(person.id,warning);
  set.append(main,more,warning);card.append(set);return card;
 }
 async function act(job,action,input={}){try{await post('/drama/jobs/'+job.id+'/'+action,input);await refresh();}catch(error){status(error.message);}}
 // Áudio curto que acabou de ficar pronto: no alto da página, com os botões de ouvir e mandar.
 function renderReady(){
  const box=$('readyAudios');if(!box)return;
  const done=jobs.filter(j=>j.phase==='published'&&j.audioUrl),key=done.map(j=>j.audioUrl+j.provisional+j.polishing).join();
  if(box.dataset.jobs!==key){
   box.dataset.jobs=key;box.replaceChildren();
   for(const job of done){
    const card=node('article',undefined,'ready-audio'),text=node('div'),play=node('button','Ouvir','quiet'),close=node('button','✕','ready-close');
    text.append(node('small','Áudio pronto'),node('strong',job.title),node('span',duration(Math.max(60,job.availableSeconds))+(job.provisional?' · algumas falas com revisão pendente':'')+(job.polishing?' · já dá para ouvir; o acabamento termina em alguns minutos e pode melhorar falas':'')));
    play.type=close.type='button';play.addEventListener('click',()=>listenTo(job.id));
    close.title='Tirar este aviso';close.setAttribute('aria-label','Tirar o aviso: '+job.title);close.addEventListener('click',()=>{close.disabled=true;void act(job,'delete');});
    const actions=node('div',undefined,'mp3-acoes');actions.append(play);card.append(text,actions,close);box.append(card);
   }
  }
  box.hidden=!done.length||$('start').hidden;
 }
 function render(){
  cardStyle();
  window.balituProducoes=jobs;window.dispatchEvent(new Event('balitu-producoes'));
  renderReady();
  const acao=jobs.filter(j=>j.phase!=='published'&&!ACTIVE.includes(j.phase)&&!WAITING.includes(j.phase));
  const box=$('productionPanel'),list=$('productionItems');list.replaceChildren();box.dataset.ready=acao.length?'1':'0';box.hidden=!acao.length||$('start').hidden;
  const ordem=j=>ACTIVE.includes(j.phase)?0:WAITING.includes(j.phase)?2:1;
  for(const job of [...acao].sort((a,b)=>ordem(a)-ordem(b)||(a.volume||0)-(b.volume||0))){
   const card=node('article',undefined,'production-card'+(ACTIVE.includes(job.phase)?' pc-ativo':''));
   const cover=node('div',undefined,'pc-cover');cover.append(node('span',job.series||'Audiolivro'),node('b',job.standalone?'Individual':'Livro '+job.volume));card.append(cover);
   card.append(node('h3',job.title));if(!job.standalone)card.append(node('p',job.series+' · Livro '+job.volume,'muted'));card.append(node('strong',phases[job.phase]||job.phase));
   if(job.remoteNotice){const alert=node('p',job.remoteNotice,'edition-notice');alert.style.cssText='background:rgba(245,180,30,.16);border:1px solid rgba(246,199,90,.45);color:#ffe49c;padding:9px 12px;border-radius:10px;font-weight:600;margin:8px 0';card.append(alert);}
   card.append(node('p',job.message||''));
   if(job.phase!=='casting')card.append(barraProducao(job));
   if(job.total&&!WAITING.includes(job.phase))card.append(node('small',job.done.toLocaleString('pt-BR')+' de '+job.total.toLocaleString('pt-BR')+' falas · '+duration(job.generatedSeconds)+' gerados'));
   if(job.partCount)card.append(node('small',job.readyParts+' de '+job.partCount+' faixas na biblioteca · '+duration(job.availableSeconds)+' para ouvir'));
   if(job.attributionWarnings)card.append(node('small',job.attributionWarnings+' atribuições de fala com baixa confiança na análise.'));
   if(job.phase==='voice'&&Number.isFinite(job.etaSeconds)&&job.etaSeconds>0)card.append(node('small','Estimativa restante · '+duration(Math.max(60,job.etaSeconds))+' pelo ritmo atual.'));
   const actions=node('div',undefined,'production-actions');
   if(job.bookUrl){const link=node('a','Ouvir na biblioteca','primary');link.href=job.bookUrl;actions.append(link);}
   if(['queued','analysis','voice'].includes(job.phase)){const b=node('button',job.pauseRequested?'Pausando…':'Pausar','quiet');b.disabled=job.pauseRequested;b.addEventListener('click',()=>act(job,'pause'));actions.append(b);}
   // A placa escolhida na criação fica até o fim: sem botão para trocar de placa.
   if(job.phase==='casting'){const b=node('button','Escolher vozes','primary');b.addEventListener('click',()=>openCasting(job.id));actions.append(b);}
   if(['failed','paused','needs_review'].includes(job.phase)){const b=node('button','Retomar','primary');b.title='Continua a produção de onde parou e tenta de novo as falas que não ficaram boas.';b.addEventListener('click',()=>act(job,'resume'));actions.append(b);}
   card.append(actions);
   if(job.phase==='needs_review'){
    const details=node('details'),summary=node('summary','Ouvir falas em revisão');details.append(summary);details.addEventListener('toggle',async()=>{if(!details.open||details.dataset.loaded)return;try{const data=await api('/drama/jobs/'+job.id+'/review');for(const clip of data.items){const p=node('p','Faixa '+clip.part+' · '+clip.speaker+' · '+clip.text),audio=node('audio');audio.controls=true;audio.preload='none';audio.src=clip.audioUrl;audio.setAttribute('aria-label','Fala em revisão de '+clip.speaker);details.append(p,audio);}details.dataset.loaded='1';}catch(error){status(error.message);}});card.append(details);
    const label=node('label',undefined,'check-row'),check=node('input');check.type='checkbox';label.append(check,node('span','Autorizo publicar este livro como versão provisória, incluindo as falas reprovadas, com aviso de revisão pendente. Podem existir erros de pronúncia.'));const publish=node('button','Liberar versão provisória','primary');publish.disabled=true;check.addEventListener('change',()=>publish.disabled=!check.checked);publish.addEventListener('click',()=>act(job,'provisional',{authorize:true}));card.append(label,publish);
   }
   list.append(card);
  }
 }
 async function refresh(){if(refreshing)return;refreshing=true;try{jobs=(await api('/drama/jobs')).items;if(lost){lost=false;status();}render();paintCasting();}catch(error){lost=true;status(error.message);}finally{refreshing=false;clearTimeout(timer);timer=setTimeout(refresh,jobs.some(j=>['queued','analysis','voice','remote_queued','remote_generating'].includes(j.phase))?2500:15000);}}
 if(window.BALITU_READER_CREATE!==false)void refresh();
 return {selected,open,refresh};
}
