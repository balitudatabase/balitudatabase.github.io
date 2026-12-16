import * as pdfjsLib from '/pdfjs/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc='/pdfjs/pdf.worker.mjs';
(() => {
  const collectionsEl=document.querySelector('#collections'),booksEl=document.querySelector('#books'),search=document.querySelector('#search'),resumeEl=document.querySelector('#resume');
  const library=document.querySelector('#library'),reader=document.querySelector('#reader'),stage=document.querySelector('#pageStage'),canvas=document.querySelector('#pdfCanvas'),ctx=canvas.getContext('2d',{alpha:false});
  const status=document.querySelector('#pageStatus'),title=document.querySelector('#readerTitle'),openPdf=document.querySelector('#openPdf'),indicator=document.querySelector('#pageIndicator'),zoomIndicator=document.querySelector('#zoomIndicator');
  const prevButton=document.querySelector('#prevPage'),nextButton=document.querySelector('#nextPage'),zoomOut=document.querySelector('#zoomOut'),zoomIn=document.querySelector('#zoomIn');
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let collections=[],selected=null,currentBook=null,pdfDoc=null,loadingTask=null,renderTask=null,renderSeq=0,loadSeq=0,pageNumber=1,zoom=1,saveQueue=Promise.resolve(),holdTimer=null,holdStart=null;
  const fileUrl=book=>'/api/gibis/file?id='+encodeURIComponent(book.id);
  const totalBooks=()=>collections.flatMap(group=>group.books);
  const savedBooks=()=>totalBooks().filter(book=>book.bookmark&&Number(book.bookmark.page)>0).sort((a,b)=>Number(b.bookmark.updatedAt||0)-Number(a.bookmark.updatedAt||0));

  function drawResume(){
    const recent=savedBooks().slice(0,3);resumeEl.hidden=!recent.length;
    resumeEl.innerHTML=recent.map(book=>'<button class="resume-card" type="button" data-resume="'+escapeHtml(book.id)+'"><span class="cover" aria-hidden="true">▤</span><span><b>Continuar lendo</b><small>'+escapeHtml(book.name.replace(/\.pdf$/i,''))+' · página '+Number(book.bookmark.page)+'</small></span><span class="arrow">›</span></button>').join('');
    resumeEl.querySelectorAll('[data-resume]').forEach(button=>{const book=totalBooks().find(item=>item.id===button.dataset.resume);button.addEventListener('click',()=>book&&openBook(book,Number(book.bookmark?.page)||1));});
  }
  function drawCollections(){
    collectionsEl.hidden=!!selected;booksEl.hidden=!selected;
    const query=search.value.trim().toLocaleLowerCase('pt-BR');
    const visible=collections.map(group=>({...group,books:group.books.filter(book=>!query||book.name.toLocaleLowerCase('pt-BR').includes(query))})).filter(group=>!query||group.name.toLocaleLowerCase('pt-BR').includes(query)||group.books.length);
    if(!collections.length){collectionsEl.innerHTML='<p class="empty">Ainda não há PDFs na biblioteca. Novos gibis baixados aparecerão aqui.</p>';return;}
    collectionsEl.innerHTML=visible.length?visible.map(group=>'<button class="collection" type="button" data-collection="'+escapeHtml(group.name)+'"><span class="cover" aria-hidden="true">▤</span><span><b>'+escapeHtml(group.name)+'</b><small>'+group.books.length+' '+(group.books.length===1?'arquivo':'arquivos')+'</small></span><span class="arrow">›</span></button>').join(''):'<p class="empty">Nenhum título corresponde à busca.</p>';
    collectionsEl.querySelectorAll('[data-collection]').forEach(button=>button.addEventListener('click',()=>{selected=collections.find(group=>group.name===button.dataset.collection)||null;drawBooks();}));
  }
  function drawBooks(){
    if(!selected)return;
    const query=search.value.trim().toLocaleLowerCase('pt-BR'),visible=selected.books.filter(book=>!query||book.name.toLocaleLowerCase('pt-BR').includes(query));
    booksEl.innerHTML='<div class="books-head"><button id="backCollections" type="button">‹ Coleções</button><h2>'+escapeHtml(selected.name)+'</h2></div>'+
      (visible.length?visible.map((book,index)=>'<button class="book" type="button" data-book="'+index+'"><span class="cover" aria-hidden="true">▤</span><span><b>'+escapeHtml(book.name.replace(/\.pdf$/i,''))+'</b><small>'+ (book.bookmark?'Marcador · página '+Number(book.bookmark.page)+' de '+Number(book.bookmark.totalPages||'—')+' · ':'') +'PDF · '+(book.size/1048576).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MB</small></span><span class="arrow">›</span></button>').join(''):'<p class="empty">Nenhum título corresponde à busca.</p>');
    booksEl.querySelector('#backCollections')?.addEventListener('click',()=>{selected=null;drawCollections();});
    booksEl.querySelectorAll('[data-book]').forEach(button=>button.addEventListener('click',()=>openBook(visible[Number(button.dataset.book)])));
  }
  function setStatus(message){status.textContent=message;status.hidden=!message;}
  function disableControls(){prevButton.disabled=!pdfDoc||pageNumber<=1;nextButton.disabled=!pdfDoc||pageNumber>=pdfDoc.numPages;zoomOut.disabled=zoom<=.5;zoomIn.disabled=zoom>=4;}
  function clampedZoom(value){return Math.max(.5,Math.min(4,Math.round(value*100)/100));}
  function saveBookmark(){
    if(!currentBook||!pdfDoc)return;
    const body=JSON.stringify({id:currentBook.id,page:pageNumber,totalPages:pdfDoc.numPages});
    saveQueue=saveQueue.catch(()=>{}).then(()=>fetch('/api/gibis/progress',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true})).then(response=>{if(!response.ok)throw Error('save failed');});
    void saveQueue.catch(()=>{});
  }
  async function renderPage(){
    if(!pdfDoc)return;
    const sequence=++renderSeq;if(renderTask){try{renderTask.cancel();}catch{}renderTask=null;}
    setStatus('Preparando página…');disableControls();indicator.textContent='Página '+pageNumber+' de '+pdfDoc.numPages;zoomIndicator.textContent=Math.round(zoom*100)+'%';
    try{
      const page=await pdfDoc.getPage(pageNumber);if(sequence!==renderSeq)return;
      const natural=page.getViewport({scale:1}),available=Math.max(220,stage.clientWidth-24),baseScale=available/natural.width,viewport=page.getViewport({scale:baseScale*zoom});
      const outputScale=Math.min(window.devicePixelRatio||1,2),width=Math.ceil(viewport.width*outputScale),height=Math.ceil(viewport.height*outputScale);
      canvas.width=width;canvas.height=height;canvas.style.width=Math.ceil(viewport.width)+'px';canvas.style.height=Math.ceil(viewport.height)+'px';
      const task=page.render({canvasContext:ctx,viewport,transform:outputScale===1?null:[outputScale,0,0,outputScale,0,0],background:'rgb(255,255,255)'});renderTask=task;
      await task.promise;if(sequence!==renderSeq)return;
      renderTask=null;canvas.classList.add('ready');setStatus('');stage.scrollTo({top:0,left:0,behavior:'instant'});disableControls();saveBookmark();
    }catch(error){if(error?.name==='RenderingCancelledException')return;setStatus('Não foi possível renderizar esta página. Tente abrir o PDF original.');disableControls();}
  }
  function clampPage(value){return Math.max(1,Math.min(pdfDoc?.numPages||1,Math.floor(value)||1));}
  function changePage(value){if(!pdfDoc)return;const next=clampPage(value);if(next===pageNumber)return;pageNumber=next;canvas.classList.remove('hold-zoom');renderPage();}
  function changeZoom(value){zoom=clampedZoom(value);canvas.classList.remove('hold-zoom');renderPage();}
  function destroyDocument(){
    renderSeq++;if(renderTask){try{renderTask.cancel();}catch{}renderTask=null;}
    const task=loadingTask,doc=pdfDoc;loadingTask=null;pdfDoc=null;
    if(task)void task.destroy().catch(()=>{});else if(doc)void doc.destroy().catch(()=>{});
  }
  async function openBook(book,requestedPage){
    if(!book)return;destroyDocument();currentBook=book;pageNumber=Number(requestedPage)||Number(book.bookmark?.page)||1;zoom=1;
    title.textContent=book.name.replace(/\.pdf$/i,'');openPdf.href=fileUrl(book);pdfjsLib.GlobalWorkerOptions.workerSrc='/pdfjs/pdf.worker.mjs';
    library.hidden=true;reader.hidden=false;canvas.classList.remove('ready','hold-zoom');canvas.style.transformOrigin='';setStatus('Abrindo o PDF…');indicator.textContent='Carregando páginas…';disableControls();stage.focus({preventScroll:true});
    const sequence=++loadSeq;
    try{
      loadingTask=pdfjsLib.getDocument({url:fileUrl(book),rangeChunkSize:65536});const loaded=await loadingTask.promise;
      if(sequence!==loadSeq){void loaded.destroy();return;}
      pdfDoc=loaded;loadingTask=null;pageNumber=clampPage(pageNumber);await renderPage();
    }catch(error){if(sequence!==loadSeq)return;console.error('Balitu Books PDF',error);setStatus('Não foi possível abrir este PDF. Use “Abrir PDF original” para tentar no navegador.');indicator.textContent='PDF indisponível';}
  }
  async function closeReader(){saveBookmark();loadSeq++;destroyDocument();canvas.classList.remove('ready','hold-zoom');canvas.width=0;canvas.height=0;setStatus('');reader.hidden=true;library.hidden=false;stage.scrollTo({top:0,left:0});}

  document.querySelector('#back').addEventListener('click',closeReader);
  prevButton.addEventListener('click',()=>changePage(pageNumber-1));nextButton.addEventListener('click',()=>changePage(pageNumber+1));
  zoomOut.addEventListener('click',()=>changeZoom(zoom-.2));zoomIn.addEventListener('click',()=>changeZoom(zoom+.2));document.querySelector('#fitPage').addEventListener('click',()=>changeZoom(1));
  stage.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();changePage(pageNumber-1);}else if(event.key==='ArrowRight'){event.preventDefault();changePage(pageNumber+1);}});
  window.addEventListener('keydown',event=>{if(reader.hidden||/INPUT|TEXTAREA/.test(event.target?.tagName||''))return;if(event.key==='ArrowLeft'){event.preventDefault();changePage(pageNumber-1);}else if(event.key==='ArrowRight'){event.preventDefault();changePage(pageNumber+1);}});
  stage.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||!canvas.classList.contains('ready'))return;
    holdStart={x:event.clientX,y:event.clientY};clearTimeout(holdTimer);
    holdTimer=setTimeout(()=>{if(!holdStart)return;const rect=canvas.getBoundingClientRect();canvas.style.transformOrigin=Math.max(0,event.clientX-rect.left)+'px '+Math.max(0,event.clientY-rect.top)+'px';canvas.classList.add('hold-zoom');},360);
  });
  stage.addEventListener('pointermove',event=>{if(holdStart&&Math.hypot(event.clientX-holdStart.x,event.clientY-holdStart.y)>12){clearTimeout(holdTimer);holdStart=null;}});
  const releaseHold=()=>{clearTimeout(holdTimer);holdStart=null;canvas.classList.remove('hold-zoom');canvas.style.transformOrigin='';};
  stage.addEventListener('pointerup',releaseHold);stage.addEventListener('pointercancel',releaseHold);stage.addEventListener('contextmenu',event=>{if(event.pointerType==='touch')event.preventDefault();});
  search.addEventListener('input',()=>selected?drawBooks():drawCollections());
  fetch('/api/gibis/list',{cache:'no-store'}).then(response=>{if(!response.ok)throw Error();return response.json();}).then(data=>{collections=data.collections||[];drawResume();drawCollections();}).catch(()=>{collectionsEl.innerHTML='<p class="empty">Não foi possível carregar a biblioteca agora.</p>';});
})();
