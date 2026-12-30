(()=>{const $=id=>document.getElementById(id),labels={queued:'Na fila',downloading:'Baixando',ready:'Pronto',failed:'Não foi possível baixar'};let loadVersion=0;let timer,focused=null,firstLoad=true,browserLoginAvailable=false,useBrowserCookies=false;try{focused=sessionStorage.getItem('balitu-download-focus')}catch{}function focus(id){focused=id;document.body.classList.remove('download-focus');$('download-form').hidden=false;$('new-download').hidden=!id;document.querySelector('.section-head h2').hidden=false;$('refresh').hidden=false;try{if(id)sessionStorage.setItem('balitu-download-focus',id);else sessionStorage.removeItem('balitu-download-focus')}catch{}}function newDownload(){firstLoad=false;focus(null);$('message').textContent='';$('url').focus();void load();}const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};async function api(url,opts){const r=await fetch(url,{cache:'no-store',...opts});const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível conectar.');return d;}async function saveJob(event,j,button){
  event.preventDefault();
  if(button.dataset.saving==='1')return;
  button.dataset.saving='1';
  const original=button.textContent;
  button.textContent='Baixando...';
  button.setAttribute('aria-busy','true');
  $('message').textContent='Buscando o arquivo...';
  let response=null,handle=null;
  const clean=value=>String(value||'').replace(/[<>:"|?*]/g,'').replace(/\//g,'').replace(/\\/g,'').replace(/[\r\n]/g,'').trim().slice(0,150);
  const suggested=(clean(j.title)||'video')+(j.mode==='audio'?'.mp3':'.mp4');
  try{
    if(Number(j.bytes)>128*1024*1024){
      if(typeof window.showSaveFilePicker!=='function')throw Error('Este navegador nao suporta salvar videos grandes. Atualize o Chrome.');
      handle=await window.showSaveFilePicker({suggestedName:suggested});
    }
    response=await fetch(j.download,{cache:'no-store'});
    const type=String(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
    if(!response.ok||type==='text/html'||type==='application/json'){
      const data=await response.clone().json().catch(()=>null);
      try{await response.body?.cancel()}catch{}
      throw Error(data?.error||(type==='text/html'?'O servidor retornou uma pagina HTML no lugar do video. Atualize e tente de novo.':'Nao foi possivel receber o video do servidor.'));
    }
    if(!/^(video|audio)\//.test(type)&&type!=='application/octet-stream'){
      try{await response.body?.cancel()}catch{}
      throw Error('O servidor nao entregou um arquivo de video ou audio.');
    }
    const disposition=response.headers.get('Content-Disposition')||'';
    const encoded=/filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(disposition);
    const plain=/filename\s*=\s*"?([^";]+)"?/i.exec(disposition);
    let filename=suggested;
    const raw=encoded?.[1]?.replace(/^"|"$/g,'')||plain?.[1];
    if(raw){try{filename=decodeURIComponent(raw)}catch{filename=raw}}
    filename=clean(filename)||suggested;
    if(!handle&&Number(j.bytes)>64*1024*1024&&typeof window.showSaveFilePicker==='function'&&response.body?.pipeTo){
      try{handle=await window.showSaveFilePicker({suggestedName:filename})}
      catch(error){if(error?.name==='AbortError'){try{await response.body?.cancel()}catch{};return}if(error?.name!=='NotAllowedError'&&error?.name!=='SecurityError')throw error}
    }
    if(handle&&response.body?.pipeTo){
      const writable=await handle.createWritable();
      try{await response.body.pipeTo(writable)}catch(error){await writable.abort().catch(()=>{});throw error}
      $('message').textContent='Arquivo salvo no aparelho.';
      return;
    }
    if(Number(j.bytes)>128*1024*1024){try{await response.body?.cancel()}catch{};throw Error('O navegador nao consegue salvar este arquivo grande. Atualize o Chrome e tente novamente.')}
    const blob=await response.blob();
    if(!blob.size)throw Error('O arquivo recebido esta vazio.');
    const objectUrl=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=objectUrl;link.download=filename;link.style.display='none';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);
    $('message').textContent='Download enviado para o aparelho.';
  }catch(error){
    if(error?.name==='AbortError')$('message').textContent='';
    else $('message').textContent=error?.message||'Nao foi possivel salvar o video.';
    try{await response?.body?.cancel()}catch{}
  }finally{
    button.textContent=original;
    button.removeAttribute('aria-busy');
    delete button.dataset.saving;
  }
}
function retryJob(j,withBrowserCookies=false){firstLoad=false;focus(null);$('message').textContent='';$('mode').value=j.mode||'video';$('mode').dispatchEvent(new Event('change'));$('quality').value=j.quality||'720';$('url').value=j.url;useBrowserCookies=withBrowserCookies;$('download-form').scrollIntoView({behavior:'smooth'});$('download-form').requestSubmit();}
async function openLogin(j,button){const original=button.textContent;button.disabled=true;button.textContent='Abrindo Chrome...';try{const d=await api('/api/downloads/'+j.id+'/login',{method:'POST'});$('message').textContent=d.message||'Login aberto no computador do Balitu.';}catch(error){$('message').textContent=error.message||'Nao consegui abrir o Chrome.';}finally{button.disabled=false;button.textContent=original;}}
async function load(){clearTimeout(timer);const version=++loadVersion;try{const d=await api('/api/downloads');if(version!==loadVersion)return;browserLoginAvailable=Boolean(d.browserLoginAvailable);if(firstLoad){firstLoad=false;if(!focused)focused=d.items.find(j=>['queued','downloading'].includes(j.state))?.id||null;}if(focused&&!d.items.some(j=>j.id===focused))focused=null;focus(focused);$('jobs').replaceChildren();if(!d.items.length)$('jobs').append(el('p','Seus vídeos aparecerão aqui. Cole um link para começar.'));for(const j of d.items){const card=el('article','');card.className='job';card.dataset.jobId=j.id;card.append(el('h3',j.title),el('p',(j.requiresLogin?'Login necessário':(labels[j.state]||j.state))+' · '+j.message));if(['queued','downloading'].includes(j.state)){const p=el('progress','');p.max=100;if(j.percent)p.value=j.percent;card.append(p);}const actions=el('div','');actions.className='job-actions';if(j.download){const a=el('a',j.mode==='audio'?'↓ Salvar áudio MP3':'↓ Salvar vídeo');a.className='save';a.href=j.download;a.setAttribute('download','');a.addEventListener('click',event=>{void saveJob(event,j,a)});actions.append(a);card.append(el('small',(j.bytes/1048576).toFixed(1)+' MB · disponível até '+new Date(j.expiresAt).toLocaleDateString('pt-BR')));}if(!['queued','downloading'].includes(j.state)){if(j.state==='failed'){const retry=el('button','Tentar novamente');retry.onclick=()=>retryJob(j,false);actions.append(retry);if(j.requiresLogin){card.classList.add('job-login-required');if(browserLoginAvailable){const login=el('button','Abrir login no Chrome');login.onclick=()=>{void openLogin(j,login)};actions.append(login);const retryLogin=el('button','Tentar com login');retryLogin.className='save';retryLogin.onclick=()=>retryJob(j,true);actions.append(retryLogin);card.append(el('small','Entre na plataforma no Chrome do computador que mantém o Balitu. Depois feche todas as janelas do Chrome e toque em Tentar com login. Não digite sua senha no Balitu.'));}else{card.append(el('small','A plataforma pediu login. A conta principal precisa entrar no Chrome do computador que mantém o Balitu e tentar novamente.'));}}}const remove=el('button','Remover');remove.className='remove';remove.onclick=async()=>{try{await api('/api/downloads/'+j.id,{method:'DELETE'});await load();}catch(e){$('message').textContent=e.message;}};actions.append(remove);}card.append(actions);$('jobs').append(card);}}catch(e){$('message').textContent=e.message;}timer=setTimeout(()=>{if(!document.hidden)void load()},4000);}$('download-form').onsubmit=async e=>{e.preventDefault();$('submit').disabled=true;$('message').textContent='';const browserSession=useBrowserCookies;useBrowserCookies=false;try{const created=await api('/api/downloads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:$('url').value,quality:$('quality').value,mode:$('mode').value,useBrowserCookies:browserSession})});$('url').value='';firstLoad=false;focus(created.id);$('message').textContent='';$('jobs').replaceChildren();const pending=el('article','');pending.className='job';pending.append(el('h3',created.title||'Preparando download'));const bar=el('progress','');bar.max=100;pending.append(bar);$('jobs').append(pending);await load();document.querySelector('[data-job-id="'+created.id+'"]')?.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){$('message').textContent=e.message;}finally{$('submit').disabled=false;}};$('mode').onchange=()=>{$('quality-label').hidden=$('mode').value==='audio';};$('new-download').onclick=newDownload;$('refresh').onclick=load;const paste=document.getElementById('paste-link');paste.onclick=async()=>{try{const value=(await navigator.clipboard.readText()).trim();if(!/^https:\/\//i.test(value))throw Error('Copie o link do vídeo primeiro.');$('url').value=value;$('url').focus();$('message').textContent='Link colado. Escolha o formato e toque em Preparar download.';}catch(e){$('message').textContent=e.name==='NotAllowedError'?'Permita acesso à área de transferência ou segure o campo e escolha Colar.':e.message||'Segure o campo e escolha Colar.';$('url').focus();}};document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load()});void load();})();