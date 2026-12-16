(() => {
  const collectionsEl=document.querySelector('#collections'),booksEl=document.querySelector('#books'),search=document.querySelector('#search');
  const library=document.querySelector('#library'),reader=document.querySelector('#reader'),pdf=document.querySelector('#pdf'),title=document.querySelector('#readerTitle'),openPdf=document.querySelector('#openPdf');
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let collections=[],selected=null,allBooks=[];
  const fileUrl=book=>'/api/gibis/file?id='+encodeURIComponent(book.id);
  function drawCollections(){
    collectionsEl.hidden=!!selected;booksEl.hidden=!selected;
    if(!collections.length){collectionsEl.innerHTML='<p class="empty">Ainda não há PDFs na biblioteca. Novos gibis baixados aparecerão aqui.</p>';return;}
    collectionsEl.innerHTML=collections.map((group,index)=>'<button class="collection" type="button" data-collection="'+index+'"><span class="cover" aria-hidden="true">▤</span><span><b>'+escapeHtml(group.name)+'</b><small>'+group.count+' '+(group.count===1?'arquivo':'arquivos')+'</small></span><span class="arrow">›</span></button>').join('');
    collectionsEl.querySelectorAll('[data-collection]').forEach(button=>button.addEventListener('click',()=>{selected=collections[Number(button.dataset.collection)];drawBooks();}));
  }
  function drawBooks(){
    if(!selected)return;
    const query=search.value.trim().toLocaleLowerCase('pt-BR');
    const visible=selected.books.filter(book=>!query||book.name.toLocaleLowerCase('pt-BR').includes(query));
    booksEl.innerHTML='<div class="books-head"><button id="backCollections" type="button">‹ Coleções</button><h2>'+escapeHtml(selected.name)+'</h2></div>'+
      (visible.length?visible.map((book,index)=>'<button class="book" type="button" data-book="'+index+'"><span class="cover" aria-hidden="true">📖</span><span><b>'+escapeHtml(book.name.replace(/\\.pdf$/i,''))+'</b><small>PDF · '+(book.size/1048576).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MB</small></span><span class="arrow">›</span></button>').join(''):'<p class="empty">Nenhum título corresponde à busca.</p>');
    booksEl.querySelector('#backCollections')?.addEventListener('click',()=>{selected=null;drawCollections();});
    booksEl.querySelectorAll('[data-book]').forEach(button=>button.addEventListener('click',()=>openBook(visible[Number(button.dataset.book)])));
  }
  function openBook(book){
    if(!book)return;
    const url=fileUrl(book);
    title.textContent=book.name.replace(/\\.pdf$/i,'');
    openPdf.href=url;
    pdf.src=url+'#toolbar=1&navpanes=0&view=FitH';
    library.hidden=true;reader.hidden=false;document.body.classList.add('reading');
  }
  document.querySelector('#back').addEventListener('click',()=>{pdf.src='about:blank';reader.hidden=true;library.hidden=false;document.body.classList.remove('reading');});
  search.addEventListener('input',()=>{if(selected)drawBooks();});
  fetch('/api/gibis/list',{cache:'no-store'}).then(response=>{if(!response.ok)throw Error();return response.json();}).then(data=>{collections=data.collections||[];drawCollections();}).catch(()=>{collectionsEl.innerHTML='<p class="empty">Não foi possível carregar a biblioteca agora.</p>';});
})();

