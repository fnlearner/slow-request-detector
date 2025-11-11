import { SlowRequest } from '../types';

export function buildCurl(r: SlowRequest): string {
  try {
    const parts: string[] = ["curl -X", r.method || 'GET', `'${r.url}'`];
    (r.headers||[]).forEach(h=>{ if (h && h.name && h.value && h.name.toLowerCase() !== 'cookie') parts.push(`-H '${h.name}: ${h.value.replace(/'/g,"'\\''")}'`); });
    if (r.postData && r.postData.text){
      const body = r.postData.text.replace(/'/g,"'\\''");
      parts.push(`--data '${body}'`);
    }
    return parts.join(' ');
  } catch(e){ return 'curl (构造失败)'; }
}
