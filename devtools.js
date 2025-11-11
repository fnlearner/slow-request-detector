// devtools.js

// Localization-based simplified version with dynamic threshold + OPTIONS filtering
let SLOW_REQUEST_THRESHOLD_MS = 500; // will be loaded from storage
let panelWindow = null;
// preload stored threshold
chrome.storage?.local?.get?.({ srdThreshold: 500 }, res => {
  SLOW_REQUEST_THRESHOLD_MS = res.srdThreshold;
  log(`[SRD] 已加载阈值: ${SLOW_REQUEST_THRESHOLD_MS}ms`);
});
// listen for threshold changes
chrome.storage?.onChanged?.addListener(changes => {
  if (changes.srdThreshold) {
    SLOW_REQUEST_THRESHOLD_MS = changes.srdThreshold.newValue;
    log(`[SRD] 阈值更新为: ${SLOW_REQUEST_THRESHOLD_MS}ms`);
  }
});

function log(msg){ try { console.log(msg); } catch(e){} }

// Use a stable English title in DevTools; localized text rendered inside panel.html
chrome.devtools.panels.create(
  "Slow-Request-Detector",
  "",
  "panel.html",
  panel => {
    if (chrome.runtime.lastError){
      console.error("[SRD] 面板创建失败", chrome.runtime.lastError);
      return;
    }
    log("[SRD] 主面板已创建 (固定英文标题，内部将显示本地化文案)");
    panel.onShown.addListener(win => {
      panelWindow = win;
      log("[SRD] 主面板显示 (React)");
    });
    panel.onHidden.addListener(() => { panelWindow = null; });
  }
);

// 监听所有网络请求的完成事件
chrome.devtools.network.onRequestFinished.addListener(function(request){
  const method = request.request.method;
  if (method === 'OPTIONS') return; // 过滤掉 OPTIONS 预检
  const totalDuration = request.time;
  if (totalDuration <= SLOW_REQUEST_THRESHOLD_MS) return; // 未达到阈值

  // 构造可用的头与body等信息
  const headers = request.request.headers || [];
  const postData = request.request.postData || null;
  const queryString = request.request.queryString || [];

  const now = new Date();
  const timestamp = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}:${now.getSeconds().toString().padStart(2,'0')}.${now.getMilliseconds().toString().padStart(3,'0')}`;
  // Attempt to fetch response body (textual only, size limit)
  const contentTypeHeader = (request.response.headers || []).find(h=>/content-type/i.test(h.name));
  const contentType = contentTypeHeader ? contentTypeHeader.value : '';
  const isTextLike = /json|text|javascript|xml|csv|html/i.test(contentType);
  const SIZE_LIMIT = 60 * 1024; // 60KB limit

  function emit(data){
    log(`[SRD] 慢请求捕获: ${data.method} ${data.url} - ${data.duration.toFixed(1)}ms`);
    if (panelWindow) {
      try { panelWindow.postMessage({ type: 'SLOW_REQUEST_DETECTED', payload: data }, '*'); }
      catch (e) { log('[SRD] postMessage 失败: ' + (e && e.message)); }
    }
  }

  if (isTextLike) {
    try {
      request.getContent(function(content, encoding){
        let bodyText = content || '';
        let truncated = false;
        if (bodyText && bodyText.length > SIZE_LIMIT){
          bodyText = bodyText.slice(0, SIZE_LIMIT) + '\n/* ...(truncated) */';
          truncated = true;
        }
        const data = {
          url: request.request.url,
          status: request.response.status,
          duration: totalDuration,
          method,
          timestamp,
          headers,
          postData,
          queryString,
          responseContentType: contentType,
          responseBodyText: bodyText,
          responseBodyTruncated: truncated,
          responseSize: (content ? content.length : 0)
        };
        emit(data);
      });
    } catch(err){
      const data = {
        url: request.request.url,
        status: request.response.status,
        duration: totalDuration,
        method,
        timestamp,
        headers,
        postData,
        queryString,
        responseContentType: contentType,
        responseBodyText: '/* 获取响应体失败: '+ (err && err.message) +' */',
        responseBodyTruncated: false,
        responseSize: 0
      };
      emit(data);
    }
  } else {
    const data = {
      url: request.request.url,
      status: request.response.status,
      duration: totalDuration,
      method,
      timestamp,
      headers,
      postData,
      queryString,
      responseContentType: contentType || 'binary/unknown',
      responseBodyText: '/* 非文本响应，未获取 body (content-type: '+ (contentType || 'unknown') +') */',
      responseBodyTruncated: false,
      responseSize: 0
    };
    emit(data);
  }
});
log("[SRD] DevTools 初始化完成，等待慢请求...");


