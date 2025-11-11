import { SlowRequest } from '../types';

function hasHeader(r: SlowRequest, name: string) {
  return (r.headers||[]).some(h => h && h.name && h.name.toLowerCase() === name.toLowerCase());
}

function isLikelyBinary(str: string): boolean {
  let nonPrintable = 0;
  const len = str.length;
  for (let i=0;i<len;i++){
    const c = str.charCodeAt(i);
    if (c === 9 || c === 10 || c === 13) continue;
    if (c < 32 || c > 126) nonPrintable++;
  }
  return (nonPrintable / Math.max(1,len)) > 0.2;
}

export function parseParams(r: SlowRequest){
  const urlObj = (()=>{ try { return new URL(r.url); } catch { return null; } })();
  const query: Record<string,string> = {};
  if (urlObj) { urlObj.searchParams.forEach((v,k)=>{ query[k]=v; }); }
  let body: any = null;
  if (r.postData && r.postData.text){
    const txt = r.postData.text.trim();
    const gzip = hasHeader(r,'content-encoding');
    const binary = gzip || isLikelyBinary(txt);
    if (binary){
      body = `[binary${gzip? ' gzip':''} payload length=${txt.length} bytes]`;
    } else {
      try { body = JSON.parse(txt); }
      catch {
        if (/^[^=]+=.*/.test(txt)){
          const safeDecode = (s: string)=>{ try { return decodeURIComponent(s.replace(/\+/g,' ')); } catch { return s; } };
          const o: Record<string,string> = {};
          txt.split('&').forEach(p=>{ const [k,v='']=p.split('='); o[safeDecode(k)] = safeDecode(v); });
          body = o;
        } else body = txt;
      }
    }
  }
  return { query, body };
}
