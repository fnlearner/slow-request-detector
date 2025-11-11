import React, { useState, useEffect } from 'react';
import { Settings } from '../types';

interface Props {
  settings: Settings;
  onChange(settings: Partial<Settings>): void;
  onClear(): void;
  onTestSlow?(): void;
  testLoading?: boolean;
}

export const Controls: React.FC<Props> = ({ settings, onChange, onClear, onTestSlow, testLoading }) => {
  const [threshold, setThreshold] = useState(settings.threshold);
  const [topN, setTopN] = useState(settings.topN);
  const [search, setSearch] = useState(settings.search || '');
  const [statusGroup, setStatusGroup] = useState(settings.statusGroup || 'all');
  // testing state now controlled by parent (App) to end when _srd_test requests arrive
  const [reloadStatus, setReloadStatus] = useState<any>(() => (window as any).__SRD_RELOAD_STATUS);

  useEffect(() => {
    function handler(e: any){ setReloadStatus(e.detail); }
    window.addEventListener('srdReloadStatus', handler as any);
    return () => window.removeEventListener('srdReloadStatus', handler as any);
  }, []);

  const statusLabel = reloadStatus?.state;
  const statusColor = ({
    connected:'#16a34a',
    connecting:'#f59e0b',
    disconnected:'#64748b',
    error:'#dc2626',
    reloading:'#0a1216ff'
  } as Record<string,string>)[statusLabel] || '#94a3b8';

  useEffect(()=>{ setThreshold(settings.threshold); }, [settings.threshold]);
  useEffect(()=>{ setTopN(settings.topN); }, [settings.topN]);
  useEffect(()=>{ setSearch(settings.search || ''); }, [settings.search]);
  useEffect(()=>{ setStatusGroup(settings.statusGroup || 'all'); }, [settings.statusGroup]);

  return (
    <div className="controls">
      <div style={{position:'absolute', top:4, right:8, display:'flex', alignItems:'center', gap:6, fontSize:11, fontFamily:'monospace'}}>
        <span title="Dev reload WebSocket status" style={{width:10,height:10,borderRadius:'50%',background:statusColor,display:'inline-block',boxShadow:'0 0 0 1px #fff,0 0 0 2px rgba(0,0,0,0.1)'}} />
        <span>{statusLabel}</span>
      </div>
      <div className="control-group">
        <label>阈值(ms)</label>
        <input type="number" value={threshold} min={0} step={50} onChange={e=>setThreshold(+e.target.value)} />
        <button onClick={()=>onChange({ threshold })}>保存阈值</button>
      </div>
      <div className="control-group">
        <label>TOP N</label>
        <input type="number" value={topN} min={1} step={1} onChange={e=>setTopN(+e.target.value)} />
        <button onClick={()=>onChange({ topN })}>应用TOP N</button>
      </div>
      <div className="control-group">
        <label>搜索URL</label>
        <input
          type="text"
          value={search}
          placeholder="包含关键词"
          onChange={e=>{ const v = e.target.value; setSearch(v); onChange({ search: v }); }}
        />
      </div>
      <div className="control-group" style={{display:'flex',gap:4,flexWrap:'wrap'}}>
        <label style={{minWidth:60}}>状态过滤</label>
        {(['all','2xx','3xx','4xx','5xx'] as const).map(g => (
          <button
            key={g}
            style={{background: statusGroup===g? '#2563eb':'#e2e8f0', color: statusGroup===g?'#fff':'#334155', padding:'4px 8px', borderRadius:4, border:'1px solid #cbd5e1'}}
            onClick={()=>{ setStatusGroup(g); onChange({ statusGroup: g }); }}
          >{g}</button>
        ))}
      </div>
      <div className="control-group">
        <button onClick={onClear}>清空列表</button>
        {onTestSlow && <button onClick={() => { onTestSlow(); }} disabled={!!testLoading}>{testLoading? '触发中...' : '测试慢请求'}</button>}
      </div>
    </div>
  );
};
