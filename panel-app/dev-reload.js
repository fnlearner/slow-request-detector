// dev-reload.js - simple websocket based auto reload for DevTools panel
(function () {
  const WS_URL = 'ws://localhost:5174/__srd_reload';
  let socket;
  let attempts = 0;
  let lastReload = Date.now();

  function emit() {
    window.dispatchEvent(new CustomEvent('srdReloadStatus', {
      detail: window.__SRD_RELOAD_STATUS
    }));
  }

  function setStatus(part) {
    window.__SRD_RELOAD_STATUS = Object.assign(window.__SRD_RELOAD_STATUS || {
      state: 'init',
      attempts: 0
    }, part);
    emit();
  }

  function log(msg) {
    console.log('%c[SRD DevReload]%c ' + msg, 'color:#0af;font-weight:bold', 'color:inherit');
  }

  function connect() {
    attempts++;
    setStatus({
      state: 'connecting',
      attempts
    });
    try {
      socket = new WebSocket(WS_URL);
      socket.onopen = () => {
        log('Connected');
        setStatus({
          state: 'connected'
        });
      };
      socket.onmessage = ev => {
        if (ev.data === 'reload') {
          const now = Date.now();
          if (now - lastReload < 500) {
            return;
          }
          lastReload = now;
          log('Custom reload triggered');

          // 简化：直接刷新，不做复杂的 DOM 替换
          const url = new URL(location.href);
          url.searchParams.set('_rnd', String(Date.now()));
          location.replace(url.toString());
        }
      };
      socket.onclose = () => {
        setStatus({
          state: 'disconnected'
        });
        setTimeout(connect, 1500);
      };
      socket.onerror = (e) => {
        setStatus({
          state: 'error',
          lastError: String(e)
        }); /* silent, will retry */
      };
    } catch (e) {
      setStatus({
        state: 'error',
        lastError: String(e)
      });
      setTimeout(connect, 2000);
    }
  }
  // Expose initial status
  setStatus({
    state: 'idle',
    attempts: 0
  });
  log('Dev reload script initialized; attempting WebSocket connection to ' + WS_URL);
  connect();

  // 1. 查看所有 script
  console.log('=== All Scripts ===');
  document.querySelectorAll('script').forEach((s, i) => {
    console.log(i, s.src, s.type);
  });

  // 2. 测试正则匹配
  console.log('=== Regex Test ===');
  document.querySelectorAll('script').forEach(s => {
    if (s.src) {
      console.log(s.src, /panel\.bundle\.js/.test(s.src));
    }
  });

  // 3. 查看 CSS
  console.log('=== Stylesheets ===');
  document.querySelectorAll('link[rel="stylesheet"]').forEach(l => {
    console.log(l.href, /panel\.css/.test(l.href));
  });

  // 4. 查看当前位置
  console.log('=== Location ===');
  console.log(location.href);
})();