import React, { useEffect, useState, useCallback } from 'react';
import { SlowRequest, Settings, PageScope } from './types';
import { Controls } from './components/Controls';
import { RequestList } from './components/RequestList';

const defaultSettings: Settings = { threshold: 500, topN: 50 };

export const App: React.FC = () => {
  const [requests, setRequests] = useState<SlowRequest[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [scope, setScope] = useState<PageScope | null>(null);
  const [testLoading, setTestLoading] = useState(false);

  // load settings from storage
  useEffect(()=>{
    chrome.storage?.local?.get?.({ srdThreshold: 500, srdTopN: 50, srdSearch: '', srdStatusGroup: 'all' }, res => {
      setSettings({ threshold: res.srdThreshold, topN: res.srdTopN, search: res.srdSearch, statusGroup: res.srdStatusGroup });
    });
  }, []);

  // listen to storage changes (threshold/topN)
  useEffect(()=>{
    function onChanged(changes: {[key:string]: chrome.storage.StorageChange}){
      const next: Partial<Settings> = {};
      if (changes.srdThreshold) next.threshold = changes.srdThreshold.newValue;
      if (changes.srdTopN) next.topN = changes.srdTopN.newValue;
      if (changes.srdSearch) next.search = changes.srdSearch.newValue;
      if (changes.srdStatusGroup) next.statusGroup = changes.srdStatusGroup.newValue;
      if (Object.keys(next).length) setSettings(prev => ({ ...prev, ...next }));
    }
    chrome.storage?.onChanged.addListener(onChanged);
    return ()=> chrome.storage?.onChanged.removeListener(onChanged);
  }, []);

  // message listener from devtools.js
  useEffect(()=>{
    function handler(ev: MessageEvent){
      if (ev.data && ev.data.type === 'SLOW_REQUEST_DETECTED'){
        const r: SlowRequest = ev.data.payload;
        setRequests(prev => [...prev, r]);
        // End test loading if this is one of the synthetic test requests
        if (testLoading && /[_&]?_srd_test=/.test(r.url)) {
          setTestLoading(false);
        }
      }
    }
    window.addEventListener('message', handler);
    return ()=> window.removeEventListener('message', handler);
  }, [testLoading]);

  // Track navigation using devtools network event
  useEffect(()=>{
    function onNav(url?: string){
      const current = url || '';
      try {
        const u = new URL(current);
        setScope({ origin: u.origin, path: u.pathname, createdAt: Date.now() });
        setRequests([]);
      } catch(_){ /* ignore */ }
    }
    chrome.devtools?.network?.onNavigated.addListener(onNav);
    // Initialize once
    try { chrome.devtools?.inspectedWindow?.eval('location.href', (loc, err)=>{ if(!err && typeof loc==='string') onNav(loc); }); } catch(_){ }
    return ()=> chrome.devtools?.network?.onNavigated.removeListener(onNav);
  }, []);

  const handleSettingsChange = useCallback((partial: Partial<Settings>) => {
    setSettings(prev => ({ ...prev, ...partial }));
    const toStore: Record<string, any> = {};
    if (partial.threshold !== undefined) toStore.srdThreshold = partial.threshold;
    if (partial.topN !== undefined) toStore.srdTopN = partial.topN;
    if (partial.search !== undefined) toStore.srdSearch = partial.search;
    if (partial.statusGroup !== undefined) toStore.srdStatusGroup = partial.statusGroup;
    if (Object.keys(toStore).length) chrome.storage.local.set(toStore);
  }, []);

  const handleClear = useCallback(()=>{ setRequests([]); }, []);

  // Trigger synthetic slow requests inside inspected window for rapid testing
  const handleTestSlow = useCallback(()=>{
    const code = `(() => {
      const urls = [
        'https://httpbin.org/delay/2',
        'https://httpbin.org/delay/3',
        'https://httpbin.org/delay/1'
      ];
      urls.forEach(u => fetch(u + '?_srd_test=' + Date.now()).catch(()=>{}));
      return 'SRD test requests dispatched';
    })();`;
    try { chrome.devtools?.inspectedWindow?.eval(code, (res, err)=>{ if(err) console.warn('[SRD] Test injection error', err); }); } catch(e){ console.warn('[SRD] Test eval failed', e); }
    setTestLoading(true);
  }, []);

  return (
    <div style={{display:'flex', flexDirection:'column', gap:12}}>
  <Controls settings={settings} onChange={handleSettingsChange} onClear={handleClear} onTestSlow={handleTestSlow} testLoading={testLoading} />
      <RequestList
        requests={requests.filter(r=>r.duration >= settings.threshold)}
        topN={settings.topN}
        search={settings.search}
        statusGroup={settings.statusGroup}
      />
    </div>
  );
};
