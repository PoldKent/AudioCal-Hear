import test from 'node:test';
import assert from 'node:assert/strict';
import {createHear3MyEqStore,HEAR3_MY_EQ_KEY,HEAR3_MY_EQ_MAX} from '../src/hear3/my-eq-store.mjs';
import {clearHear3BrowserData,isHear3StorageKey,removeHear3OfflineCopy} from '../src/hear3/clear-hear-data.mjs';
import {planHear3EqGuide} from '../src/hear3/eq-apply-guide.mjs';

function memoryStorage(initial={}){
 const map=new Map(Object.entries(initial));
 return {
  get length(){return map.size;},
  key:i=>[...map.keys()][i]??null,
  getItem:k=>map.has(k)?map.get(k):null,
  setItem:(k,v)=>{map.set(k,String(v));},
  removeItem:k=>{map.delete(k);},
  dump:()=>Object.fromEntries(map),
 };
}
const rows=[{channel:'joint',frequencyHz:60,gainDb:2},{channel:'joint',frequencyHz:230,gainDb:-1.5},
 {channel:'joint',frequencyHz:910,gainDb:0}];

test('Mis EQ saves, renames, lists newest first and deletes',()=>{
 let t=1000,n=0;
 const storage=memoryStorage();
 const store=createHear3MyEqStore({storage,now:()=>t++,newId:()=>'eq-test-'+(++n)});
 assert.deepEqual(store.list(),[]);
 const a=store.save({name:'  Auriculares  ',category:'headphones',limits:{boostDb:12,cutDb:8},rows});
 assert.equal(a.name,'Auriculares');
 assert.equal(a.mode,'joint');
 const b=store.save({name:'Auto',category:'car',limits:{boostDb:8,cutDb:6},rows});
 assert.deepEqual(store.list().map(e=>e.name),['Auto','Auriculares']);
 const renamed=store.save({id:a.id,name:'Mis audífonos',category:'headphones',limits:a.limits,rows});
 assert.equal(renamed.id,a.id);
 assert.equal(renamed.createdAt,a.createdAt);
 assert.equal(store.list().length,2);
 assert.equal(store.list()[0].name,'Mis audífonos');
 assert.equal(store.remove(b.id),true);
 assert.equal(store.remove(b.id),false);
 assert.deepEqual(store.list().map(e=>e.id),[a.id]);
 assert.throws(()=>store.save({name:'   ',rows}),/nombre/);
 assert.throws(()=>store.save({name:'x',rows:[{frequencyHz:60,gainDb:0.3},{frequencyHz:90,gainDb:0}]}),/inválidos/);
 // Only gains and frequencies are stored.
 assert.doesNotMatch(storage.getItem(HEAR3_MY_EQ_KEY),/response|heard|dbfs/i);
});

test('Mis EQ refuses more than the limit and keeps per-ear curves',()=>{
 let n=0;
 const store=createHear3MyEqStore({storage:memoryStorage(),newId:()=>'eq-limit-'+(++n)});
 for(let i=0;i<HEAR3_MY_EQ_MAX;i++)store.save({name:'EQ '+i,rows});
 assert.throws(()=>store.save({name:'otro',rows}),/50/);
 const store2=createHear3MyEqStore({storage:memoryStorage(),newId:()=>'eq-ears-1'});
 const ears=store2.save({name:'Oídos',rows:[{channel:'left',frequencyHz:60,gainDb:1},
  {channel:'left',frequencyHz:230,gainDb:0},{channel:'right',frequencyHz:60,gainDb:3},{channel:'right',frequencyHz:230,gainDb:-1}]});
 assert.equal(ears.mode,'binaural');
});

test('results saved by the old library move to Mis EQ once, without deleting the original',()=>{
 const catalog={catalogVersion:1,devices:[{id:'d1',name:'Sony WH',category:'headphones'}],
  profiles:[{id:'p1',deviceId:'d1',name:'Perfil',graphicEq:{bands:[{id:'b1',frequencyHz:125},{id:'b2',frequencyHz:1000}]}}],
  results:[{id:'r1',profileId:'p1',capturedAt:'2026-05-01T10:00:00Z',currentEq:[{bandId:'b1',gainDb:2.5},{bandId:'b2',gainDb:-1}]}]};
 const storage=memoryStorage({
  'hear3:catalog:v1:0':JSON.stringify({revision:1,catalog:{...catalog,results:[]}}),
  'hear3:catalog:v1:1':JSON.stringify({revision:2,catalog}),
 });
 const store=createHear3MyEqStore({storage});
 const list=store.list();
 assert.equal(list.length,1);
 assert.match(list[0].name,/^Sony WH · /);
 assert.deepEqual(list[0].rows.map(r=>r.gainDb),[2.5,-1]);
 assert.ok(storage.getItem('hear3:catalog:v1:1'),'the old copy is left untouched');
 store.remove(list[0].id);
 assert.equal(createHear3MyEqStore({storage}).list().length,0,'migration does not run again');
});

test('the guide keeps per-ear steps or averages both ears for a single equalizer',()=>{
 const binaural=[{channel:'left',frequencyHz:60,gainDb:2,source:'x'},{channel:'left',frequencyHz:230,gainDb:-1,source:'x'},
  {channel:'right',frequencyHz:60,gainDb:5,source:'x'},{channel:'right',frequencyHz:230,gainDb:1,source:'x'}];
 const single=planHear3EqGuide({rows:binaural});
 assert.deepEqual(single.map(s=>[s.channel,s.frequencyHz,s.gainDb]),[['joint',60,3.5],['joint',230,0]]);
 assert.ok(single.every(s=>s.source==='average-of-both-ears'));
 const perEar=planHear3EqGuide({rows:binaural,perEar:true});
 assert.deepEqual(perEar.map(s=>s.channel),['left','left','right','right']);
 assert.deepEqual(planHear3EqGuide({rows}).map(s=>s.gainDb),[2,-1.5,0]);
});

test('"Borrar mis datos" removes only AudioCal Hear keys from a shared origin',async()=>{
 const local=memoryStorage({'hear3:my-eqs:v1':'[]','hear3:ui-language:v1':'en','audiocal-hear-v2':'x',
  'audiocal-language-v1':'es','other-project:settings':'keep','audiocal-other-app':'keep'});
 const session=memoryStorage({'hear3:temp':'1','something':'keep'});
 const result=await clearHear3BrowserData({localStorage:local,sessionStorage:session});
 assert.equal(result.removed,5);
 assert.deepEqual(Object.keys(local.dump()).sort(),['audiocal-other-app','other-project:settings']);
 assert.deepEqual(Object.keys(session.dump()),['something']);
 assert.equal(isHear3StorageKey('hear3:anything'),true);
 assert.equal(isHear3StorageKey('my-hear3:x'),false);
});

test('the retired offline copy is unregistered and its caches deleted, leaving others alone',async()=>{
 const unregistered=[],deleted=[];
 const reg=url=>({active:{scriptURL:url},unregister:async()=>{unregistered.push(url);return true;}});
 const env={navigator:{serviceWorker:{getRegistrations:async()=>[reg('https://x/AudioCal-Hear/hear3-offline-sw.js'),reg('https://x/other/sw.js')]}},
  caches:{keys:async()=>['audiocal-hear3-prototype-static-v22','other-cache'],delete:async k=>{deleted.push(k);return true;}}};
 assert.equal(await removeHear3OfflineCopy(env),2);
 assert.deepEqual(unregistered,['https://x/AudioCal-Hear/hear3-offline-sw.js']);
 assert.deepEqual(deleted,['audiocal-hear3-prototype-static-v22']);
 assert.equal(await removeHear3OfflineCopy({}),0,'browsers without support are fine');
});
