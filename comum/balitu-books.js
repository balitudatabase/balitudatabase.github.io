import * as pdfjsLib from '/pdfjs/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc='/pdfjs/pdf.worker.mjs';
(()=>{
  const collectionsEl=document.querySelector('#collections'),booksEl=document.querySelector('#books'),search=document.querySelector('#search'),resumeEl=document.querySelector('#resume');
  const library=document.querySelector('#library'),reader=document.querySelector('#reader'),stage=document.querySelector('#pageStage'),canvas=document.querySelector('#pdfCanvas'),ctx=canvas.getContext('2d',{alpha:false});
  const heroTitle=document.querySelector('#heroTitle'),heroText=document.querySelector('#heroText'),heroMeta=document.querySelector('#heroMeta'),heroRead=document.querySelector('#heroRead'),heroSeries=document.querySelector('#heroSeries'),entryScreen=document.querySelector('#entryScreen'),styleFilters=document.querySelector('#styleFilters');
  const status=document.querySelector('#pageStatus'),title=document.querySelector('#readerTitle'),openPdf=document.querySelector('#openPdf'),indicator=document.querySelector('#pageIndicator'),zoomIndicator=document.querySelector('#zoomIndicator');
  const prevButton=document.querySelector('#prevPage'),nextButton=document.querySelector('#nextPage'),zoomOut=document.querySelector('#zoomOut'),zoomIn=document.querySelector('#zoomIn');
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fileUrl=id=>'/api/gibis/file?id='+encodeURIComponent(id);
  let collections=[],selected=null,currentBook=null,currentPages=[],pdfDoc=null,loadingTask=null,renderTask=null,renderSeq=0,loadSeq=0,pageNumber=1,zoom=1,saveQueue=Promise.resolve(),holdTimer=null,holdStart=null,pageObjectUrl='',refreshing=false,filterMode='all',styleMode='all',featuredBook=null;
  const posterCache=new Map(),posterLoads=new Set();
  const totalBooks=()=>collections.flatMap(group=>group.books);
  const savedBooks=()=>totalBooks().filter(book=>book.bookmark&&Number(book.bookmark.page)>0).sort((a,b)=>Number(b.bookmark.updatedAt||0)-Number(a.bookmark.updatedAt||0));
  const titleOf=book=>book.name.replace(/\.[^.]+$/,'');
  function stylesOf(group){const name=String(group.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(/revista|magazine/.test(name))return ['Revistas'];if(/manga|tmj|turma da monica jovem|dragon ball|naruto|one piece|bleach|cavaleiros do zodiaco/.test(name))return /turma da monica|tmj/.test(name)?['Mangá','Gibi']:['Mangá'];if(/gibi|turma da monica|tio patinhas|ze carioca|pato donald|mafalda/.test(name))return ['Gibi'];if(/hq|wolverine|mulher.?gato|deuses americanos|o.?abate|batman|superman|marvel|dc comics/.test(name))return ['HQ'];return ['Outros'];}
  const palette=['#6f4a8d','#a04470','#4f638f','#7a623f','#3c766f','#81505a','#645491'];
  const tone=(value,index=0)=>{let hash=index;for(const char of String(value||''))hash=(hash*31+char.charCodeAt(0))|0;return palette[Math.abs(hash)%palette.length]};
  const itemMeta=book=>[book.season,book.type==='pdf'?'PDF':book.type==='archive'?'CBZ / ZIP':book.type==='images'?`${book.pages?.length||0} páginas`:'Imagem',book.bookmark?`Página ${book.bookmark.page}`:''].filter(Boolean).join(' · ');
  function tileBook(book,groupIndex,bookIndex,index){const imageId=book.type==='images'?book.pages?.[0]:book.type==='image'?book.id:'';return '<button class="tile" type="button" data-book-index="'+bookIndex+'" data-group-index="'+groupIndex+'"><span class="tile-cover" style="--tone:'+tone(book.name,index)+'">'+(imageId?'<img loading="lazy" src="'+fileUrl(imageId)+'" alt="">':'')+'<span class="tile-sticker">'+(Number(book.added)>Date.now()-14*864e5?'Novo':'Balitu Books')+'</span><span class="tile-name">'+escapeHtml(titleOf(book))+'</span></span><span class="tile-info"><b>'+escapeHtml(titleOf(book))+'</b><small>'+escapeHtml(itemMeta(book))+'</small></span></button>';}
  function tileSeries(group,groupIndex,index){const first=group.books[0],imageId=first?.type==='images'?first.pages?.[0]:first?.type==='image'?first.id:'',cached=first&&posterCache.get(first.id),poster=imageId?fileUrl(imageId):cached;const style=stylesOf(group)[0];return '<button class="tile" type="button" data-collection-index="'+groupIndex+'"><span class="tile-cover" '+(!poster&&first&&['pdf','archive'].includes(first.type)?'data-poster-book="'+groupIndex+':'+group.books.indexOf(first)+'"':'')+' style="--tone:'+tone(group.name,index)+'">'+(poster?'<img loading="lazy" src="'+poster+'" alt="Capa de '+escapeHtml(group.name)+'">':'')+'<span class="tile-sticker">'+escapeHtml(style)+'</span><span class="tile-name">'+escapeHtml(group.name)+'</span></span><span class="tile-info"><b>'+escapeHtml(group.name)+'</b><small>'+escapeHtml(stylesOf(group).join(' · '))+' · '+group.books.length+' volumes</small></span></button>';}
  function posterData(blob){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),image=new Image();image.onload=()=>{const canvas=document.createElement('canvas'),scale=Math.max(240/image.naturalWidth,166/image.naturalHeight);canvas.width=Math.ceil(image.naturalWidth*scale);canvas.height=Math.ceil(image.naturalHeight*scale);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/webp',.82));};image.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Poster indisponível'));};image.src=url;});}
  async function loadSeriesPosters(root){for(const cover of root.querySelectorAll('[data-poster-book]')){const [gi,bi]=cover.dataset.posterBook.split(':').map(Number),book=collections[gi]?.books[bi];if(!book||posterLoads.has(book.id))continue;posterLoads.add(book.id);try{let data;if(book.type==='pdf'){const task=pdfjsLib.getDocument({url:fileUrl(book.id),rangeChunkSize:65536}),doc=await task.promise;try{const page=await doc.getPage(1),size=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.max(240/size.width,166/size.height)}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;data=canvas.toDataURL('image/webp',.82);}finally{await doc.destroy();}}else{const response=await fetch(fileUrl(book.id));if(!response.ok)throw Error('Arquivo indisponível');const zip=await window.JSZip.loadAsync(await response.arrayBuffer()),entry=Object.values(zip.files).filter(file=>!file.dir&&/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true,sensitivity:'base'}))[0];if(!entry)throw Error('Sem capa');data=await posterData(await entry.async('blob'));}posterCache.set(book.id,data);document.querySelectorAll('[data-poster-book="'+gi+':'+bi+'"]').forEach(target=>{const image=document.createElement('img');image.loading='lazy';image.alt='Capa de '+groupName(gi);image.src=data;target.prepend(image);target.removeAttribute('data-poster-book');});}catch(error){console.info('Balitu Books: não foi possível gerar o cartaz da série.',error);}finally{posterLoads.delete(book.id);}}}
  const groupName=index=>collections[index]?.name||'série';
  function wireTiles(root){root.querySelectorAll('[data-book-index]').forEach(button=>button.addEventListener('click',()=>{const group=collections[Number(button.dataset.groupIndex)],book=group?.books[Number(button.dataset.bookIndex)];if(book)openBook(book,button.classList.contains('resume-card')?Number(book.bookmark?.page)||1:undefined);}));root.querySelectorAll('[data-collection-index]').forEach(button=>button.addEventListener('click',()=>selectSeries(collections[Number(button.dataset.collectionIndex)])));void loadSeriesPosters(root);}
  function row(title,description,html,kind=''){return '<section class="row"><div class="row-head"><div><h2>'+escapeHtml(title)+'</h2>'+(description?'<p>'+escapeHtml(description)+'</p>':'')+'</div></div><div class="shelf '+kind+'">'+html+'</div></section>';}
  function setHero(){const newest=totalBooks().slice().sort((a,b)=>Number(b.added||0)-Number(a.added||0)),book=newest[0];featuredBook=book||null;const group=book&&collections.find(item=>item.books.includes(book));heroTitle.textContent=book?titleOf(book):'Histórias para abrir novos mundos.';heroText.textContent=book?`${group?.name||'Uma nova leitura'} · ${group?.books.length||0} volumes na série`:'Séries, volumes e revistas reunidos em um só lugar.';heroMeta.textContent=book?`${itemMeta(book)||'Leitura online'} · sua página fica salva automaticamente`:'Leitura online · seu marcador fica salvo';heroRead.textContent=book?'Ler agora  ›':'Explorar séries';heroRead.onclick=()=>book&&openBook(book);heroSeries.onclick=()=>{filterMode='series';selected=null;document.querySelectorAll('#filters button').forEach(button=>button.classList.toggle('active',button.dataset.filter==='series'));drawCollections();collectionsEl.scrollIntoView({behavior:'smooth',block:'start'});};}
  function drawResume(){
    const recent=savedBooks().slice(0,5);resumeEl.hidden=!recent.length;
    resumeEl.innerHTML=recent.length?'<div class="row-head"><h2>Continuar lendo</h2></div><div class="resume-grid">'+recent.map(book=>{const g=collections.find(group=>group.books.includes(book)),gi=collections.indexOf(g),bi=g?.books.indexOf(book)||0;return '<button class="resume-card" type="button" data-group-index="'+gi+'" data-book-index="'+bi+'"><span class="book-mark">▤</span><span><b>'+escapeHtml(titleOf(book))+'</b><small>'+Number(book.bookmark.page)+' de '+Number(book.bookmark.totalPages||'—')+' páginas</small></span></button>';}).join('')+'</div>':'';wireTiles(resumeEl);
  }
  function drawCollections(){
    collectionsEl.hidden=!!selected;booksEl.hidden=!selected;
    styleFilters.hidden=!!selected;
    document.querySelectorAll('#filters button').forEach(button=>button.classList.toggle('active',button.dataset.filter===filterMode));
    styleFilters.querySelectorAll('button').forEach(button=>button.classList.toggle('active',button.dataset.style===styleMode));
    if(!collections.length){collectionsEl.innerHTML='<p class="empty">Ainda não há séries na estante. Os gibis baixados aparecem aqui automaticamente.</p>';return;}
    const q=search.value.trim().toLocaleLowerCase('pt-BR'),all=collections.flatMap((group,gi)=>group.books.map((book,bi)=>({group,gi,book,bi}))).filter(x=>(styleMode==='all'||stylesOf(x.group).includes(styleMode))&&(!q||`${x.group.name} ${x.book.name} ${x.book.season||''}`.toLocaleLowerCase('pt-BR').includes(q)));
    const series=collections.map((group,index)=>({group,index})).filter(x=>(styleMode==='all'||stylesOf(x.group).includes(styleMode))&&(!q||x.group.name.toLocaleLowerCase('pt-BR').includes(q)||x.group.books.some(book=>book.name.toLocaleLowerCase('pt-BR').includes(q))));
    const recentSeries=series.slice().sort((a,b)=>Math.max(...b.group.books.map(book=>Number(book.added)||0))-Math.max(...a.group.books.map(book=>Number(book.added)||0)));
    const newest=all.slice().sort((a,b)=>Number(b.book.added||0)-Number(a.book.added||0)),recent=newest.filter(x=>Number(x.book.added)>Date.now()-30*864e5),fresh=recent.length?recent.slice(0,14):newest.slice(0,14);
    if(q){collectionsEl.innerHTML=row('Resultados da busca',`${all.length} volumes e edições`,all.map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join(''))||'<p class="empty">Nenhum título encontrado.</p>';wireTiles(collectionsEl);return;}
    if(filterMode==='new'){collectionsEl.innerHTML=row('Novidades',recent.length?'Adicionados recentemente à sua biblioteca':'Volumes mais recentes da estante',fresh.map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join(''))||'<p class="empty">Ainda não há novidades.</p>';wireTiles(collectionsEl);return;}
    if(filterMode==='series'){collectionsEl.innerHTML=row('Séries',`${series.length} coleções para explorar`,series.map((x,i)=>tileSeries(x.group,x.index,i)).join(''),'series-shelf')||'<p class="empty">Nenhuma série encontrada.</p>';wireTiles(collectionsEl);return;}
    collectionsEl.innerHTML=(fresh.length?row('Novidades',recent.length?'Chegaram à sua estante':'Continue explorando as leituras recentes',fresh.map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join('')):'')+row('Novas séries','Séries com edições adicionadas mais recentemente',recentSeries.slice(0,8).map((x,i)=>tileSeries(x.group,x.index,i)).join(''),'series-shelf')+row('Séries',`${series.length} séries na sua biblioteca`,series.map((x,i)=>tileSeries(x.group,x.index,i)).join(''),'series-shelf')+(newest.length?row('Mais volumes','Explore as edições disponíveis',newest.slice(0,14).map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join('')):'');wireTiles(collectionsEl);
  }
  function selectSeries(group){if(!group)return;selected=group;drawCollections();drawBooks();booksEl.scrollIntoView({behavior:'smooth',block:'start'});}
  function drawBooks(){
    if(!selected)return;
    booksEl.hidden=false;
    const query=search.value.trim().toLocaleLowerCase('pt-BR'),visible=selected.books.filter(book=>!query||book.name.toLocaleLowerCase('pt-BR').includes(query)),buckets=new Map();
    for(const book of visible){const season=book.season||'Volumes e edições';if(!buckets.has(season))buckets.set(season,[]);buckets.get(season).push(book);}
    const groupIndex=collections.indexOf(selected);
    booksEl.innerHTML='<div class="books-head"><button id="backCollections" type="button">‹ Todas as séries</button><div class="series-info"><h2>'+escapeHtml(selected.name)+'</h2><p>'+selected.books.length+' volumes e edições · seu progresso fica salvo automaticamente</p></div></div>'+
      ([...buckets].map(([season,books],si)=>row(season,`${books.length} ${books.length===1?'edição':'edições'}`,books.map((book,bi)=>tileBook(book,groupIndex,selected.books.indexOf(book),si+bi)).join())).join('')||'<p class="empty">Nenhum volume corresponde à busca.</p>');
    booksEl.querySelector('#backCollections')?.addEventListener('click',()=>{selected=null;filterMode='all';drawCollections();});wireTiles(booksEl);
  }
  async function refreshLibrary(){
    if(refreshing)return;refreshing=true;
    try{const response=await fetch('/api/gibis/list',{cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();collections=data.collections||[];setHero();drawResume();if(selected)selected=collections.find(group=>group.name===selected.name)||null;if(selected)drawBooks();else drawCollections();setTimeout(()=>entryScreen?.classList.add('done'),360);}
    catch{if(!collections.length)collectionsEl.innerHTML='<p class="empty">Não foi possível carregar a estante agora.</p>';entryScreen?.classList.add('done');}
    finally{refreshing=false;}
  }
  function setStatus(message){status.textContent=message;status.hidden=!message;}
  function totalPages(){return pdfDoc?.numPages||currentPages.length;}
  function disableControls(){const count=totalPages();prevButton.disabled=!count||pageNumber<=1;nextButton.disabled=!count||pageNumber>=count;zoomOut.disabled=zoom<=.5;zoomIn.disabled=zoom>=4;}
  function clampedZoom(value){return Math.max(.5,Math.min(4,Math.round(value*100)/100));}
  function saveBookmark(){
    const count=totalPages();if(!currentBook||!count)return;
    const body=JSON.stringify({id:currentBook.id,page:pageNumber,totalPages:count});
    saveQueue=saveQueue.catch(()=>{}).then(()=>fetch('/api/gibis/progress',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true})).then(response=>{if(!response.ok)throw Error('save failed');});void saveQueue.catch(()=>{});
    if(currentBook)currentBook.bookmark={page:pageNumber,totalPages:count,updatedAt:Date.now()};
  }
  function clearPageUrl(){if(pageObjectUrl){URL.revokeObjectURL(pageObjectUrl);pageObjectUrl='';}}
  async function renderPdfPage(sequence,count){
    ctx.setTransform(1,0,0,1,0,0);
    const page=await pdfDoc.getPage(pageNumber);if(sequence!==renderSeq)return;
    const natural=page.getViewport({scale:1}),available=Math.max(220,stage.clientWidth-24),baseScale=available/natural.width,viewport=page.getViewport({scale:baseScale*zoom});
    const outputScale=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.ceil(viewport.width*outputScale);canvas.height=Math.ceil(viewport.height*outputScale);canvas.style.width=Math.ceil(viewport.width)+'px';canvas.style.height=Math.ceil(viewport.height)+'px';
    renderTask=page.render({canvasContext:ctx,viewport,transform:outputScale===1?null:[outputScale,0,0,outputScale,0,0],background:'rgb(255,255,255)'});await renderTask.promise;if(sequence!==renderSeq)return;renderTask=null;
  }
  async function renderImagePage(sequence,count){
    const item=currentPages[pageNumber-1];if(!item)throw Error('Página de imagem ausente');clearPageUrl();let src;
    if(item.entry){const blob=await item.entry.async('blob');if(sequence!==renderSeq)return;pageObjectUrl=URL.createObjectURL(blob);src=pageObjectUrl;}else src=fileUrl(item.id||item);
    const image=new Image();image.src=src;if(image.decode)await image.decode();else await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});if(sequence!==renderSeq)return;
    const scale=Math.min((Math.max(220,stage.clientWidth-24)/image.naturalWidth),3)*zoom,outputScale=Math.min(window.devicePixelRatio||1,2),width=Math.ceil(image.naturalWidth*scale),height=Math.ceil(image.naturalHeight*scale);
    canvas.width=Math.ceil(width*outputScale);canvas.height=Math.ceil(height*outputScale);canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(outputScale,0,0,outputScale,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);
  }
  async function renderPage(){
    const count=totalPages();if(!count)return;
    const sequence=++renderSeq;if(renderTask){try{renderTask.cancel();}catch{}renderTask=null;}setStatus('Preparando página…');disableControls();indicator.textContent='Página '+pageNumber+' de '+count;zoomIndicator.textContent=Math.round(zoom*100)+'%';
    try{if(pdfDoc)await renderPdfPage(sequence,count);else await renderImagePage(sequence,count);if(sequence!==renderSeq)return;canvas.classList.add('ready');setStatus('');stage.scrollTop=0;stage.scrollLeft=0;disableControls();saveBookmark();}
    catch(error){if(error?.name==='RenderingCancelledException')return;setStatus('Não foi possível abrir esta página. Verifique se o arquivo está completo.');disableControls();}
  }
  function clampPage(value){return Math.max(1,Math.min(totalPages()||1,Math.floor(value)||1));}
  function changePage(value){if(!totalPages())return;const next=clampPage(value);if(next===pageNumber)return;pageNumber=next;canvas.classList.remove('hold-zoom');renderPage();}
  function changeZoom(value){zoom=clampedZoom(value);canvas.classList.remove('hold-zoom');renderPage();}
  function destroyDocument(){
    renderSeq++;if(renderTask){try{renderTask.cancel();}catch{}renderTask=null;}const task=loadingTask;loadingTask=null;pdfDoc=null;if(task)void task.destroy().catch(()=>{});currentPages=[];clearPageUrl();
  }
  async function openBook(book,requestedPage){
    if(!book)return;destroyDocument();currentBook=book;pageNumber=Number(requestedPage)||Number(book.bookmark?.page)||1;zoom=1;title.textContent=titleOf(book);openPdf.href=fileUrl(book.id);openPdf.textContent=book.type==='pdf'?'Abrir PDF ↗':'Abrir arquivo ↗';
    library.hidden=true;reader.hidden=false;canvas.classList.remove('ready','hold-zoom');canvas.style.transformOrigin='';setStatus('Abrindo o arquivo…');indicator.textContent='Carregando páginas…';disableControls();stage.focus({preventScroll:true});const sequence=++loadSeq;
    try{
      if(book.type==='pdf'){loadingTask=pdfjsLib.getDocument({url:fileUrl(book.id),rangeChunkSize:65536});const loaded=await loadingTask.promise;if(sequence!==loadSeq){void loaded.destroy();return;}pdfDoc=loaded;loadingTask=null;}
      else if(book.type==='archive'){const response=await fetch(fileUrl(book.id));if(!response.ok)throw Error('Não foi possível baixar o arquivo');const zip=await window.JSZip.loadAsync(await response.arrayBuffer());if(sequence!==loadSeq)return;const ext=/\.(jpe?g|png|webp|gif|bmp)$/i;currentPages=Object.values(zip.files).filter(entry=>!entry.dir&&ext.test(entry.name)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true,sensitivity:'base'})).map(entry=>({entry}));if(!currentPages.length)throw Error('O pacote não tem páginas em imagem');}
      else currentPages=(book.pages||[]).map(id=>({id}));
      if(sequence!==loadSeq)return;pageNumber=clampPage(pageNumber);await renderPage();
    }catch(error){if(sequence!==loadSeq)return;console.error('Balitu Books',error);setStatus('Não foi possível abrir este arquivo. Para CBR/RAR ou 7z, converta para CBZ/ZIP.');indicator.textContent='Arquivo indisponível';}
  }
  async function closeReader(){saveBookmark();await saveQueue.catch(()=>{});loadSeq++;destroyDocument();canvas.classList.remove('ready','hold-zoom');canvas.width=0;canvas.height=0;setStatus('');reader.hidden=true;library.hidden=false;stage.scrollTop=0;await refreshLibrary();}
  document.querySelector('#back').addEventListener('click',closeReader);prevButton.addEventListener('click',()=>changePage(pageNumber-1));nextButton.addEventListener('click',()=>changePage(pageNumber+1));
  zoomOut.addEventListener('click',()=>changeZoom(zoom-.2));zoomIn.addEventListener('click',()=>changeZoom(zoom+.2));document.querySelector('#fitPage').addEventListener('click',()=>changeZoom(1));
  stage.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();changePage(pageNumber-1);}else if(event.key==='ArrowRight'){event.preventDefault();changePage(pageNumber+1);}});
  window.addEventListener('keydown',event=>{if(reader.hidden||/INPUT|TEXTAREA/.test(event.target?.tagName||''))return;if(event.key==='ArrowLeft'){event.preventDefault();changePage(pageNumber-1);}else if(event.key==='ArrowRight'){event.preventDefault();changePage(pageNumber+1);}});
  stage.addEventListener('pointerdown',event=>{if(event.pointerType!=='touch'||!canvas.classList.contains('ready'))return;holdStart={x:event.clientX,y:event.clientY};clearTimeout(holdTimer);holdTimer=setTimeout(()=>{if(!holdStart)return;const rect=canvas.getBoundingClientRect();canvas.style.transformOrigin=Math.max(0,event.clientX-rect.left)+'px '+Math.max(0,event.clientY-rect.top)+'px';canvas.classList.add('hold-zoom');},360);});
  stage.addEventListener('pointermove',event=>{if(holdStart&&Math.hypot(event.clientX-holdStart.x,event.clientY-holdStart.y)>12){clearTimeout(holdTimer);holdStart=null;}});
  const releaseHold=()=>{clearTimeout(holdTimer);holdStart=null;canvas.classList.remove('hold-zoom');canvas.style.transformOrigin='';};stage.addEventListener('pointerup',releaseHold);stage.addEventListener('pointercancel',releaseHold);stage.addEventListener('contextmenu',event=>{if(event.pointerType==='touch')event.preventDefault();});
  search.addEventListener('input',()=>selected?drawBooks():drawCollections());document.querySelectorAll('#filters button').forEach(button=>button.addEventListener('click',()=>{filterMode=button.dataset.filter;selected=null;drawCollections();}));styleFilters.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{styleMode=button.dataset.style;selected=null;drawCollections();}));refreshLibrary();setInterval(()=>{if(!document.hidden&&reader.hidden)refreshLibrary();},30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&reader.hidden)refreshLibrary();});
})();
