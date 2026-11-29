/**
 * AudioCal Hear — delete everything this app stored in THIS browser.
 * The site shares its origin with other GitHub Pages projects, so only keys
 * that clearly belong to AudioCal Hear are removed (never a blanket clear).
 */
const HEAR_KEY=/^(hear3:|audiocal-hear|audiocal-language-v1$)/;
const OLD_CACHE_PREFIX='audiocal-hear3-prototype-static-';
export function isHear3StorageKey(key){return typeof key==='string'&&HEAR_KEY.test(key);}
function clearStorage(storage){
 if(!storage)return 0;
 const keys=[];
 for(let i=0;i<storage.length;i++){const k=storage.key(i);if(isHear3StorageKey(k))keys.push(k);}
 for(const k of keys)storage.removeItem(k);
 return keys.length;
}
/** Removes the retired offline copy (service worker and its caches). */
export async function removeHear3OfflineCopy(env=globalThis){
 let removed=0;
 try{
  const regs=await env.navigator?.serviceWorker?.getRegistrations?.()??[];
  for(const reg of regs){
   const url=reg.active?.scriptURL||reg.installing?.scriptURL||reg.waiting?.scriptURL||'';
   if(/hear3-offline-sw\.js/.test(url)&&await reg.unregister())removed++;
  }
 }catch{/* not supported */}
 try{
  for(const key of await env.caches?.keys?.()??[])
   if(key.startsWith(OLD_CACHE_PREFIX)&&await env.caches.delete(key))removed++;
 }catch{/* not supported */}
 return removed;
}
export async function clearHear3BrowserData(env=globalThis){
 let local=0,session=0;
 try{local=clearStorage(env.localStorage);}catch{}
 try{session=clearStorage(env.sessionStorage);}catch{}
 const offline=await removeHear3OfflineCopy(env);
 return {removed:local+session,offline};
}
