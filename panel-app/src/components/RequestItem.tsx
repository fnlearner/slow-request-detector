import React, { useState, memo } from 'react';
import { SlowRequest } from '../types';
import { buildCurl } from '../utils/curl';
import { parseParams } from '../utils/params';

interface Props { request: SlowRequest; }

const escapeHtml = (str: string) => str.replace(/[&<>]/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;' } as any)[c]);

export const RequestItem: React.FC<Props> = memo(({ request }) => {
  const [copied, setCopied] = useState(false);
  const params = parseParams(request);
  const curl = buildCurl(request);
  const [open, setOpen] = useState(false);
  return (
    <li className="request-item">
      <span className="url">URL: {request.url}</span>
      <span className="method">方法: {request.method}</span>
      <span className={String(request.status).startsWith('2') || String(request.status).startsWith('3') ? 'status':'status error'}>状态: {request.status}</span>
      <span className="duration">总耗时: {request.duration.toFixed(2)} ms</span>
      <span style={{color:'#6c757d', fontSize:'11px'}}>时间: {request.timestamp}</span>
      <div className="curl-copy" onClick={()=>{ navigator.clipboard.writeText(curl).then(()=>{ setCopied(true); setTimeout(()=>setCopied(false),1500); }); }}>{copied? '已复制':'复制 CURL'}</div>
      <details className="request-details" open={open} onToggle={e=>setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>参数详情</summary>
        <pre className="param-json" dangerouslySetInnerHTML={{__html: escapeHtml(JSON.stringify({ query: params.query, body: params.body }, null, 2))}} />
      </details>
    </li>
  );
});
