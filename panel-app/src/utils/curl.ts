import { SlowRequest } from '../types';

function hasHeader(r: SlowRequest, name: string) {
  const parts: string[] = ["curl -X", r.method || 'GET', `'${r.url}'`];
  const skipPrefixes = [":"]; // HTTP/2 pseudo headers
  const skipExact = new Set<string>(['cookie','content-length','priority']); // filtered or auto-generated
  const seen = new Set<string>();
  (r.headers||[]).forEach(h=>{
    if (!h || !h.name) return;
    const nameLower = h.name.toLowerCase();
    if (skipPrefixes.some(p=>h.name.startsWith(p))) return; // skip :authority, :method, etc
    if (skipExact.has(nameLower)) return; // skip cookie (privacy), content-length (auto), priority (http2 internal)
    if (!h.value) return;
    if (seen.has(nameLower)) return; // avoid duplicates
    seen.add(nameLower);
    // minimal sanitization: escape single quotes; also collapse newlines
    const sanitizedVal = h.value.replace(/\n+/g,' ').replace(/'/g,"'\\''");
    parts.push(`-H '${h.name}: ${sanitizedVal}'`);
  });
  }

  function getHeaderValue(r: SlowRequest, name: string): string | undefined {
    const found = (r.headers||[]).find(h => h && h.name && h.name.toLowerCase() === name.toLowerCase());
    return found?.value;
  }

function isLikelyBinary(str: string): boolean {
  // Consider string binary if >20% of chars are outside printable ASCII range
  let nonPrintable = 0;
  const len = str.length;
  for (let i=0;i<len;i++){
    const c = str.charCodeAt(i);
    if (c === 9 || c === 10 || c === 13) continue; // whitespace ok
    if (c < 32 || c > 126) nonPrintable++;
  }
  return (nonPrintable / Math.max(1,len)) > 0.2;
}

function toBase64(str: string): string {
  // Treat each code unit as a byte (0-255)
  let binary = '';
  for (let i=0;i<str.length;i++) binary += String.fromCharCode(str.charCodeAt(i) & 0xFF);
  // btoa expects binary Latin1 string
  try { return btoa(binary); } catch { return ''; }
}

export function buildCurl(r: SlowRequest): string {
  try {
      const parts: string[] = ["curl -X", r.method || 'GET', `'${r.url}'`];
      const skipPrefixes = [":"]; // HTTP/2 pseudo headers
      const skipExact = new Set<string>(['cookie','content-length','priority']); // filtered or auto-generated
      const seen = new Set<string>();
      (r.headers||[]).forEach(h=>{
        if (!h || !h.name) return;
        const nameLower = h.name.toLowerCase();
        if (skipPrefixes.some(p=>h.name.startsWith(p))) return; // skip :authority, :method, etc
        if (skipExact.has(nameLower)) return; // skip cookie (privacy), content-length (auto), priority (http2 internal)
        if (!h.value) return;
        if (seen.has(nameLower)) return; // avoid duplicates
        seen.add(nameLower);
        // minimal sanitization: escape single quotes; also collapse newlines
        const sanitizedVal = h.value.replace(/\n+/g,' ').replace(/'/g,"'\\''");
        parts.push(`-H '${h.name}: ${sanitizedVal}'`);
      });
    // If Accept-Encoding present, ask curl to decompress automatically
    const acceptEnc = getHeaderValue(r,'accept-encoding');
    const hasCompression = !!(acceptEnc && /gzip|br|deflate/i.test(acceptEnc));
    if (hasCompression) {
      parts.push('--compressed');
    }

    if (r.postData && r.postData.text){
      const raw = r.postData.text;
        const enc = getHeaderValue(r,'content-encoding');
        const gzip = !!(enc && /gzip|br|deflate/i.test(enc));
      const binary = gzip || isLikelyBinary(raw);
      if (!binary) {
        const body = raw.replace(/'/g,"'\\''");
        parts.push(`--data '${body}'`);
      } else {
        const b64 = toBase64(raw);
        if (b64) {
          // Use base64 pipeline to restore original bytes; keep headers (including content-encoding)
          return `echo '${b64}' | base64 -d | curl -X ${r.method || 'GET'} '${r.url}' ${parts.slice(2).join(' ')} --data-binary @-`;
        } else {
          parts.push(`--data-binary '(binary body omitted)'`);
        }
      }
    }
    return parts.join(' ');
  } catch(e){ return 'curl (构造失败)'; }
}
