import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
// Only the six Firebase web SDK fields are public. Never expose Admin credentials.
const webFields = {
  API_KEY: 'apiKey',
  AUTH_DOMAIN: 'authDomain',
  PROJECT_ID: 'projectId',
  STORAGE_BUCKET: 'storageBucket',
  MESSAGING_SENDER_ID: 'messagingSenderId',
  APP_ID: 'appId',
};
const define = {};
if (process.env.VERCEL_ENV === 'production') {
  const modern = Object.keys(webFields).some(k => process.env['VITE_FIREBASE_' + k]);
  for (const [key, legacy] of Object.entries(webFields)) {
    const name = 'VITE_FIREBASE_' + key;
    // Older production values were pasted as quoted JS object entries.
    const value = process.env[modern ? name : legacy]?.trim()
      .replace(/,$/, '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
    if (!value || /PRIVATE KEY|service_account/.test(value))
      throw new Error('Missing or invalid Firebase web setting ' + name);
    define['import.meta.env.' + name] = JSON.stringify(value);
  }
  const socketUrl = (process.env.VITE_SOCKET_URL || 'https://game-server-1-sxiw.onrender.com').trim();
  if (new URL(socketUrl).protocol !== 'https:' || socketUrl.includes('foundation-staging'))
    throw new Error('Production requires an HTTPS multiplayer server outside staging.');
  define['import.meta.env.VITE_SOCKET_URL'] = JSON.stringify(socketUrl);
}

export default defineConfig({
  define,
  plugins: [
    tailwindcss(),
    {
      name: 'xo-offline',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const core = new Set();
        const visit = (file) => {
          const item = bundle[file];
          if (!item || core.has(file)) return;
          core.add(file);
          if (item.type === 'chunk') {
            (item.imports || []).forEach(visit);
            item.viteMetadata?.importedCss?.forEach((css) => core.add(css));
          }
        };
        for (const [file, item] of Object.entries(bundle)) {
          if (item.type === 'chunk' && item.isEntry) visit(file);
        }
        const paths = [...core]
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
const routes=['/','/tictactoe','/tictactoeonline','/tictactoelocal','/connect-four','/pool','/hexa-fall','/wordquiz']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['/index.html',...files]))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('xo-shell-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 const local=u.origin===location.origin
 const pokemonSprite=u.origin==='https://raw.githubusercontent.com'&&u.pathname.startsWith('/PokeAPI/sprites/master/sprites/pokemon/')
 if(e.request.method!=='GET'||(!local&&!pokemonSprite))return
 if(e.request.mode==='navigate'&&routes.includes(u.pathname)){
  e.respondWith(fetch(e.request).catch(()=>caches.match('/index.html')))
 }else if(e.request.destination==='image'){
  e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request).then(response=>{
   if(response.ok||response.type==='opaque')caches.open(cacheName).then(cache=>cache.put(e.request,response.clone()))
   return response
  })))
 }else if(['script','style','font'].includes(e.request.destination)||files.includes(u.pathname)){
  e.respondWith(caches.match(e.request).then(cached=>{
   const update=fetch(e.request).then(response=>{
    if(response.ok)caches.open(cacheName).then(cache=>cache.put(e.request,response.clone()))
    return response
   }).catch(()=>cached)
   return cached||update
  }))
 }
})
`,
        });
      },
    },
  ],
});
