(() => {
  'use strict';
  const W = 1200, H = 900, DB_NAME = 'rabiscalitu-v1', STORE = 'projects';
  const $ = id => document.getElementById(id);
  const board = $('board'), viewport = $('viewport'), layerList = $('layerList'), pixelGrid = $('pixelGrid');
  const saveState = $('saveState'), toastNode = $('toast');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let account = String(window.BALITU_ME?.user || localStorage.getItem('bal-nuvem-email') || 'visitante').trim().toLowerCase();
  if (/github\.io$/.test(location.hostname)) account = (localStorage.getItem('bal-nuvem-email') || account).trim().toLowerCase();
  account = account.replace(/[^a-z0-9@._+-]/g, '_') || 'visitante';
  const projectKey = 'account:' + account;
  let dbPromise, layers = [], activeId = null, layerSeq = 0, tool = 'pen', color = '#31d8d1';
  let brushSize = 8, brushOpacity = 1, zoom = 1, panX = 0, panY = 0;
  let pointer = null, pinch = null, spaceDown = false, saveTimer = 0, toastTimer = 0, dirtyVersion = 0, pressureEnabled = true, hsv = {h:176,s:0.78,v:0.85};
  const touchPoints = new Map();
  const undoStack = [], redoStack = [], historyLimit = matchMedia('(pointer: coarse)').matches ? 6 : 12;

  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(Error('Este navegador não oferece armazenamento local.'));
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || Error('Não foi possível abrir o armazenamento.'));
    });
    return dbPromise;
  }
  function idb(mode, action) {
    return db().then(database => new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, mode), store = tx.objectStore(STORE);
      let req;
      try { req = action(store); } catch (error) { reject(error); return; }
      if (req) { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); }
      else { tx.oncomplete = () => resolve(true); tx.onerror = () => reject(tx.error); }
    }));
  }
  function makeLayer(name, opts = {}) {
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    canvas.className = 'rb-layer-canvas'; canvas.setAttribute('aria-hidden', 'true');
    const layer = {id: opts.id || 'layer-' + (++layerSeq), name: name || 'Camada', canvas, visible: opts.visible !== false, opacity: Number.isFinite(opts.opacity) ? opts.opacity : 1};
    layerSeq = Math.max(layerSeq, Number(String(layer.id).match(/(\d+)$/)?.[1] || 0));
    layer.canvas.style.opacity = String(layer.opacity); layer.canvas.hidden = !layer.visible;
    return layer;
  }
  const activeLayer = () => layers.find(x => x.id === activeId) || layers[layers.length - 1];
  function addFreshLayer(name) {
    const item = makeLayer(name || `Camada ${layerSeq + 1}`);
    layers.push(item); activeId = item.id; syncLayers(); return item;
  }
  function syncLayers() {
    board.replaceChildren();
    for (const layer of layers) { layer.canvas.style.opacity = String(layer.opacity); layer.canvas.hidden = !layer.visible; board.append(layer.canvas); }
    renderLayerList(); updateLayerControls();
  }
  function renderLayerList() {
    layerList.innerHTML = '';
    [...layers].reverse().forEach(layer => {
      const row = document.createElement('div'); row.className = 'rb-layer-row' + (layer.id === activeId ? ' active' : ''); row.dataset.id = layer.id;
      const eye = document.createElement('button'); eye.type = 'button'; eye.className = 'rb-layer-eye'; eye.title = layer.visible ? 'Esconder camada' : 'Mostrar camada'; eye.setAttribute('aria-label', eye.title); eye.textContent = layer.visible ? '◉' : '○';
      eye.addEventListener('click', e => { e.stopPropagation(); layer.visible = !layer.visible; layer.canvas.hidden = !layer.visible; renderLayerList(); queueSave(); });
      const name = document.createElement('button'); name.type = 'button'; name.className = 'rb-layer-name'; name.textContent = layer.name; name.title = 'Selecionar ou renomear camada';
      name.addEventListener('click', () => { activeId = layer.id; renderLayerList(); updateLayerControls(); queueSave(); });
      name.addEventListener('dblclick', () => { const value = prompt('Nome da camada:', layer.name); if (value?.trim()) { layer.name = value.trim().slice(0, 40); renderLayerList(); queueSave(); } });
      row.append(eye, name); layerList.append(row);
    });
  }
  function updateLayerControls() {
    const item = activeLayer(); if (!item) return;
    $('layerOpacity').value = String(Math.round(item.opacity * 100)); $('layerOpacityOut').value = $('layerOpacity').value + '%';
  }
  function showToast(message) {
    toastNode.textContent = message; toastNode.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastNode.classList.remove('show'), 2100);
  }
  function updateSave(text, cls = '') { saveState.textContent = text; saveState.className = 'rb-save' + (cls ? ' ' + cls : ''); }
  function canvasBlob(canvas) { return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Falha ao preparar a camada.')), 'image/png')); }
  function queueSave() { dirtyVersion++; clearTimeout(saveTimer); updateSave('Alterações pendentes…', 'saving'); saveTimer = setTimeout(saveProject, 650); }
  async function saveProject() {
    clearTimeout(saveTimer); const version = dirtyVersion; updateSave('Salvando…', 'saving');
    try {
      const savedLayers = await Promise.all(layers.map(async layer => ({id: layer.id, name: layer.name, visible: layer.visible, opacity: layer.opacity, image: await canvasBlob(layer.canvas)})));
      if (version !== dirtyVersion) return;
      await idb('readwrite', store => store.put({version: 1, width: W, height: H, layers: savedLayers, activeId, tool, color, brushSize, brushOpacity, pressureEnabled, zoom, panX, panY, updatedAt: Date.now()}, projectKey));
      if (version === dirtyVersion) updateSave('Salvo neste aparelho');
    } catch (error) { updateSave('Falha ao salvar', 'error'); console.warn('Rabiscalitu:', error); }
  }
  function blobImage(blob) { return createImageBitmap(blob); }
  async function loadProject() {
    try {
      const saved = await idb('readonly', store => store.get(projectKey));
      if (saved?.layers?.length) {
        layers = [];
        for (const data of saved.layers) {
          const layer = makeLayer(data.name, data); if (data.image) { const image = await blobImage(data.image); layer.canvas.getContext('2d').drawImage(image, 0, 0, W, H); image.close?.(); }
          layers.push(layer);
        }
        activeId = layers.some(x => x.id === saved.activeId) ? saved.activeId : layers[layers.length - 1].id;
        tool = ['pen','pencil','marker','airbrush','eraser','bucket','hand'].includes(saved.tool) ? saved.tool : 'pen';
        color = /^#[0-9a-f]{6}$/i.test(saved.color || '') ? saved.color : '#31d8d1';
        brushSize = Math.max(1, Math.min(100, Number(saved.brushSize) || 8)); brushOpacity = Math.max(.05, Math.min(1, Number(saved.brushOpacity) || 1)); pressureEnabled = saved.pressureEnabled !== false; $("pressureEnabled").checked = pressureEnabled;
        syncLayers(); setTool(tool); setColor(color, false); $('brushSize').value = String(brushSize); $('brushOpacity').value = String(Math.round(brushOpacity * 100)); updateBrushLabels();
        if (Number.isFinite(saved.zoom) && Number.isFinite(saved.panX) && Number.isFinite(saved.panY)) { zoom = Math.max(.08, Math.min(64, saved.zoom)); panX = saved.panX; panY = saved.panY; applyView(); }
        updateSave('Seu último desenho foi aberto'); return true;
      }
    } catch (error) { console.warn('Rabiscalitu:', error); updateSave('Salvamento local indisponível', 'error'); showToast('O navegador bloqueou o armazenamento local.'); }
    layers = []; addFreshLayer('Camada 1'); setColor(color, false); fitCanvas();
    return false;
  }
  function setTool(next) { tool = next; document.querySelectorAll('.rb-tool').forEach(button => button.classList.toggle('active', button.dataset.tool === tool)); viewport.classList.toggle('pan', tool === 'hand' || spaceDown); queueSave(); }
  function setColor(value, remember = true) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) return;
    color = value.toLowerCase(); $('hexColor').value = color; $('nativeColor').value = color; $('colorPreview').style.background = color;
    if (remember) addSwatch(color);
  }
  function rgbToHsv(hex) {
    const r = parseInt(hex.slice(1,3),16)/255, g = parseInt(hex.slice(3,5),16)/255, b = parseInt(hex.slice(5,7),16)/255, max = Math.max(r,g,b), min = Math.min(r,g,b), d = max-min;
    let h = 0; if (d) { if (max === r) h = ((g-b)/d)%6; else if (max === g) h = (b-r)/d+2; else h = (r-g)/d+4; h = (h*60+360)%360; }
    hsv = {h, s: max ? d/max : 0, v: max}; $('hueRange').value = String(Math.round(h)); updateColorPad();
  }
  function hsvHex(h,s,v) {
    const c=v*s, x=c*(1-Math.abs((h/60)%2-1)), m=v-c/2; let rgb;
    if(h<60)rgb=[c,x,0];else if(h<120)rgb=[x,c,0];else if(h<180)rgb=[0,c,x];else if(h<240)rgb=[0,x,c];else if(h<300)rgb=[x,0,c];else rgb=[c,0,x];
    return '#'+rgb.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');
  }
  function updateColorPad() { $('colorPad').style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),hsl(${hsv.h} 100% 50%)`; $('colorKnob').style.left = `${hsv.s*100}%`; $('colorKnob').style.top = `${(1-hsv.v)*100}%`; }
  function addSwatch(value) {
    let recent; try { recent = JSON.parse(localStorage.getItem('rabiscalitu-colors:' + projectKey) || '[]'); } catch { recent = []; }
    recent = [value, ...recent.filter(x => x !== value)].slice(0, 10); try { localStorage.setItem('rabiscalitu-colors:' + projectKey, JSON.stringify(recent)); } catch {}
    const box = $('swatches'); box.replaceChildren(); for (const c of recent) { const button = document.createElement('button'); button.type = 'button'; button.className = 'rb-swatch'; button.style.background = c; button.title = c.toUpperCase(); button.setAttribute('aria-label', 'Selecionar cor ' + c); button.addEventListener('click', () => { setColor(c); rgbToHsv(c); queueSave(); }); box.append(button); }
  }
  function updateBrushLabels() { $('brushSizeOut').value = brushSize + ' px'; $('brushOpacityOut').value = Math.round(brushOpacity*100) + '%'; }
  function applyView() {
    board.style.transform = `translate(${panX}px,${panY}px) scale(${zoom})`; $('zoomOutValue').value = Math.round(zoom*100) + '%';
    const pixelMode = zoom >= 7; pixelGrid.classList.toggle('active', pixelMode);
    if (pixelMode) { pixelGrid.style.backgroundSize = `${zoom}px ${zoom}px`; pixelGrid.style.backgroundPosition = `${panX}px ${panY}px`; pixelGrid.style.opacity = String(Math.min(.7,.35+zoom/180)); }
  }
  function fitCanvas() { const r = viewport.getBoundingClientRect(); zoom = Math.min((r.width-40)/W, (r.height-40)/H, 1.4); panX = (r.width-W*zoom)/2; panY = (r.height-H*zoom)/2; applyView(); queueSave(); }
  function pointFromEvent(event) { const r = viewport.getBoundingClientRect(); return {x:(event.clientX-r.left-panX)/zoom, y:(event.clientY-r.top-panY)/zoom}; }
  function pushUndo(layer = activeLayer()) { if (!layer) return; undoStack.push({id:layer.id, image:layer.canvas.getContext('2d').getImageData(0,0,W,H)}); if(undoStack.length>historyLimit) undoStack.shift(); redoStack.length=0; }
  function restoreHistory(from, to) { const item = from.pop(); if (!item) return; const layer = layers.find(x => x.id === item.id); if (!layer) return; to.push({id:item.id,image:layer.canvas.getContext('2d').getImageData(0,0,W,H)}); layer.canvas.getContext('2d').putImageData(item.image,0,0); queueSave(); }
  function brushContext(layer) {
    const ctx = layer.canvas.getContext('2d', {willReadFrequently: tool === 'bucket'});
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.globalAlpha = tool === 'marker' ? Math.min(.55, brushOpacity*.48) : brushOpacity;
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = tool === 'pencil' ? Math.max(1, brushSize*.62) : tool === 'marker' ? brushSize*2.1 : tool === 'airbrush' ? brushSize*1.8 : brushSize;
    return ctx;
  }
  function pressureAt(event) { return pressureEnabled && event.pointerType === 'pen' && Number(event.pressure) > 0 ? .14 + .86 * Math.max(0,Math.min(1,Number(event.pressure))) : 1; }
  function airDab(ctx, p, pressure=1) { const radius=Math.max(2,brushSize*1.2*pressure), g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);g.addColorStop(0,color);g.addColorStop(1,color+'00');ctx.globalAlpha=brushOpacity*.32;ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fill(); }
  function drawSegment(ctx, a, b, pressureA=1, pressureB=1) {
    const pressure=(pressureA+pressureB)/2;
    if(tool==='airbrush') { const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(2,brushSize*.22)));for(let i=0;i<=steps;i++){const t=i/steps;airDab(ctx,{x:a.x+dx*t,y:a.y+dy*t},pressureA+(pressureB-pressureA)*t);}return; }
    if(tool==='pencil') { ctx.globalAlpha=brushOpacity*.78; }
    ctx.lineWidth=pointer?.baseWidth*pressure || ctx.lineWidth;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  function paintDot(ctx,p,pressure=1) { if(tool==='airbrush')airDab(ctx,p,pressure);else{const width=pointer?.baseWidth*pressure||ctx.lineWidth;ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.6,width/2),0,Math.PI*2);ctx.fill();} }
  function compositeForFill() {
    const temp=document.createElement('canvas');temp.width=W;temp.height=H;const ctx=temp.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    for(const layer of layers)if(layer.visible){ctx.globalAlpha=layer.opacity;ctx.drawImage(layer.canvas,0,0);}ctx.globalAlpha=1;return ctx.getImageData(0,0,W,H);
  }
  function bucketFill(start) {
    const x0=Math.floor(start.x),y0=Math.floor(start.y);if(x0<0||y0<0||x0>=W||y0>=H)return;
    const source=compositeForFill(), sd=source.data, target=activeLayer().canvas.getContext('2d').getImageData(0,0,W,H), td=target.data, seen=new Uint8Array(W*H), mask=new Uint8Array(W*H), stack=new Int32Array(W*H);let top=0;stack[top++]=y0*W+x0;
    const si=(y0*W+x0)*4,sr=sd[si],sg=sd[si+1],sb=sd[si+2],sa=sd[si+3],tol=26;
    const match=i=>{if(seen[i])return false;const p=i*4;return Math.abs(sd[p]-sr)<=tol&&Math.abs(sd[p+1]-sg)<=tol&&Math.abs(sd[p+2]-sb)<=tol&&Math.abs(sd[p+3]-sa)<=tol;};
    while(top){const seed=stack[--top],sy=(seed/W)|0;let sx=seed%W;if(!match(seed))continue;while(sx>0&&match(sy*W+sx-1))sx--;let spanUp=false,spanDown=false;
      for(let x=sx;x<W&&match(sy*W+x);x++){const idx=sy*W+x;seen[idx]=1;mask[idx]=1;
        if(sy>0){const up=idx-W;if(match(up)){if(!spanUp&&top<stack.length)stack[top++]=up;spanUp=true;}else spanUp=false;}
        if(sy<H-1){const down=idx+W;if(match(down)){if(!spanDown&&top<stack.length)stack[top++]=down;spanDown=true;}else spanDown=false;}
      }
    }
    const [r,g,b]=[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16)],alpha=Math.round(255*brushOpacity);
    for(let i=0;i<mask.length;i++)if(mask[i]){const p=i*4;td[p]=r;td[p+1]=g;td[p+2]=b;td[p+3]=alpha;}
    activeLayer().canvas.getContext('2d').putImageData(target,0,0);queueSave();
  }
  function endPointer(event) {
    if(event.pointerType==='touch') { touchPoints.delete(event.pointerId); if(pinch&&pinch.ids.includes(event.pointerId)){pinch=null;pointer=null;queueSave();} }
    if(!pointer||event.pointerId!==pointer.id)return;
    const wasDrawing=pointer.drawing;pointer=null;viewport.classList.remove('panning');
    if(wasDrawing)queueSave();
  }
  viewport.addEventListener('pointerdown',event=>{
    if(event.button!==undefined&&event.button!==0)return;event.preventDefault();viewport.setPointerCapture(event.pointerId);
    if(event.pointerType==='touch') {
      touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(touchPoints.size>=2) {
        if(pointer?.drawing)queueSave();pointer=null;
        const points=[...touchPoints.entries()].slice(-2),a=points[0][1],b=points[1][1],r=viewport.getBoundingClientRect(),cx=(a.x+b.x)/2-r.left,cy=(a.y+b.y)/2-r.top;
        pinch={ids:points.map(item=>item[0]),distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom,worldX:(cx-panX)/zoom,worldY:(cy-panY)/zoom};viewport.classList.remove('panning');return;
      }
    }
    const p=pointFromEvent(event),moving=tool==='hand'||spaceDown;
    pointer={id:event.pointerId,last:p,screen:{x:event.clientX,y:event.clientY},drawing:false,moving};
    if(moving){viewport.classList.add('panning');return;}
    const layer=activeLayer();if(!layer||tool==='bucket')return;
    pushUndo(layer);pointer.drawing=true;const ctx=brushContext(layer);pointer.ctx=ctx;pointer.baseWidth=ctx.lineWidth;pointer.lastPressure=pressureAt(event);paintDot(ctx,p,pointer.lastPressure);pointer.last=p;
  });
  viewport.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'&&touchPoints.has(event.pointerId))touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinch&&pinch.ids.includes(event.pointerId)) {
      const a=touchPoints.get(pinch.ids[0]),b=touchPoints.get(pinch.ids[1]);if(!a||!b)return;
      const r=viewport.getBoundingClientRect(),cx=(a.x+b.x)/2-r.left,cy=(a.y+b.y)/2-r.top;
      zoom=Math.max(.08,Math.min(64,pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance));panX=cx-pinch.worldX*zoom;panY=cy-pinch.worldY*zoom;applyView();return;
    }
    if(!pointer||event.pointerId!==pointer.id)return;
    if(pointer.moving){const r=viewport.getBoundingClientRect();panX+=event.clientX-pointer.screen.x;panY+=event.clientY-pointer.screen.y;pointer.screen={x:event.clientX,y:event.clientY};applyView();return;}
    if(!pointer.drawing)return;const p=pointFromEvent(event),pressure=pressureAt(event);drawSegment(pointer.ctx,pointer.last,p,pointer.lastPressure,pressure);pointer.lastPressure=pressure;pointer.last=p;
  });
  viewport.addEventListener('pointerup',event=>{if(event.pointerType==='touch'){touchPoints.delete(event.pointerId);if(pinch&&pinch.ids.includes(event.pointerId)){pinch=null;pointer=null;queueSave();}}if(pointer&&pointer.id===event.pointerId&&!pointer.moving&&tool==='bucket'){pushUndo();bucketFill(pointFromEvent(event));}endPointer(event);});
  viewport.addEventListener('pointercancel',endPointer);viewport.addEventListener('lostpointercapture',endPointer);
  viewport.addEventListener('wheel',event=>{event.preventDefault();const r=viewport.getBoundingClientRect(),anchor={x:event.clientX-r.left,y:event.clientY-r.top},world={x:(anchor.x-panX)/zoom,y:(anchor.y-panY)/zoom};zoom=Math.max(.08,Math.min(64,zoom*(event.deltaY<0?1.16:.86)));panX=anchor.x-world.x*zoom;panY=anchor.y-world.y*zoom;applyView();queueSave();},{passive:false});

  document.querySelectorAll('.rb-tool').forEach(button=>button.addEventListener('click',()=>setTool(button.dataset.tool)));
  $('brushSize').addEventListener('input',e=>{brushSize=Number(e.target.value);updateBrushLabels();queueSave();});
  $('brushOpacity').addEventListener('input',e=>{brushOpacity=Number(e.target.value)/100;updateBrushLabels();queueSave();});
  $('pressureEnabled').addEventListener('change',e=>{pressureEnabled=e.target.checked;queueSave();});
  $('layerOpacity').addEventListener('input',e=>{const layer=activeLayer();layer.opacity=Number(e.target.value)/100;layer.canvas.style.opacity=String(layer.opacity);$('layerOpacityOut').value=e.target.value+'%';queueSave();});
  $('addLayer').addEventListener('click',()=>{const name=`Camada ${layerSeq+1}`;addFreshLayer(name);queueSave();});
  $('moveLayerUp').addEventListener('click',()=>{const i=layers.findIndex(x=>x.id===activeId);if(i>=0&&i<layers.length-1){[layers[i],layers[i+1]]=[layers[i+1],layers[i]];syncLayers();queueSave();}});
  $('moveLayerDown').addEventListener('click',()=>{const i=layers.findIndex(x=>x.id===activeId);if(i>0){[layers[i],layers[i-1]]=[layers[i-1],layers[i]];syncLayers();queueSave();}});
  $('deleteLayer').addEventListener('click',()=>{if(layers.length<2){showToast('Mantenha ao menos uma camada.');return;}const i=layers.findIndex(x=>x.id===activeId);if(i<0)return;layers.splice(i,1);activeId=layers[Math.max(0,i-1)].id;syncLayers();queueSave();});
  $('undo').addEventListener('click',()=>restoreHistory(undoStack,redoStack));$('redo').addEventListener('click',()=>restoreHistory(redoStack,undoStack));
  $('zoomIn').addEventListener('click',()=>{zoom=Math.min(64,zoom*1.2);applyView();queueSave();});$('zoomOut').addEventListener('click',()=>{zoom=Math.max(.08,zoom/1.2);applyView();queueSave();});$('fitCanvas').addEventListener('click',fitCanvas);
  $('newProject').addEventListener('click',async()=>{if(!confirm('Começar um desenho novo? O desenho atual salvo neste aparelho será substituído.'))return;layers=[];undoStack.length=0;redoStack.length=0;addFreshLayer('Camada 1');fitCanvas();await saveProject();showToast('Novo desenho pronto.');});
  $('exportPng').addEventListener('click',()=>{const out=document.createElement('canvas');out.width=W;out.height=H;const ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);for(const layer of layers)if(layer.visible){ctx.globalAlpha=layer.opacity;ctx.drawImage(layer.canvas,0,0);}ctx.globalAlpha=1;out.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='meu-desenho-rabiscalitu.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);},'image/png');});
  $('imageInput').addEventListener('change',event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!file.type.startsWith('image/')){showToast('Escolha um arquivo de imagem.');return;}const url=URL.createObjectURL(file),image=new Image();image.onload=()=>{const layer=makeLayer(file.name.replace(/\.[^.]+$/,'').slice(0,32)||'Referência',{opacity:1});const scale=Math.min(W/image.naturalWidth,H/image.naturalHeight,1),w=image.naturalWidth*scale,h=image.naturalHeight*scale;layer.canvas.getContext('2d').drawImage(image,(W-w)/2,(H-h)/2,w,h);URL.revokeObjectURL(url);layers.unshift(layer);activeId=layers[layers.length-1].id;syncLayers();queueSave();showToast('Imagem adicionada em uma camada.');};image.onerror=()=>{URL.revokeObjectURL(url);showToast('Não foi possível abrir esta imagem.');};image.src=url;});
  $('nativeColor').addEventListener('input',e=>{setColor(e.target.value);rgbToHsv(color);queueSave();});
  $('hexColor').addEventListener('change',e=>{const val=e.target.value.trim();if(/^#[0-9a-f]{6}$/i.test(val)){setColor(val);rgbToHsv(color);queueSave();}else{e.target.value=color;showToast('Digite uma cor no formato #RRGGBB.');}});
  $('hueRange').addEventListener('input',e=>{hsv.h=Number(e.target.value);setColor(hsvHex(hsv.h,hsv.s,hsv.v));updateColorPad();queueSave();});
  let selectingColor=false;
  function pickSV(event){const r=$('colorPad').getBoundingClientRect();hsv.s=Math.max(0,Math.min(1,(event.clientX-r.left)/r.width));hsv.v=1-Math.max(0,Math.min(1,(event.clientY-r.top)/r.height));setColor(hsvHex(hsv.h,hsv.s,hsv.v));updateColorPad();}
  $('colorPad').addEventListener('pointerdown',e=>{selectingColor=true;$('colorPad').setPointerCapture(e.pointerId);pickSV(e);});$('colorPad').addEventListener('pointermove',e=>{if(selectingColor)pickSV(e);});$('colorPad').addEventListener('pointerup',()=>{selectingColor=false;queueSave();});$('colorPad').addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();hsv.s=Math.max(0,Math.min(1,hsv.s+(e.key==='ArrowRight'?.03:e.key==='ArrowLeft'?-.03:0)));hsv.v=Math.max(0,Math.min(1,hsv.v+(e.key==='ArrowUp'?.03:e.key==='ArrowDown'?-.03:0)));setColor(hsvHex(hsv.h,hsv.s,hsv.v));updateColorPad();queueSave();});
  document.addEventListener('keydown',event=>{
    const tag=event.target?.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||event.target?.isContentEditable)return;
    if(event.code==='Space'){spaceDown=true;viewport.classList.add('pan');event.preventDefault();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();restoreHistory(event.shiftKey?redoStack:undoStack,event.shiftKey?undoStack:redoStack);return;}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='y'){event.preventDefault();restoreHistory(redoStack,undoStack);return;}
    const keys={p:'pen',l:'pencil',m:'marker',a:'airbrush',e:'eraser',b:'bucket',h:'hand'};if(keys[event.key.toLowerCase()])setTool(keys[event.key.toLowerCase()]);
  });
  document.addEventListener('keyup',event=>{if(event.code==='Space'){spaceDown=false;viewport.classList.toggle('pan',tool==='hand');}});
  window.addEventListener('blur',()=>{spaceDown=false;viewport.classList.toggle('pan',tool==='hand');});
  window.addEventListener('resize',()=>{const r=viewport.getBoundingClientRect();if((panX>r.width||panY>r.height||panX+W*zoom<0||panY+H*zoom<0)&&r.width>0&&r.height>0)fitCanvas();});

  $('canvasSizeLabel').textContent=`${W} × ${H} px`;addSwatch(color);updateColorPad();updateBrushLabels();
  const intro=$('intro');if(reducedMotion)intro.classList.add('done');else setTimeout(()=>intro.classList.add('done'),1250);
  loadProject();
})();
