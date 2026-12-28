import { readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// เขียน service worker ที่เก็บไฟล์ทั้งเกมไว้ในเครื่อง ให้เล่นออฟไลน์ได้หลังเปิดครั้งแรก
const offline = () => ({
  name: 'offline-sw', apply: 'build',
  closeBundle() {
    const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js')
      .map((f) => './' + `${f.parentPath}/${f.name}`.replaceAll('\\', '/').replace(/^.*?dist\//, ''));
    const v = createHash('sha1').update(files.join() + Date.now()).digest('hex').slice(0, 10);
    writeFileSync('dist/sw.js', `const V='organica-${v}',F=${JSON.stringify(['./', ...files])};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('organica-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});`);
  },
});

export default { base: './', plugins: [offline()], build: { chunkSizeWarningLimit: 1200 }, server: { port: 5188, strictPort: true } };
