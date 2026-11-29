/**
 * AudioCal Hear — "Mis EQ": a short list of named EQ curves kept in this
 * browser so they can be reopened and applied by hand later.
 * Only gains and frequencies are stored; no test answers or audio.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export const HEAR3_MY_EQ_KEY='hear3:my-eqs:v1';
export const HEAR3_MY_EQ_MAX=50;
const LEGACY_CATALOG_KEY='hear3:catalog:v1';
const CATEGORIES=new Set(['headphones','speaker','car','application','interface']);
const CHANNELS=new Set(['left','right','joint']);

function cleanRows(rows){
 check(Array.isArray(rows)&&rows.length>=2&&rows.length<=62,'La curva debe tener de 2 a 31 bandas por oído.');
 return rows.map(r=>{
  check(r&&CHANNELS.has(r.channel??'joint')&&finite(r.frequencyHz)&&r.frequencyHz>=20&&r.frequencyHz<=20000&&
   finite(r.gainDb)&&Math.abs(r.gainDb)<=12&&Number.isInteger(r.gainDb*2),'Valores de EQ inválidos.');
  return {channel:r.channel??'joint',frequencyHz:r.frequencyHz,gainDb:r.gainDb};
 });
}
function cleanEntry(e){
 check(e&&typeof e.id==='string'&&/^[a-z0-9-]{4,64}$/i.test(e.id),'Identificador inválido.');
 const name=String(e.name??'').trim().slice(0,60);
 check(name.length>0,'Escribe un nombre.');
 const limits=e.limits&&finite(e.limits.boostDb)&&finite(e.limits.cutDb)?
  {boostDb:Math.min(12,Math.max(1,e.limits.boostDb)),cutDb:Math.min(12,Math.max(1,e.limits.cutDb))}:{boostDb:12,cutDb:8};
 const rows=cleanRows(e.rows);
 return {id:e.id,name,category:CATEGORIES.has(e.category)?e.category:'headphones',
  mode:rows.some(r=>r.channel!=='joint')?'binaural':'joint',limits,rows,
  createdAt:finite(e.createdAt)?e.createdAt:Date.now(),updatedAt:finite(e.updatedAt)?e.updatedAt:Date.now()};
}
/** Reads results saved by the previous library (two rotating slots). */
export function readLegacyCatalogEqs(storage){
 let best=null;
 for(const slot of [0,1]){
  try{
   const value=JSON.parse(storage.getItem(LEGACY_CATALOG_KEY+':'+slot)||'null');
   if(value&&Number.isSafeInteger(value.revision)&&value.catalog&&(!best||value.revision>best.revision))best=value;
  }catch{/* damaged slot: ignore */}
 }
 const catalog=best?.catalog;
 if(!catalog||!Array.isArray(catalog.results))return [];
 const out=[];
 for(const result of catalog.results){
  try{
   const profile=(catalog.profiles??[]).find(p=>p.id===result.profileId);
   const device=(catalog.devices??[]).find(d=>d.id===profile?.deviceId);
   const bands=profile?.graphicEq?.bands??[];
   const gains=new Map((result.currentEq??[]).map(b=>[b.bandId,b.gainDb]));
   if(!bands.length||!gains.size)continue;
   const when=Date.parse(result.capturedAt);
   out.push(cleanEntry({id:'legacy-'+String(result.id).replace(/[^a-z0-9-]/gi,'').slice(0,40),
    name:(device?.name||profile?.name||'EQ')+(Number.isFinite(when)?' · '+new Date(when).toLocaleDateString():''),
    category:device?.category,rows:bands.map(b=>({channel:'joint',frequencyHz:b.frequencyHz,gainDb:gains.get(b.id)??0})),
    limits:{boostDb:3,cutDb:3},createdAt:when,updatedAt:when}));
  }catch{/* skip results that cannot be read */}
 }
 return out;
}
export function createHear3MyEqStore({storage=globalThis.localStorage,now=()=>Date.now(),
 newId=()=>globalThis.crypto?.randomUUID?.()??('eq-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8))}={}){
 function read(){
  let raw=null;
  try{raw=storage?.getItem(HEAR3_MY_EQ_KEY)??null;}catch{return {initialized:false,items:[]};}
  if(raw===null)return {initialized:false,items:[]};
  try{
   const list=JSON.parse(raw);
   return {initialized:true,items:Array.isArray(list)?list.flatMap(e=>{try{return [cleanEntry(e)];}catch{return [];}}):[]};
  }catch{return {initialized:true,items:[]};}
 }
 function write(items){
  try{storage.setItem(HEAR3_MY_EQ_KEY,JSON.stringify(items));}
  catch{throw Error('No se pudo guardar en este navegador.');}
 }
 /** First use: bring results saved by the old library into this list. */
 function ensureMigrated(){
  const state=read();
  if(state.initialized||!storage)return state.items;
  const migrated=readLegacyCatalogEqs(storage).slice(-HEAR3_MY_EQ_MAX);
  // Opening the app never writes anything unless there is something to keep.
  if(!migrated.length)return [];
  try{write(migrated);}catch{/* private mode: keep working without saving */}
  return migrated;
 }
 function list(){return ensureMigrated().sort((a,b)=>b.updatedAt-a.updatedAt);}
 function get(id){return list().find(e=>e.id===id)??null;}
 function save({id=null,name,category,limits,rows}){
  const items=ensureMigrated();
  const existing=id?items.find(e=>e.id===id):null;
  check(existing||items.length<HEAR3_MY_EQ_MAX,'Ya tienes '+HEAR3_MY_EQ_MAX+' EQ guardados. Borra alguno para guardar otro.');
  const entry=cleanEntry({id:existing?.id??newId(),name,category,limits,rows,
   createdAt:existing?.createdAt??now(),updatedAt:now()});
  write(existing?items.map(e=>e.id===entry.id?entry:e):[...items,entry]);
  return entry;
 }
 function remove(id){
  const items=ensureMigrated();
  const next=items.filter(e=>e.id!==id);
  if(next.length!==items.length)write(next);
  return next.length!==items.length;
 }
 return Object.freeze({list,get,save,remove});
}
