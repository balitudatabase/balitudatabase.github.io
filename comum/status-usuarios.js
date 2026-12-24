(() => {
  const $=selector=>document.querySelector(selector),buttons=[...document.querySelectorAll('[data-period]')],refresh=$('#atualizar'),select=$('#selecionar-usuario');
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  
  const fmt=seconds=>{const total=Math.floor(Number(seconds||0)),minutes=Math.floor(total/60),hours=Math.floor(minutes/60);if(hours>=24)return Math.floor(hours/24)+' d '+(hours%24)+' h';if(hours)return hours+' h '+(minutes%60)+' min';if(minutes)return minutes+' min'+(total%60?' '+total%60+' s':'');return total+' s'};
  let period='hoje',selected='',users=[];
  async function request(url){const response=await fetch(url,{cache:'no-store',credentials:'same-origin'});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Não foi possível carregar os status.');return data}
  function drawTotals(){const total=users.reduce((sum,user)=>sum+(Number(user.total)||0),0),games=users.reduce((sum,user)=>sum+(Number(user.jogos)||0),0),readings=users.reduce((sum,user)=>sum+(Number(user.leituras)||0),0),activities=users.reduce((sum,user)=>sum+(Number(user.atividades)||0),0);$('#total').textContent=fmt(total);$('#total-jogos').textContent=fmt(games);$('#total-leituras').textContent=fmt(readings);$('#total-atividades').textContent=fmt(activities)}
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
  function drawUsers(){const ordered=[...users].sort((a,b)=>(Number(b.total)||0)-(Number(a.total)||0)||String(a.user).localeCompare(String(b.user),'pt-BR'));$('#usuarios').innerHTML=ordered.length?ordered.map(user=>'<div class="usuario-item"><button type="button" data-user="'+esc(user.user)+'" aria-pressed="'+String(selected===user.user)+'"><b>'+esc(user.user)+'</b><small>'+(user.indisponivel?'Histórico indisponível · toque para tentar novamente':fmt(user.total)+' no total · '+fmt(user.jogos)+' em jogos · '+fmt(user.leituras)+' em leituras · '+fmt(user.atividades)+' em atividades')+'</small></button>'+(user.indisponivel?'<button type="button" class="tentar-conta" data-retry-user="'+esc(user.user)+'">Tentar novamente</button>':'')+'</div>').join(''):'<p class="vazio">Nenhuma conta encontrada.</p>';$('#usuarios').querySelectorAll('[data-user]').forEach(button=>button.addEventListener('click',()=>choose(button.dataset.user)));$('#usuarios').querySelectorAll('[data-retry-user]').forEach(button=>button.addEventListener('click',()=>retryUser(button.dataset.retryUser,button)))}
  function drawSelect(){const ordered=[...users].sort((a,b)=>String(a.user).localeCompare(String(b.user),'pt-BR'));select.innerHTML=ordered.map(user=>'<option value="'+esc(user.user)+'">'+esc(user.user)+'</option>').join('');select.value=selected}
  function drawList(category,groups){const entries=Object.entries(groups?.[category]||{}).filter(([,seconds])=>Number(seconds)>0).sort((a,b)=>b[1]-a[1]),box=$('#lista-'+category);box.innerHTML=entries.length?entries.map(([item,seconds])=>'<li class="linha"><span>'+esc(item)+'</span><b>'+fmt(seconds)+'</b></li>').join(''):'<li class="vazio">Sem tempo registrado neste período.</li>'}
  function drawDetail(data){if(!data)return;$('#conta-atual').textContent='Conta: '+data.user+' · período: '+({hoje:'hoje','7':'últimos 7 dias','30':'últimos 30 dias',total:'todo o histórico'}[period]||period)+(data.updatedAt?' · última atividade: '+new Date(data.updatedAt).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):' · sem atividade registrada neste período');for(const category of ['jogos','leituras','atividades'])drawList(category,data.groups)}

  let version=0;
  const showError=error=>{$('#erro').textContent=error.message||'Não foi possível carregar o status.';$('#erro').hidden=false};
  async function loadDetail(user,id){
    if(!user)return;
    const data=await request('/api/master/status-users?period='+encodeURIComponent(period)+'&user='+encodeURIComponent(user));
    if(id===version)drawDetail(data);
  }
  async function retryUser(user,button){
    if(!user)return;const old=button.textContent;button.disabled=true;button.textContent='Carregando…';
    try{
      const data=await request('/api/master/status-users?period='+encodeURIComponent(period)+'&user='+encodeURIComponent(user));
      const games=data.groups?.jogos||{},readings=data.groups?.leituras||{},activities=data.groups?.atividades||{};
      const jogos=Object.values(games).reduce((a,b)=>a+(Number(b)||0),0),leituras=Object.values(readings).reduce((a,b)=>a+(Number(b)||0),0),atividades=Object.values(activities).reduce((a,b)=>a+(Number(b)||0),0);
      users=users.map(item=>item.user===user?{...item,updatedAt:data.updatedAt,groups:data.groups,games,playing:data.playing||null,jogos,leituras,atividades,total:jogos+leituras+atividades,indisponivel:false}:item);
      drawTotals();drawGames();drawUsers();drawSelect();if(selected===user)drawDetail(data);
    }catch(error){showError(error)}finally{button.disabled=false;button.textContent=old}
  }
  async function loadAll(){
    const id=++version;
    refresh.disabled=true;$('#erro').hidden=true;
    try{
      const data=await request('/api/master/status-users?period='+encodeURIComponent(period));
      if(id!==version)return;
      users=Array.isArray(data.users)?data.users:[];
      if(!users.some(u=>u.user===selected))selected=users.find(u=>u.playing)?.user||users.find(u=>u.jogos)?.user||users[0]?.user||'';
      drawTotals();drawGames();drawUsers();drawSelect();
      $('#atualizado').textContent=users.length+' contas · atualizado às '+new Date().toLocaleTimeString('pt-BR');
      await loadDetail(selected,id);
    }catch(error){if(id===version)showError(error)}
    finally{if(id===version)refresh.disabled=false}
  }
  async function choose(user){
    if(!user)return;
    const id=++version;selected=user;drawUsers();select.value=user;refresh.disabled=false;$('#erro').hidden=true;
    $('#conta-atual').textContent='Carregando '+user+'…';
    for(const category of ['jogos','leituras','atividades'])$('#lista-'+category).replaceChildren();
    try{await loadDetail(user,id)}catch(error){if(id===version)showError(error)}
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{period=button.dataset.period;buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));void loadAll()}));
  select.addEventListener('change',()=>void choose(select.value));refresh.addEventListener('click',()=>void loadAll());
  const update=()=>{if(!document.hidden&&period==='hoje'&&!refresh.disabled)void loadAll()};
  setInterval(update,30000);document.addEventListener('visibilitychange',update);void loadAll();
})();
