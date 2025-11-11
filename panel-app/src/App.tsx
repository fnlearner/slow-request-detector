import React, { useEffect, useState, useCallback } from 'react';
import { SlowRequest, Settings } from './types';
import { Controls } from './components/Controls';
import { RequestList } from './components/RequestList';

const defaultSettings: Settings = { threshold: 500, topN: 50 };

export const App: React.FC = () => {
  const [requests, setRequests] = useState<SlowRequest[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);

  // load settings from storage
  useEffect(()=>{
    chrome.storage?.local?.get?.({ srdThreshold: 500, srdTopN: 50 }, res => {
      setSettings({ threshold: res.srdThreshold, topN: res.srdTopN });
    });
  }, []);

  // listen to storage changes (threshold/topN)
  useEffect(()=>{
    function onChanged(changes: {[key:string]: chrome.storage.StorageChange}){
      const next: Partial<Settings> = {};
      if (changes.srdThreshold) next.threshold = changes.srdThreshold.newValue;
      if (changes.srdTopN) next.topN = changes.srdTopN.newValue;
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
      }
    }
    window.addEventListener('message', handler);
    return ()=> window.removeEventListener('message', handler);
  }, []);

  const handleSettingsChange = useCallback((partial: Partial<Settings>) => {
    setSettings(prev => ({ ...prev, ...partial }));
    if (partial.threshold !== undefined) chrome.storage.local.set({ srdThreshold: partial.threshold });
    if (partial.topN !== undefined) chrome.storage.local.set({ srdTopN: partial.topN });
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
  }, []);

  return (
    <div style={{display:'flex', flexDirection:'column', gap:12}}>
  <Controls settings={settings} onChange={handleSettingsChange} onClear={handleClear} onTestSlow={handleTestSlow} />
      <RequestList requests={requests.filter(r=>r.duration >= settings.threshold)} topN={settings.topN} />
    </div>
  );
};
