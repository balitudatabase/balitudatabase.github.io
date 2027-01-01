import * as pdfjsLib from '/pdfjs/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc='/pdfjs/pdf.worker.mjs';
(()=>{
  const collectionsEl=document.querySelector('#collections'),booksEl=document.querySelector('#books'),search=document.querySelector('#search'),searchPanel=document.querySelector('#searchPanel'),searchToggle=document.querySelector('#searchToggle'),resumeEl=document.querySelector('#resume');
  const library=document.querySelector('#library'),reader=document.querySelector('#reader'),stage=document.querySelector('#pageStage'),verticalPages=document.querySelector('#verticalPages');
  const heroTitle=document.querySelector('#heroTitle'),heroText=document.querySelector('#heroText'),heroMeta=document.querySelector('#heroMeta'),heroRead=document.querySelector('#heroRead'),heroSeries=document.querySelector('#heroSeries'),heroPoster=document.querySelector('#heroPoster'),heroRating=document.querySelector('#heroRating'),heroReviews=document.querySelector('#heroReviews'),entryScreen=document.querySelector('#entryScreen'),styleFilters=document.querySelector('#styleFilters');
  const status=document.querySelector('#pageStatus'),title=document.querySelector('#readerTitle'),indicator=document.querySelector('#pageIndicator');
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fileUrl=id=>'/api/gibis/file?id='+encodeURIComponent(id);
  let collections=[],selected=null,currentBook=null,currentPages=[],pdfDoc=null,loadingTask=null,loadSeq=0,pageNumber=1,zoom=1,zoomRevision=0,saveQueue=Promise.resolve(),pageObjectUrl='',refreshing=false,filterMode='all',styleMode='all',featuredBook=null,verticalObserver=null,verticalGeneration=0,verticalRenderQueue=[],verticalActive=0,verticalRendering=new Set(),verticalRendered=new Set(),restorePage=0,restoreGeneration=0,verticalPageFrame=0,pinchStartDistance=0,pinchStartZoom=1,pinchActive=false,pinchPreviewTarget=null,pinchAnchor=null;
  let horizontalShiftX=0;
  let minimumZoom=1;
  let favoriteQueue=Promise.resolve(),favoriteToastTimer=0;
  const posterCache=new Map(),posterLoads=new Map(),posterObserved=new WeakSet(),pageCountTasks=new Map(),sharedPosterTasks=new Map(),sharedPosterMisses=new Set();let posterObserver=null,pageCountObserver=null,heroRequest=0,posterQueue=Promise.resolve();
  const totalBooks=()=>collections.flatMap(group=>group.books);
  const savedBooks=()=>totalBooks().filter(book=>book.bookmark&&Number(book.bookmark.page)>0).sort((a,b)=>Number(b.bookmark.updatedAt||0)-Number(a.bookmark.updatedAt||0));
  const titleOf=book=>String(book?.name||'').replace(/\.[^.]+$/,'').replace(/^\s*\d{4,}\s*[_-]+\s*/,'').replace(/_+/g,' ').replace(/\s+/g,' ').trim();
  function stylesOf(group){const name=String(group.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(/revista|magazine/.test(name))return ['Revistas'];if(/manga|tmj|turma da monica jovem|dragon ball|naruto|one piece|bleach|cavaleiros do zodiaco/.test(name))return /turma da monica|tmj/.test(name)?['Mangá','Gibi']:['Mangá'];if(/gibi|turma da monica|tio patinhas|ze carioca|pato donald|mafalda|disney|mickey/.test(name))return ['Gibi'];if(/hq|wolverine|mulher.?gato|deuses americanos|o.?abate|batman|superman|homem aranha|spider man|marvel|dc comics|hulk|x men|capitao america|tex|conan|lucky luke|zorro|tintin/.test(name))return ['HQ'];return ['Outros'];}
  const palette=['#7a5233','#6b5844','#415d60','#784b42','#65704e','#55556a','#8d6940'];
  const tone=(value,index=0)=>{let hash=index;for(const char of String(value||''))hash=(hash*31+char.charCodeAt(0))|0;return palette[Math.abs(hash)%palette.length]};
  const itemMeta=book=>[book.season,book.type==='images'?`${book.pages?.length||0} páginas`:'',book.bookmark?`Página ${book.bookmark.page}`:''].filter(Boolean).join(' · ');
  const knownPageCount=book=>{const saved=Number(book?.bookmark?.totalPages),cached=Number(book?.pageCount),images=Number(book?.pages?.length);return Math.trunc(saved||cached||images||(book?.type==='image'?1:0))||0;};
  const pageCountText=count=>count+' '+(count===1?'página':'páginas');
  function tileBook(book,groupIndex,bookIndex,index){const imageId=book.type==='images'?book.pages?.[0]:book.type==='image'?book.id:'',cached=posterCache.get(book.id),poster=imageId?fileUrl(imageId):book.posterId?fileUrl(book.posterId):cached,posterAttr=poster?'':'data-poster-book="'+groupIndex+':'+bookIndex+'"',count=knownPageCount(book),meta=count?pageCountText(count):'Contando páginas…',countAttr=!count?' data-page-count-book="'+groupIndex+':'+bookIndex+'"':'';return '<div class="tile-wrap"><button class="tile" type="button" data-book-index="'+bookIndex+'" data-group-index="'+groupIndex+'"><span class="tile-cover" '+posterAttr+' style="--tone:'+tone(book.name,index)+'">'+(poster?'<img loading="lazy" src="'+poster+'" alt="">':'')+(Number(book.added)>Date.now()-14*864e5?'<span class="tile-sticker">Novo</span>':'')+'<span class="tile-name">'+escapeHtml(titleOf(book))+'</span></span><span class="tile-info"><small'+countAttr+'>'+escapeHtml(meta)+'</small></span></button>'+favoriteButton(book)+'</div>'; }
  function tileSeries(group,groupIndex,index){const first=group.books[0],imageId=first?.type==='images'?first.pages?.[0]:first?.type==='image'?first.id:'',cached=first&&posterCache.get(first.id),poster=imageId?fileUrl(imageId):first?.posterId?fileUrl(first.posterId):cached,posterAttr=poster||!first?'':'data-poster-book="'+groupIndex+':'+group.books.indexOf(first)+'"',unique=group.books.length===1,count=unique?knownPageCount(first):0,summary=unique?(count?pageCountText(count):'Contando páginas…'):`${group.books.length} volumes`,countAttr=unique&&!count?' data-page-count-book="'+groupIndex+':0"':'';return '<div class="tile-wrap"><button class="tile" type="button" data-collection-index="'+groupIndex+'"><span class="tile-cover" '+posterAttr+' style="--tone:'+tone(group.name,index)+'">'+(poster?'<img loading="lazy" src="'+poster+'" alt="">':'')+'<span class="tile-name">'+escapeHtml(group.name)+'</span></span><span class="tile-info"><small'+countAttr+'>'+escapeHtml(summary)+'</small></span></button>'+(unique?favoriteButton(first):'')+'</div>'; }
  async function countBookPages(book){const known=knownPageCount(book);if(known)return known;if(!book?.id)return 0;if(posterLoads.has(book.id)){try{await posterLoads.get(book.id);}catch{}const afterPoster=knownPageCount(book);if(afterPoster)return afterPoster;}if(pageCountTasks.has(book.id))return pageCountTasks.get(book.id);const task=(async()=>{if(book.type==='pdf'){let loading;try{loading=pdfjsLib.getDocument({url:fileUrl(book.id),rangeChunkSize:128*1024,disableAutoFetch:true,disableStream:false});const doc=await loading.promise;book.pageCount=Number(doc.numPages)||0;return book.pageCount;}finally{if(loading)await loading.destroy().catch(()=>{});}}if(book.type==='archive'){if(Number(book.size)>80*1024*1024)return 0;const response=await fetch(fileUrl(book.id),{cache:'no-store'});if(!response.ok)return 0;const zip=await window.JSZip.loadAsync(await response.arrayBuffer());book.pageCount=Object.values(zip.files).filter(file=>!file.dir&&/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)).length;return book.pageCount;}return 0;})();pageCountTasks.set(book.id,task);task.catch(()=>pageCountTasks.delete(book.id));return task;}
  const sharedPosterUrl=book=>'/api/gibis/capa?id='+encodeURIComponent(book.id)+'&v='+encodeURIComponent(`${Math.trunc(Number(book.added)||0)}-${Math.trunc(Number(book.size)||0)}`);
  async function timedPosterFetch(url,options,ms){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(url,{...options,signal:controller.signal});}finally{clearTimeout(timer);}}
  const posterStorage='balitu-books-shared-posters-v1';
  async function storePosterLocally(key,blob){if(blob.size>768*1024||!('caches'in window))return;try{const cache=await caches.open(posterStorage);await cache.put(key,new Response(blob,{headers:{'Content-Type':blob.type,'Cache-Control':'public, max-age=31536000'}}));}catch{}}
  function sharedPoster(book){if(!['pdf','archive'].includes(book.type))return Promise.resolve('');if(posterCache.has(book.id))return Promise.resolve(posterCache.get(book.id));const key=sharedPosterUrl(book);if(sharedPosterMisses.has(key))return Promise.resolve('');if(sharedPosterTasks.has(key))return sharedPosterTasks.get(key);const task=(async()=>{try{if('caches'in window){const cache=await caches.open(posterStorage),saved=await cache.match(key);if(saved&&/^image\/(webp|png|jpeg)$/.test(saved.headers.get('Content-Type')||'')){const local=URL.createObjectURL(await saved.blob());posterCache.set(book.id,local);return local;}}}catch{}try{const response=await timedPosterFetch(key,{cache:'no-store'},4000);if(response.status===404){sharedPosterMisses.add(key);return '';}if(!response.ok||!/^image\/(webp|png|jpeg)$/.test(response.headers.get('Content-Type')||''))return '';const blob=await response.blob();if(blob.size>768*1024)return '';await storePosterLocally(key,blob);const poster=URL.createObjectURL(blob);posterCache.set(book.id,poster);return poster;}catch{return '';}})().finally(()=>sharedPosterTasks.delete(key));sharedPosterTasks.set(key,task);return task;}
  function posterData(blob,maxWidth=360,maxHeight=520){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),image=new Image();image.onload=()=>{const canvas=document.createElement('canvas'),scale=Math.min(1,maxWidth/image.naturalWidth,maxHeight/image.naturalHeight);canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/webp',.78));};image.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Capa indisponível'));};image.src=url;});}
  function posterBlob(data){const match=/^data:(image\/(?:webp|png|jpeg));base64,([\s\S]+)$/i.exec(data);if(!match)return null;const binary=atob(match[2]),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return new Blob([bytes],{type:match[1].toLowerCase()});}
  async function saveSharedPoster(book,data){if(!['pdf','archive'].includes(book.type))return;try{const blob=posterBlob(data);if(!blob||blob.size>768*1024)return;const key=sharedPosterUrl(book);await storePosterLocally(key,blob);await timedPosterFetch(key,{method:'PUT',headers:{'Content-Type':blob.type},body:blob,cache:'no-store'},3000);}catch{}}
  async function buildPoster(book){let data;if(book.type==='image')return fileUrl(book.id);if(book.type==='images'&&book.pages?.[0])return fileUrl(book.pages[0]);if(book.type==='pdf'){const task=pdfjsLib.getDocument({url:fileUrl(book.id),rangeChunkSize:131072,disableAutoFetch:true,disableStream:true});try{const doc=await task.promise;book.pageCount=Number(doc.numPages)||0;const page=await doc.getPage(1),size=page.getViewport({scale:1}),scale=Math.min(360/size.width,520/size.height,1),viewport=page.getViewport({scale}),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport}).promise;data=canvas.toDataURL('image/webp',.78);page.cleanup();}finally{await task.destroy().catch(()=>{});}}else{if(Number(book.size)>80*1024*1024)throw Error('Arquivo grande para gerar uma capa');const response=await fetch(fileUrl(book.id));if(!response.ok)throw Error('Gibi indisponível');const zip=await window.JSZip.loadAsync(await response.arrayBuffer()),entries=Object.values(zip.files).filter(file=>!file.dir&&/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name));book.pageCount=entries.length;const entry=entries.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true,sensitivity:'base'}))[0];if(!entry)throw Error('Sem capa');data=await posterData(await entry.async('blob'));}await saveSharedPoster(book,data);posterCache.set(book.id,data);return data;}
  function loadPoster(book){if(book?.posterId)return Promise.resolve(fileUrl(book.posterId));if(posterCache.has(book.id))return Promise.resolve(posterCache.get(book.id));if(posterLoads.has(book.id))return posterLoads.get(book.id);const pending=sharedPoster(book).then(shared=>{if(shared){posterCache.set(book.id,shared);return shared;}const generated=posterQueue.then(()=>buildPoster(book));posterQueue=generated.catch(()=>{});return generated;});const tracked=pending.finally(()=>posterLoads.delete(book.id));posterLoads.set(book.id,tracked);return tracked;}
  async function showPoster(target,book,alt){try{const data=await loadPoster(book);if(!target.isConnected)return;const image=document.createElement('img');image.loading='lazy';image.decoding='async';image.alt=alt;image.src=data;target.prepend(image);target.removeAttribute('data-poster-book');}catch(error){target.removeAttribute('data-poster-book');console.info('Balitu Books: não foi possível gerar o cartaz.',error);}}
  function loadPosters(root){if(!('IntersectionObserver'in window)){for(const cover of root.querySelectorAll('[data-poster-book]')){const [gi,bi]=cover.dataset.posterBook.split(':').map(Number),book=collections[gi]?.books[bi];if(book)void showPoster(cover,book,'Capa de '+titleOf(book));}return;}if(!posterObserver)posterObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;posterObserver.unobserve(entry.target);const [gi,bi]=entry.target.dataset.posterBook.split(':').map(Number),book=collections[gi]?.books[bi];if(book)void showPoster(entry.target,book,'Capa de '+titleOf(book));}},{rootMargin:'220px'});for(const cover of root.querySelectorAll('[data-poster-book]'))if(!posterObserved.has(cover)){posterObserved.add(cover);posterObserver.observe(cover);}}
  function loadPageCounts(root){const fill=target=>{const [groupIndex,bookIndex]=target.dataset.pageCountBook.split(':').map(Number),book=collections[groupIndex]?.books[bookIndex];if(!book){target.removeAttribute('data-page-count-book');return;}void countBookPages(book).then(count=>{if(!target.isConnected)return;target.textContent=count?pageCountText(count):'';target.removeAttribute('data-page-count-book');}).catch(()=>{if(target.isConnected){target.textContent='';target.removeAttribute('data-page-count-book');}});};const targets=root.querySelectorAll('[data-page-count-book]');if(!('IntersectionObserver'in window)){targets.forEach(fill);return;}if(!pageCountObserver)pageCountObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;pageCountObserver.unobserve(entry.target);fill(entry.target);}},{rootMargin:'220px'});targets.forEach(target=>pageCountObserver.observe(target));}
  const groupName=index=>collections[index]?.name||'série';
  function favoriteButton(book){const active=book?.favorite===true,label=`${active?'Remover':'Adicionar'} ${titleOf(book)} ${active?'dos':'aos'} favoritos`;return '<button class="favorite-toggle'+(active?' is-favorite':'')+'" type="button" data-favorite-id="'+escapeHtml(book.id)+'" aria-label="'+escapeHtml(label)+'" title="'+escapeHtml(label)+'" aria-pressed="'+String(active)+'">'+(active?'★':'☆')+'</button>';}
  function updateFavoriteButtons(book){const active=book.favorite===true,label=`${active?'Remover':'Adicionar'} ${titleOf(book)} ${active?'dos':'aos'} favoritos`;for(const button of document.querySelectorAll('.favorite-toggle'))if(button.dataset.favoriteId===String(book.id)){button.classList.toggle('is-favorite',active);button.textContent=active?'★':'☆';button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',label);button.title=label;}}
  function showFavoriteToast(message){let toast=document.querySelector('#favoriteToast');if(!toast){toast=document.createElement('div');toast.id='favoriteToast';toast.className='favorite-toast';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');document.body.append(toast);}toast.textContent=message;toast.classList.add('show');clearTimeout(favoriteToastTimer);favoriteToastTimer=setTimeout(()=>toast.classList.remove('show'),2600);}
  function toggleFavorite(id){const book=totalBooks().find(item=>String(item.id)===String(id));if(!book)return Promise.resolve();const previous=book.favorite===true,on=!previous;book.favorite=on;updateFavoriteButtons(book);if(filterMode==='favorites'&&!selected)drawCollections();const ids=[...new Set((Array.isArray(book.sourceIds)&&book.sourceIds.length?book.sourceIds:[book.id]).filter(Boolean).map(String))];favoriteQueue=favoriteQueue.catch(()=>{}).then(async()=>{const completed=[];try{for(const sourceId of ids){const response=await fetch('/api/gibis/favorite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:sourceId,on})});if(!response.ok)throw Error('favorite save failed');completed.push(sourceId);}}catch(error){await Promise.allSettled(completed.map(sourceId=>fetch('/api/gibis/favorite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:sourceId,on:previous})})));throw error;}}).catch(()=>{if(book.favorite===on){book.favorite=previous;updateFavoriteButtons(book);if(filterMode==='favorites'&&!selected)drawCollections();showFavoriteToast('Não foi possível salvar o favorito. Tente novamente.');}});return favoriteQueue;}
  function wireTiles(root){root.querySelectorAll('[data-book-index]').forEach(button=>button.addEventListener('click',()=>{const group=collections[Number(button.dataset.groupIndex)],book=group?.books[Number(button.dataset.bookIndex)];if(book)openBook(book,button.classList.contains('resume-card')?Number(book.bookmark?.page)||1:undefined);}));root.querySelectorAll('[data-collection-index]').forEach(button=>button.addEventListener('click',()=>selectSeries(collections[Number(button.dataset.collectionIndex)])));root.querySelectorAll('[data-favorite-id]').forEach(button=>button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();void toggleFavorite(button.dataset.favoriteId);}));void loadPosters(root);loadPageCounts(root);}
  function row(title,description,html,kind=''){return '<section class="row"><div class="row-head"><div><h2>'+escapeHtml(title)+'</h2>'+(description?'<p>'+escapeHtml(description)+'</p>':'')+'</div></div><div class="shelf '+kind+'">'+html+'</div></section>';}
  const normalizedName=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[_#]+/g,' ').replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
  function franchiseName(value){
    const name=normalizedName(value);
    if(/os herois mais poderosos da marvel|\bhmpm\b/.test(name))return 'Heróis Mais Poderosos da Marvel';
    if(/a vinganca do submundo/.test(name))return 'A Vingança do Submundo';
    if(/a noite dos mortos vivos|night of the living dead/.test(name))return 'A Noite dos Mortos Vivos';
    if(/gravity falls/.test(name))return 'Gravity Falls';
    if(/shakespeare/.test(name))return 'Shakespeare';
    if(/pelezinho/.test(name))return 'Pelézinho';
    if(/mascarados/.test(name))return 'Mascarados';
    if(/28 dias depois|28 days later/.test(name))return '28 Dias Depois';
    if(/a bela e a fera|beauty and the beast|a fera em mim/.test(name))return 'A Bela e a Fera';
    if(/malevola|maleficent/.test(name))return 'Malévola';
    if(/\bcruella\b/.test(name))return 'Cruella';
    if(/\bvenom\b|venomverse|planeta dos simbiontes/.test(name))return 'Venom';
    if(/marvel zombi|marvel zombie|marvel zumbi/.test(name))return 'Marvel Zombies';
    if(/guardioes da galaxia|guardians of the galaxy/.test(name))return 'Guardiões da Galáxia';
    if(/menino maluquinho|professora maluquinha|diario da julieta|\bmaluquinho\b/.test(name))return 'Menino Maluquinho';
    if(/turma do perere|tininim/.test(name))return 'Turma do Pererê';
    if(/\bliga extraordinaria\b|league of extraordinary gentlemen/.test(name))return 'A Liga Extraordinária';
    if(/\bmickey\b/.test(name))return 'Mickey';
    if(/turma da monica|(?:^| )tmj(?: |$)|^monica(?: |$)|\b(?:cascao|cebolinha|chico bento|magali|tina|bidu|penadinho|papa capim|horacio|do contra)\b|mauricio de sousa/.test(name))return 'Turma da Mônica';
    if(/\bbatman\b|\bcoringa\b|\bbatgirl\b|\bcavaleiro das trevas\b/.test(name))return 'Batman';
    if(/homem aranha|spider man|spiderman/.test(name))return 'Homem-Aranha';
    if(/\bsuperman\b|super homem/.test(name))return 'Superman';
    if(/dragon ball/.test(name))return 'Dragon Ball';
    if(/\bconan\b/.test(name))return 'Conan';
    if(/lucky luke/.test(name))return 'Lucky Luke';
    if(/\btex\b/.test(name))return 'Tex';
    if(/\bchaves\b|\bchapolin\b/.test(name))return 'Chaves e Chapolin';
    if(/\bhulk\b/.test(name))return 'Hulk';
    if(/\bwolverine\b|\bdaken\b/.test(name))return 'Wolverine';
    if(/\bx men\b/.test(name))return 'X-Men';
    if(/\bcapitao america\b|captain america/.test(name))return 'Capitão América';
    if(/\bvingadores\b|\bavengers\b/.test(name))return 'Vingadores';
    if(/liga da justica|justice league/.test(name))return 'Liga da Justiça';
    if(/cavaleiro da lua|moon knight/.test(name))return 'Cavaleiro da Lua';
    if(/arqueiro verde|green arrow/.test(name))return 'Arqueiro Verde';
    if(/\bstar wars\b|darth vader|dawn of the jedi|alvorecer dos jedi/.test(name))return 'Star Wars';
    if(/cavaleiros do zodiaco|saint seiya|knights of the zodiac/.test(name))return 'Cavaleiros do Zodíaco';
    if(/\bnaruto\b/.test(name))return 'Naruto';
    if(/\bone piece\b/.test(name))return 'One Piece';
    if(/\bbleach\b/.test(name))return 'Bleach';
    if(/\bsailor moon\b/.test(name))return 'Sailor Moon';
    if(/\basterix\b/.test(name))return 'Asterix';
    if(/\bpato donald\b/.test(name))return 'Pato Donald';
    if(/\btio patinhas\b/.test(name))return 'Tio Patinhas';
    if(/\bze carioca\b/.test(name))return 'Zé Carioca';
    if(/\bmafalda\b/.test(name))return 'Mafalda';
    if(/\bgarfield\b/.test(name))return 'Garfield';
    if(/motoqueiro fantasma|ghost rider/.test(name))return 'Motoqueiro Fantasma';
    if(/\bfantasma\b|\bphantom\b/.test(name))return 'Fantasma';
    if(/\bzorro\b|don diego de la vega/.test(name))return 'Zorro';
    if(/\btintin\b|\btimtim\b/.test(name))return 'Tintin';
    if(/\btarzan\b/.test(name))return 'Tarzan';
    if(/\bmandrake\b/.test(name))return 'Mandrake';
    if(/flash gordon/.test(name))return 'Flash Gordon';
    if(/principe valente|prince valiant/.test(name))return 'Príncipe Valente';
    if(/\bpopeye\b/.test(name))return 'Popeye';
    if(/hagar|h[aã]gar/.test(name))return 'Hagar';
    if(/recruta zero|beetle bailey/.test(name))return 'Recruta Zero';
    if(/sherlock holmes/.test(name))return 'Sherlock Holmes';
    if(/james bond|\b007\b/.test(name))return 'James Bond';
    if(/indiana jones/.test(name))return 'Indiana Jones';
    if(/\bmulher aranha\b|spider woman/.test(name))return 'Mulher-Aranha';
    if(/\bmulher gato\b|catwoman/.test(name))return 'Mulher-Gato';
    if(/\bpantera negra\b|black panther/.test(name))return 'Pantera Negra';
    if(/\bjusticeiro\b|\bpunisher\b/.test(name))return 'Justiceiro';
    if(/\bthor\b/.test(name))return 'Thor';
    if(/\bblade\b/.test(name))return 'Blade';
    if(/\bthanos\b/.test(name))return 'Thanos';
    if(/\btocha humana\b|human torch/.test(name))return 'Tocha Humana';
    if(/flash gordon/.test(name))return 'Flash Gordon';
    if(/\bthe flash\b|flash no pais das maravilhas/.test(name))return 'Flash';
    if(/\bdoutor who\b|\bdoctor who\b/.test(name))return 'Doctor Who';
    if(/caverna do dragao|dungeons and dragons|dungeons dragons/.test(name))return 'Caverna do Dragão';
    if(/\bgod of war\b/.test(name))return 'God of War';
    if(/mortal kombat/.test(name))return 'Mortal Kombat';
    if(/resident evil/.test(name))return 'Resident Evil';
    if(/highschool of the dead/.test(name))return 'Highschool of the Dead';
    if(/\bwitch\b|as bruxinhas/.test(name))return 'W.I.T.C.H.';
    if(/academia umbrella|umbrella academy/.test(name))return 'Academia Umbrella';
    if(/\bdeath note\b/.test(name))return 'Death Note';
    if(/jako patrulheiro galactico|jaco patrulheiro galactico/.test(name))return 'Dragon Ball';
    if(/\baladdin\b|\balladin\b/.test(name))return 'Aladdin';
    if(/\bthe walking dead\b|walking dead/.test(name))return 'The Walking Dead';
    if(/\binjustice\b|injustica/.test(name))return 'Injustice';
    if(/\bpeter pan\b|capitao gancho|para sempre nunca/.test(name))return 'Peter Pan';
    if(/a pequena sereia|\bursula\b/.test(name))return 'A Pequena Sereia';
    if(/\bcinderela\b|coracao gelado/.test(name))return 'Cinderela';
    if(/branca de neve|rainha ma|a mais bela de todas/.test(name))return 'Branca de Neve';
    if(/\brapunzel\b|mamae bruxa/.test(name))return 'Rapunzel';
    if(/\bdisney\b/.test(name))return 'Disney';
    return '';
  }
  function mergeBookCopies(current,next){
    const currentPage=Number(current.bookmark?.updatedAt)||0,nextPage=Number(next.bookmark?.updatedAt)||0;
    let primary=current;if((next.bookmark&&!current.bookmark)||nextPage>currentPage||next.favorite===true&&current.favorite!==true||next.posterId&&!current.posterId||(Number(next.size)||0)>(Number(current.size)||0)&&!current.bookmark)primary=next;
    const sourceIds=[...new Set([...(Array.isArray(current.sourceIds)?current.sourceIds:[current.id]),...(Array.isArray(next.sourceIds)?next.sourceIds:[next.id])].filter(Boolean).map(String))];
    return {...primary,favorite:current.favorite===true||next.favorite===true,bookmark:primary.bookmark||current.bookmark||next.bookmark,pageCount:primary.pageCount||current.pageCount||next.pageCount,posterId:primary.posterId||current.posterId||next.posterId,added:Math.max(Number(current.added)||0,Number(next.added)||0),sourceIds};
  }
  function duplicateBookKey(book){const name=normalizedName(titleOf(book)),type=String(book.type||'');if(!name||name==='imagens'||name==='sem titulo'||name==='sem titulo identificado'||name==='untitled'||type==='images'||!type)return '';return 'file:'+name+':'+type;}
  function collectionFranchise(source,books){const direct=franchiseName(source.name);if(direct)return direct;const counts=new Map();for(const book of books){const candidate=franchiseName(titleOf(book));if(candidate)counts.set(candidate,(counts.get(candidate)||0)+1);}const ranked=[...counts].sort((a,b)=>b[1]-a[1]);if(!ranked.length)return '';const threshold=Math.max(1,Math.ceil(books.length*.5));return ranked[0][1]>=threshold&&ranked[0][1]>(ranked[1]?.[1]||0)?ranked[0][0]:'';}
  function mergeCollections(input){
    const merged=new Map();
    for(const source of Array.isArray(input)?input:[]){
      if(!source||typeof source.name!=='string')continue;
      const books=(Array.isArray(source.books)?source.books:[]).filter(book=>book&&!/(?:^|[\s._-])sticker(?:$|[\s._-])/i.test(String(book.name||'')));
      if(!books.length)continue;
      const canonical=collectionFranchise(source,books),name=canonical||source.name.trim(),key=normalizedName(name)||String(source.id||name);
      let group=merged.get(key);
      if(!group){group={...source,name,books:[],sourceNames:[],bookKeys:new Map()};merged.set(key,group)}
      if(!group.sourceNames.includes(source.name))group.sourceNames.push(source.name);
      for(const book of books){
        const id=String(book.id||''),idKey=id?'id:'+id:'',fileKey=duplicateBookKey(book),known=idKey&&group.bookKeys.has(idKey)?idKey:fileKey&&group.bookKeys.has(fileKey)?fileKey:'';
        if(known){const index=group.bookKeys.get(known);group.books[index]=mergeBookCopies(group.books[index],book);if(idKey)group.bookKeys.set(idKey,index);if(fileKey)group.bookKeys.set(fileKey,index);continue}
        const index=group.books.length;group.books.push({...book,sourceIds:id?[id]:[]});if(fileKey)group.bookKeys.set(fileKey,index);if(idKey)group.bookKeys.set(idKey,index);
      }
    }
    return [...merged.values()].map(group=>{delete group.bookKeys;group.count=group.books.length;return group}).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'}));
  }
  const genreOrder=['Aventura','Comédia','Super-heróis','Fantasia','Ficção científica','Mistério e terror','Infantil e família','Mangá','Drama e clássicos','Outras histórias'];
  function genreOf(group){
    const name=normalizedName(group.name);
    if(/highschool of the dead/.test(name))return 'Mangá';
    if(/^(flash|injustice|ravena|rei do crime|homem multiplo|os eternos)$/.test(name))return 'Super-heróis';
    if(/a especie|\bzaya\b/.test(name))return 'Ficção científica';
    if(/bram mak morn|dragon magazine|os nordicos|\bsleepless\b/.test(name))return 'Fantasia';
    if(/garotos perdidos/.test(name))return 'Mistério e terror';
    if(/lendas brasileiras|grande almanaque|colecao ruth rocha/.test(name))return 'Infantil e família';
    if(/shakespeare/.test(name))return 'Drama e clássicos';
    if(/a noite dos mortos vivos|marvel zombies|28 dias depois|walking dead/.test(name))return 'Mistério e terror';
    if(/malevola|cruella|a bela e a fera|mickey|gravity falls|pequena sereia|cinderela|branca de neve|rapunzel|peter pan/.test(name))return 'Infantil e família';
    if(/god of war|w i t c h/.test(name))return 'Fantasia';
    if(/a liga extraordinaria|a vinganca do submundo|28 days later/.test(name))return 'Aventura';
    if(/guardioes da galaxia/.test(name))return 'Super-heróis';
    if(/turma da monica|chaves e chapolin|mafalda|asterix|garfield|mortadelo|pelezinho|maluquinho|chiclete com banana|humor|comedia|perere|urtigao|hagar|recruta zero/.test(name))return 'Comédia';
    if(/batman|superman|homem aranha|spider man|spiderman|marvel|dc comics|vingadores|x men|wolverine|hulk|herois|liga da justica|capitao america|mulher maravilha|arqueiro verde|cavaleiro da lua|ultron|tocha humana|canario negro|zatanna|inumanos|shang chi|ciclope|homem de gelo|motoqueiro fantasma|magnum|justiceiro|mulher aranha|mulher gato|titas|pantera negra|thanos|thor|venom|the flash|tropa omega|hmpm|academia umbrella|blade/.test(name))return 'Super-heróis';
    if(/terror|horror|zumbi|vampiro|dracula|mortos vivos|walking dead|hellraiser|noite dos mortos|fragmentos do horror|eu zumbi|resident evil|hellblazer|abate|segredos|misterio|detetive|investigacao/.test(name))return 'Mistério e terror';
    if(/star wars|star trek|robocop|alien|predator|matrix|cyberpunk|blade runner|ficcao cientifica|akira|guerra que o tempo esqueceu|doctor who|darth vader|jedi|guerra universal|galactico|trillium|saga/.test(name))return 'Ficção científica';
    if(/dragon ball|naruto|one piece|bleach|cavaleiros do zodiaco|manga|sailor moon|death note/.test(name))return 'Mangá';
    if(/conan|magia|bruxa|feiticeir|witch|fada|fantasia|dungeons|caverna do dragao|mitologia|contos de fada|malefica|ursula|deuses americanos|odin|inferno de dante|mortal kombat|he man|thundercats/.test(name))return 'Fantasia';
    if(/aventura|lucky luke|\btex\b|zorro|tintin|tarzan|pirata|western|as aventuras|flash gordon|asterix|indiana jones|james bond|fantasma|mandrake|epopeia|samurai|perere/.test(name))return 'Aventura';
    if(/infantil|criancas|kids|princesa|menino maluquinho|historia infantil|aladdin|disney|mickey|tio patinhas|pato donald|ze carioca|gravity falls|diario|ruth rocha|escoteiros|urtigao|perere/.test(name))return 'Infantil e família';
    if(/shakespeare|classicos|biografia|romance|drama|historia de|historia da|graphic novel|rhys bowen/.test(name))return 'Drama e clássicos';
    return 'Outras histórias';
  }
  function genreShelves(series){
    return genreOrder.map(genre=>{const items=series.filter(item=>genreOf(item.group)===genre);if(!items.length)return '';const hint=items.length>7?' · deslize para ver todas':' coleções';return row(genre,items.length>7?items.length+' coleções'+hint:items.length+(items.length===1?' coleção':' coleções'),items.map((item,index)=>tileSeries(item.group,item.index,index)).join(''),'series-shelf');}).join('');
  }
  function setHero(){const newest=totalBooks().slice().sort((a,b)=>Number(b.added||0)-Number(a.added||0)),book=newest[0];featuredBook=book||null;const group=book&&collections.find(item=>item.books.includes(book)),request=++heroRequest;heroPoster?.removeAttribute('src');heroPoster?.classList.remove('ready');heroRating.hidden=true;heroReviews.hidden=!book;if(book){heroReviews.href='https://www.google.com/search?q='+encodeURIComponent(titleOf(book)+' resenha avaliação');void loadPoster(book).then(data=>{if(request===heroRequest&&heroPoster){heroPoster.src=data;heroPoster.classList.add('ready');}}).catch(error=>console.info('Balitu Books: capa de destaque indisponível.',error));}heroTitle.textContent=book?titleOf(book):'Histórias para abrir novos mundos.';heroText.textContent=book?`${group?.name||'Uma nova leitura'} · ${group?.books.length||0} volumes na série`:'Séries, volumes e revistas reunidos em um só lugar.';heroMeta.textContent=book?`${itemMeta(book)||'Leitura online'} · sua página fica salva automaticamente`:'Leitura online · seu marcador fica salvo';heroRead.textContent=book?'Ler agora  ›':'Explorar séries';heroRead.onclick=()=>book&&openBook(book);heroSeries.onclick=()=>{filterMode='series';selected=null;document.querySelectorAll('#filters button').forEach(button=>button.classList.toggle('active',button.dataset.filter==='series'));drawCollections();collectionsEl.scrollIntoView({behavior:'smooth',block:'start'});};}
  function drawResume(){
    const recent=savedBooks().slice(0,1);resumeEl.hidden=!recent.length;
    resumeEl.innerHTML=recent.length?'<div class="row-head"><h2>Continuar lendo</h2></div><div class="resume-grid">'+recent.map(book=>{const g=collections.find(group=>group.books.includes(book)),gi=collections.indexOf(g),bi=g?.books.indexOf(book)||0;return '<button class="resume-card" type="button" data-group-index="'+gi+'" data-book-index="'+bi+'"><span class="book-mark">▤</span><span><b>'+escapeHtml(titleOf(book))+'</b><small>'+Number(book.bookmark.page)+' de '+Number(book.bookmark.totalPages||'—')+' páginas</small></span></button>';}).join('')+'</div>':'';wireTiles(resumeEl);
  }
  function drawCollections(){
    collectionsEl.hidden=!!selected;booksEl.hidden=!selected;
    styleFilters.hidden=!!selected;
    document.querySelectorAll('#filters button').forEach(button=>{const active=button.dataset.filter===filterMode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    styleFilters.querySelectorAll('button').forEach(button=>{const active=button.dataset.style===styleMode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    if(!collections.length){collectionsEl.innerHTML='<p class="empty">Ainda não há séries na estante. Os gibis baixados aparecem aqui automaticamente.</p>';return;}
    const q=search.value.trim().toLocaleLowerCase('pt-BR'),all=collections.flatMap((group,gi)=>group.books.map((book,bi)=>({group,gi,book,bi}))).filter(x=>(styleMode==='all'||stylesOf(x.group).includes(styleMode))&&(!q||`${x.group.name} ${x.book.name} ${x.book.season||''}`.toLocaleLowerCase('pt-BR').includes(q)));
    const series=collections.map((group,index)=>({group,index})).filter(x=>(styleMode==='all'||stylesOf(x.group).includes(styleMode))&&(!q||x.group.name.toLocaleLowerCase('pt-BR').includes(q)||x.group.books.some(book=>book.name.toLocaleLowerCase('pt-BR').includes(q))));
    const newest=all.slice().sort((a,b)=>Number(b.book.added||0)-Number(a.book.added||0)),recent=newest.filter(x=>Number(x.book.added)>Date.now()-30*864e5),fresh=recent.length?recent.slice(0,14):newest.slice(0,14);
    const favorites=all.filter(x=>x.book.favorite===true);if(filterMode==='favorites'){collectionsEl.innerHTML=favorites.length?row('Favoritos',`${favorites.length} gibis salvos`,favorites.map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join('')):'<p class="empty">Toque na estrela de um gibi para guardá-lo aqui.</p>';wireTiles(collectionsEl);return;}
    if(q){collectionsEl.innerHTML=row('Resultados da busca',`${all.length} volumes e edições`,all.map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join(''))||'<p class="empty">Nenhum título encontrado.</p>';wireTiles(collectionsEl);return;}
    if(filterMode==='new'){collectionsEl.innerHTML=row('Novidades',recent.length?'Adicionados recentemente à sua biblioteca':'Volumes mais recentes da estante',fresh.map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join(''))||'<p class="empty">Ainda não há novidades.</p>';wireTiles(collectionsEl);return;}
    if(filterMode==='series'){collectionsEl.innerHTML=genreShelves(series)||'<p class="empty">Nenhuma coleção encontrada.</p>';wireTiles(collectionsEl);return;}
    collectionsEl.innerHTML=(fresh.length?row('Novidades',recent.length?'Chegaram recentemente a sua biblioteca':'Volumes mais recentes da estante',fresh.map((x,i)=>tileBook(x.book,x.gi,x.bi,i)).join('')):'')+genreShelves(series);wireTiles(collectionsEl);
  }
  function selectSeries(group){if(!group)return;selected=group;drawCollections();drawBooks();booksEl.scrollIntoView({behavior:'smooth',block:'start'});}
  function drawBooks(){
    if(!selected)return;
    booksEl.hidden=false;
    const query=search.value.trim().toLocaleLowerCase('pt-BR'),visible=selected.books.filter(book=>!query||book.name.toLocaleLowerCase('pt-BR').includes(query)),buckets=new Map();
    for(const book of visible){const season=book.season||'Volumes e edições';if(!buckets.has(season))buckets.set(season,[]);buckets.get(season).push(book);}
    const groupIndex=collections.indexOf(selected);
    booksEl.innerHTML='<div class="books-head"><button id="backCollections" type="button">‹ Todas as séries</button><div class="series-info"><h2>'+escapeHtml(selected.name)+'</h2><p>'+visible.length+(visible.length!==selected.books.length?' de '+selected.books.length:'')+' volumes e edições · seu progresso fica salvo automaticamente</p></div></div>'+
      ([...buckets].map(([season,books],si)=>row(season,`${books.length} ${books.length===1?'edição':'edições'}`,books.map((book,bi)=>tileBook(book,groupIndex,selected.books.indexOf(book),si+bi)).join(''))).join('')||'<p class="empty">Nenhum volume corresponde à busca.</p>');
    booksEl.querySelector('#backCollections')?.addEventListener('click',()=>{selected=null;drawCollections();collectionsEl.scrollIntoView({behavior:'smooth',block:'start'});});wireTiles(booksEl);
  }
  async function revealEntryAfterCovers(){
    if(!entryScreen)return;
    await Promise.resolve();
    const candidates=[...document.querySelectorAll('#heroPoster,#resume img,#collections img,#books img')];
    const visible=candidates.filter(image=>{const rect=image.getBoundingClientRect();return rect.width>0&&rect.height>0&&rect.top<innerHeight*1.5;});
    for(const image of visible){image.loading='eager';try{image.fetchPriority='high';}catch{}}
    const waits=visible.map(image=>image.complete?Promise.resolve():new Promise(resolve=>{image.addEventListener('load',resolve,{once:true});image.addEventListener('error',resolve,{once:true});}));
    await Promise.race([Promise.all(waits),new Promise(resolve=>setTimeout(resolve,4500))]);
    entryScreen.classList.add('done');
  }
  function captureShelfScroll(root){
    const positions=new Map();
    for(const shelf of root.querySelectorAll('.shelf')){
      const row=shelf.closest('.row'),title=row?.querySelector('.row-head h2')?.textContent?.trim();
      if(!title)continue;
      const key=(shelf.classList.contains('series-shelf')?'series:':'items:')+title;
      positions.set(key,shelf.scrollLeft);
    }
    return positions;
  }
  function restoreShelfScroll(root,positions){
    if(!positions?.size)return;
    for(const shelf of root.querySelectorAll('.shelf')){
      const row=shelf.closest('.row'),title=row?.querySelector('.row-head h2')?.textContent?.trim();
      if(!title)continue;
      const key=(shelf.classList.contains('series-shelf')?'series:':'items:')+title,position=positions.get(key);
      if(Number.isFinite(position))shelf.scrollLeft=Math.max(0,Math.min(position,shelf.scrollWidth-shelf.clientWidth));
    }
  }
  async function refreshLibrary(){
    if(refreshing)return;refreshing=true;
    try{const response=await fetch('/api/gibis/list',{cache:'no-store'});if(response.status===401){location.replace('/entrar?volta='+encodeURIComponent(location.pathname+location.search));return;}if(!response.ok)throw Error();const data=await response.json();collections=mergeCollections(data.collections||[]);const collectionShelfPositions=captureShelfScroll(collectionsEl),bookShelfPositions=captureShelfScroll(booksEl);setHero();drawResume();if(selected)selected=collections.find(group=>group.name===selected.name)||null;if(selected){drawBooks();restoreShelfScroll(booksEl,bookShelfPositions);}else{drawCollections();restoreShelfScroll(collectionsEl,collectionShelfPositions);}await revealEntryAfterCovers();}
    catch{if(!collections.length)collectionsEl.innerHTML='<p class="empty">Não foi possível carregar a estante agora.</p>';entryScreen?.classList.add('done');}
    finally{refreshing=false;}
  }
  function setStatus(message,retry=false){status.replaceChildren();status.hidden=!message;if(!message)return;const copy=document.createElement('span');copy.textContent=message;status.append(copy);if(retry&&currentBook){const button=document.createElement('button');button.type='button';button.className='reader-retry';button.textContent='Tentar novamente';button.addEventListener('click',()=>void openBook(currentBook,pageNumber));status.append(button);}}
  function totalPages(){return pdfDoc?.numPages||currentPages.length;}
  function clampedZoom(value){return Math.max(minimumZoom,Math.min(4,Math.round(value*100)/100));}
  function saveBookmark(){
    const count=totalPages();if(!currentBook||!count)return;
    const body=JSON.stringify({id:currentBook.id,page:pageNumber,totalPages:count});
    saveQueue=saveQueue.catch(()=>{}).then(()=>fetch('/api/gibis/progress',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true})).then(response=>{if(!response.ok)throw Error('save failed');});void saveQueue.catch(()=>{});
    if(currentBook)currentBook.bookmark={page:pageNumber,totalPages:count,updatedAt:Date.now()};
  }
  function clearPageUrl(){if(pageObjectUrl){URL.revokeObjectURL(pageObjectUrl);pageObjectUrl='';}}
  function pageElement(index){return verticalPages.querySelector('[data-page="'+(index+1)+'"]');}
  function restoreInitialPageGeometry(index,generation,width,height){if(generation!==restoreGeneration||restorePage!==index+1)return;for(const wrap of verticalPages.children)if(!wrap.querySelector('canvas,img'))wrap.style.aspectRatio=width+'/'+height;requestAnimationFrame(()=>{if(generation!==verticalGeneration||generation!==restoreGeneration||restorePage!==index+1)return;scrollToVerticalPage(restorePage,'auto');restorePage=0;scheduleVerticalPageUpdate();});}
  function enqueueVerticalPage(index){const key=verticalGeneration+':'+index;if(index<0||index>=totalPages()||verticalRendered.has(index)||verticalRendering.has(key)||verticalRenderQueue.some(item=>item.key===key))return;verticalRenderQueue.push({index,generation:verticalGeneration,key});processVerticalQueue();}
  function processVerticalQueue(){while(verticalActive<2&&verticalRenderQueue.length){const task=verticalRenderQueue.shift();if(task.generation!==verticalGeneration||verticalRendered.has(task.index)||verticalRendering.has(task.key))continue;verticalRendering.add(task.key);verticalActive++;const finish=retry=>{verticalRendering.delete(task.key);verticalActive=Math.max(0,verticalActive-1);if(retry&&task.generation===verticalGeneration)enqueueVerticalPage(task.index);processVerticalQueue();};void renderVerticalPage(task.index,task.generation).then(finish,error=>{console.info('Balitu Books: página vertical não carregou.',error);finish(false);});}}
  async function renderVerticalPage(index,generation=verticalGeneration){const renderZoom=zoom,renderRevision=zoomRevision,wrap=pageElement(index);if(!wrap||wrap.querySelector('canvas, img'))return false;try{
      if(pdfDoc){const page=await pdfDoc.getPage(index+1);if(generation!==verticalGeneration||!wrap.isConnected){page.cleanup();return false;}if(renderRevision!==zoomRevision){page.cleanup();return true;}const natural=page.getViewport({scale:1});restoreInitialPageGeometry(index,generation,natural.width,natural.height);const width=Math.max(220,stage.clientWidth-(matchMedia('(max-width: 720px)').matches?0:20))*renderZoom,viewport=page.getViewport({scale:width/natural.width}),pixelCap=Math.sqrt(6000000/(viewport.width*viewport.height)),outputScale=Math.min(window.devicePixelRatio||1,matchMedia('(max-width: 720px)').matches?1.25:1.5,pixelCap),item=document.createElement('canvas');item.width=Math.ceil(viewport.width*outputScale);item.height=Math.ceil(viewport.height*outputScale);item.style.width=Math.ceil(viewport.width)+'px';item.style.height=Math.ceil(viewport.height)+'px';wrap.style.aspectRatio=natural.width+'/'+natural.height;wrap.style.width=(renderZoom*100)+'%';await page.render({canvasContext:item.getContext('2d',{alpha:false}),viewport,transform:outputScale===1?null:[outputScale,0,0,outputScale,0,0],background:'rgb(255,255,255)'}).promise;if(generation!==verticalGeneration||!wrap.isConnected){page.cleanup();return false;}if(renderRevision!==zoomRevision){page.cleanup();return true;}if(wrap.querySelector('canvas, img')){page.cleanup();return false;}wrap.prepend(item);page.cleanup();
      }else{const entry=currentPages[index];if(!entry)return false;const item=document.createElement('img');item.alt='Página '+(index+1);item.decoding='async';item.loading='lazy';item.style.width='100%';item.style.height='auto';item.addEventListener('load',()=>{if(generation!==verticalGeneration||!wrap.isConnected)return;wrap.style.aspectRatio=item.naturalWidth+'/'+item.naturalHeight;wrap.style.width=(zoom*100)+'%';restoreInitialPageGeometry(index,generation,item.naturalWidth,item.naturalHeight);},{once:true});if(entry.entry){if(!entry.url){const blob=await entry.entry.async('blob');if(generation!==verticalGeneration||!wrap.isConnected)return false;entry.url=URL.createObjectURL(blob);}item.src=entry.url;}else item.src=fileUrl(entry.id||entry);if(generation!==verticalGeneration||!wrap.isConnected||wrap.querySelector('canvas, img'))return false;wrap.style.width=(zoom*100)+'%';wrap.prepend(item);}
      verticalRendered.add(index);return false;
    }catch(error){if(generation===verticalGeneration)console.info('Balitu Books: página vertical não carregou.',error);return false;}}
  function updateVerticalPage(save=true){if(verticalPages.hidden||restorePage&&restoreGeneration===verticalGeneration)return;const stageRect=stage.getBoundingClientRect(),anchor=stageRect.top+stage.clientHeight*.5;let best=0,bestDistance=Infinity;for(const wrap of verticalPages.children){const rect=wrap.getBoundingClientRect(),distance=anchor<rect.top?rect.top-anchor:anchor>rect.bottom?anchor-rect.bottom:0;if(distance<bestDistance){bestDistance=distance;best=Number(wrap.dataset.page)-1;}}if(best<0)return;if(pageNumber!==best+1){pageNumber=best+1;indicator.textContent='Página '+pageNumber+' de '+totalPages();if(save)saveBookmark();}for(const wrap of verticalPages.children){const index=Number(wrap.dataset.page)-1;if(Math.abs(index-best)<=2)enqueueVerticalPage(index);else if(verticalRendered.has(index)){const media=wrap.querySelector('canvas');if(media){media.width=0;media.height=0;media.remove();verticalRendered.delete(index);}}}}
  function scheduleVerticalPageUpdate(){if(verticalPageFrame)return;verticalPageFrame=requestAnimationFrame(()=>{verticalPageFrame=0;updateVerticalPage();});}
  function renderVerticalStack(){const targetPage=clampPage(pageNumber);verticalGeneration++;const generation=verticalGeneration;restorePage=targetPage;restoreGeneration=generation;verticalObserver?.disconnect();verticalObserver=null;verticalRendered.clear();verticalRenderQueue=[];verticalPages.replaceChildren();const count=totalPages();pageNumber=targetPage;indicator.textContent='Página '+pageNumber+' de '+count;for(let i=0;i<count;i++){const wrap=document.createElement('section');wrap.className='vertical-page';wrap.dataset.page=String(i+1);wrap.setAttribute('aria-label','Página '+(i+1));wrap.style.width=(zoom*100)+'%';wrap.style.aspectRatio='0.71';verticalPages.append(wrap);}verticalPages.hidden=false;stage.classList.add('reader-vertical');status.hidden=true;verticalObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting)enqueueVerticalPage(Number(entry.target.dataset.page)-1);},{root:stage,rootMargin:'120% 0px',threshold:0});for(const wrap of verticalPages.children)verticalObserver.observe(wrap);stage.scrollTop=0;enqueueVerticalPage(targetPage-1);requestAnimationFrame(()=>scrollToVerticalPage(targetPage,'auto'));setTimeout(()=>{if(generation===verticalGeneration&&restoreGeneration===generation&&restorePage){restorePage=0;scheduleVerticalPageUpdate();}},5000);}
  function scrollToVerticalPage(value,behavior='smooth'){const target=pageElement(clampPage(value)-1);if(!target)return;const stageRect=stage.getBoundingClientRect(),targetRect=target.getBoundingClientRect(),top=stage.scrollTop+targetRect.top-stageRect.top-20;stage.scrollTo({top:Math.max(0,top),behavior});}
  function clearVerticalStack(){verticalGeneration++;restorePage=0;restoreGeneration=verticalGeneration;verticalObserver?.disconnect();verticalObserver=null;for(const item of currentPages)if(item.url){URL.revokeObjectURL(item.url);delete item.url;}verticalPages.replaceChildren();verticalPages.hidden=true;verticalRendered.clear();verticalRenderQueue=[];horizontalShiftX=0;verticalPages.style.transform='';}
  function clampPage(value){return Math.max(1,Math.min(totalPages()||1,Math.floor(value)||1));}
  function changePage(value){if(!totalPages())return;scrollToVerticalPage(clampPage(value));}
  async function rerenderVerticalPage(index){const generation=verticalGeneration,revision=zoomRevision,renderZoom=zoom,wrap=pageElement(index),old=wrap?.querySelector('canvas');if(!pdfDoc||!old)return;let page;try{page=await pdfDoc.getPage(index+1);if(generation!==verticalGeneration||revision!==zoomRevision||!wrap.isConnected||wrap.querySelector('canvas')!==old){page.cleanup();return;}const natural=page.getViewport({scale:1}),width=Math.max(220,stage.clientWidth-(matchMedia('(max-width: 720px)').matches?0:20))*renderZoom,viewport=page.getViewport({scale:width/natural.width}),pixelCap=Math.sqrt(6000000/(viewport.width*viewport.height)),outputScale=Math.min(window.devicePixelRatio||1,matchMedia('(max-width: 720px)').matches?1.25:1.5,pixelCap),item=document.createElement('canvas');item.width=Math.ceil(viewport.width*outputScale);item.height=Math.ceil(viewport.height*outputScale);item.style.width=Math.ceil(viewport.width)+'px';item.style.height=Math.ceil(viewport.height)+'px';await page.render({canvasContext:item.getContext('2d',{alpha:false}),viewport,transform:outputScale===1?null:[outputScale,0,0,outputScale,0,0],background:'rgb(255,255,255)'}).promise;if(generation===verticalGeneration&&revision===zoomRevision&&wrap.querySelector('canvas')===old)old.replaceWith(item);page.cleanup();}catch(error){page?.cleanup();console.info('Balitu Books: a página ampliada permaneceu na tela antiga.',error);}}
  function changeZoom(value,previousZoom=zoom,anchor=null){
    const oldZoom=clampedZoom(previousZoom);zoom=clampedZoom(value);zoomRevision++;
    const pinnedTarget=anchor?.target?.isConnected?anchor.target:null,target=pinnedTarget||pageElement(pageNumber-1),focusElement=anchor?.element?.isConnected?anchor.element:(target?.querySelector('canvas,img')||target),stageRect=stage.getBoundingClientRect();
    let focusRatioY=pinnedTarget?Number(anchor.ratioY):NaN,focusViewportY=pinnedTarget?Number(anchor.viewportY):NaN,focusRatioX=pinnedTarget?Number(anchor.ratioX):NaN,focusViewportX=pinnedTarget?Number(anchor.viewportX):NaN;
    if(target&&focusElement&&(!Number.isFinite(focusRatioY)||!Number.isFinite(focusViewportY)||!Number.isFinite(focusRatioX)||!Number.isFinite(focusViewportX))){const rect=focusElement.getBoundingClientRect();focusViewportY=Math.min(stage.clientHeight*.42,180);focusRatioY=Math.max(0,Math.min(1,(stageRect.top+focusViewportY-rect.top)/Math.max(1,rect.height)));focusViewportX=stage.clientWidth/2;focusRatioX=Math.max(0,Math.min(1,(stageRect.left+focusViewportX-rect.left)/Math.max(1,rect.width)));}
    const ratio=zoom/oldZoom;
    for(const wrap of verticalPages.children){wrap.style.width=(zoom*100)+'%';const canvas=wrap.querySelector('canvas');if(canvas){const width=parseFloat(canvas.style.width),height=parseFloat(canvas.style.height);if(width)canvas.style.width=(width*ratio)+'px';if(height)canvas.style.height=(height*ratio)+'px';}}
    if(target&&focusElement&&Number.isFinite(focusRatioY)&&Number.isFinite(focusViewportY)){const rect=focusElement.getBoundingClientRect(),currentStageTop=stage.getBoundingClientRect().top;stage.scrollTop+=rect.top+focusRatioY*rect.height-currentStageTop-focusViewportY;}
    if(target&&focusElement&&Number.isFinite(focusRatioX)&&Number.isFinite(focusViewportX)){
      const rect=focusElement.getBoundingClientRect(),currentStageLeft=stage.getBoundingClientRect().left,pointX=rect.left+focusRatioX*rect.width-currentStageLeft,deltaX=pointX-focusViewportX,oldScrollLeft=stage.scrollLeft;
      stage.scrollLeft=oldScrollLeft+deltaX;horizontalShiftX-=deltaX-(stage.scrollLeft-oldScrollLeft);verticalPages.style.transform=`translateX(${horizontalShiftX}px)`;
      const shifted=focusElement.getBoundingClientRect(),shiftedX=shifted.left+focusRatioX*shifted.width-stage.getBoundingClientRect().left;horizontalShiftX+=focusViewportX-shiftedX;verticalPages.style.transform=`translateX(${horizontalShiftX}px)`;
    }
    if(pdfDoc)void rerenderVerticalPage(pageNumber-1);scheduleVerticalPageUpdate();
  }
  function destroyDocument(){
    clearVerticalStack();const task=loadingTask;loadingTask=null;pdfDoc=null;if(task)void task.destroy().catch(()=>{});currentPages=[];clearPageUrl();
  }
  async function openBook(book,requestedPage){
    if(!book)return;destroyDocument();currentBook=book;pageNumber=Number(requestedPage)||Number(book.bookmark?.page)||1;zoom=1;minimumZoom=zoom;title.textContent=titleOf(book);
    library.hidden=true;reader.hidden=false;document.body.classList.add('reading-open');setStatus('Abrindo o gibi…');indicator.textContent='Carregando páginas…';stage.focus({preventScroll:true});const sequence=++loadSeq;
    try{
      if(book.type==='pdf'){
        // Ative o carregamento progressivo: se o proxy do Drive não responder a Range,
        // o PDF ainda começa a abrir conforme os dados chegam, em vez de esperar pelo arquivo inteiro.
        loadingTask=pdfjsLib.getDocument({url:fileUrl(book.id),rangeChunkSize:512*1024,disableAutoFetch:false,disableStream:false});
        loadingTask.onProgress=({loaded,total})=>{
          if(sequence!==loadSeq)return;
          const received=(Number(loaded)||0)/1048576,all=(Number(total)||0)/1048576;
          setStatus(all>0?`Carregando gibi… ${Math.min(99,Math.round(received/all*100))}%`:`Carregando gibi… ${received.toFixed(1)} MB`);
        };
        let timer;
        let loaded;
        try{
          loaded=await Promise.race([loadingTask.promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('A conexão demorou demais para abrir o arquivo.')),90000);})]);
        }finally{clearTimeout(timer);}
        if(sequence!==loadSeq){void loaded.destroy();return;}pdfDoc=loaded;loadingTask=null;
      }
      else if(book.type==='archive'){setStatus('Baixando o gibi…');const response=await fetch(fileUrl(book.id));if(!response.ok)throw Error('Não foi possível baixar o arquivo');setStatus('Organizando as páginas…');const zip=await window.JSZip.loadAsync(await response.arrayBuffer());if(sequence!==loadSeq)return;const ext=/\.(jpe?g|png|webp|gif|bmp)$/i;currentPages=Object.values(zip.files).filter(entry=>!entry.dir&&ext.test(entry.name)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true,sensitivity:'base'})).map(entry=>({entry}));if(!currentPages.length)throw Error('O gibi não contém páginas para exibir');}
      else currentPages=(book.pages||[]).map(id=>({id}));
      if(sequence!==loadSeq)return;pageNumber=clampPage(pageNumber);renderVerticalStack();
    }catch(error){if(sequence!==loadSeq)return;console.error('Balitu Books',error);if(loadingTask){void loadingTask.destroy().catch(()=>{});loadingTask=null;}setStatus(error?.message==='A conexão demorou demais para abrir o arquivo.'?error.message:'Não foi possível abrir este gibi. Confira a conexão e tente novamente.',true);indicator.textContent='Gibi indisponível';}
  }
  async function closeReader(){if(!restorePage)updateVerticalPage(false);saveBookmark();await saveQueue.catch(()=>{});loadSeq++;destroyDocument();setStatus('');reader.hidden=true;library.hidden=false;document.body.classList.remove('reading-open');stage.scrollTop=0;await refreshLibrary();}
  document.querySelector('#back').addEventListener('click',closeReader);
  stage.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();changePage(pageNumber-1);}else if(event.key==='ArrowRight'){event.preventDefault();changePage(pageNumber+1);}});
  window.addEventListener('keydown',event=>{if(reader.hidden||/INPUT|TEXTAREA/.test(event.target?.tagName||''))return;if(event.key==='Escape'){event.preventDefault();void closeReader();}else if(event.key==='ArrowLeft'){event.preventDefault();changePage(pageNumber-1);}else if(event.key==='ArrowRight'){event.preventDefault();changePage(pageNumber+1);}});
  stage.addEventListener('scroll',scheduleVerticalPageUpdate,{passive:true});
  stage.addEventListener('touchstart',event=>{
    if(event.touches.length!==2||!matchMedia('(max-width: 720px) and (pointer: coarse)').matches)return;
    pinchStartDistance=Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY);
    const centerX=(event.touches[0].clientX+event.touches[1].clientX)/2,centerY=(event.touches[0].clientY+event.touches[1].clientY)/2;
    pinchStartZoom=zoom;pinchActive=true;pinchPreviewTarget=pageElement(pageNumber-1);pinchAnchor=null;
    if(pinchPreviewTarget){
      const element=pinchPreviewTarget.querySelector('canvas,img')||pinchPreviewTarget,rect=pinchPreviewTarget.getBoundingClientRect(),focusRect=element.getBoundingClientRect(),stageRect=stage.getBoundingClientRect();
      pinchAnchor={target:pinchPreviewTarget,element,ratioX:Math.max(0,Math.min(1,(centerX-focusRect.left)/Math.max(1,focusRect.width))),ratioY:Math.max(0,Math.min(1,(centerY-focusRect.top)/Math.max(1,focusRect.height))),viewportX:centerX-stageRect.left,viewportY:centerY-stageRect.top};
      pinchPreviewTarget.style.transformOrigin=`${Math.max(0,centerX-rect.left)}px ${Math.max(0,centerY-rect.top)}px`;
    }
  },{passive:true});
  stage.addEventListener('touchmove',event=>{
    if(!pinchActive||event.touches.length!==2||!pinchPreviewTarget)return;
    if(event.cancelable)event.preventDefault();
    const distance=Math.hypot(event.touches[0].clientX-event.touches[1].clientX,event.touches[0].clientY-event.touches[1].clientY);
    zoom=clampedZoom(pinchStartZoom*distance/Math.max(1,pinchStartDistance));
    pinchPreviewTarget.style.transform=`scale(${zoom/pinchStartZoom})`;
  },{passive:false});
  const finishPinch=event=>{if(!pinchActive||event.touches?.length>1)return;pinchActive=false;const anchor=pinchAnchor;pinchAnchor=null;if(pinchPreviewTarget){pinchPreviewTarget.style.transform='';pinchPreviewTarget.style.transformOrigin='';}pinchPreviewTarget=null;changeZoom(zoom,pinchStartZoom,anchor);};
  stage.addEventListener('touchend',finishPinch,{passive:true});stage.addEventListener('touchcancel',finishPinch,{passive:true});
  const searchClose=document.querySelector('#searchClose');
  const closeSearch=()=>{if(searchPanel.open)searchPanel.close();searchToggle.setAttribute('aria-expanded','false');};
  searchToggle.type='button';
  searchToggle.addEventListener('click',event=>{
    event.preventDefault();
    event.stopPropagation();
    if(searchPanel.open){closeSearch();return;}
    if(matchMedia('(max-width: 720px)').matches)searchPanel.showModal();
    else searchPanel.show();
    searchToggle.setAttribute('aria-expanded','true');
    requestAnimationFrame(()=>search.focus({preventScroll:true}));
  });
  searchClose.addEventListener('click',()=>{closeSearch();searchToggle.focus({preventScroll:true});});
  searchPanel.addEventListener('click',event=>{if(event.target===searchPanel&&searchPanel.matches(':modal')){closeSearch();searchToggle.focus({preventScroll:true});}});
  searchPanel.addEventListener('close',()=>searchToggle.setAttribute('aria-expanded','false'));
  search.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key==='Escape'){event.preventDefault();closeSearch();searchToggle.focus({preventScroll:true});}});
  search.addEventListener('input',()=>selected?drawBooks():drawCollections());
  document.querySelectorAll('#filters button').forEach(button=>button.addEventListener('click',()=>{filterMode=button.dataset.filter;selected=null;drawCollections();}));
  styleFilters.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{styleMode=button.dataset.style;selected=null;drawCollections();}));
  const initialSearch=new URLSearchParams(location.search).get('busca');if(initialSearch){search.value=initialSearch;searchPanel.show();searchToggle.setAttribute('aria-expanded','true');}
  refreshLibrary();
  setInterval(()=>{if(!document.hidden&&reader.hidden)refreshLibrary();},30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&reader.hidden)refreshLibrary();});
})();
