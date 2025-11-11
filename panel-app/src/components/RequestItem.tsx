import React, { useState, memo, useCallback } from 'react';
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
  const copyCurl = useCallback(()=>{
    const text = curl;
    const done = (ok:boolean, failMsg?:string)=>{
      if (!ok && failMsg){
        console.warn('[SRD] 复制失败: ' + failMsg);
      }
      setCopied(ok ? true : false);
      setTimeout(()=>setCopied(false), ok?1500:2500);
    };

    const inDevtools = location.protocol.startsWith('devtools');
    const tryAsync = !inDevtools && !!navigator.clipboard && !!navigator.clipboard.writeText;

    if (tryAsync){
      navigator.clipboard.writeText(text).then(()=>done(true)).catch(err=>{
        if (String(err).includes('Permissions policy')){
          // Policy blocked: go straight to fallback
          fallbackCopy('permissions-policy block');
        } else {
          fallbackCopy('async clipboard error: '+ err);
        }
      });
    } else {
      fallbackCopy(tryAsync? 'unknown async prevention':'async not available / devtools protocol');
    }

    function fallbackCopy(reason:string){
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position='fixed';
        ta.style.left='-9999px';
        ta.style.top='0';
        ta.setAttribute('readonly','');
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok){
          console.warn('[SRD] execCommand copy 失败, 尝试 inspectedWindow eval');
          try {
            chrome.devtools?.inspectedWindow?.eval?.(`(function(){try{navigator.clipboard&&navigator.clipboard.writeText(${JSON.stringify(text)});}catch(e){}})()`);
            done(true);
          } catch(e){
            done(false, reason + ' + execCommand fail: ' + e);
          }
        } else done(true);
      } catch(e){
        done(false, reason + ' fallback exception: ' + e);
      }
    }
  }, [curl]);

  return (
    <li className="request-item">
      <span className="url">URL: {request.url}</span>
      <span className="method">方法: {request.method}</span>
      <span className={String(request.status).startsWith('2') || String(request.status).startsWith('3') ? 'status':'status error'}>状态: {request.status}</span>
      <span className="duration">总耗时: {request.duration.toFixed(2)} ms</span>
      <span style={{color:'#6c757d', fontSize:'11px'}}>时间: {request.timestamp}</span>
      <div className="curl-copy" onClick={copyCurl}>{copied? '已复制':'复制 CURL'}</div>
      <details className="request-details" open={open} onToggle={e=>setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>参数 / 响应详情</summary>
        <pre className="param-json" dangerouslySetInnerHTML={{__html: escapeHtml(JSON.stringify({
          query: params.query,
          body: params.body,
          response: {
            contentType: request.responseContentType,
            size: request.responseSize,
            truncated: request.responseBodyTruncated,
            text: request.responseBodyText
          }
        }, null, 2))}} />
      </details>
    </li>
  );
});
