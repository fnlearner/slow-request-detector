
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import chokidar from 'chokidar';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

const PORT = 5174;
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const RELOAD_PATH = '/__srd_reload';

const server = createServer();
const wss = new WebSocketServer({ server, path: RELOAD_PATH });

console.log('[SRD ReloadServer] Starting...');

wss.on('connection', ws => {
  ws.send('hello');
});

function broadcastReload(changedFiles){
  if (!changedFiles.length) return;
  console.log('[SRD ReloadServer] Broadcasting reload due to', changedFiles.map(f=>path.basename(f)).join(', '));
  wss.clients.forEach(client => { if (client.readyState === 1) client.send('reload'); });
}

// Aggregate rapid changes within a short window
let pending = new Set();
let flushTimer = null;
function queueChange(file){
  pending.add(file);
  if (flushTimer) return;
  flushTimer = setTimeout(()=>{
    const files = Array.from(pending);
    pending.clear();
    flushTimer = null;
    broadcastReload(files);
  }, 120);
}

// Hash-based polling fallback (in case FS events are missed)
function fileHash(p){
  try { return crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex'); } catch { return ''; }
}
const trackedFiles = [
  path.join(DIST_DIR,'panel.bundle.js'),
  path.join(DIST_DIR,'panel.css')
];
let lastHashes = {};
function pollHashes(){
  const changed = [];
  for (const f of trackedFiles){
    const h = fileHash(f);
    if (h && lastHashes[f] && lastHashes[f] !== h){
      changed.push(f);
    }
    if (h) lastHashes[f] = h;
  }
  if (changed.length){
    console.log('[SRD ReloadServer] hash change detected:', changed.map(c=>path.basename(c)).join(', '));
    broadcastReload(changed);
  }
}
setInterval(pollHashes, 1000);

// Initialize hashes at startup
pollHashes();

// Verbose watcher over entire dist tree
const watcher = chokidar.watch(path.join(DIST_DIR,'**/*'), { ignoreInitial: true, depth: 5 });
watcher.on('all', (event, filePath) => {
  if (!filePath) return;
  if (/panel\.bundle\.js$|panel\.css$/.test(filePath) && (event === 'change' || event === 'add')){
    console.log(`[SRD ReloadServer] ${event} event: ${path.basename(filePath)}`);
    queueChange(filePath);
  }
});
watcher.on('ready', () => console.log('[SRD ReloadServer] chokidar ready, watching dist/**'));

server.on('request', (req, res) => {
  if (req.url === '/__srd_ping'){
    res.writeHead(200, {'content-type':'application/json'});
    res.end(JSON.stringify({ ok:true, clients: wss.clients.size }));
  } else if (req.url === '/__srd_force_reload'){
    broadcastReload(['manual']);
    res.writeHead(200); res.end('reload');
  } else {
    res.writeHead(404); res.end();
  }
});

server.listen(PORT, ()=>{
  console.log(`[SRD ReloadServer] WebSocket server listening on ws://localhost:${PORT}${RELOAD_PATH}`);
  console.log(`[SRD ReloadServer] HTTP endpoints: /__srd_ping  /__srd_force_reload`);
});
