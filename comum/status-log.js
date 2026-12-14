// Página de Status do Balitu Database.
// O status.html traz todas as áreas prontas (Armazenamento, Celulares, Limpeza, Atividade);
// este arquivo só preenche cada bloco com os dados do servidor.
(() => {
  const $ = id => document.getElementById(id);
  const n = x => Number(x || 0).toLocaleString('pt-BR');
  const TB = 1024 ** 4, GB = 1024 ** 3, MB = 1024 ** 2;
  const size = x => { x = Number(x || 0); return x >= TB ? (x / TB).toFixed(2).replace('.', ',') + ' TB' : x >= GB ? (x / GB).toFixed(x >= 100 * GB ? 0 : 1).replace('.', ',') + ' GB' : (x / MB).toFixed(x >= 10 * MB || x === 0 ? 0 : 1).replace('.', ',') + ' MB'; };
  const plural = (count, one, many) => n(count) + ' ' + (Number(count) === 1 ? one : many);
  const SP = { timeZone: 'America/Sao_Paulo' };
  const day = t => new Date(t).toLocaleDateString('pt-BR', { ...SP, day: '2-digit', month: 'short', year: 'numeric' });
  const stamp = t => new Date(t).toLocaleString('pt-BR', { ...SP, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const clock = t => new Date(t).toLocaleTimeString('pt-BR', { ...SP, hour: '2-digit', minute: '2-digit' });
  const pct = (used, total) => total > 0 ? Math.max(0, Math.min(100, used / total * 100)) : 0;
  const level = p => p >= 90 ? 'falha' : p >= 75 ? 'atencao' : '';
  const meter = (p, extra = '') => '<div class="medidor ' + (extra || level(p)) + '"><i style="width:' + p.toFixed(1) + '%"></i></div>';
  const empty = text => '<p class="vazio">' + escape(text) + '</p>';
  function escape(value) { const e = document.createElement('span'); e.textContent = String(value ?? ''); return e.innerHTML; }
  function duration(seconds) {
    const m = Math.floor(Number(seconds || 0) / 60);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    return h < 48 ? h + ' h ' + (m % 60) + ' min' : Math.floor(h / 24) + ' dias';
  }
  function setState(el, kind, text) { el.className = 'valor estado ' + kind; el.textContent = text; }

  // ---------- Servidor ----------
  function renderHealth(data, elapsed, error) {
    const box = $('server-health'), top = $('server-state'), note = $('server-note');
    if (error) {
      setState(top, 'falha', 'Sem resposta');
      note.textContent = 'Nova tentativa em até 15 segundos.';
      $('updated').textContent = 'Sem resposta do servidor';
      box.innerHTML = empty('Sem dados agora. A página tenta de novo sozinha a cada 15 segundos.');
      return;
    }
    const health = data.health || {};
    const slow = elapsed > 1200;
    const lowDisk = Number(health.diskTotalBytes || 0) > 0 && Number(health.diskFreeBytes || 0) / Number(health.diskTotalBytes) < 0.08;
    const kind = slow || lowDisk ? 'atencao' : 'ok';
    setState(top, kind, slow ? 'Lento' : lowDisk ? 'Pouco espaço' : 'Online');
    note.textContent = Math.round(elapsed) + ' ms · ligado há ' + duration(health.uptimeSeconds);
    const row = (name, value, bad) => '<div class="linha"><div class="linha-topo"><span class="nome">' + name + '</span><span class="num' + (bad ? ' falha' : '') + '">' + value + '</span></div></div>';
    // O estado, o tempo de resposta e o tempo ligado já estão no resumo do topo: aqui fica só o resto.
    box.innerHTML =
      (lowDisk ? '<div class="linha"><div class="linha-topo"><span class="nome estado atencao">Pouco espaço</span></div><div class="detalhe">Resta menos de 8% de espaço livre no disco.</div></div>' : '') +
      row('Memória em uso', n(Math.round(Number(health.memoryBytes || 0) / MB)) + ' MB') +
      row('Galeria', health.photosReady ? 'Acessível' : 'Com falha', !health.photosReady) +
      row('Backups', health.backupsReady ? 'Acessíveis' : 'Com falha', !health.backupsReady);
  }

  // ---------- HD ----------
  function renderDisk(data) {
    const disk = data.disk || {};
    // O HD aparece só no resumo do topo: espaço livre, a barra e quanto está em uso.
    if (!disk.available) {
      $('space').textContent = 'Indisponível'; $('spacebar').style.width = '0%';
      $('photos').textContent = 'O servidor não conseguiu consultar o disco.';
      return;
    }
    const p = pct(disk.used, disk.total);
    $('space').textContent = size(disk.free) + ' livres';
    $('spacebar').style.width = p.toFixed(1) + '%';
    $('photos').textContent = size(disk.used) + ' de ' + size(disk.total) + ' em uso · ' + p.toFixed(0) + '% ocupado';
  }

  // ---------- Espaço por tipo de arquivo (contado uma vez por dia pelo ESPACO-POR-TIPO.py) ----------
  const TIPOS = { video: 'Vídeos', foto: 'Fotos e imagens', audio: 'Áudios e músicas', texto: 'Textos e documentos', jogo: 'Jogos', programa: 'Windows e programas', outro: 'Outros arquivos', lixeira: 'Lixeira' };
  let espacoInfo = null, espacoDisco = '', espacoFeito = '';
  function renderEspaco(info) {
    const discos = info && Array.isArray(info.discos) ? info.discos : [];
    $('espaco').hidden = !discos.length;
    if (!discos.length) return;
    if (!discos.some(d => d.letra === espacoDisco)) espacoDisco = '';
    const chave = info.atualizado + espacoDisco;
    if (chave === espacoFeito) return;
    espacoFeito = chave;
    const vistos = discos.filter(d => !espacoDisco || d.letra === espacoDisco);
    const soma = campo => vistos.reduce((s, d) => s + Number(d[campo] || 0), 0), usado = soma('usado');
    $('espaco-quando').textContent = 'Contado em ' + stamp(Math.min(...vistos.map(d => d.em)));
    $('espaco-total').textContent = size(usado) + ' em uso de ' + size(soma('total')) + ' · ' + size(soma('livre')) + ' livres';
    $('espaco-discos').innerHTML = [['', 'Todos os discos'], ...discos.map(d => [d.letra, 'Disco ' + d.letra])].map(([letra, nome]) =>
      '<button class="botao' + (letra === espacoDisco ? ' principal' : '') + '" type="button" data-disco="' + escape(letra) + '" aria-pressed="' + (letra === espacoDisco) + '"' + (letra === espacoDisco ? ' style="color:#04121a"' : '') + '>' + escape(nome) + '</button>').join('');
    $('espaco-tipos').innerHTML = Object.entries(TIPOS).map(([tipo, nome]) => [nome, vistos.reduce((s, d) => s + Number(d.tipos?.[tipo] || 0), 0)])
      .filter(x => x[1] >= 50 * MB).sort((a, b) => b[1] - a[1]).map(([nome, bytes]) => {
        const p = pct(bytes, usado);
        return '<div class="linha"><div class="linha-topo"><span class="nome">' + nome + '</span><span class="num">' + size(bytes) + '</span></div><div class="detalhe">' +
          (p < 1 ? 'menos de 1' : p.toFixed(0)) + '% do espaço em uso</div>' + meter(p, 'neutro') + '</div>';
      }).join('');
  }
  $('espaco-discos').addEventListener('click', e => {
    const b = e.target.closest('[data-disco]');
    if (!b) return;
    espacoDisco = b.dataset.disco;
    renderEspaco(espacoInfo);
    $('espaco-discos').querySelector('[aria-pressed="true"]')?.focus();
  });

  // ---------- Contas do Google Drive (só o administrador recebe esses dados) ----------
  function renderDrive(info) {
    const panel = $('drive-accounts'), summary = $('drive-summary');
    const list = info && Array.isArray(info.accounts) ? info.accounts : [];
    panel.hidden = summary.hidden = !list.length;
    if (!list.length) return;
    const readable = list.filter(a => a.used !== null && a.total > 0), personal = readable.filter(a => a.total < TB);
    const used = personal.reduce((s, a) => s + a.used, 0), total = personal.reduce((s, a) => s + a.total, 0);
    const files = list.reduce((s, a) => s + (a.files || 0), 0), bytes = list.reduce((s, a) => s + (a.balituBytes || 0), 0);
    const p = pct(used, total), outside = readable.length - personal.length;
    $('drive-summary-value').textContent = personal.length ? size(Math.max(0, total - used)) + ' livres' : plural(list.length, 'conta', 'contas');
    $('drive-summary-bar').style.width = p.toFixed(1) + '%';
    $('drive-summary-note').textContent = plural(list.length, 'conta', 'contas') + ' · ' + plural(files, 'arquivo', 'arquivos') + ' do Balitu';
    $('drive-accounts-note').textContent = info.updated ? 'Conferido às ' + clock(info.updated) : '';
    const rows = list.map(a => {
      const has = a.used !== null && a.total > 0, q = has ? pct(a.used, a.total) : 0;
      const folders = (a.folders || []).filter(f => f.files > 0).map(f => escape(String(f.name).replace(/^Balitu\s+/, '')) + ' ' + n(f.files)).join(' · ');
      const usage = has ? '<b class="' + level(q) + '">' + size(Math.max(0, a.total - a.used)) + ' livres</b> de ' + size(a.total) + meter(q) : a.used !== null ? '<b>' + size(a.used) + '</b> usados (sem limite informado)' : '<span class="falha-texto">Sem leitura</span>';
      return '<tr><td class="conta"><b>' + escape(a.email || a.name) + '</b><span>' + escape(a.name) + (a.total >= TB ? ' · conta de instituição' : '') + (a.trash ? ' · lixeira ' + size(a.trash) : '') + '</span>' + (a.error ? '<span class="falha-texto" style="display:block">' + escape(a.error) + '</span>' : '') + '</td>' +
        '<td class="uso">' + usage + '</td>' +
        '<td class="direita arquivos"><b>' + n(a.files || 0) + '</b>' + (a.balituBytes ? ' <span class="pastas">(' + size(a.balituBytes) + ')</span>' : '') + (folders ? '<div class="pastas">' + folders + '</div>' : '') + '</td></tr>';
    }).join('');
    const foot = personal.length ? '<tfoot><tr><td class="conta"><b>Total livre para usar</b>' + (outside ? '<span>Soma das contas comuns. A conta de instituição fica fora.</span>' : '<span>Soma de todas as contas.</span>') + '</td><td class="uso"><b class="' + level(p) + '">' + size(Math.max(0, total - used)) + ' livres</b> de ' + size(total) + meter(p) + '</td><td class="direita arquivos"><b>' + n(files) + '</b> <span class="pastas">(' + size(bytes) + ')</span></td></tr></tfoot>' : '';
    $('drive-accounts-items').innerHTML = '<table class="tabela"><thead><tr><th>Conta</th><th>Espaço livre</th><th class="direita">Arquivos do Balitu</th></tr></thead><tbody>' + rows + '</tbody>' + foot + '</table>';
  }

  // ---------- Celulares ----------
  // Envio dos arquivos do PC para a nuvem (backup cifrado nas contas do Google Drive), em %.
  function renderUploadNuvem(u) {
    const box = $('upload-nuvem');
    if (!box) return;
    if (!u || !u.totalBytes) { box.hidden = true; return; }
    box.hidden = false;
    const p = Math.max(0, Math.min(100, Number(u.pct) || 0));
    $('upload-nuvem-valor').textContent = (u.terminado ? '100' : p.toFixed(1).replace('.', ',')) + '%';
    $('upload-nuvem-barra').style.width = (u.terminado ? 100 : p).toFixed(1) + '%';
    const quando = u.atualizadoEm ? ' · conferido às ' + new Date(u.atualizadoEm).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}) : '';
    $('upload-nuvem-nota').textContent = u.terminado
      ? 'Concluído: ' + size(u.totalBytes) + ' na nuvem, cifrados'
      : size(u.enviadoBytes) + ' de ' + size(u.totalBytes) + (u.etapa ? ' · enviando ' + u.etapa.split('/')[0] : '') + ' · etapa ' + Math.min(u.etapasTotal || 0, (u.etapasProntas || 0) + 1) + ' de ' + (u.etapasTotal || '?') + quando;
  }
  function renderPhones(progress, uploads) {
    const pBox = $('progress'), uBox = $('uploads');
    progress = progress || []; uploads = uploads || [];
    if (!progress.length) pBox.innerHTML = empty('Nenhum aparelho informou o andamento ainda. Instale ou atualize o Balitu App e faça um envio.');
    else pBox.innerHTML = progress.map(x => {
      const total = Number(x.total || 0), done = Number(x.completed || 0), p = total ? Math.min(100, Math.round(done * 100 / total)) : 0, left = Math.max(0, total - done);
      return '<div class="linha"><div class="linha-topo"><span class="nome">' + escape(x.device) + '</span><span class="num">' + p + '%</span></div>' + meter(p, 'ok') +
        '<div class="detalhe">' + escape(x.user) + ' · ' + n(done) + ' de ' + n(total) + ' enviados' + (left ? ' · faltam ' + n(left) : ' · completo') + (x.updatedAt ? ' · atualizado em ' + stamp(x.updatedAt) : '') + '</div></div>';
    }).join('');
    if (!uploads.length) uBox.innerHTML = empty('Nenhum envio registrado ainda.');
    else {
      const max = Math.max(...uploads.map(x => x.bytes || 0), 1);
      uBox.innerHTML = uploads.map(x =>
        '<div class="linha"><div class="linha-topo"><span class="nome">' + escape(x.device) + '</span><span class="num">' + (x.bytes ? size(x.bytes) : x.unknown ? 'Calculando…' : '0 MB') + '</span></div>' + meter(Math.max(2, (x.bytes || 0) / max * 100), 'ok') +
        '<div class="detalhe">' + escape(x.user) + ' · ' + day(x.at) + ' · ' + plural(x.files, 'arquivo', 'arquivos') + '</div></div>').join('');
    }
    // Resumo do topo
    const pending = progress.filter(x => Number(x.total || 0) > Number(x.completed || 0)).length;
    $('phones-summary').textContent = progress.length ? plural(progress.length, 'aparelho', 'aparelhos') : 'Nenhum aparelho';
    const last = uploads.reduce((a, b) => (!a || Number(b.at) > Number(a.at) ? b : a), null);
    $('phones-summary-note').textContent = (progress.length ? (pending ? plural(pending, 'com envio pendente', 'com envio pendente') : 'Todos em dia') : '') + (last ? (progress.length ? ' · ' : '') + 'último envio em ' + day(last.at) : '');
  }
  const labels = {
    'inicio-programado': 'Início programado', 'fim-programado': 'Fim programado', inicio: 'Backup iniciado', concluido: 'Backup concluído',
    erro: 'Erro temporário', 'aguardando-rede': 'Aguardando rede', interrompido: 'Envio interrompido', 'fora-da-janela': 'Fora da janela'
  };
  const logKind = { concluido: 'ok', erro: 'falha', interrompido: 'atencao', 'aguardando-rede': 'atencao' };
  function renderBackupLog(items) {
    const box = $('backup-log');
    if (!items || !items.length) { box.innerHTML = empty('Ainda não há registros. Eles aparecem quando o Balitu App executar o próximo backup.'); return; }
    box.innerHTML = items.map(item =>
      '<div class="registro"><span><span class="quem' + (logKind[item.event] ? ' estado ' + logKind[item.event] : '') + '">' + escape(labels[item.event] || item.event) + '</span>' +
      '<span class="sub">' + escape(item.user || 'usuário') + ' · ' + escape(item.device || 'celular') + (item.detail ? ' · ' + escape(item.detail) : '') + '</span></span>' +
      '<span class="quando">' + stamp(item.at) + '</span></div>').join('');
  }

  // ---------- Limpeza: quarentena ----------
  function renderQuarantine(marked) {
    const total = Number(marked || 0), button = $('delete-marked-duplicates');
    $('duplicates').innerHTML = '<div class="linha"><div class="linha-topo"><span class="nome">Itens marcados</span><span class="num">' + n(total) + '</span></div>' +
      '<div class="detalhe">' + (total ? 'Revise antes de apagar. A exclusão pede a senha mestre.' : 'Nada marcado para revisão no momento.') + '</div></div>';
    button.hidden = !total; button.dataset.count = total;
    if (!button.disabled) button.textContent = 'Apagar ' + plural(total, 'item marcado', 'itens marcados');
  }
  $('delete-marked-duplicates').onclick = async () => {
    const button = $('delete-marked-duplicates'), total = Number(button.dataset.count || 0);
    if (!total) { alert('Nenhum arquivo foi marcado para quarentena na Galeria.'); return; }
    const password = prompt('Digite a senha mestre do Jucabalitu para apagar definitivamente os ' + total + ' arquivos marcados:');
    if (password === null) return;
    const label = button.textContent;
    button.disabled = true; button.textContent = 'Apagando…';
    try {
      const response = await fetch('/api/duplicates/delete-marked', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }), data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível apagar.');
      alert(data.deleted + ' arquivo(s) marcado(s) apagado(s).'); location.reload();
    } catch (error) { alert(error.message || 'Não foi possível apagar.'); button.disabled = false; button.textContent = label; }
  };

  // ---------- Limpeza: lixeira ----------
  // Mostra o que há em cada lixeira do servidor, o andamento da retirada das
  // repetições da Galeria e permite esvaziar (com a senha mestre).
  let trashTimer = null, trashBusy = false;
  const trashPanel = $('trash-panel'), trashForm = $('trash-confirm');
  $('trash-cancel').onclick = () => { trashForm.style.display = 'none'; };
  trashPanel.addEventListener('click', event => {
    const button = event.target.closest('[data-empty]'); if (!button) return;
    trashForm.dataset.id = button.dataset.empty;
    $('trash-confirm-title').textContent = 'Esvaziar: ' + button.dataset.label;
    $('trash-error').textContent = ''; $('trash-password').value = '';
    trashForm.style.display = 'block'; $('trash-password').focus();
  });
  trashForm.onsubmit = async event => {
    event.preventDefault();
    const go = $('trash-go'); go.disabled = true; go.textContent = 'Iniciando…';
    try {
      const response = await fetch('/api/trash/empty', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: trashForm.dataset.id, password: $('trash-password').value }) }), data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível esvaziar.');
      trashForm.style.display = 'none'; loadTrash();
    } catch (error) { $('trash-error').textContent = error.message || 'Não foi possível esvaziar.'; }
    finally { go.disabled = false; go.textContent = 'Apagar em definitivo'; }
  };
  function renderTrash(data) {
    const visual = data.visual || {}, lines = [];
    if (visual.indexing) lines.push('O índice da Galeria ainda está sendo montado; a busca por repetições começa em seguida.');
    else if (visual.available) {
      if (visual.comparing) lines.push(visual.pending ? 'Comparando fotos e vídeos repetidos: faltam ' + n(visual.pending) + '.' : 'Preparando a comparação de fotos e vídeos repetidos.');
      else lines.push('Comparação de repetições concluída.');
      if (visual.moving) lines.push('Movendo repetições para a lixeira.');
      if (visual.moved) lines.push(n(visual.moved) + ' repetições movidas para a lixeira desde que o servidor ligou (' + size(visual.bytes) + ').');
      if (visual.hidden) lines.push(n(visual.hidden) + ' repetições apenas ocultas na Galeria' + (visual.auto ? ' (ficam nos backups dos celulares ou aguardam a próxima rodada).' : '.'));
      if (visual.failed) lines.push(n(visual.failed) + ' não puderam ser movidas (arquivo em uso ou ausente).');
    }
    $('trash-visual').innerHTML = lines.length ? '<div class="linha">' + lines.map(line => '<div class="detalhe">' + escape(line) + '</div>').join('') + '</div>' : '';
    const bins = (data.bins || []).filter(bin => bin.exists), box = $('trash-bins');
    trashBusy = bins.some(bin => bin.emptying || bin.counting) || Boolean(visual.moving);
    if (!bins.length) { box.innerHTML = empty('Nenhuma lixeira encontrada no servidor.'); return; }
    const anything = bins.some(bin => bin.files > 0 && !bin.emptying);
    box.innerHTML = bins.map(bin => {
      const status = bin.emptying ? 'Apagando: ' + n(bin.removed) + ' de ' + n(bin.toRemove) + ' pastas' : !bin.counted || bin.counting && !bin.files ? 'Contando…' : bin.files ? plural(bin.files, 'arquivo', 'arquivos') + ' · ' + size(bin.bytes) + (bin.counting ? ' (atualizando…)' : '') : 'Vazia';
      const button = bin.files > 0 && !bin.emptying ? '<button class="botao perigo" type="button" data-empty="' + escape(bin.id) + '" data-label="' + escape(bin.label) + '">Esvaziar</button>' : '';
      return '<div class="linha"><div class="linha-topo" style="align-items:center"><span class="nome">' + escape(bin.label) + '</span>' + button + '</div>' +
        '<div class="detalhe">' + escape(bin.detail) + '</div><div class="detalhe' + (bin.error ? ' falha' : '') + '">' + escape(status) + (bin.error ? ' · ' + escape(bin.error) : '') + '</div></div>';
    }).join('') + (anything && bins.length > 1 ? '<div class="linha"><button class="botao perigo cheio" type="button" data-empty="all" data-label="todas as lixeiras">Esvaziar todas as lixeiras</button></div>' : '');
  }
  async function loadTrash() {
    clearTimeout(trashTimer);
    try { const response = await fetch('/api/trash', { cache: 'no-store' }); if (response.ok) renderTrash(await response.json()); else if (response.status === 403) $('trash-bins').innerHTML = empty('Somente o administrador vê as lixeiras.'); } catch {}
    trashTimer = setTimeout(loadTrash, trashBusy ? 4000 : 20000);
  }

  // ---------- MP3 (saiu do Reader em 2026-12-05): baixar ou mandar pelo aparelho ----------
  const attr=value=>escape(value).replace(/"/g,'&quot;');
  const mp3Cache=new Map();
  function mp3Arquivo(title,url){
    if(!mp3Cache.has(url))mp3Cache.set(url,(async()=>{
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok||!/audio/.test(response.headers.get('Content-Type')||''))throw Error('Não consegui buscar o MP3. Veja se o computador de casa está ligado e tente de novo.');
      const name=String(title||'Audiolivro').replace(/[\\/:*?"<>|\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,90)||'Audiolivro';
      const file=new File([await response.blob()],name+'.mp3',{type:'audio/mpeg'});setTimeout(()=>mp3Cache.delete(url),600000);return file;
    })().catch(error=>{mp3Cache.delete(url);throw error instanceof TypeError?Error('Não consegui buscar o MP3. Veja a internet e tente de novo.'):error;}));
    return mp3Cache.get(url);
  }
  const podeEnviar=(()=>{try{return Boolean(navigator.canShare?.({files:[new File(['x'],'a.mp3',{type:'audio/mpeg'})]}));}catch{return false;}})();
  const botoesMp3=(title,url)=>(podeEnviar?'<button type="button" class="botao principal" data-mp3="enviar" data-url="'+attr(url)+'" data-title="'+attr(title)+'">Enviar MP3</button>':'')+'<button type="button" class="botao'+(podeEnviar?'':' principal')+'" data-mp3="baixar" data-url="'+attr(url)+'" data-title="'+attr(title)+'">Baixar MP3</button>';
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-mp3]');if(!button)return;const label=button.dataset.mp3==='enviar'?'Enviar MP3':'Baixar MP3';
    button.disabled=true;button.textContent='Preparando o MP3…';
    try{const file=await mp3Arquivo(button.dataset.title,button.dataset.url);button.textContent=label;
      if(button.dataset.mp3==='enviar'){
        try{await navigator.share({files:[file],title:button.dataset.title});}
        catch(error){if(error.name==='AbortError')return;if(error.name==='NotAllowedError'){button.textContent='MP3 pronto. Toque para enviar';return;}alert('Este aparelho não abriu o envio. Use “Baixar MP3” e anexe o arquivo na conversa.');}
      }else{const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=file.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);}
    }catch(error){button.textContent=label;alert(error.message||'Não consegui preparar o MP3.');}
    finally{button.disabled=false;}
  });

  // ---------- Audiolivros publicados ----------
  const audiobooksBox=$('audiobooks-items'),audiobookForm=$('audiobook-confirm');
  $('audiobook-cancel').onclick=()=>{audiobookForm.style.display='none';};
  audiobooksBox.addEventListener('click',event=>{
    const button=event.target.closest('[data-remove-audiobook]');if(!button)return;
    audiobookForm.dataset.id=button.dataset.removeAudiobook;
    $('audiobook-confirm-title').textContent='Remover “'+button.dataset.title+'” da biblioteca?';
    $('audiobook-password').value='';$('audiobook-error').textContent='';audiobookForm.style.display='block';$('audiobook-password').focus();
  });
  audiobooksBox.addEventListener('click',async event=>{
    const button=event.target.closest('[data-rename-audiobook]');if(!button)return;
    const novo=prompt('Novo nome do audiolivro (deixe vazio para voltar ao nome original):',button.dataset.title);if(novo===null)return;
    button.disabled=true;
    try{const response=await fetch('/api/audiobooks/rename',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:button.dataset.renameAudiobook,title:novo})}),data=await response.json();if(!response.ok)throw Error(data.error||'Não foi possível renomear.');await loadAudiobooks();}
    catch(error){alert(error.message||'Não foi possível renomear.');button.disabled=false;}
  });
  audiobookForm.onsubmit=async event=>{
    event.preventDefault();const go=$('audiobook-go');go.disabled=true;go.textContent='Removendo…';
    try{const response=await fetch('/api/audiobooks/remove',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:audiobookForm.dataset.id,password:$('audiobook-password').value})}),data=await response.json();if(!response.ok)throw Error(data.error||'Não foi possível remover.');audiobookForm.style.display='none';await loadAudiobooks();}
    catch(error){$('audiobook-error').textContent=error.message||'Não foi possível remover.';}
    finally{go.disabled=false;go.textContent='Remover da biblioteca';}
  };
  // ---------- Refino manual: só roda quando você pede (2026-12-10) ----------
  let refinoTimer=null;const escolhaRefino={};
  const horas=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.round(s%3600/60);return h?h+' h '+(m?m+' min':''):Math.max(1,m)+' min';};
  function refinoHtml(id,r){
    if(!r)return {botao:'',detalhe:''};
    if(r.rodando){
      const etapa=r.etapa===2?'Etapa 2 de 2 · gerando de novo as falas ruins':'Etapa 1 de 2 · escutando as falas';
      const conta=r.total?' · '+n(r.feito)+' de '+n(r.total):'';
      const falta=r.restante?' · faltam ~'+horas(r.restante):'';
      return {botao:'<button type="button" class="botao perigo" data-parar-refino="'+attr(id)+'" title="Para o refino agora. O que já foi consertado fica; o resto do livro continua como estava.">Parar refino</button>',
        detalhe:'<div class="detalhe refino-andando">✨ Refinando'+(r.modo==='completo'?' (completo)':r.modo==='rapido'?' (rápido)':'')+' · '+escape(etapa+conta+falta)+'<br><small>'+escape(r.mensagem||'Começando…')+'</small></div>'};
    }
    const e=escolhaRefino[id];
    if(e==='contando')return {botao:'<button type="button" class="botao" disabled>Contando as falas…</button>',detalhe:''};
    if(e&&e.rapido){
      const rap=e.rapido.falas,comp=e.completo?.falas??rap;
      if(!rap&&!comp)return {botao:'',detalhe:'<div class="detalhe refino-escolha">Nenhuma fala precisa de refino neste livro. <button type="button" class="botao" data-cancelar-refino="'+attr(id)+'">OK</button></div>'};
      return {botao:'',detalhe:'<div class="detalhe refino-escolha">Como refinar? '+
        (rap?'<button type="button" class="botao principal" data-refinar="'+attr(id)+'" data-modo="rapido" title="Escuta só as falas suspeitas (que não batem com o livro ou ficaram pendentes) e gera de novo as que estiverem ruins.">Rápido · '+n(rap)+' falas suspeitas</button>':'')+
        (comp>rap?'<button type="button" class="botao" data-refinar="'+attr(id)+'" data-modo="completo" title="Escuta de novo todas as falas que ainda não passaram por refino. Demora muito em livro grande (pode levar dias).">Completo · '+n(comp)+' falas</button>':'')+
        '<button type="button" class="botao" data-cancelar-refino="'+attr(id)+'">Cancelar</button></div>'};
    }
    const ultima=r.ultimaVez?' title="Último refino: '+attr(r.ultimaVez)+(r.mensagem?' · '+attr(r.mensagem):'')+'"':' title="Escuta as falas do livro, corta o que sobra e gera de novo as que ficaram ruins. Só roda quando você pedir."';
    return {botao:'<button type="button" class="botao" data-escolher-refino="'+attr(id)+'"'+ultima+'>✨ Refinar</button>',detalhe:''};
  }
  async function loadAudiobooks(){
    try{const [response,ref]=await Promise.all([fetch('/api/audiobooks',{cache:'no-store'}),fetch('/balito-leitor/api/drama/refinos',{cache:'no-store'}).then(r=>r.ok?r.json():{items:{}}).catch(()=>({items:{}}))]);
      if(!response.ok)throw Error();const data=await response.json(),items=data.items||[],refinos=ref.items||{};
      audiobooksBox.innerHTML=items.length?items.map(book=>{const r=refinoHtml(book.id,refinos[book.id]);return '<div class="linha"><div class="linha-topo" style="align-items:center"><span class="nome">'+escape(book.title)+'</span><span class="linha-botoes">'+(Number(book.parts)===1?botoesMp3(book.title,'/balito-leitor/api/audio/'+encodeURIComponent(book.id)+'?part=0'):'')+r.botao+'<button type="button" class="botao" data-rename-audiobook="'+escape(book.id)+'" data-title="'+escape(book.title)+'">Renomear</button><button type="button" class="botao perigo" data-remove-audiobook="'+escape(book.id)+'" data-title="'+escape(book.title)+'">Remover</button></span></div><div class="detalhe">'+escape([book.series,book.author].filter(Boolean).join(' · ')||'Audiolivro')+' · '+n(book.parts)+' partes'+(book.original&&book.original!==book.title?' · nome original: '+escape(book.original):'')+'</div>'+r.detalhe+'</div>';}).join(''):empty('Nenhum audiolivro publicado.');
      clearTimeout(refinoTimer);if(Object.values(refinos).some(r=>r.rodando))refinoTimer=setTimeout(()=>{if(!document.hidden)loadAudiobooks();},20000);
    }catch{audiobooksBox.innerHTML=empty('Não foi possível carregar os audiolivros.');}
  }
  async function refinoPost(id,acao,corpo){
    const response=await fetch('/balito-leitor/api/drama/jobs/'+encodeURIComponent(id)+'/'+acao,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(corpo||{})}),data=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(data.error||'Não foi possível falar com o refino.');return data;
  }
  audiobooksBox.addEventListener('click',async event=>{
    const escolher=event.target.closest('[data-escolher-refino]'),refinar=event.target.closest('[data-refinar]'),parar=event.target.closest('[data-parar-refino]'),cancelar=event.target.closest('[data-cancelar-refino]');
    if(!escolher&&!refinar&&!parar&&!cancelar)return;
    try{
      if(cancelar){delete escolhaRefino[cancelar.dataset.cancelarRefino];}
      else if(escolher){const id=escolher.dataset.escolherRefino;escolhaRefino[id]='contando';await loadAudiobooks();
        try{const rapido=await refinoPost(id,'refinar',{modo:'rapido',contar:true}),completo=await refinoPost(id,'refinar',{modo:'completo',contar:true});escolhaRefino[id]={rapido,completo};}
        catch(error){delete escolhaRefino[id];throw error;}}
      else if(refinar){const id=refinar.dataset.refinar,modo=refinar.dataset.modo;
        if(!confirm(modo==='completo'?'Refino COMPLETO: escuta de novo todas as falas do livro. Em livro grande pode levar dias e usa a placa de vídeo. Começar?':'Refino rápido: escuta as falas suspeitas e gera de novo as que estiverem ruins. Começar?'))return;
        delete escolhaRefino[id];refinar.disabled=true;await refinoPost(id,'refinar',{modo});}
      else if(parar){if(!confirm('Parar o refino deste livro? O que já foi consertado fica; o resto continua como estava.'))return;parar.disabled=true;await refinoPost(parar.dataset.pararRefino,'parar-refino');}
    }catch(error){alert(error.message||'Não foi possível.');}
    await loadAudiobooks();
  });

  // ---------- Leituras e produções do Reader: excluir e MP3 ficam só aqui ----------
  const leiturasBox=$('leituras-items');
  async function loadLeituras(){
    try{
      const [lib,prod,cfg]=await Promise.all([
        fetch('/balito-leitor/api/library',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject(Error())),
        fetch('/balito-leitor/api/drama/jobs',{cache:'no-store'}).then(r=>r.ok?r.json():{items:[]}).catch(()=>({items:[]})),
        fetch('/balito-leitor/api/drama/config',{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}))]);
      const online5080=!!(cfg.placas||[]).find(p=>p.id==='5080'&&p.online);
      const producoes=(prod.items||[]).filter(job=>job.phase!=='published').map(job=>({tipo:'producao',id:job.id,titulo:job.title,retomar:['needs_review','failed','paused'].includes(job.phase),placa:job.trocandoPlaca==='5080'?'indo5080':job.remote5080?'5080':'3070',
        detalhe:'🎬 '+(job.standalone?'Produção individual':(job.series||'Audiolivro')+' · Livro '+job.volume)+' · '+(job.message||'em produção')}));
      const leituras=(lib.items||[]).filter(item=>!item.shared).map(item=>{
        const ready=item.status==='ready',umaFaixa=ready&&(item.parts?.length||1)===1&&(!item.parts||item.parts[0].status==='ready');
        return {tipo:'leitura',id:item.id,titulo:item.title,ocupado:item.status==='generating'||item.preparing,
          mp3:umaFaixa?'/balito-leitor/api/audio/'+encodeURIComponent(item.id)+(item.parts?'?part=0':''):'',
          detalhe:'📖 '+(item.status==='failed'?'Falhou':ready?(item.parts?.length>1?n(item.parts.length)+' partes':'Pronta para ouvir'):(item.message||'Preparando…'))};});
      const linhas=[...producoes,...leituras];
      leiturasBox.innerHTML=linhas.length?linhas.map(l=>'<div class="linha"><div class="linha-topo" style="align-items:center"><span class="nome">'+escape(l.titulo)+'</span><span class="linha-botoes">'+(l.mp3?botoesMp3(l.titulo,l.mp3):'')+(l.placa?'<button type="button" class="botao placa-botao" data-placa-job="'+attr(l.id)+'" data-para="'+(l.placa==='3070'?'5080':'3070')+'"'+(l.placa==='3070'&&!online5080?' disabled':'')+' title="'+(l.placa==='indo5080'?'Está passando para a RTX 5080. Clique para continuar na RTX 3070 (este PC).':l.placa==='5080'?'Este livro está sendo feito na RTX 5080 (PC do Alisson). Clique para passar para a RTX 3070 (este PC).':online5080?'Este livro está sendo feito na RTX 3070 (este PC). Clique para passar para a RTX 5080 (PC do Alisson), que é mais rápida e refaz o livro inteiro lá.':'A RTX 5080 (PC do Alisson) está desligada; a troca fica liberada quando ela ligar.')+'"><i class="bolinha-placa '+(l.placa==='3070'?'on':online5080?'on':'off')+'"></i>'+(l.placa==='indo5080'?'Indo para RTX 5080…':'Placa: RTX '+l.placa+' ⇄')+'</button>':'')+(l.retomar?'<button type="button" class="botao" data-retomar="'+attr(l.id)+'" title="Continua a produção e tenta de novo as falas que não ficaram boas">Retomar</button>':'')+(l.ocupado?'':'<button type="button" class="botao perigo" data-excluir-leitura="'+attr(l.id)+'" data-tipo="'+l.tipo+'" data-title="'+attr(l.titulo)+'">Excluir</button>')+'</span></div><div class="detalhe">'+escape(l.detalhe)+'</div></div>').join(''):empty('Nenhuma leitura ou produção sua no Reader.');
    }catch{leiturasBox.innerHTML=empty('Não foi possível carregar as leituras do Reader. Veja se o computador de casa está ligado.');}
  }
  leiturasBox.addEventListener('click',async event=>{
    const trocar=event.target.closest('[data-placa-job]');
    if(trocar){const para=trocar.dataset.para;
      if(!confirm(para==='5080'?'Passar este audiolivro para a RTX 5080 (PC do Alisson)? A fala que está sendo feita agora termina na 3070 e depois o livro segue na 5080.':'Passar este audiolivro para a RTX 3070 (este PC)?'))return;
      trocar.disabled=true;trocar.textContent='Trocando…';
      try{const response=await fetch('/balito-leitor/api/drama/jobs/'+encodeURIComponent(trocar.dataset.placaJob)+'/gpu',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({placa:para})}),data=await response.json().catch(()=>({}));
        if(!response.ok)throw Error(data.error||'Não foi possível trocar a placa.');await loadLeituras();}
      catch(error){alert(error.message||'Não foi possível trocar a placa.');await loadLeituras();}
      return;}
    const retomar=event.target.closest('[data-retomar]');
    if(retomar){retomar.disabled=true;retomar.textContent='Retomando…';
      try{const response=await fetch('/balito-leitor/api/drama/jobs/'+encodeURIComponent(retomar.dataset.retomar)+'/resume',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),data=await response.json().catch(()=>({}));
        if(!response.ok)throw Error(data.error||'Não foi possível retomar.');await loadLeituras();}
      catch(error){alert(error.message||'Não foi possível retomar.');retomar.disabled=false;retomar.textContent='Retomar';}
      return;}
    const button=event.target.closest('[data-excluir-leitura]');if(!button)return;const producao=button.dataset.tipo==='producao',titulo=button.dataset.title;
    if(!confirm(producao?'Excluir a produção “'+titulo+'”? Ela será interrompida e os arquivos ficarão guardados para recuperação.':'Excluir a leitura “'+titulo+'”? O áudio criado será apagado.'))return;
    button.disabled=true;
    try{const id=encodeURIComponent(button.dataset.excluirLeitura),response=await fetch(producao?'/balito-leitor/api/drama/jobs/'+id+'/delete':'/balito-leitor/api/delete/'+id,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),data=await response.json().catch(()=>({}));
      if(!response.ok)throw Error(data.error||'Não foi possível excluir.');await loadLeituras();}
    catch(error){alert(error.message||'Não foi possível excluir.');button.disabled=false;}
  });

  // ---------- Atividade ----------
  async function loadUsage() {
    const box = $('usage-items');
    try {
      const r = await fetch('/api/usage-log', { cache: 'no-store' }); if (!r.ok) throw Error();
      const d = await r.json(), keep = box.scrollTop;
      box.innerHTML = (d.items || []).map(x =>
        '<div class="registro"><span><span class="quem">' + escape(x.user) + '</span> ' + escape(x.action) + (x.status < 400 ? '' : '<span class="sub falha-texto">Falhou (código ' + escape(x.status) + ')</span>') + '</span>' +
        '<span class="quando">' + stamp(x.at) + '</span></div>').join('') || empty('Nenhum acesso registrado ainda.');
      box.scrollTop = keep;
    } catch { if (!box.querySelector('.registro')) box.innerHTML = empty('Não foi possível carregar o histórico. Nova tentativa em 15 segundos.'); }
  }

  // ---------- Placas de vídeo (bolinha verde = online, vermelha = offline) ----------
  function renderPlacas(placas) {
    const box = $('placas-lista'); if (!box) return;
    if (!Array.isArray(placas) || !placas.length) { box.innerHTML = '<span class="nota">Sem informação agora.</span>'; return; }
    box.innerHTML = placas.map(p => '<div class="placa-linha"><i class="bolinha ' + (p.online ? 'on' : 'off') + '" title="' + (p.online ? 'Online' : 'Offline') + '"></i><span><strong>' + escape(p.nome) + '</strong> · ' + escape(p.dono) + ' — ' + (p.online ? 'online' : 'offline') + '<span class="nota">' + escape(p.nota || '') + '</span></span></div>').join('');
  }

  // ---------- Atualização ----------
  async function load() {
    const started = performance.now();
    try {
      const response = await fetch('/api/status', { cache: 'no-store' });
      if (!response.ok) throw new Error('status ' + response.status);
      const data = await response.json();
      renderHealth(data, performance.now() - started);
      $('updated').textContent = 'Atualizado às ' + new Date(data.now).toLocaleTimeString('pt-BR');
      renderDisk(data);
      renderEspaco(espacoInfo = data.espaco);
      renderDrive(data.driveAccounts);
      renderUploadNuvem(data.uploadNuvem);
      renderPlacas(data.placas);
      renderPhones(data.progress, data.uploads);
      renderBackupLog(data.logs || []);
      renderQuarantine(data.markedDuplicates);
      void loadUsage();
    } catch (error) { renderHealth(null, performance.now() - started, error); }
  }
  // A barra do site fica presa no topo; a navegação das áreas gruda logo abaixo dela.
  function measureTop() {
    const bar = [...document.querySelectorAll('body > header, body > nav, body > div')].find(el => { const st = getComputedStyle(el); return (st.position === 'sticky' || st.position === 'fixed') && el.getBoundingClientRect().top <= 0 && el.offsetHeight > 0 && el.offsetHeight < 140 && st.bottom !== '0px'; });
    document.documentElement.style.setProperty('--topo', (bar ? bar.offsetHeight : 0) + 'px');
  }
  // ---------- Abas: uma área por vez (a escolhida fica guardada neste aparelho) ----------
  function abas() {
    const main = document.querySelector('main.status'), links = [...document.querySelectorAll('nav.areas a[href^="#"]')];
    if (!main || !links.length) return;
    main.classList.add('abas');
    const mostrar = id => {
      const alvo = links.some(a => a.hash === '#' + id) && document.getElementById(id) ? id : links[0].hash.slice(1);
      for (const a of links) { const on = a.hash === '#' + alvo; a.classList.toggle('ativa', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
      for (const s of main.querySelectorAll('section.area')) s.classList.toggle('ativa', s.id === alvo);
      try { localStorage.setItem('balitu-status-aba', alvo); } catch {}
      if (alvo === 'graficos' && window.balituGraficosRedesenhar) window.balituGraficosRedesenhar();   // o castelo mede a largura só quando aparece
    };
    for (const a of links) a.addEventListener('click', event => { event.preventDefault(); history.replaceState(null, '', a.hash); mostrar(a.hash.slice(1)); });
    addEventListener('hashchange', () => mostrar(location.hash.slice(1)));
    let inicial = location.hash.slice(1);
    if (!inicial) try { inicial = localStorage.getItem('balitu-status-aba') || ''; } catch {}
    mostrar(inicial);
  }
  // ---------- Explicações escondidas atrás de uma seta ao lado do título ----------
  function recolherExplicacoes() {
    for (const bloco of document.querySelectorAll('.bloco')) {
      const textos = [...bloco.children].filter(el => el.matches('p.explica, p.gf-dica')), cab = bloco.querySelector(':scope > header');
      if (!textos.length || !cab) continue;
      const seta = document.createElement('button'); seta.type = 'button'; seta.className = 'seta'; seta.textContent = '⌄';
      seta.title = 'O que é isto?'; seta.setAttribute('aria-label', 'Mostrar ou esconder a explicação'); seta.setAttribute('aria-expanded', 'false');
      for (const p of textos) p.hidden = true;
      seta.onclick = () => { const abrir = seta.getAttribute('aria-expanded') !== 'true'; seta.setAttribute('aria-expanded', String(abrir)); for (const p of textos) p.hidden = !abrir; };
      cab.append(seta);
    }
  }
  // ---------- Listas longas: 5 linhas, e um botão embaixo abre o resto ----------
  function recolherListas() {
    for (const box of document.querySelectorAll('.rolagem')) {
      const botao = document.createElement('button'); botao.type = 'button'; botao.className = 'ver-tudo'; botao.hidden = true; box.after(botao);
      box.classList.add('recolhido');
      const atualizar = () => {
        const total = box.querySelectorAll(':scope > .linha, :scope > .registro').length, aberto = !box.classList.contains('recolhido');
        botao.hidden = total <= 5; botao.textContent = aberto ? 'Mostrar menos ⌃' : 'Mostrar todos (' + n(total) + ') ⌄'; botao.setAttribute('aria-expanded', String(aberto));
      };
      botao.onclick = () => { box.classList.toggle('recolhido'); atualizar(); };
      new MutationObserver(atualizar).observe(box, { childList: true }); atualizar();
    }
  }
  abas(); recolherExplicacoes(); recolherListas();
  measureTop(); addEventListener('load', () => setTimeout(measureTop, 300)); addEventListener('resize', measureTop);
  load(); setInterval(load, 15000); loadTrash();
  loadAudiobooks();loadLeituras();
})();
