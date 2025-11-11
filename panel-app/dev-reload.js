// dev-reload.js - simple websocket based auto reload for DevTools panel
(function(){
  const WS_URL = 'ws://localhost:5174/__srd_reload';
  let socket;
  let attempts = 0;
  let lastReload = Date.now();
  function emit(){
    window.dispatchEvent(new CustomEvent('srdReloadStatus', { detail: window.__SRD_RELOAD_STATUS }));
  }
  function setStatus(part){
    window.__SRD_RELOAD_STATUS = Object.assign(window.__SRD_RELOAD_STATUS || { state:'init', attempts:0 }, part);
    emit();
  }
  function log(msg){ console.log('%c[SRD DevReload]%c ' + msg,'color:#0af;font-weight:bold','color:inherit'); }
  function connect(){
    attempts++;
    setStatus({ state:'connecting', attempts });
    try {
      socket = new WebSocket(WS_URL);
      socket.onopen = () => { log('Connected'); setStatus({ state:'connected' }); };
      socket.onmessage = ev => {
        if (ev.data === 'reload'){
          const now = Date.now();
          if (now - lastReload < 500){ return; } // debounce accidental rapid reloads
          lastReload = now;
          log('Reload signal received');
          setStatus({ state:'reloading' });
          // Try hot asset swap (CSS + main bundle) instead of full page reload
          const stamp = Date.now();
          try {
            // Bust CSS
            document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
              if (/panel\.css/.test(link.href)) {
                const base = link.href.split('?')[0];
                link.href = base + '?v=' + stamp;
                log('Stylesheet refreshed');
              }
            });
            // Replace main bundle script
            const mainScripts = Array.from(document.querySelectorAll('script')).filter(s=>/panel\.bundle\.js/.test(s.src));
            mainScripts.forEach(oldScript => {
              const base = oldScript.src.split('?')[0];
              const newScript = document.createElement('script');
              newScript.type = oldScript.type || 'module';
              newScript.src = base + '?v=' + stamp;
              oldScript.replaceWith(newScript);
            });
            log('Main bundle script tag swapped');
            // If React root not refreshed within a grace period, fallback to full reload for safety
            setTimeout(()=>{
              try {
                if (window.__SRD_LAST_BUILD_STAMP === stamp) return; // updated code set this global (optional)
              } catch(_){}
              log('Fallback to full reload');
              const url = new URL(location.href);
              url.searchParams.set('_rnd', String(stamp));
              location.replace(url.toString());
            }, 800);
          } catch(err){
            log('Asset swap error: '+ err);
            const url = new URL(location.href);
            url.searchParams.set('_rnd', String(stamp));
            location.replace(url.toString());
          }
        }
      };
      socket.onclose = () => { setStatus({ state:'disconnected' }); setTimeout(connect, 1500); };
      socket.onerror = (e) => { setStatus({ state:'error', lastError: String(e) }); /* silent, will retry */ };
    } catch(e){ setStatus({ state:'error', lastError: String(e) }); setTimeout(connect, 2000); }
  }
  // Expose initial status
  setStatus({ state:'idle', attempts:0 });
  log('Dev reload script initialized; attempting WebSocket connection to ' + WS_URL);
  connect();
})();
