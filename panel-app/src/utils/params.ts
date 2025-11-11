import { SlowRequest } from '../types';

export function parseParams(r: SlowRequest){
  const urlObj = (()=>{ try { return new URL(r.url); } catch { return null; } })();
  const query: Record<string,string> = {};
  if (urlObj) { urlObj.searchParams.forEach((v,k)=>{ query[k]=v; }); }
  let body: any = null;
  if (r.postData && r.postData.text){
    const txt = r.postData.text.trim();
    try { body = JSON.parse(txt); }
    catch {
      if (/^[^=]+=.*/.test(txt)){
        const o: Record<string,string> = {};
  const safeDecode = (s: string)=>{ try { return decodeURIComponent(s.replace(/\+/g,' ')); } catch { return s; } };
  txt.split('&').forEach(p=>{ const [k,v='']=p.split('='); o[safeDecode(k)] = safeDecode(v); });
        body = o;
      } else body = txt;
    }
  }
  return { query, body };
}
