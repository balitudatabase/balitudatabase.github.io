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
  const personalProjectKey = 'account:' + account;
  let projectKey = personalProjectKey;
  let dbPromise, layers = [], activeId = null, layerSeq = 0, tool = 'pen', color = '#31d8d1';
  let brushSize = 8, brushOpacity = 1, zoom = 1, panX = 0, panY = 0;
  let editControlMode = 'brush';
  const stylusPreferenceKey = 'balitu-rabiscalitu-stylus-choice-v1:' + account;
  let stylusPreference = false;
  try { stylusPreference = localStorage.getItem(stylusPreferenceKey) === 'true'; } catch {}
  let pointer = null, pinch = null, spaceDown = false, saveTimer = 0, toastTimer = 0, dirtyVersion = 0, stylusOnly = stylusPreference, hsv = {h:176,s:0.78,v:0.85};
  $('stylusOnly').checked = stylusOnly;
  const touchPoints = new Map(), ignoredPointers = new Set();
  const LIVE_ROOM_KEY = 'balitu-rabiscalitu-live';
  let pageLeaving = false;
  const collab = {ws:null, room:'', mode:'', action:'', id:'', host:false, resumeHost:false, everConnected:false, reconnectTimer:0, reconnectAttempt:0, members:new Map(), connected:false, syncing:false, pendingOps:[], snapshot:null, imageTransfers:new Map(), remoteCursors:new Map(), lastCursorAt:0, leaving:false, returnProjectKey:'', chatOpen:false, chatUnread:0, drawRequests:new Map(), drawRequestPending:false, drawRequestId:''};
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
    if (!opts.id) layerSeq++;
    const layer = {id: opts.id || 'layer-' + crypto.randomUUID(), name: name || 'Camada', canvas, visible: opts.visible !== false, opacity: Number.isFinite(opts.opacity) ? opts.opacity : 1};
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
      eye.addEventListener('click', e => { e.stopPropagation(); layer.visible = !layer.visible; layer.canvas.hidden = !layer.visible; renderLayerList(); queueSave(); sendDrawingOp({type:'layer-update',id:layer.id,visible:layer.visible}); });
      const name = document.createElement('button'); name.type = 'button'; name.className = 'rb-layer-name'; name.textContent = layer.name; name.title = 'Selecionar ou renomear camada';
      name.addEventListener('click', () => { activeId = layer.id; renderLayerList(); updateLayerControls(); queueSave(); });
      name.addEventListener('dblclick', () => { const value = prompt('Nome da camada:', layer.name); if (value?.trim()) { layer.name = value.trim().slice(0, 40); renderLayerList(); queueSave(); sendDrawingOp({type:'layer-update',id:layer.id,name:layer.name}); } });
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
  function updateSave(text, cls = '') { saveState.textContent = text; saveState.className = 'rb-save' + (cls ? ' ' + cls : '') + (collab.connected ? ' collab' : ''); }
  function collabStatus(text, error=false) { const status=$('collabStatus');status.textContent=text;status.hidden=false;status.classList.toggle('error',error);if(String(text).includes('Entre na sua conta Balitu')){const link=document.createElement('a');link.href='/entrar.html?volta=%2Frabiscalitu.html';link.textContent='Entrar e retomar';link.className='rb-live-login';status.append(' ',link);} }
  function saveLiveRoom() {
    if (!collab.room || !collab.mode) return;
    try { sessionStorage.setItem(LIVE_ROOM_KEY, JSON.stringify({room:collab.room,mode:collab.mode,host:!!collab.host,at:Date.now()})); } catch {}
  }
  function clearLiveRoom() { try { sessionStorage.removeItem(LIVE_ROOM_KEY); } catch {} }
  function readLiveRoom() {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(LIVE_ROOM_KEY) || 'null'); } catch {}
    if (!saved || !/^[A-Z0-9_-]{12}$/.test(String(saved.room || '')) || !['assistir','desenhar'].includes(saved.mode) || !Number.isFinite(Number(saved.at))) { clearLiveRoom(); return null; }
    return saved;
  }
  function collabUi() {
    const canInvite=collab.connected&&collab.host&&collab.mode==='desenhar'&&!collab.syncing&&/^[A-Z0-9_-]{12}$/.test(collab.room);
    $('invitePeople').disabled=!canInvite;
    $('invitePeople').title=canInvite?'Convidar pessoas':'Entre em uma sala como anfitrião para convidar';
    if(!canInvite&&$('inviteDialog').open)$('inviteDialog').close();
    const on=collab.connected, viewers=[...collab.members.values()].filter(peer=>peer.id!==collab.id&&peer.mode==='assistir').length, summary=$('collabMembers');summary.hidden=!on;
    summary.textContent=!on?'':collab.syncing?'Carregando o desenho…':collab.mode==='assistir'?'Assistindo ao vivo':`Ao vivo · ${viewers} assistindo`;
    updateBrushPresets();
    const locked=collab.syncing||(on&&collab.mode==='assistir');
    const watchOnly=collab.mode==='assistir'&&(on||collab.syncing);
    document.querySelector('.rb-app').classList.toggle('rb-watch-only',watchOnly);
    viewport.classList.toggle('rb-watching',locked);
    document.querySelectorAll('.rb-tool,#brushSize,#brushOpacity,#stylusOnly,#colorPickerToggle,#colorPickerOk,#hexColor,#nativeColor,#hueRange,#colorPad,#addLayer,#moveLayerUp,#moveLayerDown,#deleteLayer,#layerOpacity,#newProject,#imageInput').forEach(node=>{node.disabled=locked;});
    layerList.inert=locked;$('swatches').inert=locked;$('colorPopover').inert=locked;$('colorPad').tabIndex=locked?-1:0;if(locked)setColorPopover(false);
    const ask=$('collabRequestDraw');ask.hidden=!watchOnly;ask.disabled=!watchOnly||collab.syncing||collab.drawRequestPending;ask.textContent=collab.drawRequestPending?'Pedido enviado':collab.syncing?'Carregando desenho…':'Pedir para desenhar junto';
    $('newProject').hidden=watchOnly;$('exportPng').hidden=watchOnly;
    const nextRequest=[...collab.drawRequests.values()][0],requestBox=$('collabDrawRequest');requestBox.hidden=!on||!collab.host||collab.mode!=='desenhar'||collab.syncing||!nextRequest;
    if(nextRequest)$('collabDrawRequestName').textContent=`${nextRequest.nome} quer desenhar junto.`;
    $('collabChatDock').hidden=!on;$('collabChatPanel').hidden=!on||!collab.chatOpen;$('collabChatInput').disabled=!on||collab.syncing;$('collabChatToggle').setAttribute('aria-expanded',String(on&&collab.chatOpen));
    const badge=$('collabChatBadge');badge.hidden=!on||!collab.chatUnread;badge.textContent=String(collab.chatUnread);
    if(on) updateSave(collab.syncing?'Sincronizando sala…':collab.mode==='assistir'?'Assistindo ao vivo':'Transmitindo ao vivo');
    else if(saveState.classList.contains('collab')) updateSave('Salvo neste aparelho');
  }
  function publishLivePresence() {
    const room=collab.connected&&collab.host?collab.room:'';
    window.__rabiscalituOnlineRoom=room;
    window.dispatchEvent(new CustomEvent('rabiscalitu-presence',{detail:{room}}));
  }
  function roomSend(message) {
    if(!collab.ws||collab.ws.readyState!==WebSocket.OPEN)return false;
    const raw=JSON.stringify(message);if(raw.length>58000)return false;
    try{collab.ws.send(raw);return true}catch{return false}
  }
  function sendDrawingOp(op) { if(collab.connected&&collab.mode==='desenhar'&&!collab.remoteApplying)roomSend({t:'r-op',op}); }
  function randomLiveId() { return crypto.randomUUID().replace(/-/g,'').slice(0,12).toUpperCase(); }
  function savedLoginSession() { try { const value=JSON.parse(localStorage.getItem('bal-nuvem-sessao')||'null');return value?.fb?.refreshToken?value:null; } catch { return null; } }
  function freshSavedToken(session=savedLoginSession()) { const fb=session?.fb,token=String(fb?.idToken||'');return token&&Number(fb?.exp)>Date.now()+5000?token:''; }
  async function serviceWorkerController() {
    const serviceWorker=navigator.serviceWorker;if(!serviceWorker)return null;if(serviceWorker.controller)return serviceWorker.controller;
    try{await serviceWorker.register('/sw.js',{scope:'/'});await serviceWorker.ready;}catch{}
    if(serviceWorker.controller)return serviceWorker.controller;
    return new Promise(resolve=>{let finished=false;const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);serviceWorker.removeEventListener('controllerchange',changed);resolve(serviceWorker.controller||null)};const changed=()=>{if(serviceWorker.controller)finish()};const timer=setTimeout(finish,6000);serviceWorker.addEventListener('controllerchange',changed);if(serviceWorker.controller)finish()});
  }
  async function syncSavedSession(controller,session) {
    if(!controller||!session?.fb?.refreshToken)return false;
    const requestId='rabisco-'+crypto.randomUUID();
    return new Promise(resolve=>{let finished=false;const finish=value=>{if(finished)return;finished=true;clearTimeout(timer);navigator.serviceWorker.removeEventListener('message',message);resolve(value)};const message=event=>{const data=event.data||{},sameAccount=String(data.sessao?.email||'').toLowerCase()===String(session.email||session.fb.email||'').toLowerCase();if(data.type==='sessao-salva'&&(data.requestId===requestId||(!data.requestId&&sameAccount)))finish(Boolean(data.sessao?.fb?.refreshToken))};const timer=setTimeout(()=>finish(false),5000);navigator.serviceWorker.addEventListener('message',message);try{controller.postMessage({type:'garantir-sessao',sessao:session,requestId})}catch{finish(false)}});
  }
  async function fetchSiteToken() { try{const r=await fetch('/api/nuvem/meu-token',{cache:'no-store',credentials:'same-origin'});if(!r.ok)return '';return String((await r.json()).token||'')}catch{return ''} }
  async function siteToken() {
    const session=savedLoginSession(),cached=freshSavedToken(session);if(cached)return cached;
    const controller=await serviceWorkerController();
    if(controller&&session?.fb?.refreshToken)await syncSavedSession(controller,session);
    let token=await fetchSiteToken();if(token)return token;
    // Uma sessão renovada pelo Service Worker pode chegar um instante depois do primeiro pedido.
    await new Promise(resolve=>setTimeout(resolve,350));token=await fetchSiteToken();return token||freshSavedToken();
  }
  async function connectRoom(room,action,mode,options={}) {
    room=String(room||'').trim().toUpperCase();if(!/^[A-Z0-9_-]{12}$/.test(room)){collabStatus('Não consegui abrir esse desenho ao vivo.',true);return;}
    const sameRoom=collab.room===room;
    if(collab.ws&&collab.ws.readyState<2){const oldSocket=collab.ws;collab.ws=null;collab.leaving=true;oldSocket.close();}
    collab.room=room;collab.action=action;collab.mode=mode;collab.resumeHost=!!options.resumeHost;collab.host=action==='criar'||collab.resumeHost;collab.everConnected=!!options.alreadyConnected||(sameRoom&&collab.everConnected);collab.reconnectAttempt=options.reconnect?collab.reconnectAttempt:0;collab.id='';collab.members.clear();collab.connected=false;collab.syncing=action==='entrar';publishLivePresence();collab.pendingOps=[];collab.snapshot=null;collab.imageTransfers.clear();collab.remoteCursors.clear();collab.chatOpen=false;collab.chatUnread=0;$('collabChatMessages').replaceChildren();collab.leaving=false;collabStatus(options.reconnect?'Reconectando à transmissão ao vivo…':action==='criar'?'Ligando seu desenho ao Online agora…':'Abrindo o desenho ao vivo…');collabUi();
    const token=await siteToken();let guestName='';if(pageLeaving)return;
    if(!token){if(action==='criar'||collab.resumeHost||collab.everConnected){collab.syncing=false;collabUi();if(collab.everConnected)scheduleRoomReconnect();else clearLiveRoom();collabStatus('Entre na sua conta Balitu para retomar a transmissão.',true);return;}guestName=String(new URL(location.href).searchParams.get('nome')||'').trim();if(!guestName)guestName=String(prompt('Qual nome devemos mostrar para você na sala?')||'').trim();guestName=guestName.replace(/[\u0000-\u001f<>"'`\\]/g,'').replace(/\s+/g,' ').slice(0,30);if(!guestName){collab.syncing=false;collabUi();collabStatus('Digite um nome para entrar na sala.',true);return;}}
    const url=new URL('wss://balitu-porteiro.alaorfrangullysjunior.workers.dev/rabiscalitu-room');url.searchParams.set('sala',room);url.searchParams.set('acao',action);url.searchParams.set('modo',mode);url.searchParams.set('v','2');if(collab.resumeHost||options.resumeEditor)url.searchParams.set('retomar','1');if(token)url.searchParams.set('t',token);else url.searchParams.set('nome',guestName);
    let ws;try{ws=new WebSocket(url)}catch{collab.syncing=false;collabUi();collabStatus('Não consegui abrir a conexão agora.',true);if(collab.everConnected)scheduleRoomReconnect();else clearLiveRoom();return;}
    if(action==='entrar'&&mode==='assistir'){collab.returnProjectKey=personalProjectKey;projectKey='room:'+room+':'+account;}
    collab.ws=ws;ws.onopen=()=>{if(collab.ws===ws)collabStatus('Conexão aberta. Entrando na sala…')};
    ws.onmessage=event=>{let message;try{message=JSON.parse(event.data)}catch{return}handleRoomMessage(message).catch(error=>{console.warn('Rabiscalitu sala:',error);collabStatus('Não consegui sincronizar este desenho.',true)})};
    ws.onerror=()=>{if(collab.ws===ws){collabStatus('A conexão caiu. Tentando retomar a transmissão…');try{ws.close()}catch{}}};
    ws.onclose=()=>{if(collab.ws!==ws)return;const left=collab.leaving,wasConnected=collab.everConnected,restorePersonal=collab.action==='entrar';collab.ws=null;collab.connected=false;collab.members.clear();collab.chatOpen=false;collab.chatUnread=0;clearRemoteCursors();publishLivePresence();collabUi();if(left){clearLiveRoom();collab.syncing=false;if(restorePersonal){clearTimeout(saveTimer);dirtyVersion++;projectKey=collab.returnProjectKey||personalProjectKey;loadProject().then(()=>showToast('Você saiu da sala; seu desenho pessoal foi restaurado.'));}return;}if(pageLeaving)return;if(wasConnected){collab.syncing=false;collabStatus('Conexão interrompida. Retomando a transmissão…');scheduleRoomReconnect();return;}collab.syncing=false;collab.host=false;clearLiveRoom();collabStatus('Não foi possível conectar à transmissão. Tente entrar novamente.',true);collabUi();};
  }
  function scheduleRoomReconnect() {
    if(pageLeaving||collab.reconnectTimer||!collab.room)return;
    if(collab.reconnectAttempt>=6){clearLiveRoom();collab.host=false;collabStatus('A sala pode ter sido encerrada. Abra o convite novamente para entrar.',true);return;}
    const wait=Math.min(30000,1000*Math.pow(2,Math.min(5,collab.reconnectAttempt++)));
    collab.reconnectTimer=setTimeout(()=>{collab.reconnectTimer=0;if(pageLeaving||collab.connected||collab.ws?.readyState===WebSocket.OPEN)return;const room=collab.room,resumeHost=collab.host&&collab.mode==='desenhar',mode=collab.mode==='desenhar'?'desenhar':'assistir';connectRoom(room,'entrar',mode,{resumeHost,resumeEditor:mode==='desenhar',alreadyConnected:true,reconnect:true});},wait);
  }
  function memberSummary() { collabUi(); }
  function peerColor(id) { let h=0;for(const ch of String(id))h=(h*31+ch.charCodeAt(0))%360;return `hsl(${h} 82% 68%)`; }
  function positionRemoteCursors() { for(const entry of collab.remoteCursors.values())entry.node.style.transform=`translate(${panX+entry.x*zoom}px,${panY+entry.y*zoom}px)`; }
  function clearRemoteCursors() { for(const item of collab.remoteCursors.values())clearTimeout(item.timer);collab.remoteCursors.clear();$('collabCursors').replaceChildren(); }
  function appendChatMessage(from,text,system=false) {
    const node=document.createElement('div');node.className='rb-chat-message'+(system?' system':from?.id===collab.id?' mine':'');
    if(system)node.textContent=String(text||'').slice(0,200);
    else {const who=document.createElement('b'),body=document.createElement('span');who.textContent=String(from?.nome||'Artista').slice(0,40);body.textContent=String(text||'').slice(0,500);node.append(who,body);}
    const list=$('collabChatMessages');list.append(node);while(list.children.length>80)list.firstElementChild.remove();list.scrollTop=list.scrollHeight;
    if(!system&&from?.id!==collab.id&&!collab.chatOpen){collab.chatUnread=Math.min(99,collab.chatUnread+1);collabUi();}
  }
  function sendChatMessage(event) {
    event.preventDefault();const input=$('collabChatInput'),text=input.value.trim().slice(0,500);
    if(!text||!collab.connected)return;
    if(!roomSend({t:'r-chat',text})){showToast('Mensagem não enviada. Confira a conexão.');return;}
    input.value='';
  }
  function requestDrawTogether() {
    if(!collab.connected||collab.mode!=='assistir'||collab.syncing||collab.drawRequestPending)return;
    const requestId=crypto.randomUUID();collab.drawRequestId=requestId;collab.drawRequestPending=true;collabUi();
    if(!roomSend({t:'r-draw-request',requestId})){collab.drawRequestId='';collab.drawRequestPending=false;collabUi();collabStatus('Não consegui enviar o pedido. Tente novamente.',true);return;}
    collabStatus('Pedido enviado ao desenhista.');
  }
  function answerDrawRequest(accepted) {
    const request=[...collab.drawRequests.values()][0];if(!request||!collab.connected||!collab.host)return;
    if(!roomSend({t:'r-draw-response',requestId:request.requestId,to:request.id,accepted:accepted===true})){collabStatus('Não consegui enviar a resposta. Tente novamente.',true);return;}
    collab.drawRequests.delete(request.id);collabUi();
    if(!accepted)appendChatMessage(null,`Pedido de ${request.nome} recusado.`,true);
  }
  function showRemoteCursor(from,x,y) {
    if(!from?.id||from.id===collab.id)return;let entry=collab.remoteCursors.get(from.id);
    if(!entry){const node=document.createElement('div');node.className='rb-remote-cursor';node.style.setProperty('--cursor',peerColor(from.id));const label=document.createElement('span');label.textContent=String(from.nome||'Artista').slice(0,32);node.append(label);$('collabCursors').append(node);entry={node,x,y,timer:0};collab.remoteCursors.set(from.id,entry);}
    entry.x=x;entry.y=y;entry.node.style.transform=`translate(${panX+x*zoom}px,${panY+y*zoom}px)`;clearTimeout(entry.timer);entry.timer=setTimeout(()=>{entry.node.remove();collab.remoteCursors.delete(from.id)},3500);
  }
  function blobToBase64(blob) { return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');reader.onerror=()=>reject(reader.error||Error('Não consegui ler a camada.'));reader.readAsDataURL(blob);}); }
  function base64Blob(data) { const binary=atob(data),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return new Blob([bytes],{type:'image/png'}); }
  async function sendLayerImage(layer) {
    if(!collab.connected||collab.mode!=='desenhar')return;
    const transfer=crypto.randomUUID(),data=await blobToBase64(await canvasBlob(layer.canvas));
    sendDrawingOp({type:'layer-image-start',transfer,id:layer.id});
    for(let offset=0;offset<data.length;offset+=24000){while(collab.ws?.bufferedAmount>750000)await new Promise(resolve=>setTimeout(resolve,15));if(!collab.connected)return;sendDrawingOp({type:'layer-image-chunk',transfer,id:layer.id,data:data.slice(offset,offset+24000)});}
    sendDrawingOp({type:'layer-image-end',transfer,id:layer.id});
  }
  async function sendSnapshot(to) {
    if(!collab.connected||!to)return;
    const meta={layers:layers.map(layer=>({id:layer.id,name:layer.name,visible:layer.visible,opacity:layer.opacity})),activeId,tool,color,brushSize,brushOpacity,pressureEnabled:true};
    if(!roomSend({t:'r-snapshot-start',to,meta}))return;
    for(const layer of layers){const data=await blobToBase64(await canvasBlob(layer.canvas));for(let offset=0;offset<data.length;offset+=24000){while(collab.ws?.bufferedAmount>750000)await new Promise(resolve=>setTimeout(resolve,15));if(!roomSend({t:'r-snapshot-chunk',to,id:layer.id,data:data.slice(offset,offset+24000)}))return;}}
    roomSend({t:'r-snapshot-end',to});
  }
  async function applySnapshot() {
    const snapshot=collab.snapshot;if(!snapshot)return;
    const sessionRoom=collab.room;
    collab.remoteApplying=true;
    try {
      const oldZoom=zoom,oldPanX=panX,oldPanY=panY;layers=[];
      for(const info of snapshot.meta.layers||[]){if(!collab.connected||collab.room!==sessionRoom)return;const layer=makeLayer(info.name,{id:info.id,visible:info.visible,opacity:info.opacity});const data=(snapshot.blobs.get(info.id)||[]).join('');if(data){const image=await blobImage(base64Blob(data));if(!collab.connected||collab.room!==sessionRoom){image.close?.();return;}layer.canvas.getContext('2d').drawImage(image,0,0,W,H);image.close?.();}layers.push(layer);}
      if(!layers.length)layers.push(makeLayer('Camada 1'));
      activeId=layers.some(layer=>layer.id===snapshot.meta.activeId)?snapshot.meta.activeId:layers[layers.length-1].id;layerSeq=Math.max(layerSeq,layers.length);
      tool=['pen','pencil','marker','airbrush','eraser','bucket','hand'].includes(snapshot.meta.tool)?snapshot.meta.tool:'pen';color=/^#[0-9a-f]{6}$/i.test(snapshot.meta.color||'')?snapshot.meta.color:color;brushSize=Math.max(1,Math.min(100,Number(snapshot.meta.brushSize)||8));brushOpacity=Math.max(.05,Math.min(1,Number(snapshot.meta.brushOpacity)||1));$('brushSize').value=String(brushSize);$('brushOpacity').value=String(Math.round(brushOpacity*100));updateBrushLabels();setColor(color,false);setTool(tool);syncLayers();zoom=oldZoom;panX=oldPanX;panY=oldPanY;applyView();
      undoStack.length=0;redoStack.length=0;editControlMode='brush';
    } finally { collab.remoteApplying=false;collab.snapshot=null;collab.syncing=false; }
    const queued=collab.pendingOps.splice(0);for(const op of queued)await applyRemoteOp(op);roomSend({t:'r-snapshot-ready'});queueSave();updateBrushPresets();memberSummary();collabStatus('Desenho sincronizado ao vivo.');showToast('Desenho da sala sincronizado.');
  }
  async function applyRemoteOp(op) {
    if(!op||typeof op.type!=='string')return;
    if(op.type==='stroke'){
      const layer=layers.find(item=>item.id===op.layerId);if(!layer||!Array.isArray(op.points)||!op.points.length)return;
      if(!/^#[0-9a-f]{6}$/i.test(op.color||'')||!Number.isFinite(Number(op.size))||op.points.length>256)return;
      op.size=Math.max(1,Math.min(100,Number(op.size)));op.opacity=Math.max(.05,Math.min(1,Number(op.opacity)||1));
      const ctx=layer.canvas.getContext('2d'),base=op.tool==='pencil'?Math.max(1,op.size*.62):op.tool==='marker'?op.size*2.1:op.tool==='airbrush'?op.size*1.8:op.size;
      ctx.globalCompositeOperation=op.tool==='eraser'?'destination-out':'source-over';ctx.globalAlpha=op.tool==='marker'?Math.min(.55,op.opacity*.48):op.tool==='pencil'?op.opacity*.78:op.opacity;ctx.strokeStyle=op.color;ctx.fillStyle=op.color;ctx.lineCap='round';ctx.lineJoin='round';
      const pts=op.points.map(p=>({x:Number(p[0]),y:Number(p[1]),pressure:Number(p[2])||1}));
      if(op.tool==='airbrush'){
        for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/Math.max(2,op.size*.22)));for(let j=0;j<=steps;j++){const t=j/steps,pres=a.pressure+(b.pressure-a.pressure)*t,radius=Math.max(2,op.size*1.2*pres),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,op.color);g.addColorStop(1,op.color+'00');ctx.globalAlpha=op.opacity*.32;ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();}}
      }else if(pts.length===1){ctx.beginPath();ctx.arc(pts[0].x,pts[0].y,Math.max(.6,base*pts[0].pressure/2),0,Math.PI*2);ctx.fill();}
      else for(let i=1;i<pts.length;i++){ctx.globalAlpha=op.tool==='marker'?Math.min(.55,op.opacity*.48):op.tool==='pencil'?op.opacity*.78:op.opacity;ctx.lineWidth=base*(pts[i-1].pressure+pts[i].pressure)/2;ctx.beginPath();ctx.moveTo(pts[i-1].x,pts[i-1].y);ctx.lineTo(pts[i].x,pts[i].y);ctx.stroke();}
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';queueSave();return;
    }
    if(op.type==='bucket'){const layer=layers.find(item=>item.id===op.layerId);if(layer&&/^#[0-9a-f]{6}$/i.test(op.color||''))bucketFill({x:op.x,y:op.y},layer,op.color,Math.max(.05,Math.min(1,Number(op.opacity)||1)));return;}
    if(op.type==='layer-add'){
      if(layers.some(item=>item.id===op.layer?.id))return;const layer=makeLayer(op.layer?.name,{id:op.layer?.id,visible:op.layer?.visible,opacity:op.layer?.opacity});layers.splice(Math.max(0,Math.min(layers.length,Number(op.index)||0)),0,layer);syncLayers();queueSave();return;
    }
    if(op.type==='layer-delete'){const index=layers.findIndex(item=>item.id===op.id);if(index>=0){layers.splice(index,1);if(!layers.length)layers.push(makeLayer('Camada 1'));if(!layers.some(item=>item.id===activeId))activeId=layers[layers.length-1].id;syncLayers();queueSave();}return;}
    if(op.type==='layer-order'){const byId=new Map(layers.map(item=>[item.id,item]));layers=(op.ids||[]).map(id=>byId.get(id)).filter(Boolean).concat(layers.filter(item=>!op.ids?.includes(item.id)));syncLayers();queueSave();return;}
    if(op.type==='layer-update'){const layer=layers.find(item=>item.id===op.id);if(layer){if(typeof op.name==='string')layer.name=op.name.slice(0,40);if(typeof op.visible==='boolean'){layer.visible=op.visible;layer.canvas.hidden=!op.visible;}if(Number.isFinite(op.opacity)){layer.opacity=Math.max(0,Math.min(1,op.opacity));layer.canvas.style.opacity=String(layer.opacity);}renderLayerList();updateLayerControls();queueSave();}return;}
    if(op.type==='reset'){layers=[makeLayer(op.name||'Camada 1',{id:op.id})];activeId=layers[0].id;undoStack.length=0;redoStack.length=0;editControlMode='brush';syncLayers();updateBrushPresets();fitCanvas();queueSave();return;}
    if(op.type==='layer-image-start'){collab.imageTransfers.set(op.transfer,{id:op.id,parts:[]});return;}
    if(op.type==='layer-image-chunk'){const transfer=collab.imageTransfers.get(op.transfer);if(transfer)transfer.parts.push(op.data||'');return;}
    if(op.type==='layer-image-end'){const transfer=collab.imageTransfers.get(op.transfer),layer=layers.find(item=>item.id===op.id||item.id===transfer?.id);collab.imageTransfers.delete(op.transfer);if(transfer&&layer){const image=await blobImage(base64Blob(transfer.parts.join('')));const ctx=layer.canvas.getContext('2d');ctx.clearRect(0,0,W,H);ctx.drawImage(image,0,0,W,H);image.close?.();queueSave();}return;}
  }
  async function handleRoomMessage(message) {
    if(message.t==='r-room'){
      const peers=message.peers||[];collab.connected=true;collab.everConnected=true;collab.reconnectAttempt=0;collab.reconnectTimer=0;collab.host=!!message.host;collab.id=message.id;collab.mode=message.mode==='desenhar'?'desenhar':'assistir';collab.syncing=!!message.syncing;collab.members.clear();collab.drawRequests.clear();collab.drawRequestPending=false;collab.drawRequestId='';collab.members.set(message.id,{id:message.id,nome:'Você',mode:collab.mode});for(const peer of peers)collab.members.set(peer.id,peer);saveLiveRoom();publishLivePresence();collabUi();appendChatMessage(null,'Conectado ao desenho ao vivo. Use o chat ou Online agora para conversar por voz.',true);collabStatus(collab.syncing?'Sincronizando novamente o desenho…':collab.mode==='assistir'?'Você está assistindo ao vivo.':'Seu desenho está disponível em Online agora.');showToast(collab.mode==='assistir'?'Você está assistindo ao vivo.':'Seu desenho está ao vivo.');collab.resumeHost=false;return;
    }
    if(message.t==='r-host'){
      collab.drawRequestPending=false;collab.drawRequestId='';
      if(message.id===collab.id){collab.host=true;collab.mode='desenhar';collab.drawRequestPending=false;collab.drawRequestId='';saveLiveRoom();publishLivePresence();collabStatus('Você assumiu a sala e pode convidar pessoas.');showToast('A sala continua com você.');}
      collabUi();return;
    }
    if(message.t==='r-peer'){
      const person=message.peer||collab.members.get(message.id);
      if(message.action==='reconectando'){collab.members.delete(message.id);updateBrushPresets();memberSummary();appendChatMessage(null,`${person?.nome||'O artista'} está reconectando. A sala continua aberta.`,true);if(collab.mode==='assistir')collabStatus('O artista está reconectando; esta sala ao vivo continua aberta.');return;}
      if(message.action==='modo'&&message.peer){collab.members.set(message.peer.id,message.peer);collabUi();appendChatMessage(null,`${message.peer.nome||'Alguém'} agora pode desenhar junto.`,true);return;}
      if(message.action==='entrou'&&message.peer)collab.members.set(message.peer.id,message.peer);if(message.action==='saiu'){collab.members.delete(message.id);collab.drawRequests.delete(message.id);}collabUi();appendChatMessage(null,`${person?.nome||'Alguém'} ${message.action==='entrou'?'entrou na sala.':'saiu da sala.'}`,true);if(message.action==='entrou')showToast(`${message.peer?.nome||'Alguém'} entrou na sala.`);return;
    }
    if(message.t==='r-chat'){appendChatMessage(message.from,message.text);return;}
    if(message.t==='r-draw-request'){
      if(collab.host&&collab.mode==='desenhar'&&message.from?.id&&message.from.id!==collab.id){collab.drawRequests.set(message.from.id,{id:message.from.id,nome:String(message.from.nome||'Artista').slice(0,40),requestId:String(message.requestId||'')});collabUi();showToast(`${message.from.nome||'Alguém'} quer desenhar junto.`);}
      return;
    }
    if(message.t==='r-draw-response'){
      if(!collab.drawRequestPending||message.requestId!==collab.drawRequestId)return;
      collab.drawRequestPending=false;collab.drawRequestId='';
      if(message.accepted===true){collab.mode='desenhar';saveLiveRoom();collab.members.set(collab.id,{id:collab.id,nome:'Você',mode:'desenhar'});collabUi();collabStatus('O desenhista aceitou. Você pode desenhar junto.');showToast('Você está desenhando junto.');}
      else{collabUi();collabStatus('O desenhista não aceitou o pedido agora.');showToast('Pedido para desenhar não aceito.');}
      return;
    }
    if(message.t==='r-snapshot-request'){await sendSnapshot(message.to);return;}
    if(message.t==='r-snapshot-start'){collab.syncing=true;collab.snapshot={meta:message.meta||{},blobs:new Map()};collabUi();return;}
    if(message.t==='r-snapshot-chunk'){if(collab.snapshot){const parts=collab.snapshot.blobs.get(message.id)||[];parts.push(message.data||'');collab.snapshot.blobs.set(message.id,parts);}return;}
    if(message.t==='r-snapshot-end'){await applySnapshot();return;}
    if(message.t==='r-op'){if(collab.syncing){collab.pendingOps.push(message.op);if(collab.pendingOps.length>2000)collab.pendingOps.splice(0,collab.pendingOps.length-1500);}else await applyRemoteOp(message.op);return;}
    if(message.t==='r-cursor')showRemoteCursor(message.from,message.x,message.y);
  }
  function canvasBlob(canvas) { return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Falha ao preparar a camada.')), 'image/png')); }
  function queueSave() { dirtyVersion++; clearTimeout(saveTimer); updateSave('Alterações pendentes…', 'saving'); saveTimer = setTimeout(saveProject, 650); }
  async function saveProject() {
    clearTimeout(saveTimer); const version = dirtyVersion; updateSave('Salvando…', 'saving');
    try {
      const savedLayers = await Promise.all(layers.map(async layer => ({id: layer.id, name: layer.name, visible: layer.visible, opacity: layer.opacity, image: await canvasBlob(layer.canvas)})));
      if (version !== dirtyVersion) return;
      await idb('readwrite', store => store.put({version: 1, width: W, height: H, layers: savedLayers, activeId, tool, color, brushSize, brushOpacity, pressureEnabled: true, stylusOnly, zoom, panX, panY, viewportWidth: viewport.clientWidth, viewportHeight: viewport.clientHeight, updatedAt: Date.now()}, projectKey));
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
        brushSize = Math.max(1, Math.min(100, Number(saved.brushSize) || 8)); brushOpacity = Math.max(.05, Math.min(1, Number(saved.brushOpacity) || 1)); $('stylusOnly').checked = stylusOnly;
        syncLayers(); setTool(tool); setColor(color, false); $('brushSize').value = String(brushSize); $('brushOpacity').value = String(Math.round(brushOpacity * 100)); updateBrushLabels();
        if (Number.isFinite(saved.zoom) && Number.isFinite(saved.panX) && Number.isFinite(saved.panY)) { zoom = Math.max(.08, Math.min(64, saved.zoom)); const r = viewport.getBoundingClientRect(); if (Number.isFinite(saved.viewportWidth) && Number.isFinite(saved.viewportHeight) && saved.viewportWidth > 0 && saved.viewportHeight > 0) { const centerX = (saved.viewportWidth / 2 - saved.panX) / zoom, centerY = (saved.viewportHeight / 2 - saved.panY) / zoom; panX = r.width / 2 - centerX * zoom; panY = r.height / 2 - centerY * zoom; } else { panX = (r.width - W * zoom) / 2; panY = (r.height - H * zoom) / 2; } applyView(); }
        updateSave('Seu último desenho foi aberto'); return true;
      }
    } catch (error) { console.warn('Rabiscalitu:', error); updateSave('Salvamento local indisponível', 'error'); showToast('O navegador bloqueou o armazenamento local.'); }
    layers = []; addFreshLayer('Camada 1'); setColor(color, false); fitCanvas();
    return false;
  }
  function setTool(next) { tool = next; editControlMode = ['pen','pencil','marker','airbrush','eraser'].includes(next) ? 'brush' : 'history'; document.querySelectorAll('.rb-tool').forEach(button => button.classList.toggle('active', button.dataset.tool === tool)); viewport.classList.toggle('pan', tool === 'hand' || spaceDown); updateBrushPreview(); updateBrushPresets(); queueSave(); }
  function setColorPopover(open) { const button=$('colorPickerToggle'), panel=$('colorPopover'), visible=Boolean(open)&&!button.disabled; panel.hidden=!visible; button.setAttribute('aria-expanded',String(visible)); }
  function setColor(value, remember = true) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) return;
    color = value.toLowerCase(); $('hexColor').value = color; $('nativeColor').value = color; $('colorPreview').style.background = color; updateBrushPreview();
    if (remember) addSwatch(color);
  }
  function finishColorSelection(restoreFocus = false) {
    addSwatch(color); queueSave(); setColorPopover(false);
    if (restoreFocus) $('colorPickerToggle').focus({preventScroll:true});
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
    const box = $('swatches'); box.replaceChildren(); for (const c of recent) { const button = document.createElement('button'); button.type = 'button'; button.className = 'rb-swatch'; button.classList.toggle('active',c===color); button.style.background = c; button.title = c.toUpperCase(); button.setAttribute('aria-label', 'Selecionar cor ' + c); button.addEventListener('click', () => { setColor(c,false); rgbToHsv(c); finishColorSelection(true); }); box.append(button); }
  }
  function updateBrushPresets() { const controls=$('brushControls'),history=$('historyControls'),editRow=$('rbEditRow'),hasHistory=undoStack.length>0||redoStack.length>0,showHistory=hasHistory&&editControlMode==='history',hasSize=['pen','pencil','marker','airbrush','eraser'].includes(tool); if(controls)controls.hidden=!hasSize||showHistory; if(history){history.hidden=!showHistory;$('undo').disabled=!undoStack.length||historyLocked();$('redo').disabled=!redoStack.length||historyLocked();} if(editRow)editRow.hidden=Boolean((!controls||controls.hidden)&&(!history||history.hidden)); } function updateBrushLabels() { $('brushSizeOut').value = brushSize + ' px'; $('brushOpacityOut').value = Math.round(brushOpacity*100) + '%'; updateBrushPreview(); updateBrushPresets(); }
  function updateBrushPreview() {
    const canvas=$('brushPreview'),ctx=canvas?.getContext('2d');if(!ctx)return;
    const width=canvas.width,height=canvas.height,cx=width/2,cy=height/2;
    ctx.clearRect(0,0,width,height);
    const factor=tool==='pencil' ? .62 : tool==='marker' ? 2.1 : tool==='airbrush' ? 1.8 : 1;
    const diameter=Math.max(4,Math.min(52,brushSize*factor*.24)),radius=diameter/2;
    if(tool==='eraser'){
      ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,.45)';ctx.fill();
      ctx.lineWidth=Math.max(2,Math.min(4,diameter*.12));ctx.strokeStyle='rgba(22,34,58,.88)';ctx.stroke();
    }else if(tool==='airbrush'){
      const r=Math.max(2,radius),gradient=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
      gradient.addColorStop(0,color);gradient.addColorStop(.62,color+'88');gradient.addColorStop(1,color+'00');
      ctx.globalAlpha=brushOpacity*.75;ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }else{
      ctx.globalAlpha=brushOpacity*(tool==='marker' ? .48 : tool==='pencil' ? .78 : 1);
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }
    canvas.title=`Prévia: ${brushSize} px · ${tool==='pen'?'Caneta':tool==='pencil'?'Lápis':tool==='marker'?'Marcador':tool==='airbrush'?'Aerógrafo':'Borracha'}`;
  }
  function applyView() {
    board.style.transform = `translate(${panX}px,${panY}px) scale(${zoom})`; $('zoomOutValue').value = Math.round(zoom*100) + '%';
    const pixelMode = zoom >= 7; pixelGrid.classList.toggle('active', pixelMode);
    if (pixelMode) { pixelGrid.style.backgroundSize = `${zoom}px ${zoom}px`; pixelGrid.style.backgroundPosition = `${panX}px ${panY}px`; pixelGrid.style.opacity = String(Math.min(.7,.35+zoom/180)); }
    positionRemoteCursors();
  }
  function fitCanvas() { const r = viewport.getBoundingClientRect(); zoom = Math.min(r.width/W, r.height/H, 1.4); panX = (r.width-W*zoom)/2; panY = (r.height-H*zoom)/2; applyView(); updateBrushPresets(); queueSave(); }
  function pointFromEvent(event) { const r = viewport.getBoundingClientRect(); return {x:(event.clientX-r.left-panX)/zoom, y:(event.clientY-r.top-panY)/zoom}; }
  function pushUndo(layer = activeLayer()) { if (!layer) return; undoStack.push({id:layer.id, image:layer.canvas.getContext('2d').getImageData(0,0,W,H)}); if(undoStack.length>historyLimit) undoStack.shift(); redoStack.length=0; editControlMode='history'; updateBrushPresets(); }
  function historyLocked() {
    if (!collab.connected) return false;
    if (collab.syncing || collab.mode !== 'desenhar') return true;
    for (const member of collab.members.values()) if (member.id !== collab.id && member.mode !== 'assistir') return true;
    return false;
  }
  function restoreHistory(from, to) {
    if (historyLocked()) { if (collab.connected && collab.mode === 'desenhar') showToast('Desfazer pausado enquanto outra pessoa desenha.'); return false; }
    let item = null, layer = null;
    while (from.length && !layer) { item = from.pop(); layer = layers.find(x => x.id === item.id); }
    if (!item || !layer) { updateBrushPresets(); return false; }
    const ctx = layer.canvas.getContext('2d');
    to.push({id:item.id,image:ctx.getImageData(0,0,W,H)});
    ctx.putImageData(item.image,0,0);
    updateBrushPresets(); queueSave();
    if (collab.connected && collab.mode === 'desenhar') sendLayerImage(layer).catch(error => { console.warn('Rabiscalitu hist?rico ao vivo:', error); showToast('A altera??o foi feita, mas n?o sincronizou com a sala.'); });
    return true;
  }
  function brushContext(layer) {
    const ctx = layer.canvas.getContext('2d', {willReadFrequently: tool === 'bucket'});
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.globalAlpha = tool === 'marker' ? Math.min(.55, brushOpacity*.48) : brushOpacity;
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = tool === 'pencil' ? Math.max(1, brushSize*.62) : tool === 'marker' ? brushSize*2.1 : tool === 'airbrush' ? brushSize*1.8 : brushSize;
    return ctx;
  }
  function pressureAt(event) { return event.pointerType === 'pen' && Number(event.pressure) > 0 ? .14 + .86 * Math.max(0,Math.min(1,Number(event.pressure))) : 1; }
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
  function bucketFill(start, targetLayer = activeLayer(), fillColor = color, fillOpacity = brushOpacity) {
    const x0=Math.floor(start.x),y0=Math.floor(start.y);if(x0<0||y0<0||x0>=W||y0>=H)return;
    if (!targetLayer || !layers.includes(targetLayer)) return;
    const source=compositeForFill(), sd=source.data, target=targetLayer.canvas.getContext('2d').getImageData(0,0,W,H), td=target.data, seen=new Uint8Array(W*H), mask=new Uint8Array(W*H), stack=new Int32Array(W*H);let top=0;stack[top++]=y0*W+x0;
    const si=(y0*W+x0)*4,sr=sd[si],sg=sd[si+1],sb=sd[si+2],sa=sd[si+3],tol=26;
    const match=i=>{if(seen[i])return false;const p=i*4;return Math.abs(sd[p]-sr)<=tol&&Math.abs(sd[p+1]-sg)<=tol&&Math.abs(sd[p+2]-sb)<=tol&&Math.abs(sd[p+3]-sa)<=tol;};
    while(top){const seed=stack[--top],sy=(seed/W)|0;let sx=seed%W;if(!match(seed))continue;while(sx>0&&match(sy*W+sx-1))sx--;let spanUp=false,spanDown=false;
      for(let x=sx;x<W&&match(sy*W+x);x++){const idx=sy*W+x;seen[idx]=1;mask[idx]=1;
        if(sy>0){const up=idx-W;if(match(up)){if(!spanUp&&top<stack.length)stack[top++]=up;spanUp=true;}else spanUp=false;}
        if(sy<H-1){const down=idx+W;if(match(down)){if(!spanDown&&top<stack.length)stack[top++]=down;spanDown=true;}else spanDown=false;}
      }
    }
    const [r,g,b]=[parseInt(fillColor.slice(1,3),16),parseInt(fillColor.slice(3,5),16),parseInt(fillColor.slice(5,7),16)],alpha=Math.round(255*fillOpacity);
    for(let i=0;i<mask.length;i++)if(mask[i]){const p=i*4;td[p]=r;td[p+1]=g;td[p+2]=b;td[p+3]=alpha;}
    targetLayer.canvas.getContext('2d').putImageData(target,0,0);queueSave();
  }
  function flushNetStroke() {
    const stroke=pointer?.netStroke;if(!stroke||!stroke.points.length)return;
    sendDrawingOp({type:'stroke',layerId:stroke.layerId,tool:stroke.tool,color:stroke.color,size:stroke.size,opacity:stroke.opacity,points:stroke.points});
    const last=stroke.points[stroke.points.length-1];stroke.points=[last];stroke.lastFlush=performance.now();
  }
  function sendRemoteCursor(point) {
    if(!collab.connected||collab.mode!=='desenhar')return;
    const now=performance.now();if(now-collab.lastCursorAt<100)return;collab.lastCursorAt=now;roomSend({t:'r-cursor',x:Math.max(0,Math.min(W,point.x)),y:Math.max(0,Math.min(H,point.y))});
  }
  function endPointer(event) {
    if(event.pointerType==='touch') { if(ignoredPointers.delete(event.pointerId))return;touchPoints.delete(event.pointerId); if(pinch&&pinch.ids.includes(event.pointerId)){pinch=null;pointer=null;queueSave();} }
    if(!pointer||event.pointerId!==pointer.id)return;
    const wasDrawing=pointer.drawing,wasMoving=pointer.moving;if(wasDrawing)flushNetStroke();pointer=null;viewport.classList.remove('panning');
    if(wasDrawing||wasMoving)queueSave();
  }
  viewport.addEventListener('pointerdown',event=>{
    if(event.button!==undefined&&event.button!==0)return;
    const touch=event.pointerType==='touch',insideBoard=board.contains(event.target);
    if(touch&&(ignoredPointers.size||(!insideBoard&&touchPoints.size===0))){ignoredPointers.add(event.pointerId);return;}
    event.preventDefault();try{viewport.setPointerCapture(event.pointerId);}catch{}
    if(event.pointerType==='touch') {
      touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(touchPoints.size>=2) {
        for(const [id] of touchPoints)try{viewport.setPointerCapture(id);}catch{}
        if(pointer?.drawing)queueSave();pointer=null;
        const points=[...touchPoints.entries()].slice(-2),a=points[0][1],b=points[1][1],r=viewport.getBoundingClientRect(),cx=(a.x+b.x)/2-r.left,cy=(a.y+b.y)/2-r.top;
        pinch={ids:points.map(item=>item[0]),distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom,worldX:(cx-panX)/zoom,worldY:(cy-panY)/zoom};viewport.classList.remove('panning');return;
      }
    }
    const p=pointFromEvent(event),pageScrolling=stylusOnly&&event.pointerType==='touch',moving=tool==='hand'||spaceDown||(collab.connected&&(collab.mode==='assistir'||collab.syncing));
    pointer={id:event.pointerId,last:p,screen:{x:event.clientX,y:event.clientY},drawing:false,moving,pageScrolling};
    if(pageScrolling)return;
    if(moving){viewport.classList.add('panning');return;}
    if(collab.connected&&(collab.mode==='assistir'||collab.syncing))return;
    const layer=activeLayer();if(!layer||tool==='bucket')return;
    pushUndo(layer);pointer.drawing=true;const ctx=brushContext(layer);pointer.ctx=ctx;pointer.baseWidth=ctx.lineWidth;pointer.lastPressure=pressureAt(event);paintDot(ctx,p,pointer.lastPressure);pointer.last=p;
    if(collab.connected&&collab.mode==='desenhar')pointer.netStroke={layerId:layer.id,tool,color,size:brushSize,opacity:brushOpacity,points:[[p.x,p.y,pointer.lastPressure]],lastFlush:performance.now()};
    sendRemoteCursor(p);
  });
  viewport.addEventListener('pointermove',event=>{
    if(ignoredPointers.has(event.pointerId))return;
    if(event.pointerType==='touch'&&touchPoints.has(event.pointerId))touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinch&&pinch.ids.includes(event.pointerId)) {
      const a=touchPoints.get(pinch.ids[0]),b=touchPoints.get(pinch.ids[1]);if(!a||!b)return;
      const r=viewport.getBoundingClientRect(),cx=(a.x+b.x)/2-r.left,cy=(a.y+b.y)/2-r.top;
      zoom=Math.max(.08,Math.min(64,pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance));panX=cx-pinch.worldX*zoom;panY=cy-pinch.worldY*zoom;applyView();return;
    }
    if(!pointer||event.pointerId!==pointer.id)return;
    if(pointer.pageScrolling){const delta=pointer.screen.y-event.clientY;if(delta)window.scrollBy(0,delta);pointer.screen={x:event.clientX,y:event.clientY};return;}
    if(pointer.moving){const r=viewport.getBoundingClientRect();panX+=event.clientX-pointer.screen.x;panY+=event.clientY-pointer.screen.y;pointer.screen={x:event.clientX,y:event.clientY};applyView();return;}
    if(!pointer.drawing){if(collab.connected&&collab.mode==='desenhar')sendRemoteCursor(pointFromEvent(event));return;}const p=pointFromEvent(event),pressure=pressureAt(event);drawSegment(pointer.ctx,pointer.last,p,pointer.lastPressure,pressure);pointer.lastPressure=pressure;pointer.last=p;
    if(pointer.netStroke){pointer.netStroke.points.push([p.x,p.y,pressure]);if(pointer.netStroke.points.length>=20||performance.now()-pointer.netStroke.lastFlush>=55)flushNetStroke();sendRemoteCursor(p);}
  });
  viewport.addEventListener('pointerup',event=>{if(ignoredPointers.delete(event.pointerId))return;if(event.pointerType==='touch'){touchPoints.delete(event.pointerId);if(pinch&&pinch.ids.includes(event.pointerId)){pinch=null;pointer=null;queueSave();}}if(pointer&&pointer.id===event.pointerId&&!pointer.moving&&!pointer.pageScrolling&&tool==='bucket'&&!(collab.connected&&(collab.mode==='assistir'||collab.syncing))){const layer=activeLayer(),p=pointFromEvent(event);pushUndo(layer);bucketFill(p,layer,color,brushOpacity);sendDrawingOp({type:'bucket',layerId:layer.id,x:p.x,y:p.y,color,opacity:brushOpacity});}endPointer(event);});
  viewport.addEventListener('pointercancel',endPointer);viewport.addEventListener('lostpointercapture',endPointer);
  viewport.addEventListener('wheel',event=>{event.preventDefault();const r=viewport.getBoundingClientRect(),anchor={x:event.clientX-r.left,y:event.clientY-r.top},world={x:(anchor.x-panX)/zoom,y:(anchor.y-panY)/zoom};zoom=Math.max(.08,Math.min(64,zoom*(event.deltaY<0?1.16:.86)));panX=anchor.x-world.x*zoom;panY=anchor.y-world.y*zoom;applyView();queueSave();},{passive:false});

  document.querySelectorAll('.rb-tool').forEach(button=>button.addEventListener('click',()=>setTool(button.dataset.tool)));
  $('brushSize').addEventListener('input',e=>{brushSize=Number(e.target.value);updateBrushLabels();queueSave();}); 
  $('brushOpacity').addEventListener('input',e=>{brushOpacity=Number(e.target.value)/100;updateBrushLabels();queueSave();});
  
  $('stylusOnly').addEventListener('change',e=>{stylusOnly=e.target.checked;try{localStorage.setItem(stylusPreferenceKey,String(stylusOnly));}catch{}queueSave();showToast(stylusOnly?'A canetinha desenha; o dedo move a folha.':'O toque e a canetinha podem desenhar.');});
  $('layerOpacity').addEventListener('input',e=>{const layer=activeLayer();layer.opacity=Number(e.target.value)/100;layer.canvas.style.opacity=String(layer.opacity);$('layerOpacityOut').value=e.target.value+'%';queueSave();});
  $('layerOpacity').addEventListener('change',()=>{const layer=activeLayer();sendDrawingOp({type:'layer-update',id:layer.id,opacity:layer.opacity});});
  $('addLayer').addEventListener('click',()=>{const name=`Camada ${layerSeq+1}`,item=addFreshLayer(name);queueSave();sendDrawingOp({type:'layer-add',index:layers.indexOf(item),layer:{id:item.id,name:item.name,visible:item.visible,opacity:item.opacity}});});
  $('moveLayerUp').addEventListener('click',()=>{const i=layers.findIndex(x=>x.id===activeId);if(i>=0&&i<layers.length-1){[layers[i],layers[i+1]]=[layers[i+1],layers[i]];syncLayers();queueSave();sendDrawingOp({type:'layer-order',ids:layers.map(layer=>layer.id)});}});
  $('moveLayerDown').addEventListener('click',()=>{const i=layers.findIndex(x=>x.id===activeId);if(i>0){[layers[i],layers[i-1]]=[layers[i-1],layers[i]];syncLayers();queueSave();sendDrawingOp({type:'layer-order',ids:layers.map(layer=>layer.id)});}});
  $('deleteLayer').addEventListener('click',()=>{if(layers.length<2){showToast('Mantenha ao menos uma camada.');return;}const i=layers.findIndex(x=>x.id===activeId);if(i<0)return;const removed=layers[i].id;layers.splice(i,1);activeId=layers[Math.max(0,i-1)].id;syncLayers();queueSave();sendDrawingOp({type:'layer-delete',id:removed});});
  $('historyControls').addEventListener('click',event=>{const button=event.target?.closest?.('#undo,#redo');if(!button||button.disabled)return;event.preventDefault();restoreHistory(button.id==='undo'?undoStack:redoStack,button.id==='undo'?redoStack:undoStack);});
  $('zoomIn').addEventListener('click',()=>{zoom=Math.min(64,zoom*1.2);applyView();queueSave();});$('zoomOut').addEventListener('click',()=>{zoom=Math.max(.08,zoom/1.2);applyView();queueSave();});$('fitCanvas').addEventListener('click',fitCanvas);
  $('invitePeople').addEventListener('click',()=>{
    if(!collab.connected||!collab.host||collab.mode!=='desenhar'||collab.syncing||!/^[A-Z0-9_-]{12}$/.test(collab.room))return;
    const link=new URL('/rabiscalitu.html',location.origin);
    link.searchParams.set('sala',collab.room);link.searchParams.set('modo','assistir');
    $('inviteLink').value=link.href;$('inviteFeedback').textContent='';
    $('inviteShare').hidden=typeof navigator.share!=='function';
    $('inviteDialog').showModal();
  });
  $('inviteClose').addEventListener('click',()=>$('inviteDialog').close());
  $('inviteCopy').addEventListener('click',async()=>{
    const input=$('inviteLink');
    try{if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(input.value);$('inviteFeedback').textContent='Link copiado.';}
    catch{input.focus();input.select();$('inviteFeedback').textContent='Selecione e copie o link.';}
  });
  $('inviteShare').addEventListener('click',async()=>{
    try{await navigator.share({title:'Rabiscalitu',text:'Venha assistir ao meu desenho ao vivo.',url:$('inviteLink').value});}
    catch(error){if(error.name!=='AbortError')$('inviteFeedback').textContent='Não foi possível compartilhar. Você pode copiar o link.';}
  });
  $('newProject').addEventListener('click',async()=>{if(!confirm('Começar um desenho novo? O desenho atual salvo neste aparelho será substituído.'))return;layers=[];undoStack.length=0;redoStack.length=0;editControlMode='brush';updateBrushPresets();const item=addFreshLayer('Camada 1');fitCanvas();await saveProject();sendDrawingOp({type:'reset',id:item.id,name:item.name});showToast('Novo desenho pronto.');});
  $('exportPng').addEventListener('click',()=>{const out=document.createElement('canvas');out.width=W;out.height=H;const ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);for(const layer of layers)if(layer.visible){ctx.globalAlpha=layer.opacity;ctx.drawImage(layer.canvas,0,0);}ctx.globalAlpha=1;out.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='meu-desenho-rabiscalitu.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);},'image/png');});
  $('collabRequestDraw').addEventListener('click',requestDrawTogether);
  $('collabDrawAccept').addEventListener('click',()=>answerDrawRequest(true));
  $('collabDrawDecline').addEventListener('click',()=>answerDrawRequest(false));
  
  $('collabChatToggle').addEventListener('click',()=>{collab.chatOpen=!collab.chatOpen;collab.chatUnread=0;collabUi();if(collab.chatOpen)setTimeout(()=>$('collabChatInput').focus(),0);});
  $('collabChatClose').addEventListener('click',()=>{collab.chatOpen=false;collabUi();});
  $('collabChatForm').addEventListener('submit',sendChatMessage);
  $('imageInput').addEventListener('change',event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!file.type.startsWith('image/')){showToast('Escolha um arquivo de imagem.');return;}const url=URL.createObjectURL(file),image=new Image();image.onload=()=>{const layer=makeLayer(file.name.replace(/\.[^.]+$/,'').slice(0,32)||'Referência',{opacity:1});const scale=Math.min(W/image.naturalWidth,H/image.naturalHeight,1),w=image.naturalWidth*scale,h=image.naturalHeight*scale;layer.canvas.getContext('2d').drawImage(image,(W-w)/2,(H-h)/2,w,h);URL.revokeObjectURL(url);layers.unshift(layer);activeId=layers[layers.length-1].id;syncLayers();queueSave();sendDrawingOp({type:'layer-add',index:0,layer:{id:layer.id,name:layer.name,visible:layer.visible,opacity:layer.opacity}});sendLayerImage(layer).catch(error=>{console.warn('Rabiscalitu imagem compartilhada:',error);showToast('A foto ficou salva neste aparelho, mas não sincronizou.');});showToast('Imagem adicionada em uma camada.');};image.onerror=()=>{URL.revokeObjectURL(url);showToast('Não foi possível abrir esta imagem.');};image.src=url;});
  $('colorPickerToggle').addEventListener('click',()=>setColorPopover($('colorPopover').hidden));
  $('colorPickerClose').addEventListener('click',()=>finishColorSelection(true));
  $('colorPickerOk').addEventListener('click',()=>finishColorSelection(true));
  document.addEventListener('pointerdown',event=>{const panel=$('colorPopover'),button=$('colorPickerToggle');if(!panel.hidden&&!panel.contains(event.target)&&!button.contains(event.target))finishColorSelection();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('colorPopover').hidden)finishColorSelection(true);});
  $('nativeColor').addEventListener('input',e=>{setColor(e.target.value,false);rgbToHsv(color);});
  $('nativeColor').addEventListener('change',e=>{setColor(e.target.value,false);rgbToHsv(color);finishColorSelection(true);});
  $('hexColor').addEventListener('input',e=>{const val=e.target.value.trim();if(/^#[0-9a-f]{6}$/i.test(val)){setColor(val,false);rgbToHsv(color);}});
  $('hexColor').addEventListener('change',e=>{const val=e.target.value.trim();if(/^#[0-9a-f]{6}$/i.test(val)){setColor(val,false);rgbToHsv(color);finishColorSelection(true);}else{e.target.value=color;showToast('Digite uma cor no formato #RRGGBB.');}});
  $('hueRange').addEventListener('input',e=>{hsv.h=Number(e.target.value);setColor(hsvHex(hsv.h,hsv.s,hsv.v),false);updateColorPad();});
  $('hueRange').addEventListener('change',()=>finishColorSelection(true));
  let selectingColor=false;
  function pickSV(event){const r=$('colorPad').getBoundingClientRect();hsv.s=Math.max(0,Math.min(1,(event.clientX-r.left)/r.width));hsv.v=1-Math.max(0,Math.min(1,(event.clientY-r.top)/r.height));setColor(hsvHex(hsv.h,hsv.s,hsv.v),false);updateColorPad();}
  $('colorPad').addEventListener('pointerdown',e=>{selectingColor=true;$('colorPad').setPointerCapture(e.pointerId);pickSV(e);});$('colorPad').addEventListener('pointermove',e=>{if(selectingColor)pickSV(e);});$('colorPad').addEventListener('pointerup',()=>{if(!selectingColor)return;selectingColor=false;finishColorSelection(true);});$('colorPad').addEventListener('pointercancel',()=>{if(!selectingColor)return;selectingColor=false;finishColorSelection(true);});$('colorPad').addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();hsv.s=Math.max(0,Math.min(1,hsv.s+(e.key==='ArrowRight'?.03:e.key==='ArrowLeft'?-.03:0)));hsv.v=Math.max(0,Math.min(1,hsv.v+(e.key==='ArrowUp'?.03:e.key==='ArrowDown'?-.03:0)));setColor(hsvHex(hsv.h,hsv.s,hsv.v),false);updateColorPad();});$('colorPad').addEventListener('keyup',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))finishColorSelection(true);});
  $('colorPad').addEventListener('pointerdown',e=>{if(collab.connected&&(collab.mode==='assistir'||collab.syncing)){e.preventDefault();e.stopImmediatePropagation();}},true);
  $('colorPad').addEventListener('keydown',e=>{if(collab.connected&&(collab.mode==='assistir'||collab.syncing)){e.preventDefault();e.stopImmediatePropagation();}},true);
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

  const mainToolbar=$('rbToolbar'),overflowToolbar=$('rbOverflowToolbar'),toolbarItems=[...mainToolbar.children];
  let toolbarLayoutFrame=0;
  function layoutToolbar(){
    toolbarItems.forEach(item=>mainToolbar.appendChild(item));overflowToolbar.hidden=true;
    let moved=0;
    while(mainToolbar.scrollWidth>mainToolbar.clientWidth+1&&moved<toolbarItems.length-1){const item=toolbarItems[toolbarItems.length-1-moved];overflowToolbar.insertBefore(item,overflowToolbar.firstChild);moved++;}
    overflowToolbar.hidden=moved===0;
  }
  function queueToolbarLayout(){if(toolbarLayoutFrame)return;toolbarLayoutFrame=requestAnimationFrame(()=>{toolbarLayoutFrame=0;layoutToolbar();});}
  queueToolbarLayout();window.addEventListener('resize',queueToolbarLayout,{passive:true});if('ResizeObserver' in window)new ResizeObserver(queueToolbarLayout).observe(mainToolbar);
  $('canvasSizeLabel').textContent=`${W} × ${H} px`;addSwatch(color);updateColorPad();updateBrushLabels();
  const intro=$('intro');if(reducedMotion)intro.classList.add('done');else setTimeout(()=>intro.classList.add('done'),1250);
  window.addEventListener('pagehide',()=>{pageLeaving=true;clearTimeout(collab.reconnectTimer);collab.reconnectTimer=0;if(collab.connected)saveLiveRoom();const oldSocket=collab.ws;if(oldSocket&&oldSocket.readyState<2){collab.ws=null;try{oldSocket.close()}catch{}}collab.connected=false;collab.syncing=false;publishLivePresence();collabUi();clearTimeout(saveTimer);saveProject();});
  window.addEventListener('pageshow',event=>{if(!event.persisted)return;pageLeaving=false;if(collab.room&&collab.everConnected&&!collab.connected)scheduleRoomReconnect();});
  setInterval(()=>{if(collab.connected)saveLiveRoom();},60000);
  loadProject().then(async()=>{
    const url=new URL(location.href);let room=url.searchParams.get('sala'),mode=url.searchParams.get('modo')==='desenhar'?'desenhar':'assistir',resumeHost=false,returning=false,direct='';
    try{direct=sessionStorage.getItem('balitu-rabiscalitu-watch')||'';sessionStorage.removeItem('balitu-rabiscalitu-watch');}catch{}
    const saved=readLiveRoom();
    if(!room&&/^[A-Z0-9_-]{12}$/.test(direct)){room=direct;mode='assistir';}
    else if(!room&&saved){room=saved.room;mode=saved.mode;resumeHost=!!saved.host&&mode==='desenhar';returning=true;}
    else if(room&&saved&&room===saved.room&&mode==='desenhar'&&saved.host){resumeHost=true;returning=true;}
    if(room){const resumeEditor=returning&&saved?.room===room&&saved.mode==='desenhar';if(mode==='desenhar'&&!resumeHost&&!resumeEditor)mode='assistir';if(!resumeHost){collab.returnProjectKey=personalProjectKey;projectKey='room:'+room+':'+account;await loadProject();}connectRoom(room,'entrar',mode,{resumeHost,resumeEditor,alreadyConnected:returning});}
    else connectRoom(randomLiveId(),'criar','desenhar');
  });
})();
