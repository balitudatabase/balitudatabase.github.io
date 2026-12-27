(() => {
  const $ = selector => document.querySelector(selector);
  const periodButtons = [...document.querySelectorAll('[data-period]')];
  const refresh = $('#atualizar-status');
  const categories = ['jogos', 'leituras', 'atividades'];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const secondsOf = group => Object.values(group || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const emptyGroups = () => ({jogos:{}, leituras:{}, atividades:{}});
  const fmt = seconds => {
    const total = Math.floor(Number(seconds || 0)), minutes = Math.floor(total / 60), hours = Math.floor(minutes / 60);
    if (hours >= 24) return Math.floor(hours / 24) + ' d ' + (hours % 24) + ' h';
    if (hours) return hours + ' h ' + (minutes % 60) + ' min';
    if (minutes) return minutes + ' min';
    return total + ' s';
  };
  let period = 'hoje', data = null, requestId = 0;

  function somarDays(rows) {
    const out = emptyGroups();
    for (const row of rows) for (const category of categories) for (const [item, seconds] of Object.entries(row[category] || {}))
      out[category][item] = (out[category][item] || 0) + (Number(seconds) || 0);
    return out;
  }
  function dadosDoPeriodo() {
    if (data?.groups) return data.groups;
    if (period === 'total') return data?.total || emptyGroups();
    const rows = data?.days || [];
    if (period === 'hoje') return somarDays(rows.filter(row => row.date === data.today));
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - Number(period) + 1);
    const lower = cutoff.toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'});
    return somarDays(rows.filter(row => row.date >= lower));
  }
  function render() {
    if (!data) return;
    const group = dadosDoPeriodo(), games = secondsOf(group.jogos), reading = secondsOf(group.leituras), activities = secondsOf(group.atividades);
    $('#total').textContent = fmt(games + reading + activities);
    $('#total-jogos').textContent = fmt(games);
    $('#total-leituras').textContent = fmt(reading);
    $('#total-atividades').textContent = fmt(activities);
    for (const category of categories) {
      const entries = Object.entries(group[category] || {}).filter(([, seconds]) => Number(seconds) > 0).sort((a, b) => b[1] - a[1]);
      const box = $('#lista-' + category);
      box.innerHTML = entries.length
        ? entries.slice(0, 40).map(([item, seconds]) => '<li class="linha"><span>' + esc(item) + '</span><b>' + fmt(seconds) + '</b></li>').join('')
        : '<li class="vazio">Ainda não há tempo registrado neste período.</li>';
    }
    $('#atualizado').textContent = data.updatedAt
      ? 'Atualizado às ' + new Date(data.updatedAt).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'})
      : 'A contagem começa a partir do seu próximo uso do Balitu.';
  }
  function failed(error) {
    $('#atualizado').textContent = 'Não foi possível atualizar os tempos.';
    $('#erro').textContent = error.message || 'Não foi possível carregar seu status agora.';
    $('#erro').hidden = false;
    for (const category of categories) $('#lista-' + category).innerHTML = '<li class="vazio">Detalhes indisponíveis. Toque em Atualizar para tentar novamente.</li>';
  }
  async function load() {
    const id = ++requestId, controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    if (refresh) refresh.disabled = true;
    $('#erro').hidden = true;
    $('#atualizado').textContent = 'Carregando seus tempos…';
    for (const category of categories) $('#lista-' + category).innerHTML = '<li class="vazio">Carregando…</li>';
    try {
      const response = await fetch('/api/meu-status?period=' + encodeURIComponent(period), {
        cache:'no-store', credentials:'same-origin', signal:controller.signal
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(result.error || 'Não foi possível carregar seu status agora.');
      if (!result || typeof result !== 'object') throw Error('A resposta do status veio incompleta. Tente atualizar.');
      if (id !== requestId) return;
      data = result;
      render();
    } catch (error) {
      if (id === requestId) failed(error.name === 'AbortError' ? Error('A consulta demorou demais. Toque em Atualizar para tentar novamente.') : error);
    } finally {
      clearTimeout(timer);
      if (id === requestId && refresh) refresh.disabled = false;
    }
  }
  periodButtons.forEach(button => button.addEventListener('click', () => {
    period = button.dataset.period;
    periodButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    void load();
  }));
  refresh?.addEventListener('click', () => void load());
  void load();
})();
