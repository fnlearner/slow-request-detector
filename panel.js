// panel.js

// Legacy DOM references (may be absent after React migration)
const slowRequestsList = document.getElementById('slowRequestsList');
const thresholdDisplay = document.getElementById('thresholdDisplay');
const noSlowItem = document.getElementById('noSlowItem');
const panelTitleSpan = document.getElementById('i18n_panelTitle');
const thresholdLabelSpan = document.getElementById('i18n_thresholdLabel');

let currentThreshold = 500; // dynamic
let topN = 50; // default top N
let allSlowRequests = []; // store all, render topN sorted
const thresholdInput = document.getElementById('thresholdInput');
const topNInput = document.getElementById('topNInput');
const saveThresholdBtn = document.getElementById('saveThresholdBtn');
const applyTopNBtn = document.getElementById('applyTopNBtn');
const clearListBtn = document.getElementById('clearListBtn');

// load persisted settings
chrome.storage?.local?.get?.({ srdThreshold: 500, srdTopN: 50 }, res => {
  currentThreshold = res.srdThreshold;
  topN = res.srdTopN;
  thresholdDisplay.textContent = currentThreshold;
  if (thresholdInput) thresholdInput.value = currentThreshold;
  if (topNInput) topNInput.value = topN;
});

function persistThreshold(val){ chrome.storage.local.set({ srdThreshold: val }); }
function persistTopN(val){ chrome.storage.local.set({ srdTopN: val }); }

function msg(key, fallback){
  try { return chrome.i18n.getMessage(key) || fallback; } catch(e){ return fallback; }
}

const labels = {
  url: msg('urlLabel','URL'),
  method: msg('methodLabel','Method'),
  status: msg('statusLabel','Status'),
  duration: msg('durationLabel','Duration'),
  time: msg('timeLabel','Time'),
  panelTitle: msg('panelTitle','Slow Request Analysis'),
  threshold: msg('thresholdLabel','Threshold'),
  noSlow: msg('noSlowRequests','No slow requests yet...')
};

// initialize static i18n text
if (panelTitleSpan) panelTitleSpan.textContent = labels.panelTitle;
if (thresholdLabelSpan) thresholdLabelSpan.textContent = labels.threshold;
if (noSlowItem) noSlowItem.textContent = labels.noSlow;

// 将函数暴露到 window 对象，以便 devtools.js 可以调用
// Build curl command from request data
function buildCurl(r){
  try {
    const parts = ["curl -X", r.method || 'GET', `'${r.url}'`];
    (r.headers||[]).forEach(h=>{ if (h && h.name && h.value && h.name.toLowerCase() !== 'cookie') parts.push(`-H '${h.name}: ${h.value.replace(/'/g,"'\\''")}'`); });
    if (r.postData && r.postData.text){
      const body = r.postData.text.replace(/'/g,"'\\''");
      parts.push(`--data '${body}'`);
    }
    return parts.join(' ');
  } catch(e){ return 'curl (构造失败)'; }
}

function parseParams(r){
  const urlObj = (()=>{ try { return new URL(r.url); } catch(e){ return null; } })();
  const query = {};
  if (urlObj){ urlObj.searchParams.forEach((v,k)=>{ query[k]=v; }); }
  let body = null;
  if (r.postData && r.postData.text){
    const txt = r.postData.text.trim();
    // try JSON parse; fallback raw
    try { body = JSON.parse(txt); } catch(e){
      // try form encoded
      if (/^[^=]+=.*/.test(txt)){ const o={}; txt.split('&').forEach(p=>{ const [k,v='']=p.split('='); o[decodeURIComponent(k)] = decodeURIComponent(v); }); body=o; } else body = txt;
    }
  }
  return { query, body };
}

function renderList(){
  // clear existing items
  if (!slowRequestsList) return; // panel migrated to React; ignore legacy rendering
  [...slowRequestsList.querySelectorAll('.request-item')].forEach(n=>n.remove());
  if (allSlowRequests.length === 0){
    if (!slowRequestsList.querySelector('.no-slow-requests')){
      const li=document.createElement('li'); li.className='no-slow-requests'; li.textContent=labels.noSlow; slowRequestsList.appendChild(li);
    }
    return;
  } else {
    const existingNo = slowRequestsList.querySelector('.no-slow-requests');
    if (existingNo) existingNo.remove();
  }
  const sorted = allSlowRequests.slice().sort((a,b)=>b.duration - a.duration).slice(0, topN);
  sorted.forEach(r=>{
    const li=document.createElement('li');
    li.className='request-item';
    const statusClass = (String(r.status).startsWith('2') || String(r.status).startsWith('3')) ? 'status' : 'status error';
    const curl = buildCurl(r);
    const params = parseParams(r);
    li.innerHTML = `
      <span class="url">${labels.url}: ${r.url}</span>
      <span class="method">${labels.method}: ${r.method}</span>
      <span class="${statusClass}">${labels.status}: ${r.status}</span>
      <span class="duration">${labels.duration}: ${r.duration.toFixed(2)} ms</span>
      <span style="color:#6c757d;font-size:11px;">${labels.time}: ${r.timestamp}</span>
      <div class="curl-copy" data-curl="${curl.replace(/"/g,'&quot;')}">复制 CURL</div>
      <details class="request-details"><summary>参数详情</summary>
        <pre class="param-json">${escapeHtml(JSON.stringify({ query: params.query, body: params.body }, null, 2))}</pre>
      </details>
    `;
    slowRequestsList.appendChild(li);
  });
}

function escapeHtml(str){ return str.replace(/[&<>]/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;' }[c])); }

window.addSlowRequestToPanel = function(request){
  allSlowRequests.push(request);
  renderList();
};

// events
if (saveThresholdBtn && thresholdInput && thresholdDisplay){
  saveThresholdBtn.addEventListener('click',()=>{
    const val = parseInt(thresholdInput.value,10);
    if (!isNaN(val) && val>=0){
      currentThreshold = val;
      if (thresholdDisplay) thresholdDisplay.textContent = currentThreshold;
      persistThreshold(val);
    }
  });
}
if (applyTopNBtn && topNInput){
  applyTopNBtn.addEventListener('click',()=>{
    const val = parseInt(topNInput.value,10);
    if (!isNaN(val) && val>0){ topN = val; persistTopN(val); renderList(); }
  });
}
if (clearListBtn){
  clearListBtn.addEventListener('click',()=>{ allSlowRequests = []; renderList(); });
}

// delegate curl copy
if (slowRequestsList){
  slowRequestsList.addEventListener('click', e => {
    const target = e.target;
    if (target && target.classList && target.classList.contains('curl-copy')){
      const curl = target.getAttribute('data-curl');
      if (!curl) return;
      navigator.clipboard.writeText(curl).then(()=>{
        target.textContent = '已复制';
        setTimeout(()=>{ target.textContent='复制 CURL'; },1500);
      }).catch(()=>{ target.textContent='复制失败'; setTimeout(()=>{ target.textContent='复制 CURL'; },2000); });
    }
  });
}

console.log('[SRD] Panel 初始化完毕');

console.log("[Slow Request Detector] Panel 脚本已加载。");
