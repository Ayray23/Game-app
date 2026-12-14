import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: 'xo-offline',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const paths = Object.keys(bundle)
          .filter((k) => /\.(js|css)$/.test(k))
          .map((k) => '/' + k);
        const version = createHash('sha256')
          .update(paths.join('|'))
          .digest('hex')
          .slice(0, 16);
        this.emitFile({
          type: 'asset',
          fileName: 'xo-worker.js',
          source: `
const cacheName='xo-shell-${version}'
const files=${JSON.stringify(paths)}
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['/index.html',...files]))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('xo-shell-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin)return
 if(e.request.mode==='navigate'&&['/tictactoe','/tictactoelocal'].includes(u.pathname)){
  e.respondWith(fetch(e.request).catch(()=>caches.match('/index.html')))
 }else if(files.includes(u.pathname)){
  e.respondWith(caches.match(u.pathname).then(r=>r||fetch(e.request)))
 }
})
`,
        });
      },
    },
  ],
});
