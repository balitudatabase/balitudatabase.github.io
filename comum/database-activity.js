(() => {
  let lastSent = 0;

  function report() {
    if (document.visibilityState !== 'visible') return;

    const now = Date.now();
    if (now - lastSent < 30000) return;

    lastSent = now;

    fetch('/api/database-activity', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json'
      },
      body: '{}'
    }).catch(() => {});
  }

  for (const eventName of [
    'pointerdown',
    'keydown',
    'scroll',
    'touchstart'
  ]) {
    document.addEventListener(
      eventName,
      report,
      { passive: true }
    );
  }

  document.addEventListener(
    'visibilitychange',
    report
  );

  setInterval(report, 30000);

  report();
})();