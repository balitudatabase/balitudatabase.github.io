(() => {
  const $=selector=>document.querySelector(selector),buttons=[...document.querySelectorAll('[data-period]')],refresh=$('#atualizar'),select=$('#selecionar-usuario');
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  
  const fmt=seconds=>{const total=Math.floor(Number(seconds||0)),minutes=Math.floor(total/60),hours=Math.floor(minutes/60);if(hours>=24)return Math.floor(hours/24)+' d '+(hours%24)+' h';if(hours)return hours+' h '+(minutes%60)+' min';if(minutes)return minutes+' min'+(total%60?' '+total%60+' s':'');return total+' s'};
  let period='hoje',selected='',users=[];const periodCache=new Map();
  async function request(url,timeoutMs=45000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);try{const response=await fetch(url,{cache:'no-store',credentials:'same-origin',signal:controller.signal});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Não foi possível carregar os status.');return data}catch(error){if(error.name==='AbortError')throw Error('A consulta demorou demais. Toque em Atualizar para tentar novamente.');throw error}finally{clearTimeout(timer)}}
  const usedSeconds=user=>Math.max(0,Number(user.total)||0,(Number(user.jogos)||0)+(Number(user.leituras)||0)+(Number(user.atividades)||0));
  function drawTotals(){const total=users.reduce((sum,user)=>sum+usedSeconds(user),0),games=users.reduce((sum,user)=>sum+(Number(user.jogos)||0),0),readings=users.reduce((sum,user)=>sum+(Number(user.leituras)||0),0),activities=users.reduce((sum,user)=>sum+(Number(user.atividades)||0),0);$('#total').textContent=fmt(total);$('#total-jogos').textContent=fmt(games);$('#total-leituras').textContent=fmt(readings);$('#total-atividades').textContent=fmt(activities)}
  function drawGames(){
    const players=users.filter(u=>u.playing||u.jogos>0).sort((a,b)=>Number(!!b.playing)-Number(!!a.playing)||b.jogos-a.jogos);
    const panel=$('#partidas');
    if(!panel)return;
    $('#partidas-nota').textContent=period==='hoje'?'A atividade recente aparece por até 70 segundos após o último registro.':'Tempo somado por jogo no período escolhido.';
    panel.innerHTML=players.map(u=>{
      const games=Object.entries(u.games||{}).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
      const now=u.playing;
      const live=now?'<div class="em-jogo">● Jogando agora · '+esc(now.item)+'<br>'+fmt(now.seconds)+' nesta sessão</div>':'';
      return '<article class="card"><h3>'+esc(u.user)+'</h3>'+live+'<ul class="lista">'+games.map(([name,seconds])=>'<li class="linha"><span>'+esc(name)+'</span><b>'+fmt(seconds)+'</b></li>').join('')+'</ul><button type="button" data-jogador="'+esc(u.user)+'">Ver conta · '+fmt(u.jogos)+' em jogos</button></article>';
    }).join('')||'<p class="vazio">Nenhuma partida registrada neste período.</p>';
  }
  $('#partidas')?.addEventListener('click',e=>{
    const button=e.target.closest('[data-jogador]');if(!button)return;
    choose(button.dataset.jogador);$('#detalhe-title').scrollIntoView({block:'center'});
  });
  function drawUsers(){const ordered=[...users].sort((a,b)=>usedSeconds(b)-usedSeconds(a)||String(a.user).localeCompare(String(b.user),'pt-BR'));$('#usuarios').innerHTML=ordered.length?ordered.map(user=>'<button type="button" data-user="'+esc(user.user)+'" aria-pressed="'+String(selected===user.user)+'"><b>'+esc(user.user)+'</b><small>'+fmt(usedSeconds(user))+' no total · '+fmt(user.jogos)+' em jogos · '+fmt(user.leituras)+' em leituras · '+fmt(user.atividades)+' em outras áreas</small></button>').join(''):'<p class="vazio">Nenhum usuário usou o site neste período.</p>';$('#usuarios').querySelectorAll('[data-user]').forEach(button=>button.addEventListener('click',()=>choose(button.dataset.user)))}
  function drawSelect(){const ordered=[...users].sort((a,b)=>String(a.user).localeCompare(String(b.user),'pt-BR'));select.innerHTML=ordered.length?ordered.map(user=>'<option value="'+esc(user.user)+'">'+esc(user.user)+'</option>').join(''):'<option value="">Sem usuários ativos neste período</option>';select.value=selected}
  function drawList(category,groups){const entries=Object.entries(groups?.[category]||{}).filter(([,seconds])=>Number(seconds)>0).sort((a,b)=>b[1]-a[1]),box=$('#lista-'+category);box.innerHTML=entries.length?entries.map(([item,seconds])=>'<li class="linha"><span>'+esc(item)+'</span><b>'+fmt(seconds)+'</b></li>').join(''):'<li class="vazio">Sem tempo registrado neste período.</li>'}
  function drawDetail(data){if(!data)return;$('#conta-atual').textContent='Conta: '+data.user+(data.updatedAt?' · atualizada às '+new Date(data.updatedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):' · sem tempo registrado ainda');for(const category of ['jogos','leituras','atividades'])drawList(category,data.groups)}
  function detailFailed(user,error){$('#conta-atual').textContent='Não foi possível carregar o detalhamento de '+user+'. '+(error.message||'Toque em Atualizar para tentar novamente.');for(const category of ['jogos','leituras','atividades'])$('#lista-'+category).innerHTML='<li class="vazio">Detalhamento indisponível. Tente atualizar.</li>';showError(error)}

  let version=0;
  const showError=error=>{$('#erro').textContent=error.message||'Não foi possível carregar o status.';$('#erro').hidden=false};
  const summaryFailed=error=>{showError(error);$('#atualizado').textContent='Não foi possível carregar os dados das contas.';$('#partidas').innerHTML='<p class="vazio">Dados indisponíveis. Toque em Atualizar para tentar novamente.</p>';$('#usuarios').innerHTML='<p class="vazio">Não foi possível consultar as contas neste momento.</p>';select.innerHTML='<option value="">Dados indisponíveis</option>';select.value='';$('#conta-atual').textContent='Aguardando uma consulta bem-sucedida.';for(const category of ['jogos','leituras','atividades'])$('#lista-'+category).innerHTML='<li class="vazio">Dados indisponíveis. Tente atualizar.</li>'};
  async function updateCloudWorker(){if(location.hostname!=='balitudatabase.github.io'||!('serviceWorker'in navigator))return;try{const registration=await navigator.serviceWorker.getRegistration('/');if(!registration)return;const previous=navigator.serviceWorker.controller;await Promise.race([registration.update().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,10000))]);const installing=registration.installing;if(installing)await Promise.race([new Promise(resolve=>{if(['activated','redundant'].includes(installing.state))return resolve();installing.addEventListener('statechange',()=>{if(['activated','redundant'].includes(installing.state))resolve()},{once:false})}),new Promise(resolve=>setTimeout(resolve,8000))]);if(previous&&registration.active&&previous!==registration.active&&navigator.serviceWorker.controller===previous)await Promise.race([new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})),new Promise(resolve=>setTimeout(resolve,4000))])}catch{}}
  async function loadDetail(user,id){
    if(!user)return;
    $('#conta-atual').textContent='Carregando '+user+'…';
    const data=await request('/api/master/status-users?period='+encodeURIComponent(period)+'&user='+encodeURIComponent(user),20000);
    if(id===version)drawDetail(data);
  }
  async function loadAll(force=false){
    const id=++version;
    refresh.disabled=true;$('#erro').hidden=true;
    try{
      let cached=force?null:periodCache.get(period);
      if(!cached){const data=await request('/api/master/status-users?period='+encodeURIComponent(period));cached={data,loadedAt:Date.now()};periodCache.set(period,cached)}
      if(id!==version)return;
      const data=cached.data;
      users=(Array.isArray(data.users)?data.users:[]).filter(user=>user.playing||usedSeconds(user)>0);
      if(!users.some(u=>u.user===selected))selected=users.find(u=>u.playing)?.user||users.find(u=>u.jogos)?.user||users[0]?.user||'';
      drawTotals();drawGames();drawUsers();drawSelect();
      $('#atualizado').textContent=users.length+' contas · consultado às '+new Date(cached.loadedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' · toque em Atualizar para consultar de novo';
      if(data.indisponiveis)showError(Error(data.indisponiveis+' conta(s) não respondeu(ram) à consulta. Os tempos exibidos podem estar incompletos.'));
      if(selected){const selectedData=users.find(user=>user.user===selected);if(selectedData?.groups)drawDetail(selectedData);else await loadDetail(selected,id).catch(error=>{if(id===version)detailFailed(selected,error)})}
      else{$('#conta-atual').textContent='Nenhum usuário usou o site neste período.';for(const category of ['jogos','leituras','atividades'])$('#lista-'+category).innerHTML='<li class="vazio">Sem uso registrado neste período.</li>'}
    }catch(error){if(id===version)summaryFailed(error)}
    finally{if(id===version)refresh.disabled=false}
  }
  async function choose(user){
    if(!user)return;
    const id=++version;selected=user;drawUsers();select.value=user;refresh.disabled=false;$('#erro').hidden=true;
    const fromSummary=users.find(item=>item.user===user);if(fromSummary?.groups){drawDetail(fromSummary);return}
    $('#conta-atual').textContent='Carregando '+user+'…';
    for(const category of ['jogos','leituras','atividades'])$('#lista-'+category).replaceChildren();
    try{await loadDetail(user,id)}catch(error){if(id===version)detailFailed(user,error)}
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{period=button.dataset.period;buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));void loadAll()}));
  select.addEventListener('change',()=>void choose(select.value));refresh.addEventListener('click',()=>void updateCloudWorker().then(()=>loadAll(true)));
  void updateCloudWorker().then(()=>loadAll());
})();
