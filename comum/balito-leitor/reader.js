import {mountDrama,barraProducao,cardStyle,fasesProducao,detalheProducao,dicaToque} from './drama-ui.js?v=barra-tudo-20261213';
const $=id=>document.getElementById(id),base='/balito-leitor/api';
const edicoesDoLivro=new Map();
// Aquecer a voz (2026-12-13): ao mexer na caixa de texto o PC já liga o modelo; quando a pessoa termina de escrever
// e manda criar, a frase sai em segundos em vez de ~1 minuto. Repete no máximo a cada 2 min.
let aquecidaEm=0;function aquecerVoz(){if(window.BALITU_READER_CREATE===false||Date.now()-aquecidaEm<120000)return;aquecidaEm=Date.now();fetch(base+'/voices/aquecer',{method:'POST',cache:'no-store'}).catch(()=>{});}
for(const t of ['focus','input'])document.getElementById('text')?.addEventListener(t,aquecerVoz);
let tocarAoFicarPronto=null,current=null,partIndex=0,items=[],poll=null,waiting=null,busy=false,seeking=false,waitingNext=false,switching=false,reporting=false,lastReport=0;
let voiceOptions=[],pendingDraft=null,chosenVoice=null,narratorPicked=false,previewing=null,sampleReady=false,sampleSequence=0;
let premiumBookSix=null;
function status(text=''){$('status').textContent=text;}
// 2026-12-13: depois de criar, a biblioteca mostra o áudio sendo produzido (antes ficava a tela de criar).
function irParaBiblioteca(mensagem){stage('start');$('library').hidden=false;$('libraryToggle').setAttribute('aria-expanded','true');status(mensagem||'');void loadLibrary().then(()=>{setTimeout(()=>{const alvo=document.querySelector('#blLibrary .bl-prod, #blLibrary .bl-prod-junto, #blReadings')||$('library');alvo.scrollIntoView({behavior:'smooth',block:'center'});},300);});window.scrollTo(0,0);}
window.balituIrParaBiblioteca=irParaBiblioteca;
function stage(name){if(['voicePicker','pagesPicker','loading','dramaSetup','castingPanel'].includes(name)){$('library').hidden=true;$('libraryToggle').setAttribute('aria-expanded','false');requestAnimationFrame(()=>window.scrollTo(0,0));}const productions=$('productionPanel');if(productions)productions.hidden=name!=='start'||productions.dataset.ready!=='1';for(const id of ['start','voicePicker','pagesPicker','loading','playerPanel','dramaSetup','castingPanel'])$(id).hidden=id!==name;const box=$('continueListening');if(box)box.hidden=name!=='start'||box.dataset.ready!=='1';const done=$('readyAudios');if(done)done.hidden=name!=='start'||!done.childElementCount;}
function setBusy(value){busy=value;$('file').disabled=value;if($('libraryUpload'))$('libraryUpload').disabled=value;$('pasteForm').querySelector('button.primary').disabled=value;$('libraryToggle').disabled=value;$('voiceContinue').disabled=value||!chosenVoice;}
async function api(route,options={}){const res=await fetch(base+route,{...options,cache:'no-store'});let data;try{data=await res.json();}catch{throw new Error(res.status===401?'Entre novamente no portal.':'Não foi possível conectar. Tente novamente.');}if(!res.ok)throw new Error(data.error||'Não foi possível concluir.');return data;}
function post(route,value={}){return api(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});}
function progress(title,message){stage('loading');$('library').hidden=true;$('libraryToggle').setAttribute('aria-expanded','false');$('loadingTitle').textContent=title;$('loadingMessage').textContent=message;$('progress').removeAttribute('value');status();}
async function generate(text,title,sourceId){if(!sourceId&&!text.trim())throw new Error('Cole um texto para continuar.');if($('voice').value===$('quote').value)throw new Error('Escolha vozes diferentes para narração e citações.');stopSample();progress(title,'Preparando o começo da leitura…');const job=await post('/generate',{text,sourceId,title,voice:$('voice').value,quote:$('quote').value});pendingDraft=null;
 // Texto digitado (frase curta): fica nesta tela, pergunta ao PC a cada segundo e toca sozinho quando ficar pronto.
 // Antes ia para a biblioteca, que na nuvem demora a mostrar a leitura nova (2026-12-13, Vegeta em menos de 1 minuto).
 if(!sourceId&&job?.id){waiting=job.id;try{localStorage.setItem('balito-waiting',job.id);}catch{}setBusy(true);stage('loading');mostrarPorcento(job.title||title||'Seu áudio','Na fila da placa de vídeo…',0);tocarAoFicarPronto=job.id;schedule();return;}
 irParaBiblioteca('“'+(job.title||title||'Seu áudio')+'” está sendo produzido. Acompanhe aqui em Suas leituras; quando ficar pronto é só tocar ▶.');}
function voiceName(id){return voiceOptions.find(v=>v.id===id)?.name.split(' · ')[0]||'';}
// Desenho de cada amostra: 2 dígitos de tom (00 = mais grave, 99 = mais aguda) e a altura das 44 barras, medidos no próprio áudio.
const voiceWaves={alice:'64ilxvrpmpqjmtnqlsmlkktvqllzpkrsjqtuwmlmkmprkh',anselmo:'43yopnmlnbdloondelc119zokckpnh5mfo5mgjoihjdedg',arqueiro:'08zssujrmfhpsqjgg41axspqlltj1lkmjdnlmrlcqfhphe',arthur:'52zgmmflgddihhjbgl6117mkefbtd71fgbgfipe9fbfgg5',augusto:'26hhl9jji5cbbdjk5jb300capgaezgacebblglb6a56ddc',beatriz:'81worfoihcfjmpcerc405riniecozfiek9tjwyjdkafflg',bento:'43zpnmknnfglilckd30117trkkerc44lijcqopkgbheiif',bia:'99pnhngpj6cgnvb5lb4onokjfkzreenm8lniwyfjjbeide',bruna:'81zehebhcca9bgicdb92015fia8allaaaj3fbklb988a8a',cadu:'35zlrmlhjlacfijoafb404smtikbzg9ikdbnjpmdca8ec9',caio:'56zpkoimijgopkni8o6119qqmiggsgfnjakhmqgfhfdkg6',cesar:'25zmpkhpfh8gmkqddn7000nkmlfizkifm9rhouhckdajfe',cida:'706upvvrtjmgmptoetg813avumiqzskotbrlpxjkoioimg',clara:'79zsurlrqjdlosocsj43355skjflzwgkmjhvnyiinemhqj',dante:'23ysnqlxtlisqqvktp405tmtpkfzi5iusffutwtolklolr',davi:'72rlkjdmk9ceire7uk924pffadtwhcdk8nlozhdcjaodrk',faber:'48pnnmkkhlicjkhgdf9300gondbzq8ciihcfjhkhcefge9',halt:'22zvregccnbgkkmfjk9111mvrmllnenqemjqvhckeejdh7',helena:'70yovwvniqnimruqjmnc11gzskfnxqsikbpmsoqimjlnjf',hugo:'12zoppiskd9foni8g70015voojfkqc1ffo6kflrich8cce',jeff:'37wkklaohm9eiiqcdq811jpug9axxf8migbsoztfeafihd',lia:'99wplylmrveggjlzfdsb11tkohgtyhem8oqvyxfmkhhijp',luana:'679bkgidegcceghf9daabaeiidczhikbcngomccbccbaa9',marta:'66zmmrkkfjfgmkkgajd201nqmhefookikbbljnlgdgcech',miguel:'45zppwlhpthgfsmqekrd4rnwlgcyrgljucfsntngicimqd',nico:'519yottqqkhdhnlsels89cuwkjhzqpgpalkoukkpfmiln4',otavio:'27zkjosiuokinuqqhfe52gvwvkgyl1erqgiqowjineflha',pedrinho:'70zlqqee1id8dkhga8611inlidgj91bhh4digle9eeb9a7',rafael:'48zmmkenjcfnhi7sc1001njkla8tlcgbh7leklccjdbijk',regina:'53yoljejifcfjmceg920lruhbczg41qji7mmxyf9dbddja',sofia:'84zqvuilnjcjoqsfese38tqngjoxnhjnb5sjvyfesfljoc',tadeu:'00zutqgqojfhlmjjfkc30rtwelkkg5qxrgdroukmmnjrof'};
function waveStyle(node,id){const data=voiceOptions.find(v=>v.id===id)?.wave||voiceWaves[id];if(!data)return false;let bars='';for(let i=0;i<44;i++){const half=1.2+Math.pow(parseInt(data[i+2],36)/35,1.4)*13.3;bars+='M'+(i*4+2)+' '+(16-half).toFixed(1)+'v'+(half*2).toFixed(1);}node.style.setProperty('--tom',Number(data.slice(0,2))+'%');node.style.setProperty('--onda',`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 176 32' preserveAspectRatio='none'%3E%3Cpath d='${bars}' stroke='%23000' stroke-width='2.3' stroke-linecap='round'/%3E%3C/svg%3E")`);return true;}
// Enquanto a amostra toca, a onda do cartão vai acendendo junto.
function waveProgress(sequence){if(sequence!==sampleSequence||!previewing)return;const audio=$('voiceSample'),card=$('voiceCards').querySelector('[data-voice-id="'+previewing+'"]');card?.style.setProperty('--p',(audio.duration?Math.min(100,audio.currentTime/audio.duration*100):0)+'%');requestAnimationFrame(()=>waveProgress(sequence));}
function sampleButtons(){for(const button of document.querySelectorAll('#voiceCards [data-preview],#narratorPlay[data-preview]')){const playing=button.dataset.preview===previewing;button.classList.toggle('sample-playing',playing);button.classList.toggle('sample-loading',playing&&!sampleReady);button.setAttribute('aria-label',(playing?'Parar amostra de ':'Ouvir amostra de ')+voiceName(button.dataset.preview));}}
function stopSample(){sampleSequence++;$('voiceSample').pause();previewing=null;sampleReady=false;for(const card of $('voiceCards').querySelectorAll('.voice-card'))card.style.removeProperty('--p');sampleButtons();}
async function previewVoice(id){const voice=voiceOptions.find(v=>v.id===id);if(!voice)return;if(previewing===id&&!$('voiceSample').paused){stopSample();status();return;}stopSample();pause();const sequence=++sampleSequence;previewing=id;sampleButtons();$('voiceSample').src=voice.sampleUrl;try{await $('voiceSample').play();if(sequence===sampleSequence){sampleReady=true;sampleButtons();waveProgress(sequence);status('Amostra de '+voiceName(id));}}catch{if(sequence===sampleSequence){stopSample();status('Não foi possível ouvir esta amostra. Tente novamente.');}}}
$('voiceSample').addEventListener('ended',()=>{stopSample();status();});
$('voiceSample').addEventListener('error',()=>{if(previewing){stopSample();status('A amostra não pôde ser carregada. Tente novamente.');}});
function continueLabel(){$('voiceContinue').disabled=busy||!chosenVoice;$('voiceContinue').textContent=chosenVoice?(pendingDraft?'Criar áudio com ':'Usar ')+voiceName(chosenVoice)+(pendingDraft?'':' no meu texto'):'Escolha uma voz para continuar';}
function chooseVoice(id){chosenVoice=id;$('voice').value=id;if($('quote').value===id){const gender=voiceOptions.find(v=>v.id===id).gender;$('quote').value=(voiceOptions.find(v=>v.referenceType==='recorded'&&v.id!==id)||voiceOptions.find(v=>v.gender!==gender)||voiceOptions.find(v=>v.id!==id)).id;}for(const card of $('voiceCards').querySelectorAll('.voice-card')){const selected=card.dataset.voiceId===id;card.classList.toggle('selected',selected);card.querySelector('input').checked=selected;}continueLabel();}
function renderVoices(){const box=$('voiceCards');box.replaceChildren();
const featured=voiceOptions.filter(v=>v.featured).sort((a,b)=>a.featured-b.featured),others=voiceOptions.filter(v=>!v.featured);
const group=(gender,list)=>{if(!list.length)return;const section=el('section'),grid=el('div',undefined,'voice-grid'),title=el('h2',gender==='Masculina'?'Homens':'Mulheres','voice-group');section.dataset.genero=gender;title.append(el('small',list.length+(list.length===1?' voz':' vozes')));section.append(title,grid);voiceGrid(grid,list);box.append(section);};
const main=featured.length?featured:others;for(const gender of ['Masculina','Feminina'])group(gender,main.filter(v=>v.gender===gender));
if(featured.length&&others.length){const more=el('details',undefined,'voice-more'),grid=el('div',undefined,'voice-grid');more.append(el('summary','Mais vozes, parecidas com as de cima'),grid);voiceGrid(grid,others);more.open=others.some(v=>v.id===chosenVoice);box.append(more);}
if(chosenVoice)chooseVoice(chosenVoice);continueLabel();}
function voiceGrid(grid,list){for(const voice of list){const card=el('div',undefined,'voice-card'+(voice.referenceType==='recorded'?' recorded':''));card.dataset.voiceId=voice.id;card.dataset.genero=voice.gender;const label=el('label',undefined,'voice-info'),text=el('span',undefined,'voice-text'),radio=document.createElement('input');radio.type='radio';radio.name='narration-voice';radio.value=voice.id;radio.setAttribute('aria-label','Escolher '+voiceName(voice.id));radio.addEventListener('change',()=>chooseVoice(voice.id));label.append(text,radio);if(waveStyle(card,voice.id)){const wave=el('span',undefined,'voice-wave');wave.setAttribute('aria-hidden','true');label.append(wave);}const description=voice.description||(voice.referenceType==='recorded'?'Gravação brasileira':voice.gender+' · '+(voice.name.split(' · ')[1]||'voz criada por computador'));const preview=el('button',undefined,'voice-preview');preview.type='button';preview.dataset.preview=voice.id;preview.setAttribute('aria-label','Ouvir amostra de '+voiceName(voice.id));preview.addEventListener('click',()=>previewVoice(voice.id));text.append(el('strong',voiceName(voice.id)),el('small',description));card.append(preview,label);grid.append(card);}}
function showVoices(draft=null){pause();waitingNext=false;stopSample();pendingDraft=draft;setBusy(false);stage('voicePicker');$('library').hidden=true;$('libraryToggle').setAttribute('aria-expanded','false');$('draftTitle').hidden=!draft;$('draftTitle').textContent=draft?.title||'';continueLabel();status();$('voicePicker').scrollIntoView({block:'start',behavior:'smooth'});}
$('voicesOpen').addEventListener('click',()=>showVoices());
const quickMode=()=>document.querySelector('input[name="creation-mode"]:checked')?.value!=='drama';
function narratorLine(){const quick=quickMode(),ready=quick&&narratorPicked&&chosenVoice;$('narratorLine').hidden=!ready;if(ready){$('narratorName').textContent=voiceName(chosenVoice);$('narratorPlay').dataset.preview=chosenVoice;}sampleButtons();$('pasteForm').querySelector('button.primary').textContent=!quick?'Preparar audiolivro':ready?'Criar áudio com '+voiceName(chosenVoice):'Escolher narrador';}
window.addEventListener('balito-modo',narratorLine);
$('voiceFilter')?.addEventListener('click',e=>{const picked=e.target.closest('button');if(!picked)return;$('voiceCards').dataset.filtro=picked.dataset.filtro;for(const button of $('voiceFilter').children)button.setAttribute('aria-pressed',String(button===picked));});
$('narratorPlay').addEventListener('click',()=>previewVoice(chosenVoice));
$('narratorChange').addEventListener('click',()=>showVoices());
// Escolheu o narrador antes do texto: volta com o campo aberto, já no modo Texto em áudio.
function writeText(){narratorPicked=true;document.querySelector('input[name="creation-mode"][value="quick"]').checked=true;stage('start');status();$('pasteForm').hidden=false;$('pasteToggle').setAttribute('aria-expanded','true');narratorLine();$('text').focus({preventScroll:true});$('pasteForm').scrollIntoView({block:'center',behavior:'smooth'});}
$('voiceCancel').addEventListener('click',()=>{stopSample();pendingDraft=null;stage('start');status();});
$('quotePreview').addEventListener('click',()=>previewVoice($('quote').value));
$('voiceContinue').addEventListener('click',async()=>{if(!chosenVoice||busy)return;stopSample();if(!pendingDraft){writeText();return;}narratorPicked=true;setBusy(true);const draft=pendingDraft;try{await generate(draft.text,draft.title,draft.sourceId);}catch(e){setBusy(false);stage('voicePicker');continueLabel();status(e.message);}});
// Áudio que acabou de ficar pronto: a biblioteca da nuvem demora a saber dele, então abre direto pelo número.
async function listenTo(id){try{const book=items.find(i=>i.id===id)||await api('/book/'+id);startListening(book);}catch(e){status(e.message);}}
// Excluir e MP3 (baixar ou enviar) ficam só na página Status do site, que só o administrador abre (pedido de 2026-12-05).
function updateMp3(){const box=$('playerMp3');if(box){box.hidden=true;box.replaceChildren();}}
const dramaUI=mountDrama({api,post,stage,setBusy,status,pause,listenTo});
$('file').addEventListener('change',async()=>{const file=$('file').files[0];if(!file||busy)return;if(file.size>100*1024*1024){status('Envie um arquivo de até 100 MB.');$('file').value='';return;}setBusy(true);pause();progress(file.name,'Abrindo seu arquivo…');try{const doc=await api('/import?name='+encodeURIComponent(file.name),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file});if(doc.pages>1){const n=await escolherPaginas(doc);if(!n){stage('start');setBusy(false);return;}if(n<doc.pages){progress(doc.title,'Separando as primeiras '+n+' páginas…');await api('/import-pages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sourceId:doc.sourceId,pages:n})});doc.title+=' (páginas 1–'+n+')';}}if(dramaUI.selected())await dramaUI.open(doc);else showVoices({text:'',title:doc.title,sourceId:doc.sourceId});}catch(e){stage('start');status(e.message);setBusy(false);}finally{$('file').value='';}});
$('pasteToggle').addEventListener('click',()=>{const show=$('pasteForm').hidden;$('pasteForm').hidden=!show;$('pasteToggle').setAttribute('aria-expanded',String(show));if(show)$('text').focus();});
$('pasteForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;setBusy(true);pause();try{if(!$('text').value.trim())throw new Error('Cole um texto para continuar.');if(dramaUI.selected()){const doc=await api('/import?name=texto.txt',{method:'POST',headers:{'Content-Type':'text/plain; charset=utf-8'},body:$('text').value});await dramaUI.open(doc);}else{const title='Texto '+new Date().toLocaleDateString('pt-BR');if(narratorPicked&&chosenVoice)await generate($('text').value,title);else showVoices({text:$('text').value,title});}$('pasteForm').hidden=true;$('pasteToggle').setAttribute('aria-expanded','false');$('text').value='';}catch(error){stage('start');status(error.message);setBusy(false);}});
function pause(){if(!$('audio').paused)$('audio').pause();}
function volumeAt(book,index){
 return book.volumes?.find(volume=>index>=volume.firstIndex&&index<=volume.lastIndex);
}
function bookmarkKey(item,volume){
 const key='balito-position-'+(item.bookmarkKey||item.id);
 return volume?key+'-volume-'+volume.number:key;
}
function readPosition(item,volume){
 let stored;
 try{
  stored=JSON.parse(localStorage.getItem(bookmarkKey(item,volume)));
  if(typeof stored==='number')stored={part:0,time:stored};
 }catch{}
 if(!item.volumes)return stored||item.position||{part:0,time:0};
 const candidates=[volume?.position,item.position,stored].filter(p=>
  p&&Number.isInteger(p.part)&&item.parts[p.part]?.status==='ready'&&Number.isFinite(p.time)&&p.time>=0
   &&(!volume||(p.part>=volume.firstIndex&&p.part<=volume.lastIndex)));
 candidates.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 return candidates.length?{...candidates[0]}:{part:volume?.firstIndex??0,time:0};
}
function publishRecent(item,pos){
 // Cartão "Continuar ouvindo" fica na página inicial do Balitu Database (mesmo aparelho).
 try{
  if(!item){localStorage.removeItem('balitu-audiolivro-recente');return;}
  const meta=item.shared?bookMeta(item):{title:item.title,series:''};
  const part=Number(pos?.part)||0,t=Number(pos?.time)||0;
  const edition=item.shared&&rangerEditions.some(r=>r.premium===item.id)?'Premium':item.shared&&rangerEditions.some(r=>r.ambient===item.id)?'Ambientada':item.shared&&rangerEditions.some(r=>r.normal===item.id)?'Normal':'';
  const label=(meta.series&&meta.number?meta.series+' · Livro '+meta.number:item.shared?'Audiolivro':'Leitura')+(edition?' · '+edition:'');
  const where=item.parts?.length?'parte '+(part+1)+' · '+time(t):'parou em '+time(t);
  let cover='';try{if(item.coverUrl)cover=new URL(item.coverUrl,location.href).pathname+'?v=3';}catch{}
  localStorage.setItem('balitu-audiolivro-recente',JSON.stringify({id:item.id,title:meta.title||item.title,subtitle:label+' · '+where,cover,href:'/balito-leitor/?continuar='+encodeURIComponent(item.id),at:Number(pos?.updatedAt)||Date.now()}));
 }catch{}
}
function renderContinue(){const box=$('continueListening');if(box){box.dataset.ready='0';box.hidden=true;}
 const candidate=items.filter(item=>!hiddenBooks.has(item.id)).map(item=>({item,pos:readPosition(item)})).filter(({item,pos})=>item.status==='ready'&&(Number(pos.time)>1||Number(pos.part)>0)).sort((a,b)=>Number(b.pos.updatedAt||b.item.updatedAt||0)-Number(a.pos.updatedAt||a.item.updatedAt||0))[0];
 publishRecent(candidate?.item,candidate?.pos);
}
function savePosition(){
 if(!current||switching)return;
 const value=JSON.stringify({part:partIndex,time:$('audio').currentTime||0,updatedAt:Date.now()});
 try{
  localStorage.setItem(bookmarkKey(current),value);
  if(!hiddenBooks.has(current.id))publishRecent(current,JSON.parse(value));
  const volume=volumeAt(current,partIndex);
  if(volume)localStorage.setItem(bookmarkKey(current,volume),value);
 }catch{}
}
function updatePartPicker(book) {
 const select=$('partPicker');
 const available=book.shared ? book.parts.filter(part=>part.status==='ready') : [];
 $('partChoice').hidden=available.length<2;
 if(available.length<2)return;
 const key=book.id+'/'+available.map(part=>part.index).join(',')+'/'+(book.volumes?.[1]?.firstIndex??'');
 if(select.dataset.parts!==key){
  select.replaceChildren();
  if(book.volumes){
   for(const volume of book.volumes){
    const tracks=available.filter(part=>part.index>=volume.firstIndex&&part.index<=volume.lastIndex);
    if(!tracks.length)continue;
    const group=document.createElement('optgroup');
    group.label='Volume '+volume.number;
    group.append(...tracks.map(part=>new Option('Faixa '+(part.index+1),String(part.index))));
    select.append(group);
   }
  }else{
   select.append(...available.map(part=>new Option('Parte '+(part.index+1),String(part.index))));
  }
  select.dataset.parts=key;
 }
 select.value=String(partIndex);
}
$('partPicker').addEventListener('change',()=>{
 const index=Number($('partPicker').value);
 if(!current?.shared||current.parts[index]?.status!=='ready')return;
 openPart(current,index,{autoplay:!$('audio').paused});
 schedule();
});
async function openInitialView(){
 const params=new URLSearchParams(location.search);
 if(params.has('continuar')){
  await loadLibrary();
  const book=items.find(item=>item.id===params.get('continuar'));
  try{history.replaceState(null,'',location.pathname);}catch{}
  if(book&&book.status==='ready'){select(book);$('library').hidden=true;$('libraryToggle').setAttribute('aria-expanded','false');focusPlayer();void $('audio').play().catch(()=>{$('playerHint').textContent='Toque em play para continuar.';});return;}
 }
 if(params.has('livro')&&(params.has('parte')||params.has('volume'))){
  await loadLibrary();
  const book=items.find(item=>item.shared&&item.id===params.get('livro'));
  if(params.has('parte')){
   const index=Number(params.get('parte'))-1;
   if(!Number.isInteger(index)||book?.parts?.[index]?.status!=='ready'){
    status('Esta parte ainda não está disponível na biblioteca.');
    return;
   }
   openPart(book,index,{reset:true});
  }else{
   const volume=book?.volumes?.find(v=>v.number===Number(params.get('volume')));
   if(!volume){status('Volume não encontrado na biblioteca.');return;}
   if(!startVolume(book,volume)){
    status('Este volume aguarda a publicação da primeira faixa.');
    document.getElementById('volume-'+book.id+'-'+volume.number)?.scrollIntoView({block:'center'});
    return;
   }
  }
  $('library').hidden=true;
  $('libraryToggle').setAttribute('aria-expanded','false');
  schedule();
  return;
 }
 if(window.BALITU_READER_CREATE!==false)try{waiting=localStorage.getItem('balito-waiting');}catch{}
 await load();
 if(window.BALITU_READER_CREATE!==false&&!waiting&&params.get('vozes')==='1')showVoices();
}
function updatePart(){if(!current)return;updatePartPicker(current);const parts=current.parts;const next=parts?.[partIndex+1];$('partLabel').hidden=!parts||parts.length===1;if(parts){$('partLabel').textContent=`Parte ${partIndex+1} de ${parts.length}`+((current.readyPercent||0)<100?` · ${current.readyPercent||0}% pronto`:'')+(current.preparing?' · preparando mais…':'');}$('retry').hidden=next?.status!=='failed';if(waitingNext)$('playerHint').textContent=next?.status==='failed'?'A próxima parte falhou. Você pode tentar novamente.':'Preparando a próxima parte…';}
function openPart(item,index,{autoplay=false,resume=0,reset=false}={}){setTimeout(menuNoPlayer,0);window.BalituNovidades?.abrir?.('reader',item.id,'p'+(item.parts?.length||1));stopSample();savePosition();switching=true;pause();current=item;partIndex=index;waitingNext=false;const rate=reset?1:Number($('speed').value);const volume=volumeAt(item,index);$('playingTitle').textContent=volume?item.title+' · Volume '+volume.number:item.title;$('editionNotice').hidden=!item.provisional;$('editionNotice').textContent=item.reviewNotice||'';$('playerHint').textContent='Pronto para ouvir';if(reset)$('playbackOptions').hidden=true;$('play').textContent='▶';$('play').setAttribute('aria-label','Reproduzir');$('play').disabled=false;$('audio').src=base+'/audio/'+item.id+(item.parts?'?part='+index:'');$('audio').playbackRate=rate;$('speed').value=String(rate);$('seek').value=0;$('elapsed').textContent='0:00';$('audio').onloadedmetadata=()=>{switching=false;const a=$('audio');a.playbackRate=rate;a.preservesPitch=true;if(resume>0&&resume<a.duration-0.5)a.currentTime=resume;$('duration').textContent=time(a.duration);$('elapsed').textContent=time(a.currentTime);if(autoplay&&a.paused)void a.play().catch(()=>{$('playerHint').textContent='Pronto. Toque em play para continuar.';});};if(autoplay){const a=$('audio');void a.play().catch(()=>{});}atualizarSessaoMidia();stage('playerPanel');status();setBusy(false);updatePart();updateMp3();}
function startVolume(book,volume){
 const available=book.parts.slice(volume.firstIndex,volume.lastIndex+1).filter(part=>part.status==='ready');
 if(!available.length)return false;
 const saved=readPosition(book,volume);
 let part=available.find(part=>part.index===saved.part)||available[0];
 let resume=part.index===saved.part?saved.time:0;
 if(resume>0&&resume>=part.duration-1){
  if(part.index===volume.lastIndex){part=available[0];resume=0;}
  else if(book.parts[part.index+1]?.status==='ready'){part=book.parts[part.index+1];resume=0;}
  else{resume=Math.max(0,part.duration-1);}
 }
 openPart(book,part.index,{reset:true,resume});
 return true;
}
function select(item){const saved=readPosition(item);let index=item.parts?Math.min(Number(saved.part)||0,item.parts.length-1):0;if(item.parts&&item.parts[index]?.status!=='ready')index=Math.max(0,item.parts.findIndex(p=>p.status!=='ready')-1);if(item.parts?.[index+1]?.status==='ready'&&saved.time>=item.parts[index].duration-1){index++;saved.time=0;}openPart(item,index,{resume:Number(saved.time)||0,reset:true});schedule();}
async function reportProgress(force=false){if(!current?.parts||switching||(!force&&reporting))return;const a=$('audio'),id=current.id,index=partIndex,played=[];for(let i=0;i<a.played.length;i++)played.push([a.played.start(i),a.played.end(i)]);const position=a.currentTime;reporting=true;lastReport=Date.now();try{const book=await post('/progress/'+id,{part:index,played,position});if(current?.id===id){current=book;updatePart();schedule();}}catch{if(force)status('Progresso salvo neste aparelho. A conexão será retomada automaticamente.');}finally{reporting=false;}}
async function continueBook(){if(!current?.parts)return;const bookId=current.id,oldPart=partIndex,next=partIndex+1;if(next>=current.parts.length){$('playerHint').textContent='Leitura concluída';return;}await reportProgress(true);if(current?.id!==bookId||partIndex!==oldPart||$('playerPanel').hidden)return;waitingNext=true;updatePart();if(current.parts[next]?.status==='ready'){openPart(current,next,{autoplay:true});return;}try{const updated=await post('/prepare/'+bookId);if(current?.id!==bookId||partIndex!==oldPart||$('playerPanel').hidden)return;current=updated;updatePart();schedule();}catch(e){status(e.message);$('retry').hidden=false;}}
$('play').addEventListener('click',async()=>{if(!current)return;if(waitingNext){await continueBook();return;}if(!$('audio').paused){pause();return;}$('play').disabled=true;try{if($('audio').ended){if(current.parts&&partIndex+1<current.parts.length){await continueBook();return;}$('audio').currentTime=0;}await $('audio').play();}catch{status('Toque novamente para ouvir. Se persistir, atualize a página.');}finally{$('play').disabled=false;}});
$('retry').addEventListener('click',async()=>{if(!current)return;try{current=await post('/prepare/'+current.id);$('retry').hidden=true;status();updatePart();schedule();}catch(e){status(e.message);}});
$('audio').addEventListener('play',()=>{$('playbackOptions').hidden=false;$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','Pausar');$('playerHint').textContent='Ouvindo';});
$('audio').addEventListener('pause',()=>{if(switching)return;savePosition();void reportProgress(true);$('play').textContent='▶';$('play').setAttribute('aria-label','Reproduzir');if(current)$('playerHint').textContent=$('audio').ended?'Parte concluída':'Pausado';});
$('audio').addEventListener('ended',()=>{savePosition();if(current?.parts&&partIndex+1<current.parts.length&&current.parts[partIndex+1]?.status==='ready'){proximaJa();return;}if(current?.parts&&partIndex+1<current.parts.length)void continueBook();else{$('playerHint').textContent='Leitura concluída';void reportProgress(true);try{localStorage.removeItem(bookmarkKey(current));}catch{}}});
// Próxima parte sem esperar a internet: com a tela desligada o celular só deixa tocar
// se a troca acontecer logo depois do fim da faixa. O progresso da parte que acabou vai em segundo plano.
function proximaJa(){const a=$('audio'),id=current.id,index=partIndex,played=[];for(let i=0;i<a.played.length;i++)played.push([a.played.start(i),a.played.end(i)]);const position=a.currentTime;post('/progress/'+id,{part:index,played,position}).then(book=>{if(current?.id===id&&book){const keep=partIndex;current=book;partIndex=keep;updatePart();schedule();}}).catch(()=>{});openPart(current,index+1,{autoplay:true});}
// Controles na tela de bloqueio / fone (play, pausa, próxima e anterior).
function atualizarSessaoMidia(){if(!('mediaSession' in navigator)||!current)return;try{let art=[];try{if(current.coverUrl)art=[{src:new URL(current.coverUrl,location.href).href,sizes:'512x768',type:'image/jpeg'}];}catch{}const n=current.parts?.length||1;navigator.mediaSession.metadata=new MediaMetadata({title:current.title||'Audiolivro',artist:n>1?'Parte '+(partIndex+1)+' de '+n:'Balitu Reader',album:'Balitu Reader',artwork:art});}catch{}}
if('mediaSession' in navigator){const ms=navigator.mediaSession,set=(k,f)=>{try{ms.setActionHandler(k,f);}catch{}};
 set('play',()=>{void $('audio').play().catch(()=>{});});set('pause',()=>pause());
 set('nexttrack',()=>{if(current?.parts&&current.parts[partIndex+1]?.status==='ready')proximaJa();});
 set('previoustrack',()=>{const a=$('audio');if(a.currentTime>5||!current?.parts||partIndex===0){a.currentTime=0;return;}openPart(current,partIndex-1,{autoplay:true});});
 set('seekbackward',d=>{const a=$('audio');a.currentTime=Math.max(0,a.currentTime-(d?.seekOffset||15));});
 set('seekforward',d=>{const a=$('audio');a.currentTime=Math.min(a.duration||0,a.currentTime+(d?.seekOffset||30));});
 $('audio').addEventListener('play',()=>{ms.playbackState='playing';});$('audio').addEventListener('pause',()=>{ms.playbackState='paused';});}
function time(s){if(!Number.isFinite(s))return '0:00';const n=Math.floor(s);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
$('audio').addEventListener('timeupdate',()=>{const a=$('audio');$('elapsed').textContent=time(a.currentTime);if(!seeking&&a.duration)$('seek').value=Math.round(a.currentTime/a.duration*1000);if(Date.now()-lastReport>2500&&!a.paused){savePosition();void reportProgress();}});
$('seek').addEventListener('input',()=>{seeking=true;});$('seek').addEventListener('change',()=>{if(Number.isFinite($('audio').duration))$('audio').currentTime=Number($('seek').value)/1000*$('audio').duration;seeking=false;});
$('speed').addEventListener('change',()=>{$('audio').playbackRate=Number($('speed').value);$('audio').preservesPitch=true;});
$('audio').addEventListener('error',()=>{if(current&&!switching)status('Não foi possível abrir o áudio. Tente novamente pela biblioteca.');});
window.addEventListener('pagehide',()=>{savePosition();if(current?.parts&&!switching){const a=$('audio'),played=[];for(let i=0;i<a.played.length;i++)played.push([a.played.start(i),a.played.end(i)]);void fetch(base+'/progress/'+current.id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({part:partIndex,played,position:a.currentTime}),keepalive:true}).catch(()=>{});}});
$('newReading').addEventListener('click',()=>{pause();waitingNext=false;$('playbackOptions').hidden=true;renderContinue();stage('start');status();});
$('libraryUpload').addEventListener('click',()=>{
 if(window.BALITU_READER_CREATE!==true){alert('Entre com a conta autorizada a criar audiolivros para enviar seu arquivo.');return;}
 // Leva até a área de envio de arquivos, mais abaixo na tela.
 const alvo=document.querySelector('#start .upload')||$('start');
 if($('start').hidden)stage('start');
 alvo.scrollIntoView({behavior:'smooth',block:'center'});
 setTimeout(()=>{try{$('file').focus({preventScroll:true});}catch{}},600);
});
// "Crie seu áudio" com o mesmo formato da palavra "Biblioteca" da barra de cima (acompanha o tema).
(function igualBiblioteca(){
 const copiar=()=>{const ref=$('libraryToggle'),alvo=$('libraryUpload');if(!ref||!alvo)return;const s=getComputedStyle(ref);
  for(const alvo of [$('libraryUpload')])if(alvo)for(const p of ['font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-transform','padding',...(alvo.id==='libraryUpload'?['text-decoration','color','opacity']:[])])alvo.style.setProperty(p,s.getPropertyValue(p));};
 copiar();new MutationObserver(copiar).observe(document.documentElement,{attributes:true,attributeFilter:['data-tema','class','style']});
 window.addEventListener('load',copiar);setTimeout(copiar,1500);
})();
$('libraryToggle').addEventListener('click',()=>{const novidade=!!document.getElementById('blNovos');if(!$('start').hidden||!$('playerPanel').hidden){}else stage('start');$('library').hidden=false;$('libraryToggle').setAttribute('aria-expanded',String(!$('library').hidden));if(!$('library').hidden){pintarNovos();void loadLibrary();(document.getElementById('blNovos')||$('library')).scrollIntoView({behavior:'smooth',block:novidade?'center':'start'});}});
// Livro enviado (PDF, EPUB…): escolher quantas páginas do começo viram áudio. EPUB conta páginas de ~1.800 letras. 2026-12-11.
function escolherPaginas(doc){return new Promise(resolve=>{
 const total=doc.pages,porPagina=doc.characters/total,input=$('pagesCount'),range=$('pagesRange'),quick=$('pagesQuick');
 stage('pagesPicker');$('library').hidden=true;status();setBusy(false);
 $('pagesTitle').textContent=doc.title;
 $('pagesInfo').textContent=(doc.pagesEstimated?'Este livro tem cerca de ':'Este livro tem ')+total.toLocaleString('pt-BR')+(doc.pagesEstimated?' páginas de livro impresso.':' páginas.');
 input.max=range.max=String(total);input.value=range.value=String(total);
 const opcoes=[...new Set([10,25,50,100,200].filter(n=>n<total).concat(total))];
 const pinta=()=>{const n=Math.max(1,Math.min(total,Math.floor(Number(input.value))||1));for(const b of quick.children)b.setAttribute('aria-pressed',String(Number(b.dataset.n)===n));const min=Math.max(1,Math.round(n*porPagina/900));$('pagesEstimate').textContent='Cerca de '+(min>=90?(min/60).toLocaleString('pt-BR',{maximumFractionDigits:1})+' horas':min+' min')+' de áudio.';};
 quick.replaceChildren(...opcoes.map(n=>{const b=el('button',n===total?'Todas ('+total+')':String(n));b.type='button';b.dataset.n=n;b.onclick=()=>{input.value=range.value=String(n);pinta();};return b;}));
 input.oninput=()=>{range.value=input.value;pinta();};range.oninput=()=>{input.value=range.value;pinta();};pinta();
 const fim=n=>{$('pagesForm').onsubmit=null;$('pagesCancel').onclick=null;setBusy(true);resolve(n);};
 $('pagesForm').onsubmit=e=>{e.preventDefault();const n=Math.floor(Number(input.value));if(!(n>=1&&n<=total)){$('pagesEstimate').textContent='Escolha de 1 a '+total+' páginas.';return;}fim(n);};
 $('pagesCancel').onclick=()=>fim(0);
 input.focus();input.select();
});}
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function nextPartLabel(item){const p=item.nextPart;if(!p)return '';const prefix='Parte '+p.part+' · ';if(p.state==='paused')return prefix+'produção pausada';if(p.state==='review')return prefix+'em revisão · previsão temporariamente indisponível';if(p.state==='mixing')return prefix+'finalizando a mixagem';if(p.state!=='producing'||!Number.isFinite(p.availableAt))return prefix+'calculando previsão…';const minutes=Math.max(1,Math.ceil((p.availableAt-Date.now())/60000)),hours=Math.floor(minutes/60);return prefix+'prevista em cerca de '+(hours?hours+'h ':'')+(minutes%60?minutes%60+'min':'')+' · às '+new Date(p.availableAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}
function renderVolumeCard(book,volume){
 const card=el('article',undefined,'item audiobook-card volume-card');
 card.id='volume-'+book.id+'-'+volume.number;
 const name=book.title+' · Volume '+volume.number;
 card.setAttribute('aria-label',name);
 const cover=el('img',undefined,'audiobook-cover');
 cover.src=book.coverUrl;cover.alt='Capa de '+book.title;cover.loading='lazy';
 const info=el('div',undefined,'item-info');
 info.append(el('strong',name));
 if(book.series)info.append(el('small',book.series));
 if(book.author)info.append(el('small',book.author));
 if(book.provisional)info.append(el('p',book.reviewNotice||'Versão provisória · revisão pendente.','edition-notice'));
 const parts=book.parts.slice(volume.firstIndex,volume.lastIndex+1);
 const ready=parts.filter(part=>part.status==='ready');
 const minutes=Math.floor(ready.reduce((seconds,part)=>seconds+part.duration,0)/60);
 info.append(el('p','Faixas '+(volume.firstIndex+1)+' a '+(volume.lastIndex+1),'volume-range'));
 if(book.synopsis&&volume.number===1)info.append(el('p',book.synopsis,'book-synopsis'));
 if(ready.length){
  info.append(el('small',ready.length+' de '+parts.length+' faixas disponíveis · '+minutes+' min para ouvir'));
 }else{
  info.append(el('small','Aguardando a publicação da primeira faixa deste volume.'));
 }
 if(book.nextPart&&book.nextPart.part>=volume.firstIndex+1&&book.nextPart.part<=volume.lastIndex+1){
  info.append(el('p',nextPartLabel(book),'next-part-estimate'));
 }
 card.append(cover,info);
 if(ready.length){
  const saved=readPosition(book,volume);
  const ended=saved.part===volume.lastIndex&&saved.time>0&&saved.time>=book.parts[saved.part].duration-1;
  const label=ended?'Ouvir novamente':saved.time>1||saved.part>volume.firstIndex?'Continuar na faixa '+(saved.part+1):'Ouvir volume '+volume.number;
  const link=el('a',label,'listen volume-link');
  link.href='?'+new URLSearchParams({livro:book.id,volume:String(volume.number)});
  link.setAttribute('aria-label',label+' · '+name);
  link.addEventListener('click',event=>{
   if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
   if(!startVolume(book,volume))return;
   $('library').hidden=true;
   $('libraryToggle').setAttribute('aria-expanded','false');
   void $('audio').play().catch(()=>{$('playerHint').textContent='Toque em play para ouvir.';});
   focusPlayer();
   schedule();
  });
  card.append(link);
 }
 return card;
}
/* BALITU_LIBRARY_V2: audiolivros num padrão único + leituras comuns separadas */
// Rangers 1–3 têm duas edições (ambientada e normal) em registros diferentes.
const rangerEditions=[
 // Premium = versão com emoção nas vozes e ambientação nova; Ambientada = produção cinematográfica; Normal = edição em MP3 de antes.
 {number:1,premium:'f2b8a9c4-5080-4e20-9a1b-202611260001',ambient:'ae572652-09d4-4318-8503-9343149e2fba',normal:'291bdcca-b6de-4ab2-9d82-be0ede4018a0'},
 {number:2,premium:'f2b8a9c4-5080-4e20-9a1b-202611260002',ambient:'f00f1c61-8329-4b52-8822-e85daa0503cb',normal:'c8e59660-b93c-48ba-b634-e24c2053840f'},
 {number:3,premium:'f2b8a9c4-5080-4e20-9a1b-202611260003',ambient:'36caea5e-2492-416c-b72f-54da495c944a',normal:'7ed8288c-2f32-42d7-aae1-806178ce54d3'},
 {number:4,premium:'f2b8a9c4-5080-4e20-9a1b-202611260004',ambient:'114194dd-1bec-4be1-a3f0-ef38dce8a637',normal:null},
 {number:5,premium:'f2b8a9c4-5080-4e20-9a1b-202611260005',ambient:'4aa55f56-1d57-4621-a1f7-3a3a02ea0c51',normal:null},
 {number:6,premium:'f2b8a9c4-5080-4e20-9a1b-202611260006',ambient:'657692bf-c2e1-44b9-b4d7-dc51a92edca7',normal:null}
];
// Registros antigos da série, substituídos pelas edições acima (arquivos preservados).
// Edições Ambientadas antigas (MP3 de 2 partes, sem refino): substituídas pelas produções acima (arquivos preservados).
const hiddenBooks=new Set(['7ad81652-9d89-4c31-973b-a7ff2ec7a39d','484302c7-d4a5-4247-9746-82e2393b2685','206fadaa-5499-467e-993e-76e2915e6be3']);
function bookMeta(book){
 const series=String(book.series||'');
 const number=Number((series.match(/livro\s*(\d+)/i)||String(book.title).match(/livro\s*(\d+)/i)||[])[1])||null;
 const name=(series.split(/\s*(?:·|:|\s-\s)\s*/)[0]||'').trim();
 let title=String(book.title||'Audiolivro').replace(/^rangers\s*\d+\s*[-–]\s*/i,'').replace(/\s*[-–]\s*john flanagan.*$/i,'');
 for(let i=0;i<3;i++)title=title.replace(/\s*[-–·:(]\s*(?:edi[çc][ãa]o\s+)?(?:premium|ambientada|normal)\)?\s*$/i,'').replace(/\s*[-–·:]\s*livro\s*\d+\s*$/i,'').trim();
 return {series:name,number,title,eyebrow:(name?name.toUpperCase():'AUDIOLIVRO')+(number?' · LIVRO '+number:'')};
}
// Ajusta a altura da capa pela medida real da tela: o player cabe inteiro, da capa
// até os três tempos (ouvido, total, restante), acima da barra de navegação fixa.
function fitPlayer(){
 const panel=$('playerPanel');if(!panel||panel.hidden)return;
 const cover=panel.querySelector('.bp-cover:not([hidden])'),totals=panel.querySelector('.bp-totals');
 if(!cover||!totals)return;
 // Os tempos só aparecem depois que o áudio carrega: sem eles na tela não há o que medir.
 if(!totals.getClientRects().length||!cover.getClientRects().length)return;
 const vh=window.visualViewport?.height||window.innerHeight;
 let bottom=vh;
 try{
  for(const node of document.elementsFromPoint(window.innerWidth/2,vh-2)){
   for(let n=node;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){
    if(getComputedStyle(n).position==='fixed'){bottom=Math.min(bottom,n.getBoundingClientRect().top);break;}
   }
  }
 }catch{}
 const below=totals.getBoundingClientRect().bottom-cover.getBoundingClientRect().bottom;
 if(!(below>0))return;
 const height=Math.max(120,Math.min(360,Math.floor(bottom-below-34)));
 panel.style.setProperty('--bp-cover-h',height+'px');
}
// Rola a tela até a capa ficar no topo: a barra superior some e o player cabe inteiro.
// Repete porque a capa aparece um instante depois.
function focusPlayer(){
 const go=()=>{
  const panel=$('playerPanel');if(!panel||panel.hidden)return;
  fitPlayer();
  const target=panel.querySelector('.bp-cover:not([hidden])')||panel;
  const top=Math.max(0,Math.round(target.getBoundingClientRect().top+window.scrollY-8));
  if(Math.abs(top-window.scrollY)>4)window.scrollTo({top,behavior:'smooth'});
 };
 requestAnimationFrame(go);setTimeout(go,400);setTimeout(go,1100);
}
addEventListener('resize',fitPlayer);
window.visualViewport?.addEventListener('resize',fitPlayer);
// Mede de novo quando o player muda de tamanho (os tempos aparecem ao carregar o áudio) e ao tocar.
try{new ResizeObserver(()=>fitPlayer()).observe($('playerPanel'));}catch{}
for(const name of ['loadedmetadata','playing'])$('audio').addEventListener(name,()=>{fitPlayer();setTimeout(fitPlayer,300);});
function startListening(book){
 select(book);
 void $('audio').play().catch(()=>{$('playerHint').textContent='Toque em play para ouvir.';});
 $('library').hidden=true;$('libraryToggle').setAttribute('aria-expanded','false');
 focusPlayer();
}
const EDITION_META={
 Premium:{ico:'✦',desc:'Vozes emotivas · 3D',cls:'is-premium'},
 Ambientada:{ico:'◎',desc:'Trilha e efeitos',cls:'is-ambient'},
 Normal:{ico:'◦',desc:'Narração limpa',cls:'is-normal'}
};
const pickedEditions=new Map();
let openEditionMenu=null;
function closeEditionMenus(except=null){
 if(openEditionMenu&&openEditionMenu!==except){openEditionMenu.close();openEditionMenu=null;}
}
if(!window.__balituEdMenuBound){
 window.__balituEdMenuBound=true;
 document.addEventListener('click',e=>{if(openEditionMenu&&!openEditionMenu.wrap.contains(e.target))closeEditionMenus();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeEditionMenus();});
}
function audiobookCard(editions,groupKey=''){
 // editions: [{label, book}] — 1 único card por livro, com menu elegante (Premium pré-selecionado por padrão).
 const order={Premium:0,Ambientada:1,Normal:2};
 editions=editions.filter(e=>e.book).sort((a,b)=>(order[a.label]??9)-(order[b.label]??9));
 if(!editions.length)return null;
 const savedLabel=groupKey?pickedEditions.get(groupKey):null;
 // Sem escolha feita: abre na edição que a pessoa ouviu por último (o progresso fica certo no card).
 const ouvida=editions.map(e=>({e,p:readPosition(e.book)})).filter(x=>(Number(x.p.part)||0)>0||(Number(x.p.time)||0)>5).sort((x,y)=>(Number(y.p.updatedAt)||0)-(Number(x.p.updatedAt)||0))[0]?.e;
 let selected=editions.find(e=>e.label===savedLabel)||ouvida||editions.find(e=>e.label==='Premium')||editions[0];
 // Título e série vêm da edição com o nome mais limpo (a Normal, quando existe).
 const meta=bookMeta((editions.find(e=>e.label==='Normal')||selected).book);
 const card=el('article',undefined,'bl-card');card.dataset.livros=editions.map(e=>e.book.id).join(' ');
 const cover=el('img');cover.className='bl-cover';cover.loading='lazy';cover.decoding='async';
 cover.alt='Capa de '+meta.title;cover.src=selected.book.coverUrl+'?v=3';
 const coverBox=el('div',undefined,'bl-cover-box');
 const cine=el('span','C','bl-cine');cine.title='Áudio cinematográfico';cine.setAttribute('aria-label','Áudio cinematográfico');
 coverBox.append(cover,cine);
 const content=el('div',undefined,'bl-content');
 const eyebrow=el('small',meta.eyebrow,'bl-eyebrow');
 const title=el('strong',meta.title,'bl-name');
 const author=el('small',selected.book.author||'','bl-author');
 const edWrap=el('div',undefined,'bl-ed-wrap');
 const edBtn=el('button',undefined,'bl-ed-btn');edBtn.type='button';edBtn.setAttribute('aria-haspopup','listbox');edBtn.setAttribute('aria-expanded','false');
 const edMenu=el('div',undefined,'bl-ed-menu');edMenu.setAttribute('role','listbox');edMenu.hidden=true;
 edWrap.append(edBtn,edMenu);
 const note=el('small','','bl-note');
 const play=el('button','','bl-play');play.type='button';
 let isOpen=false;
 const setOpen=next=>{
  if(next===isOpen)return;
  if(next)closeEditionMenus(ctrl);
  isOpen=next;
  edMenu.classList.remove('drop-up');
  edMenu.hidden=!isOpen;
  if(isOpen){
   const r=edBtn.getBoundingClientRect(),mh=edMenu.offsetHeight||165;
   if(r.bottom+mh+78>(window.visualViewport?.height||window.innerHeight))edMenu.classList.add('drop-up');
  }
  edWrap.classList.toggle('open',isOpen);
  card.classList.toggle('bl-menu-open',isOpen);
  edBtn.setAttribute('aria-expanded',String(isOpen));
  openEditionMenu=isOpen?ctrl:(openEditionMenu===ctrl?null:openEditionMenu);
 };
 const ctrl={wrap:edWrap,close:()=>setOpen(false)};
 const refresh=()=>{
  const b=selected.book,pos=readPosition(b),parts=b.parts||[],ready=parts.filter(p=>p.status==='ready').length;
  const started=(Number(pos.part)||0)>0||(Number(pos.time)||0)>5;
  const ico=el('span','▶','bl-play-ico'),txt=el('span',undefined,'bl-play-txt');ico.setAttribute('aria-hidden','true');
  txt.append(el('b',started?'Continuar':'Começar'),el('small',started?'Parte '+((Number(pos.part)||0)+1)+(parts.length>1?' de '+parts.length:''):(parts.length>1?'Do início · '+parts.length+' partes':'Do início')));
  play.replaceChildren(ico,txt);play.setAttribute('aria-label',started?'Continuar na parte '+((Number(pos.part)||0)+1):'Começar a ouvir');
  play.disabled=!ready;
  note.replaceChildren();if(parts.length&&ready<parts.length)note.append(barraDoLivro(b,ready,parts.length));
  note.hidden=!note.childNodes.length;
  const em=EDITION_META[selected.label]||{ico:'•',desc:'',cls:'is-normal'};
  edBtn.className='bl-ed-btn '+em.cls;
  edBtn.setAttribute('aria-label','Edição de áudio: '+selected.label+'. Toque para trocar');
  const bLeft=el('span',undefined,'bl-ed-btn-left');
  const bIco=el('span',em.ico,'bl-ed-ico');bIco.setAttribute('aria-hidden','true');
  const bTxt=el('span',undefined,'bl-ed-btn-txt');
  bTxt.append(el('em','EDIÇÃO'),el('b',selected.label));
  bLeft.append(bIco,bTxt);
  const bChev=el('span',undefined,'bl-ed-chev');bChev.setAttribute('aria-hidden','true');
  bChev.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';
  edBtn.replaceChildren(bLeft,bChev);
  for(const opt of edMenu.children){
   const on=opt.dataset.label===selected.label;
   opt.classList.toggle('active',on);
   opt.setAttribute('aria-selected',String(on));
  }
  const isPrem=selected.label==='Premium'||b.premium===true;
  cine.hidden=!(isPrem||b.cinematic===true);
  cine.textContent=isPrem?'✦':'C';
  cine.classList.toggle('is-premium',isPrem);
  cine.title=isPrem?'Edição Premium · vozes emotivas + som 3D':'Áudio cinematográfico';
 };
 edBtn.addEventListener('click',e=>{e.stopPropagation();setOpen(!isOpen);});
 for(const e of editions){
  const em=EDITION_META[e.label]||{ico:'•',desc:'',cls:'is-normal'};
  const opt=el('button',undefined,'bl-ed-opt '+em.cls);opt.type='button';opt.setAttribute('role','option');opt.dataset.label=e.label;
  const oIco=el('span',em.ico,'bl-ed-opt-ico');oIco.setAttribute('aria-hidden','true');
  const oTx=el('span',undefined,'bl-ed-opt-tx');
  oTx.append(el('b',e.label),el('small',em.desc));
  const oChk=el('span','✓','bl-ed-opt-chk');oChk.setAttribute('aria-hidden','true');
  opt.append(oIco,oTx,oChk);
  opt.addEventListener('click',ev=>{
   ev.stopPropagation();
   selected=e;
   if(groupKey)pickedEditions.set(groupKey,e.label);
   refresh();
   setOpen(false);
  });
  edMenu.append(opt);
 }
 play.addEventListener('click',()=>startListening(selected.book));
 refresh();
 if(editions.length<2)edWrap.hidden=true;
 content.append(eyebrow,title,author,edWrap,play,note);
 if(groupKey==='rangers:6'&&premiumBookSix&&!editions.some(e=>e.label==='Premium')){
  const {done,total}=premiumBookSix;
  const mixing=premiumBookSix.mixing;
  const progressText=(n,t,mix)=>n.toLocaleString('pt-BR')+' de '+t.toLocaleString('pt-BR')+(mix?' partes mixadas':' falas validadas');
  // Plano Premium do Livro 6: falas, partes mixadas e uma publicação.
  const units=mixing?1420+done:done;
  const planned=mixing?1420+total+1:total+39+1;
  const percent=Math.floor(100*units/planned);
  const production=el('button',undefined,'bl-premium-progress');
  production.type='button';
  production.setAttribute('aria-haspopup','dialog');
  production.addEventListener('click',async()=>{
   const dialog=el('dialog',undefined,'bl-production-dialog');
   dialog.setAttribute('aria-label','Produção Premium do Livro 6');
   const scene=el('div',undefined,'bl-production-scene');
   const close=el('button','Fechar');
   close.type='button';
   close.addEventListener('click',()=>dialog.close());
   const count=progressText(done,total,mixing);
   const remaining=total-done;
   const pending=el('ul');
   if(remaining>0)pending.append(el('li',mixing?'Partes aguardando mixagem: '+remaining:'Falas aguardando validação: '+remaining));
   pending.append(el('li','Disponibilizar a edição Premium na biblioteca.'));
   const activity=el('p','Consultando atividade…','bl-current-task');
   const summary=el('p','RTX 5080 · '+count);
   dialog.append(el('h2','Cerco a Macindaw · Premium'),summary,scene,el('h3','Tarefas da produção'),activity,pending,close);
   document.body.append(dialog);
   let stop,timer;
   dialog.addEventListener('close',()=>{clearTimeout(timer);stop?.();dialog.remove();production.focus();},{once:true});
   dialog.showModal();
   try{
    await import('/graficos.js?v=reader-castelo-2');
    if(dialog.open)stop=window.balituDesenharCastelo(scene,[{nome:'Livro 6',total,pronto:done,legenda:count}],{chapeu:true});
   }catch{scene.textContent='Não foi possível carregar a animação.';}
   let lastCount=count;
   async function refreshActivity(){
    try{
     const response=await fetch('/api/status?graficos=1',{cache:'no-store'});
     if(!response.ok)throw Error();
     const task=(await response.json()).tarefas?.find(t=>t.id==='livro6-premium-5080');
     if(!task)throw Error();
     if(!dialog.open)return;
     const updated=Number(task.atualizadoEm);
     const stale=!updated||Date.now()-updated>300000;
     activity.dataset.active=String(!stale&&task.estado==='andamento');
     const when=updated?' · '+new Date(updated).toLocaleTimeString('pt-BR'):'';
     activity.textContent=task.estado==='ok'?'Produção concluída':(stale?'Último registro':'Atividade informada')+when+' — '+(task.detalhe||task.estado);
     if(task.estado==='ok')pending.replaceChildren();
     if(Number.isInteger(task.feito)&&Number.isInteger(task.total)&&task.total>0){
      const n=Math.min(task.total,Math.max(0,task.feito));
      const mix=/mixagem|mixa[nrd]/i.test(task.detalhe||'');
      const label=progressText(n,task.total,mix);
      if(label!==lastCount){
       summary.textContent='RTX 5080 · '+label;
       pending.replaceChildren();
       if(n<task.total&&task.estado!=='ok')pending.append(el('li',(mix?'Partes aguardando mixagem: ':'Falas aguardando validação: ')+(task.total-n).toLocaleString('pt-BR')));
       if(task.estado!=='ok')pending.append(el('li','Disponibilizar a edição Premium na biblioteca.'));
       stop?.();
       stop=window.balituDesenharCastelo?.(scene,[{nome:'Livro 6',total:task.total,pronto:n,legenda:label}],{chapeu:true});
       lastCount=label;
      }
     }
    }catch{activity.dataset.active='false';activity.textContent='Atividade atual indisponível.';}
    if(dialog.open)timer=setTimeout(refreshActivity,30000);
   }
   if(dialog.open)void refreshActivity();
  });
  const caption=el('div',undefined,'bl-premium-progress-label');
  caption.append(el('span','Produção Premium · total'),el('strong',percent+'%'));
  const bar=el('progress');
  bar.max=planned;bar.value=units;
  bar.setAttribute('aria-label','Progresso total da produção Premium');
  bar.setAttribute('aria-valuetext',percent+'% do total');
  const track=el('div',undefined,'bl-premium-energy');
  const fill=el('span',undefined,'bl-premium-energy-fill');
  fill.style.width=(100*units/planned)+'%';
  fill.hidden=units===0;
  fill.setAttribute('aria-hidden','true');
  track.append(fill,bar);
  production.title='Ver animação da produção';
  production.append(caption,track,el('small',progressText(done,total,mixing)));
  content.append(production);
 }
 card.append(coverBox,content);
 return card;
}
// ---------- Áudio curto (2026-12-13): tocar sozinho, menu ⋮ (baixar, compartilhar, excluir) e prazo de 1 dia ----------
function tocarSozinho(){try{return localStorage.getItem('balito-tocar-sozinho')!=='0';}catch{return true;}}
function caixaTocarSozinho(){
 const botao=$('voiceContinue');if(!botao||$('tocarSozinho'))return;
 const l=document.createElement('label');l.className='tocar-sozinho';l.style.cssText='display:flex;align-items:center;justify-content:center;gap:10px;margin:10px 0 0;font:600 15px system-ui,sans-serif;color:#dfe6ff;cursor:pointer';
 const c=document.createElement('input');c.type='checkbox';c.id='tocarSozinho';c.checked=tocarSozinho();c.style.cssText='width:22px;height:22px;accent-color:#c84cff';
 c.addEventListener('change',()=>{try{localStorage.setItem('balito-tocar-sozinho',c.checked?'1':'0');}catch{}});
 l.append(c,document.createTextNode('Tocar sozinho quando ficar pronto'));botao.after(l);
}
caixaTocarSozinho();
function prazoCurto(item){const h=Math.max(0,Math.ceil((Number(item.created||0)+86400000-Date.now())/3600000));return h<=1?'apaga em menos de 1 h':'apaga em '+h+' h';}
async function arquivoDoAudio(item){
 const r=await fetch(base+'/audio/'+item.id+'?part=0',{cache:'no-store'});if(!r.ok)throw new Error('Não consegui pegar o áudio. Veja se o computador está ligado.');
 const nome=(String(item.title||'audio').replace(/[\\/:*?"<>|]+/g,'-').trim()||'audio')+'.mp3';
 return new File([await r.blob()],nome,{type:'audio/mpeg'});
}
async function baixarCurto(item){status('Preparando o download…');const f=await arquivoDoAudio(item);const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);status('Áudio baixado: '+f.name);}
async function compartilharCurto(item){const f=await arquivoDoAudio(item);if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:item.title});}catch(e){if(e?.name!=='AbortError')throw e;}return;}const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.append(a);a.click();a.remove();status('Este aparelho não compartilha arquivos direto: o áudio foi baixado para você enviar.');}
async function excluirCurto(item){if(!confirm('Excluir "'+item.title+'"? Não dá para desfazer.'))return;await post('/delete/'+item.id);items=items.filter(i=>i.id!==item.id);if(current?.id===item.id){pause();current=null;stage('start');}document.getElementById('curtoMenuPlayer')?.remove();status('Áudio excluído.');await loadLibrary();}
function menuCurto(item,dono){
 const btn=el('button','⋮','bl-reading-menu');btn.type='button';btn.setAttribute('aria-label','Opções de '+item.title);btn.setAttribute('aria-haspopup','menu');
 btn.style.cssText='border:0;background:transparent;color:inherit;font:900 26px/1 system-ui,sans-serif;padding:6px 12px;cursor:pointer;border-radius:10px';
 btn.addEventListener('click',e=>{e.stopPropagation();document.querySelector('.bl-curto-menu')?.remove();
  const m=document.createElement('div');m.className='bl-curto-menu';m.setAttribute('role','menu');
  m.style.cssText='position:fixed;z-index:99999;min-width:190px;background:#151a35;border:1px solid #ffffff2a;border-radius:14px;padding:6px;box-shadow:0 14px 34px #000b;display:grid;gap:2px';
  for(const [txt,fn] of [['⬇ Baixar',baixarCurto],['↗ Compartilhar',compartilharCurto],['🗑 Excluir',excluirCurto]]){const o=document.createElement('button');o.type='button';o.setAttribute('role','menuitem');o.textContent=txt;o.style.cssText='text-align:left;border:0;background:transparent;color:'+(fn===excluirCurto?'#ff8a9a':'#fff')+';font:600 15px system-ui,sans-serif;padding:12px 14px;border-radius:10px;cursor:pointer';o.addEventListener('click',async ev=>{ev.stopPropagation();m.remove();try{await fn(item);}catch(err){status(err.message);}});m.append(o);}
  document.body.append(m);const r=btn.getBoundingClientRect();m.style.top=Math.min(innerHeight-m.offsetHeight-8,r.bottom+4)+'px';m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,r.right-m.offsetWidth))+'px';
  setTimeout(()=>document.addEventListener('click',()=>m.remove(),{once:true}),0);});
 dono.append(btn);return btn;
}
// No player: o ⋮ aparece ao lado do título quando o que está tocando é um áudio curto.
function menuNoPlayer(){document.getElementById('curtoMenuPlayer')?.remove();if(!current?.immediate||current.status!=='ready')return;const alvo=document.getElementById('newReading');if(!alvo)return;const caixa=document.createElement('div');caixa.id='curtoMenuPlayer';caixa.style.cssText='display:flex;align-items:center;justify-content:center;gap:6px;margin:8px 0;color:#cfd6ff;font:600 14px system-ui,sans-serif';caixa.append(document.createTextNode('Opções do áudio · '+prazoCurto(current)));menuCurto(current,caixa);alvo.before(caixa);}
function readingRow(item){
 const row=el('article',undefined,'bl-reading');if(item.status==='ready')row.dataset.livros=item.id;
 const info=el('div',undefined,'bl-reading-info');
 info.append(el('strong',item.title));
 const ready=item.status==='ready';
 info.append(el('small',item.status==='failed'?'Falhou · toque em ↻ para retomar':ready?(item.parts?.length>1&&(item.readyPercent||0)<100?(item.readyPercent||0)+'% pronto':'Pronto para ouvir'):Math.round(item.parts?.length?(item.parts.find(p=>p.status!=='ready')?.progress||0):(item.progress||0))+'% · '+(item.parts?.find(p=>p.status!=='ready')?.message||item.message||'Preparando…')));
 row.append(info);
 if(ready&&item.immediate)info.append(el('small',prazoCurto(item)));
 if(ready){const b=el('button','▶','bl-reading-play');b.type='button';b.setAttribute('aria-label','Ouvir '+item.title);b.addEventListener('click',e=>{e.stopPropagation();startListening(item);});row.append(b);info.addEventListener('click',()=>startListening(item));}
 if(item.status==='failed'&&item.parts){const r=el('button','↻','bl-reading-play');r.type='button';r.setAttribute('aria-label','Retomar '+item.title);r.addEventListener('click',async()=>{try{await post('/prepare/'+item.id);waiting=item.id;progress(item.title,'Retomando a preparação…');await load();}catch(e){status(e.message);}});row.append(r);}
 // Excluir e MP3 dos audiolivros ficam só na página Status (2026-12-05). O áudio curto tem o próprio menu ⋮ (2026-12-13).
 if(ready&&item.immediate)menuCurto(item,row);
 return row;
}
function libraryStyle(){
 if(document.getElementById('bl-style'))return;
 const st=document.createElement('style');st.id='bl-style';
 st.textContent='#blLibrary{margin-top:6px;min-width:0;max-width:100%}.bl-shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(190px,100%),1fr));gap:18px;min-width:0;max-width:100%}.bl-card{min-width:0;box-sizing:border-box;position:relative;display:flex;flex-direction:column;background:linear-gradient(180deg,#221a3d,#161230);border:1px solid #ffffff1c;border-radius:20px;padding:12px;box-shadow:0 12px 30px #0006;transition:transform .18s,border-color .18s;overflow:visible}.bl-card:hover{transform:translateY(-3px);border-color:#b48cff55}.bl-card.bl-menu-open{z-index:40;transform:none;border-color:rgba(246,199,90,.42)}.bl-cover{display:block;width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:12px;background:#120f26;box-shadow:0 8px 22px #0008}.bl-cover-box{position:relative}.bl-cine{position:absolute;top:7px;right:7px;width:21px;height:21px;border-radius:50%;display:grid;place-items:center;font:900 11px/1 system-ui,sans-serif;color:#fff8d6;background:radial-gradient(circle at 35% 30%,#ffe9a3,#f5b301 55%,#b86e00);box-shadow:0 0 6px #ffd24a,0 0 14px #ffb30099;text-shadow:0 0 4px #fff;animation:blCine 2.4s ease-in-out infinite;pointer-events:auto}.bl-cine.is-premium{width:23px;height:23px;font-size:12px;color:#1b1200;text-shadow:none;background:linear-gradient(135deg,#fff0b3,#f5c13b 55%,#d48a00)}.bl-cine[hidden]{display:none}@keyframes blCine{0%,100%{box-shadow:0 0 5px #ffd24a,0 0 10px #ffb30077}50%{box-shadow:0 0 9px #ffe27a,0 0 20px #ffc300cc}}.bl-content{display:flex;flex-direction:column;flex:1;min-width:0;overflow-wrap:anywhere;padding:12px 4px 2px}.bl-eyebrow{font-size:11px;font-weight:800;letter-spacing:.14em;color:#c9b8ff;opacity:.85}.bl-name{font-size:17px;line-height:1.25;margin:6px 0 4px;color:#fff}.bl-author{font-size:13px;color:#b9b3d1}'
  +'.bl-ed-wrap{position:relative;margin:12px 0 0}.bl-ed-wrap[hidden]{display:none}'
  +'.bl-ed-btn{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.03));color:#eef1ff;cursor:pointer;text-align:left;backdrop-filter:blur(8px);transition:border-color .18s,background .18s,box-shadow .18s}'
  +'.bl-ed-btn:hover{border-color:rgba(255,255,255,.32);background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.05))}'
  +'.bl-ed-btn.is-premium{border-color:rgba(246,199,90,.52);background:linear-gradient(135deg,rgba(245,193,59,.18),rgba(20,16,38,.78));box-shadow:inset 0 1px 0 rgba(255,235,168,.22),0 4px 14px rgba(245,180,30,.12)}'
  +'.bl-ed-btn.is-premium:hover{border-color:rgba(255,216,115,.78);box-shadow:inset 0 1px 0 rgba(255,235,168,.3),0 6px 18px rgba(245,180,30,.2)}'
  +'.bl-ed-btn.is-ambient{border-color:rgba(158,132,255,.45);background:linear-gradient(135deg,rgba(130,104,255,.18),rgba(20,16,38,.72))}'
  +'.bl-ed-btn-left{display:flex;align-items:center;gap:8px;min-width:0}'
  +'.bl-ed-ico{flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;font-size:12px;line-height:1;background:rgba(255,255,255,.1);color:#fff}'
  +'.bl-ed-btn.is-premium .bl-ed-ico{background:linear-gradient(135deg,#ffe58f,#f0ad1a);color:#1a1100;box-shadow:0 0 10px rgba(245,193,59,.45)}'
  +'.bl-ed-btn.is-ambient .bl-ed-ico{background:linear-gradient(135deg,#a98cff,#6a5cff);color:#fff}'
  +'.bl-ed-btn-txt{display:flex;flex-direction:column;min-width:0;line-height:1.1}'
  +'.bl-ed-btn-txt em{font-style:normal;font-size:9px;font-weight:800;letter-spacing:.12em;color:rgba(255,255,255,.58)}'
  +'.bl-ed-btn.is-premium .bl-ed-btn-txt em{color:rgba(255,224,138,.78)}'
  +'.bl-ed-btn-txt b{font-size:13px;font-weight:750;color:#fff;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  +'.bl-ed-btn.is-premium .bl-ed-btn-txt b{color:#ffe699}'
  +'.bl-ed-chev{flex:none;display:grid;place-items:center;color:rgba(255,255,255,.72);transition:transform .2s cubic-bezier(.2,.8,.2,1)}'
  +'.bl-ed-wrap.open .bl-ed-chev{transform:rotate(180deg)}'
  +'.bl-ed-menu{position:absolute;left:0;right:0;width:100%;min-width:0;box-sizing:border-box;top:calc(100% + 6px);z-index:50;display:grid;gap:3px;padding:5px;border-radius:14px;background:rgba(13,15,28,.97);border:1px solid rgba(255,255,255,.18);box-shadow:0 18px 40px rgba(0,0,0,.72),0 0 0 1px rgba(255,255,255,.06);backdrop-filter:blur(16px);animation:blEdPop .14s cubic-bezier(.2,.8,.2,1);overflow:hidden}'
  +'.bl-ed-menu.drop-up{top:auto;bottom:calc(100% + 6px)}'
  +'.bl-ed-menu[hidden]{display:none}'
  +'@keyframes blEdPop{from{opacity:0;transform:translateY(-4px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}'
  +'.bl-ed-opt{position:relative;box-sizing:border-box;display:flex;align-items:center;gap:7px;width:100%;min-width:0;max-width:100%;overflow:hidden;border:1px solid transparent;border-radius:10px;padding:7px;background:transparent;color:#e7e9f7;text-align:left;cursor:pointer;transition:background .14s,border-color .14s}'
  +'.bl-ed-opt:hover{background:rgba(255,255,255,.08)}'
  +'.bl-ed-opt.active{background:rgba(255,255,255,.11);border-color:rgba(255,255,255,.16)}'
  +'.bl-ed-opt.is-premium.active{background:linear-gradient(135deg,rgba(245,193,59,.2),rgba(245,193,59,.07));border-color:rgba(246,199,90,.42)}'
  +'.bl-ed-opt.is-ambient.active{background:linear-gradient(135deg,rgba(130,104,255,.22),rgba(130,104,255,.07));border-color:rgba(158,132,255,.4)}'
  +'.bl-ed-opt-ico{flex:none;width:21px;height:21px;border-radius:7px;display:grid;place-items:center;font-size:11px;background:rgba(255,255,255,.08);color:#cfd4ec}'
  +'.bl-ed-opt.is-premium .bl-ed-opt-ico{background:linear-gradient(135deg,#ffe58f,#f0ad1a);color:#1a1100}'
  +'.bl-ed-opt.is-ambient .bl-ed-opt-ico{background:rgba(138,112,255,.28);color:#d7ccff}'
  +'.bl-ed-opt-tx{flex:1 1 0;min-width:0;overflow:hidden;display:flex;flex-direction:column;line-height:1.15}'
  +'.bl-ed-opt-tx b{display:block;font-size:12.5px;font-weight:750;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  +'.bl-ed-opt.is-premium .bl-ed-opt-tx b{color:#ffe699}'
  +'.bl-ed-opt-tx small{display:block;font-size:10px;color:rgba(218,223,245,.68);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  +'.bl-ed-opt-chk{flex:none;display:none;font-size:11px;font-weight:900;color:#5fdcff;margin-left:2px}'
  +'.bl-ed-opt.is-premium .bl-ed-opt-chk{color:#ffd666}'
  +'.bl-ed-opt.active .bl-ed-opt-chk{display:block}'
  +'html[data-tema="claro"] .bl-ed-btn{background:linear-gradient(135deg,#f6f7fc,#eceff8);border-color:rgba(24,28,58,.15);color:#171a2b}'
  +'html[data-tema="claro"] .bl-ed-btn.is-premium{background:linear-gradient(135deg,#fff7df,#f9ebc2);border-color:rgba(196,138,14,.45);box-shadow:0 3px 10px rgba(196,138,14,.14)}'
  +'html[data-tema="claro"] .bl-ed-btn-txt em{color:#666e8a}html[data-tema="claro"] .bl-ed-btn-txt b{color:#171a2b}html[data-tema="claro"] .bl-ed-btn.is-premium .bl-ed-btn-txt b{color:#7a4e00}html[data-tema="claro"] .bl-ed-chev{color:#4b5270}'
  +'html[data-tema="claro"] .bl-ed-menu{background:rgba(255,255,255,.98);border-color:rgba(24,28,58,.14);box-shadow:0 16px 36px rgba(18,22,48,.18)}'
  +'html[data-tema="claro"] .bl-ed-opt{color:#171a2b}html[data-tema="claro"] .bl-ed-opt:hover{background:#f1f3fa}html[data-tema="claro"] .bl-ed-opt-tx b{color:#171a2b}html[data-tema="claro"] .bl-ed-opt.is-premium .bl-ed-opt-tx b{color:#7a4e00}html[data-tema="claro"] .bl-ed-opt-tx small{color:#606884}'
  +'.bl-play-txt b{white-space:nowrap}@media(max-width:430px){.bl-play{gap:7px!important;padding:7px 8px 7px 7px!important}.bl-play-ico{width:28px!important;height:28px!important}.bl-play-txt b{font-size:14px!important}}#libraryToggle{white-space:nowrap;flex:none;padding-right:18px!important}'
  +'.bl-play{margin-top:auto;display:flex;align-items:center;gap:10px;width:100%;border:0;border-radius:16px;padding:9px 12px 9px 9px;text-align:left;background:#000!important;color:#fff!important;cursor:pointer;border:1px solid rgba(255,255,255,.16)!important;box-shadow:0 8px 20px rgba(0,0,0,.45)!important;transition:transform .15s,box-shadow .15s,filter .15s}.bl-play:hover{transform:translateY(-1px);background:#161616!important;box-shadow:0 10px 26px rgba(0,0,0,.55)!important}.bl-play:active{transform:translateY(0)}.bl-play:disabled{opacity:.5;cursor:default;transform:none}.bl-play-ico{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#fff!important;color:#000!important;font-size:13px;padding-left:2px;box-shadow:0 2px 8px rgba(0,0,0,.2)}.bl-play-txt{display:flex;flex-direction:column;min-width:0;line-height:1.15;text-shadow:0 1px 2px rgba(0,0,0,.28)}.bl-play-txt b{font-size:15px;font-weight:800;color:#fff!important}.bl-play-txt small{font-size:12px;font-weight:600;color:rgba(255,255,255,.8)!important;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bl-content .bl-ed-wrap+.bl-play,.bl-content .bl-ed-wrap[hidden]+.bl-play{margin-top:10px}.bl-note{display:block;margin-top:8px;font-size:12px;color:#a9a3c4}.bl-title{font-size:19px;margin:34px 0 12px;}.bl-readings-section .bl-title{margin-top:28px;}.bl-title{font-weight:800;color:#fff}.bl-readings-section{min-width:0;max-width:100%;box-sizing:border-box;margin-bottom:28px}.bl-readings{display:grid;gap:8px;grid-template-columns:minmax(0,1fr);min-width:0}.bl-reading{min-width:0;box-sizing:border-box;cursor:pointer}.bl-reading{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:#ffffff0a;border:1px solid #ffffff14}.bl-reading-info{flex:1;min-width:0}.bl-reading-info strong{display:block;font-size:14px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bl-reading-info small{display:block;font-size:12px;color:#a9a3c4;margin-top:2px}.bl-reading-play,.bl-reading-remove{flex:none;width:38px;height:38px;border-radius:50%;border:0;display:grid;place-items:center;font-size:15px;cursor:pointer;padding:0;line-height:1}.bl-reading-play{background:#f1ecff;color:#1b1535}.bl-reading-remove{background:transparent;color:#cfc9e6;opacity:.6;font-size:20px}.bl-reading-remove:hover{opacity:1}@media(max-width:520px){.bl-shelf{grid-template-columns:repeat(2,1fr);gap:12px}.bl-card{padding:9px;border-radius:16px}.bl-name{font-size:15px}.bl-ed-btn{padding:6px 8px}.bl-ed-ico{width:21px;height:21px;font-size:11px}.bl-ed-btn-txt b{font-size:12px}.bl-ed-opt{padding:6px;gap:6px}.bl-ed-opt-ico{width:19px;height:19px;font-size:10px}.bl-ed-opt-tx b{font-size:11.5px}.bl-ed-opt-tx small{font-size:9.5px}}';
 document.head.append(st);
}
function render(){
 libraryStyle();
 closeEditionMenus();
 const old=$('items');old.replaceChildren();old.style.display='none';
 let list=document.getElementById('blLibrary');if(!list){list=el('div',undefined,'bl-root');list.id='blLibrary';old.after(list);}list.replaceChildren();
 const readings=readingsSection();readings.replaceChildren();
 const shared=items.filter(i=>i.shared&&!hiddenBooks.has(i.id)),mine=items.filter(i=>!i.shared);
 if(!shared.length&&!mine.length){list.append(el('p','Suas leituras aparecerão aqui.','empty'));syncReadings();return;}
 // Audiolivros: 1 único card por livro com menu das 3 edições (Premium, Ambientada, Normal) — Premium padrão.
 const used=new Set(),cards=[],byGroup=new Map();
 for(const r of rangerEditions){
  const premium=r.premium?shared.find(b=>b.id===r.premium):null,ambient=r.ambient?shared.find(b=>b.id===r.ambient):null,normal=r.normal?shared.find(b=>b.id===r.normal):null;
  if(!premium&&!ambient&&!normal)continue;if(r.premium)used.add(r.premium);if(r.ambient)used.add(r.ambient);if(r.normal)used.add(r.normal);
  const eds=[];if(premium)eds.push({label:'Premium',book:premium});if(ambient)eds.push({label:'Ambientada',book:ambient});if(normal)eds.push({label:'Normal',book:normal});
  const m=bookMeta(normal||premium||ambient),gKey='rangers:'+r.number;
  const entry={key:[m.series.toLowerCase(),r.number],groupKey:gKey,editions:eds};
  cards.push(entry);byGroup.set(gKey,entry);byGroup.set((m.series.toLowerCase()||'')+'|'+m.title.toLowerCase(),entry);
 }
 for(const b of shared){
  if(used.has(b.id))continue;
  const m=bookMeta(b),label=b.premium||/\bpremium\b/i.test(b.title||'')?'Premium':(b.ambient?'Ambientada':'Normal');
  const gByNum=m.series&&m.number?m.series.toLowerCase()+':'+m.number:'';
  const gByTitle=(m.series.toLowerCase()||'')+'|'+m.title.toLowerCase();
  const existing=(gByNum&&byGroup.get(gByNum))||byGroup.get(gByTitle);
  if(existing&&!existing.editions.some(e=>e.label===label)){existing.editions.push({label,book:b});continue;}
  const gKey=gByNum||gByTitle||b.id;
  const entry={key:[m.series.toLowerCase()||'~',m.number||999,m.title.toLowerCase()],groupKey:gKey,editions:[{label,book:b}]};
  cards.push(entry);if(gByNum)byGroup.set(gByNum,entry);byGroup.set(gByTitle,entry);
 }
 cards.sort((x,y)=>String(x.key[0]).localeCompare(String(y.key[0]))||(x.key[1]-y.key[1])||String(x.key[2]||'').localeCompare(String(y.key[2]||'')));
 for(const c of cards){const ids=c.editions.map(e=>e.book.id);for(const id of ids)edicoesDoLivro.set(id,ids);}
 // Série com 2 livros ou mais vira uma coletânea: um card só na biblioteca; tocando nele aparecem os livros dela.
 const series=new Map();
 for(const c of cards){const k=c.key[0];if(k&&k!=='~')series.set(k,[...(series.get(k)||[]),c]);}
 const colecoes=new Map([...series].filter(([,g])=>g.length>1));
 if(openCollection&&!colecoes.has(openCollection))openCollection=null;
 if(cards.length){
  const shelf=el('div',undefined,'bl-shelf'),shown=new Set();
  const bookCard=c=>{const card=audiobookCard(c.editions,c.groupKey);if(card){card.dataset.livro=String(c.groupKey||'');shelf.append(card);}};
  if(openCollection){
   list.append(collectionHead(colecoes.get(openCollection)));
   for(const c of colecoes.get(openCollection))bookCard(c);
  }else for(const c of cards){
   const k=c.key[0];
   if(!colecoes.has(k)){bookCard(c);continue;}
   if(!shown.has(k)){shown.add(k);shelf.append(collectionCard(k,colecoes.get(k)));}
  }
  list.append(shelf);
 }
 cardsDeProducao();
 // Leituras comuns (texto em áudio): lista separada e discreta.
 if(mine.length){
  readings.append(el('h3','Suas leituras','bl-title'));
  const box=el('div',undefined,'bl-readings');
  for(const item of mine.sort((a,b)=>(b.created||0)-(a.created||0)))box.append(readingRow(item));
  readings.append(box);
 }
 syncReadings();
}
// ---------- Coletâneas: uma série inteira num card só ----------
let openCollection=null;
const editionOrder={Premium:0,Ambientada:1,Normal:2};
const mainEdition=c=>[...c.editions].sort((a,b)=>(editionOrder[a.label]??9)-(editionOrder[b.label]??9))[0].book;
const mostCommon=values=>{const n=new Map();for(const v of values.filter(Boolean))n.set(v,(n.get(v)||0)+1);return [...n].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';};
function collectionInfo(group){
 // "Rangers: Ordem dos Arqueiros - Livro 1" e "Rangers · Ordem dos Arqueiros · Livro 4" são a mesma série.
 const name=mostCommon(group.flatMap(c=>c.editions.map(e=>String(e.book.series||'').replace(/\s*(?:[·:\-–]\s*)?livro\s*\d+\s*$/i,'').replace(/\s*(?::|\s-\s|–)\s*/g,' · ').trim())))||bookMeta(mainEdition(group[0])).series;
 const author=mostCommon(group.map(c=>mainEdition(c).author));
 const seconds=group.reduce((s,c)=>s+(mainEdition(c).parts||[]).reduce((a,p)=>a+(Number(p.duration)||0),0),0);
 // Livro ouvido por último, em qualquer edição.
 let last=null;
 for(const c of group)for(const e of c.editions){const p=readPosition(e.book),at=Number(p.updatedAt)||0;if(((Number(p.part)||0)>0||(Number(p.time)||0)>5)&&(!last||at>last.at))last={at,entry:c};}
 const lastMeta=last&&bookMeta(mainEdition(last.entry));
 return {name,author,seconds,last:lastMeta?.number?lastMeta:null};
}
const livros=n=>n+(n===1?' livro':' livros');
function horas(seconds){const h=Math.round(seconds/3600);return h>=1?h+' h de áudio':Math.max(1,Math.round(seconds/60))+' min de áudio';}
function collectionCard(key,group){
 const info=collectionInfo(group);
 const card=el('article',undefined,'bl-card bl-col-card');card.dataset.colecao=key;card.dataset.livros=group.flatMap(c=>(c.editions||[]).map(e=>e.book?.id).filter(Boolean)).join(' ');
 card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Abrir a coletânea '+info.name+', '+livros(group.length));
 const stack=el('div',undefined,'bl-cover-box bl-col-stack');
 for(const [i,c] of group.slice(0,3).entries()){const img=el('img');img.className='bl-col-capa bl-col-capa-'+i;img.loading='lazy';img.decoding='async';img.alt=i?'':'Capas da coletânea '+info.name;img.src=mainEdition(c).coverUrl+'?v=3';stack.prepend(img);}
 const badge=el('span',undefined,'bl-col-count');badge.append(el('b',String(group.length)),el('small',group.length===1?'livro':'livros'));stack.append(badge);
 const content=el('div',undefined,'bl-content');
 const open=el('button',undefined,'bl-play bl-col-open');open.type='button';open.tabIndex=-1;
 const ico=el('span',undefined,'bl-play-ico');ico.setAttribute('aria-hidden','true');
 ico.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16.5 4.5l3.5 1-4 14.5-3.5-1z"/></svg>';
 const txt=el('span',undefined,'bl-play-txt');txt.append(el('b','Abrir'),el('small','Ver livros'));
 open.append(ico,txt);
 const where=el('small',info.last?'Parou no Livro '+info.last.number+' · '+info.last.title:'Comece pelo Livro 1','bl-col-last');
 content.append(el('small','COLETÂNEA · '+livros(group.length).toUpperCase(),'bl-eyebrow'),el('strong',info.name,'bl-name'),el('small',info.author,'bl-author'),where,open);
 card.append(stack,content);
 card.addEventListener('click',()=>openColecao(key));
 card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openColecao(key);}});
 return card;
}
function collectionHead(group){
 const info=collectionInfo(group),head=el('div',undefined,'bl-col-head');
 const back=el('button',undefined,'bl-col-back');back.type='button';back.append(el('span','←'),document.createTextNode(' Biblioteca'));back.addEventListener('click',closeColecao);
 const title=el('div',undefined,'bl-col-title');
 title.append(el('small','COLETÂNEA · '+livros(group.length).toUpperCase(),'bl-eyebrow'),el('h3',info.name),el('p',[info.author,horas(info.seconds),info.last?'parou no Livro '+info.last.number:''].filter(Boolean).join(' · ')));
 head.append(back,title);
 return head;
}
function libraryTop(){const box=document.getElementById('blLibrary');if(box)window.scrollTo({top:Math.max(0,box.getBoundingClientRect().top+window.scrollY-90),behavior:'smooth'});}
function openColecao(key){
 closeEditionMenus();openCollection=key;
 // O botão Voltar do celular fecha a coletânea em vez de sair do Reader.
 try{history.pushState({blColecao:key},'');}catch{}
 render();libraryTop();
}
function closeColecao(){
 if(history.state?.blColecao){history.back();return;}
 const key=openCollection;openCollection=null;render();showCollectionCard(key);
}
function showCollectionCard(key){const card=key&&[...document.querySelectorAll('.bl-col-card')].find(c=>c.dataset.colecao===key);if(card){card.scrollIntoView({block:'center'});card.focus({preventScroll:true});}}
window.addEventListener('popstate',e=>{
 const key=e.state?.blColecao||null;if(key===openCollection)return;
 const before=openCollection;openCollection=key;render();
 if(key)libraryTop();else showCollectionCard(before);
});
(function(){
 const st=document.createElement('style');
 st.textContent='.bl-col-card{cursor:pointer}.bl-col-card:focus-visible{outline:2px solid #b69cff;outline-offset:3px}'
  // Capas empilhadas, como uma caixa de livros: a do Livro 1 na frente.
  +'.bl-col-stack{aspect-ratio:2/3;width:100%}.bl-col-capa{position:absolute;width:84%;height:88%;object-fit:cover;border-radius:12px;background:#120f26;box-shadow:0 8px 22px #0009;border:1px solid #ffffff1f}'
  +'.bl-col-capa-0{left:0;top:12%}.bl-col-capa-1{left:8%;top:6%;filter:brightness(.62)}.bl-col-capa-2{left:16%;top:0;filter:brightness(.42)}'
  +'.bl-col-card:hover .bl-col-capa-1{transform:translate(2px,-2px)}.bl-col-card:hover .bl-col-capa-2{transform:translate(4px,-4px)}.bl-col-capa{transition:transform .2s}'
  +'.bl-col-count{position:absolute;right:4px;bottom:6px;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;width:50px;height:50px;border-radius:50%;background:linear-gradient(135deg,#b69cff,#6a5cff);color:#fff;box-shadow:0 6px 16px #0008,0 0 0 3px #161230;line-height:1}'
  +'.bl-col-count b{font-size:19px;font-weight:900}.bl-col-count small{font-size:9px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;margin-top:2px}'
  +'.bl-col-last{display:block;margin-top:8px;font-size:12.5px;line-height:1.35;color:#c9b8ff}html[data-tema="claro"] .bl-col-last{color:#5b45c9}.bl-col-open{margin-top:12px}.bl-col-card .bl-content{flex:1}'
  // Topo da coletânea aberta.
  +'.bl-col-head{display:flex;flex-direction:column;align-items:flex-start;gap:12px;margin:4px 0 18px}'
  +'.bl-col-back{display:inline-flex;align-items:center;gap:6px;border:1px solid #ffffff2b;background:#ffffff12;color:inherit;border-radius:999px;padding:8px 15px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}.bl-col-back:hover{background:#ffffff22}.bl-col-back:focus-visible{outline:2px solid #b69cff;outline-offset:2px}'
  +'.bl-col-title h3{margin:4px 0 4px;font-size:24px;line-height:1.2}.bl-col-title p{margin:0;font-size:14px;opacity:.75}'
  +'html[data-tema="claro"] .bl-col-back{border-color:#181c3a26;background:#181c3a0d}html[data-tema="claro"] .bl-col-count{box-shadow:0 6px 16px #0003,0 0 0 3px #fff}';
 document.head.append(st);
})();
// "Suas leituras" fica numa seção própria, logo abaixo da Produção de audiolivros.
function readingsSection(){
 let sec=document.getElementById('blReadings');
 if(!sec){sec=document.createElement('section');sec.id='blReadings';sec.className='bl-readings-section';$('library').after(sec);
  new MutationObserver(syncReadings).observe($('library'),{attributes:true,attributeFilter:['hidden']});}
 return sec;
}
function syncReadings(){const sec=document.getElementById('blReadings');if(sec)sec.hidden=$('library').hidden||!sec.childElementCount;}
// ---------- Biblioteca guardada no aparelho: aparece na hora e se atualiza por trás (2026-12-12) ----------
const GUARDADA='balito-biblioteca';
let desenhada='',buscando=null,prontosVistos=null;
// Cada conta só enxerga a própria lista guardada.
function contaAtual(){let email='';try{email=localStorage.getItem('bal-nuvem-email')||'';}catch{}return String(email||window.BALITU_READER_CONTA||'').trim().toLowerCase();}
function guardarBiblioteca(){const conta=contaAtual();if(!conta)return;try{localStorage.setItem(GUARDADA,JSON.stringify({conta,em:Date.now(),items}));}catch{}}
function desenhar(){const novo=JSON.stringify([items,premiumBookSix]);if(novo!==desenhada||!document.getElementById('blLibrary')){desenhada=novo;render();}pintarNovos();renderContinue();}
function mostrarGuardada(){
 let g=null;try{g=JSON.parse(localStorage.getItem(GUARDADA));}catch{}
 const conta=contaAtual();
 if(!conta||g?.conta!==conta||!Array.isArray(g.items)||!g.items.length)return;
 items=g.items;desenhar();
}
// Áudio que acabou de ficar pronto entra na lista na mesma hora, sem esperar a próxima consulta.
function porNaBiblioteca(job){const i=items.findIndex(x=>x.id===job.id);if(i>=0)items[i]=job;else items=[job,...items];guardarBiblioteca();desenhar();}
// % escrito, além da barrinha, e o último valor guardado para a tela voltar já preenchida.
function mostrarPorcento(titulo,texto,pct){
 $('loadingTitle').textContent=titulo;$('loadingMessage').textContent=texto;
 let n=$('loadingPct');if(!n){n=el('strong');n.id='loadingPct';n.style.cssText='display:block;font-size:54px;line-height:1.1;font-weight:850;margin:10px 0 4px;font-variant-numeric:tabular-nums';$('progress').before(n);}
 n.textContent=pct+'%';$('progress').value=pct;
 try{localStorage.setItem('balito-waiting-info',JSON.stringify({id:waiting,titulo,texto,pct}));}catch{}
}
function loadLibrary(){return buscando??=buscarBiblioteca().finally(()=>{buscando=null;});}
// ---------- Áudio novo no alto da biblioteca ----------
// A bolinha vermelha do botão Biblioteca leva para cá: cada novidade aparece com ▶, seja livro da estante ou leitura pessoal.
function aindaNovos(){const ids=new Set(window.BalituNovidades?.novos?.('reader')||[]);return items.filter(i=>ids.has(i.id)&&i.status==='ready'&&!hiddenBooks.has(i.id)).sort((a,b)=>(b.created||0)-(a.created||0));}
function pintarNovos(){
 const list=document.getElementById('blLibrary');if(!list)return;
 const novos=aindaNovos(),chave=novos.map(i=>i.id).join();let box=document.getElementById('blNovos');
 if(!novos.length){box?.remove();}
 else if(box?.dataset.chave!==chave){
  if(!box){box=el('section');box.id='blNovos';list.before(box);}
  box.dataset.chave=chave;box.replaceChildren(el('h3',novos.length>1?'Áudios novos':'Áudio novo'));
  for(const item of novos){
   const b=el('button',undefined,'bl-novo');b.type='button';b.setAttribute('aria-label','Ouvir '+item.title);
   const txt=el('span');txt.append(el('b',item.title),el('small',item.shared?'Na estante de audiolivros':'Em “Suas leituras”'));
   b.append(txt,el('i','▶'));b.addEventListener('click',()=>startListening(item));box.append(b);
  }
 }
 if(novos.length&&!$('library').hidden)window.BalituNovidades.avistar('reader',novos.map(i=>i.id));
}
window.addEventListener('balitu-novidades',()=>{
 // A bolinha soube de um áudio que esta lista ainda não tem: busca agora.
 const tem=new Set(items.map(i=>i.id));if((window.BalituNovidades?.novos?.('reader')||[]).some(id=>!tem.has(id))&&!pintarNovos.buscou){pintarNovos.buscou=true;void loadLibrary().then(()=>{setTimeout(()=>{pintarNovos.buscou=false;},60000);});}
 pintarNovos();
});
(function(){const st=document.createElement('style');st.textContent='#blNovos{margin:6px 0 20px}#blNovos h3{margin:0 0 8px;font-size:17px}.bl-novo{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:12px 14px;margin:0 0 8px;border:1px solid #e53935;border-radius:14px;background:#e539351f;color:inherit;font:inherit;cursor:pointer}.bl-novo span{flex:1;min-width:0}.bl-novo b{display:block;overflow-wrap:anywhere}.bl-novo small{display:block;opacity:.75;margin-top:2px}.bl-novo i{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:#e53935;color:#fff;font-style:normal}';document.head.append(st);})();
async function buscarBiblioteca(){
 try{
  const data=await api('/library');
  // O computador não respondeu a tempo: a lista veio sem as leituras mais novas, então as que este aparelho já conhece ficam.
  if(data.pcAntigo){const tem=new Set(data.items.map(i=>i.id));data.items=[...data.items,...items.filter(i=>!i.shared&&!tem.has(i.id))];}
  items=data.items;guardarBiblioteca();
  let progress=data.premiumBookSix??null;
  if(!progress)premiumBookSix=null;
  desenhar();
  if(!current&&!waiting&&items.some(item=>item.shared)){$('library').hidden=false;$('libraryToggle').setAttribute('aria-expanded','true');}
  if(progress){
   const report=await fetch('/api/status?graficos=1',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
   const task=report?.tarefas?.find(t=>t.id==='livro6-premium-5080');
   if(task?.estado==='ok')progress=null;
   else if(Number.isInteger(task?.feito)&&Number.isInteger(task.total)&&task.total>0){
    progress={done:Math.min(task.total,Math.max(0,task.feito)),total:task.total,mixing:/mixagem|mixa[nrd]/i.test(task.detalhe||'')};
   }
  }
  premiumBookSix=progress;
  desenhar();
 }catch(e){status(e.message);}
}
function schedule(){clearTimeout(poll);if(waiting||waitingNext||current?.preparing)poll=setTimeout(load,waiting?1000:3000);}
async function load(){try{if(waiting){const job=await api('/book/'+waiting);const inteiro=!job.immediate||(job.parts||[]).every(p=>p.status==='ready'),falhou=job.immediate&&(job.parts||[]).find(p=>p.status==='failed');if(job.status==='ready'&&inteiro){waiting=null;try{localStorage.removeItem('balito-waiting');}catch{}porNaBiblioteca(job);if(tocarAoFicarPronto===job.id){tocarAoFicarPronto=null;setBusy(false);openPart(job,0,{autoplay:tocarSozinho(),reset:true});schedule();}else select(job);void loadLibrary();}else if(job.status==='failed'||falhou){waiting=null;try{localStorage.removeItem('balito-waiting');}catch{}stage('start');setBusy(false);status(falhou?.error||job.message);await loadLibrary();}else{setBusy(true);stage('loading');const ps=job.parts||[],atual=ps.find(p=>p.status!=='ready');const texto=(ps.length>1&&job.immediate?'Parte '+(ps.indexOf(atual)+1)+' de '+ps.length+' · ':'')+(atual?.message||(atual?(job.immediate?'Na fila da placa de vídeo…':job.message):'Finalizando…')||'Na fila da placa de vídeo…');mostrarPorcento(job.title,texto,ps.length&&!atual?99:Math.max(0,Math.min(99,Math.round(ps.length&&job.immediate?ps.reduce((n,p)=>n+(p.status==='ready'?100:(p.progress||0)),0)/ps.length:(atual?.progress??job.progress??0)))));}}else if(current?.parts){const id=current.id,book=await api('/book/'+id);if(current?.id===id){current=book;updatePart();if(waitingNext&&book.parts[partIndex+1]?.status==='ready')openPart(book,partIndex+1,{autoplay:true});}}else await loadLibrary();schedule();}catch(e){status(e.message);if(waiting||waitingNext||current?.preparing)poll=setTimeout(load,waiting?2000:5000);}}
// Antes de qualquer resposta da rede: mostra a biblioteca guardada, ou a produção que estava em andamento.
{
 let andando=null,info=null;if(window.BALITU_READER_CREATE!==false)try{andando=localStorage.getItem('balito-waiting');info=JSON.parse(localStorage.getItem('balito-waiting-info'));}catch{}
 mostrarGuardada();
 if(andando){progress(info?.id===andando?info.titulo:'','Consultando a produção…');if(info?.id===andando){waiting=andando;mostrarPorcento(info.titulo,info.texto,info.pct);waiting=null;}}
 else if(!/[?&](continuar|livro|vozes)=/.test(location.search)){if(items.some(i=>i.shared)){$('library').hidden=false;$('libraryToggle').setAttribute('aria-expanded','true');}void loadLibrary();}
}
if(window.BALITU_READER_CREATE===false){await openInitialView();if(!current){$('library').hidden=false;$('libraryToggle').setAttribute('aria-expanded','true');}$('privacy').textContent='Ouça os audiolivros publicados na biblioteca. Seu progresso é salvo na sua conta.';}else try{const data=await api('/voices');voiceOptions=data.voices=data.voices.filter(v=>!v.bookOnly);for(const id of ['voice','quote']){const select=$(id);for(const gender of ['Masculina','Feminina']){const group=document.createElement('optgroup');group.label=gender;for(const voice of data.voices.filter(v=>v.gender===gender)){const option=el('option',voice.name);option.value=voice.id;group.append(option);}select.append(group);}}$('voice').value=data.defaults.voice;$('quote').value=data.defaults.quote;chosenVoice=data.defaults.voice;renderVoices();$('privacy').textContent='A voz é gerada localmente pelo OmniVoice. Cadu, Faber e Jeff usam gravações brasileiras da Open Home Foundation, licença CC0. As outras opções usam referências sintéticas. Texto escrito aqui é produzido na hora: a tela fica carregando até o áudio inteiro ficar pronto, passando na frente dos audiolivros. Arquivo enviado é preparado em partes de 10%; a próxima começa quando metade do áudio disponível tiver sido ouvida. Audiolivros dramatizados são produzidos inteiros em segundo plano e liberados em ordem. Até 100 MB, 3.000 páginas e 5 milhões de caracteres. PDFs digitalizados precisam de OCR.';await openInitialView();}catch(e){status(e.message);setBusy(true);}

$('gorlanCast').addEventListener('toggle',async()=>{if(!$('gorlanCast').open||$('gorlanCastItems').children.length)return;try{const data=await api('/gorlan-cast');for(const item of data.items){const card=el('article',undefined,'item'),info=el('div',undefined,'item-info');info.append(el('strong',item.name),el('small',item.age));const player=document.createElement('audio');player.controls=true;player.preload='none';player.src=item.sampleUrl;player.style.width='100%';player.setAttribute('aria-label','Amostra de '+item.name);player.addEventListener('play',()=>{$('gorlanDemo').pause();pause();stopSample();for(const other of $('gorlanCastItems').querySelectorAll('audio'))if(other!==player)other.pause();});card.style.display='block';card.append(info,player);$('gorlanCastItems').append(card);}}catch(e){status(e.message);}});

let dramaPoll=null;async function updateDramaDemo(){if(!$('gorlanCast').open)return;try{const data=await api('/gorlan-demo');$('gorlanDemoStatus').textContent=data.state==='ready'?'Trecho inicial pronto · narrador e personagens':data.state==='failed'?'O trecho foi pausado para revisão de pronúncia.':data.total?'Preparando o trecho inicial: '+data.done+' de '+data.total+' trechos':'Trecho inicial em preparação';if(data.audioUrl){if(data.state!=='ready')$('gorlanDemoStatus').textContent='Diálogo inicial pronto para ouvir · trecho ampliado em preparação';if(!$('gorlanDemo').getAttribute('src'))$('gorlanDemo').src=data.audioUrl;$('gorlanDemo').hidden=false;}else if(data.state!=='failed')dramaPoll=setTimeout(updateDramaDemo,10000);}catch{dramaPoll=setTimeout(updateDramaDemo,15000);}}$('gorlanCast').addEventListener('toggle',()=>{clearTimeout(dramaPoll);if($('gorlanCast').open)void updateDramaDemo();});$('gorlanDemo').addEventListener('play',()=>{pause();stopSample();for(const a of $('gorlanCastItems').querySelectorAll('audio'))a.pause();});

document.addEventListener('play',event=>{if(event.target.tagName!=='AUDIO')return;for(const player of document.querySelectorAll('audio'))if(player!==event.target)player.pause();},true);

// Com alguma leitura em produção a lista se atualiza a cada 2 s (o % anda na tela); senão, a cada 15 s.
let ultimaLista=Date.now();
setInterval(()=>{
 if(document.hidden||$('library').hidden||busy||openEditionMenu)return;
 const andando=items.some(i=>!i.shared&&(i.preparing||!['ready','failed'].includes(i.status)));
 if(Date.now()-ultimaLista<(andando?2000:15000))return;
 ultimaLista=Date.now();void loadLibrary();
},1000);
// Audiolivro dramatizado que terminou: entra na biblioteca na hora.
window.addEventListener('balitu-producoes',()=>{
 const prontos=new Set((window.balituProducoes||[]).filter(j=>j.phase==='published').map(j=>j.id+':'+(j.audioUrl||'')));
 const novo=prontosVistos&&[...prontos].some(k=>!prontosVistos.has(k));prontosVistos=prontos;
 if(novo)void loadLibrary();
});

/* BALITU_PREMIUM_STATE_V1 */
window.__balituReaderState = () => ({ current, partIndex });

// Tela ligada enquanto o audiolivro toca (como num vídeo do YouTube).
// Usa o "Wake Lock" do navegador; quando pausa ou termina, a tela volta a apagar normalmente.
(()=>{
 const audio=$('audio');if(!audio||!('wakeLock' in navigator))return;
 let trava=null;
 const ligar=async()=>{if(trava||document.visibilityState!=='visible'||audio.paused)return;try{trava=await navigator.wakeLock.request('screen');trava.addEventListener('release',()=>{trava=null;});}catch{trava=null;}};
 const soltar=()=>{if(trava){trava.release().catch(()=>{});trava=null;}};
 audio.addEventListener('play',ligar);audio.addEventListener('playing',ligar);
 audio.addEventListener('pause',soltar);audio.addEventListener('ended',soltar);
 // O navegador solta a trava quando a aba some; ao voltar, liga de novo se ainda estiver tocando.
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')ligar();});
})();

// O menu ⋮ do player só servia para excluir a leitura. Excluir e MP3 (baixar ou enviar) ficam só na página Status do site, que só o administrador abre (pedido de 2026-12-05).

// Livros em produção: mesmo card da biblioteca, só muda a barrinha embaixo.
function cardsDeProducao(){
 const list=document.getElementById('blLibrary');if(!list)return;
 for(const old of list.querySelectorAll('.bl-card.bl-prod'))old.remove();
 for(const old of list.querySelectorAll('.bl-prod-junto'))old.remove();
 const ativos=['analysis','voice','remote_generating'],fila=['queued','remote_queued'],parados=['failed','paused','needs_review','casting'];
 // Livro que parou (falhou, pausado, revisão, escolher vozes) continua aparecendo aqui com o motivo, em vez de sumir (2026-12-11).
 const jobs=(window.balituProducoes||[]).filter(j=>ativos.includes(j.phase)||fila.includes(j.phase)||parados.includes(j.phase));
 const fase=j=>(fasesProducao[j.phase]||'na fila de produção')+(detalheProducao(j)?' · '+detalheProducao(j):'')+(parados.includes(j.phase)&&j.phase!=='casting'?' · veja em Status › Audiolivros':'');
 if(!jobs.length)return;
 cardStyle();
 let shelf=list.querySelector('.bl-shelf');if(!shelf){shelf=el('div',undefined,'bl-shelf');list.querySelector('.empty')?.remove();list.prepend(shelf);}
 const ordem=j=>ativos.includes(j.phase)?0:1;
 for(const job of [...jobs].sort((a,b)=>ordem(a)-ordem(b)||(a.volume||0)-(b.volume||0))){
  const meta=bookMeta({series:(job.series||'')+(job.volume?' · Livro '+job.volume:''),title:job.title}),serie=meta.series.toLowerCase();
  if(openCollection&&serie!==openCollection)continue;
  const colecao=!openCollection&&serie&&[...shelf.querySelectorAll('.bl-col-card')].find(c=>c.dataset.colecao===serie);
  if(colecao){
   const extra=el('div',undefined,'bl-prod-junto');
   extra.append(el('small',(job.volume?'Livro '+job.volume+' · ':'')+fase(job),'bl-prod-fase'),barraProducao(job));
   colecao.querySelector('.bl-content').append(extra);
   continue;
  }
  // Livro que já está na biblioteca (com partes prontas): a produção entra no mesmo card, sem repetir o livro.
  const chave=meta.series&&job.volume?meta.series.toLowerCase()+':'+job.volume:'';
  const jaTem=chave&&[...shelf.querySelectorAll('.bl-card:not(.bl-prod)')].find(c=>c.dataset.livro===chave);
  if(jaTem){
   const extra=el('div',undefined,'bl-prod-junto');
   if(ativos.includes(job.phase)||parados.includes(job.phase))extra.append(el('small',fase(job),'bl-prod-fase'));
   extra.append(barraProducao(job));
   (jaTem.querySelector('.bl-content')||jaTem).append(extra);
   continue;
  }
  const card=el('article',undefined,'bl-card bl-prod'+(ativos.includes(job.phase)?' bl-prod-ativo':''));
  card.title=job.message||fasesProducao[job.phase]||'';
  const coverBox=el('div',undefined,'bl-cover-box'),cover=el('div',undefined,'bl-cover bl-prod-capa');
  cover.append(el('span',meta.series||'Audiolivro'),el('b',job.volume?String(job.volume):'♪'));
  coverBox.append(cover);
  const content=el('div',undefined,'bl-content');
  content.append(el('small',meta.eyebrow,'bl-eyebrow'),el('strong',meta.title,'bl-name'),el('small',job.author||'','bl-author'),...(ativos.includes(job.phase)||parados.includes(job.phase)?[el('small',fase(job),'bl-prod-fase')]:[]),barraProducao(job));
  card.append(coverBox,content);
  shelf.append(card);
 }
}
window.addEventListener('balitu-producoes',cardsDeProducao);
// 2026-12-13 (Alaor): livro com partes faltando mostra na barrinha o motivo (subindo para a nuvem, produzindo ou erro)
// e o detalhe num balão ao tocar.
function barraDoLivro(b,ready,total){
 cardStyle();
 const n=x=>Number(x||0).toLocaleString('pt-BR'),pc=Math.max(ready,Number(b.pcProntas)||ready),env=b.envio||null,pct=Math.round(ready/total*100);
 const bar=el('div',undefined,'pc-barra'),fill=el('i'),label=el('em');bar.append(fill,label);fill.style.width=pct+'%';
 const quando=env&&env.at?' (às '+new Date(env.at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+')':'';
 let linhas;
 if(env&&env.fase==='erro'){bar.classList.add('pc-erro');label.textContent='Erro no envio · '+n(ready)+' de '+n(total)+' ⓘ';
  linhas=['Erro ao mandar para a nuvem'+quando,env.msg,'Já dá para ouvir: '+n(ready)+' de '+n(total)+' partes.','No PC: '+n(pc)+' partes prontas.'];}
 else if(pc>ready){bar.classList.add('pc-neon');fill.style.width=Math.max(pct,3)+'%';label.textContent='Subindo p/ nuvem · '+n(ready)+' de '+n(total)+' ⓘ';
  linhas=['Enviando para a nuvem · '+pct+'%','No PC já estão prontas '+n(pc)+' de '+n(total)+' partes; na nuvem, '+n(ready)+'.',env&&env.msg?env.msg+quando:'O envio roda sozinho; as partes novas aparecem aqui conforme chegam.','Faltam '+n(pc-ready)+' partes para subir.'];}
 else{bar.classList.add('pc-neon');fill.style.width=Math.max(pct,3)+'%';label.textContent='Produzindo · '+n(ready)+' de '+n(total)+' partes ⓘ';
  linhas=['Produzindo o audiolivro · '+pct+'%','Já dá para ouvir: '+n(ready)+' de '+n(total)+' partes.','As próximas partes entram sozinhas assim que ficam prontas.'];}
 bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuenow',String(pct));bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
 return dicaToque(bar,linhas,'livro:'+b.id);
}
(function(){const st=document.createElement('style');st.textContent='.bl-prod-capa{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:14px;box-sizing:border-box;color:#fff;background:linear-gradient(160deg,#1b2a1f,#3c2a12 55%,#120c06)}.bl-prod-ativo .bl-prod-capa{background:linear-gradient(160deg,#071a2e,#3b0d5c 55%,#0b0614)}.bl-prod-capa span{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;opacity:.8}.bl-prod-capa b{font-size:64px;line-height:1;font-weight:800;text-shadow:0 4px 18px rgba(0,0,0,.6)}.bl-prod-ativo .bl-prod-capa b{text-shadow:0 0 12px #00e5ff,0 0 26px #b14dff}.bl-prod-fase{font-size:12px;color:#c9b8ff;margin:6px 0 2px}.bl-prod .pc-barra{margin-top:auto}.bl-prod-junto{margin-top:8px}';document.head.append(st);})();
