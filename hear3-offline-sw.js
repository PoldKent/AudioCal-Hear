/**
 * Retired offline copy of AudioCal Hear.
 * Earlier versions let users opt in to an offline copy. That option was
 * removed: this worker only deletes the copy it created and unregisters
 * itself, so returning visitors always load the current site.
 * It never touches saved EQs or other browser data.
 */
'use strict';
const CACHE_PREFIX='audiocal-hear3-prototype-static-';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(CACHE_PREFIX))await caches.delete(key);
  await self.registration.unregister();
  for(const client of await self.clients.matchAll({type:'window'}))client.navigate(client.url).catch(()=>{});
 })());
});
