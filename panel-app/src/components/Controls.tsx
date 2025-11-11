import React, { useState, useEffect } from 'react';
import { Settings } from '../types';

interface Props {
  settings: Settings;
  onChange(settings: Partial<Settings>): void;
  onClear(): void;
}

export const Controls: React.FC<Props> = ({ settings, onChange, onClear }) => {
  const [threshold, setThreshold] = useState(settings.threshold);
  const [topN, setTopN] = useState(settings.topN);

  useEffect(()=>{ setThreshold(settings.threshold); }, [settings.threshold]);
  useEffect(()=>{ setTopN(settings.topN); }, [settings.topN]);

  return (
    <div className="controls">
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
        <button onClick={onClear}>清空列表</button>
      </div>
    </div>
  );
};
