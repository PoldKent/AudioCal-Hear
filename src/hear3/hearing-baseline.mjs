/**
 * AudioCal Hear — "audición base": the shape of the listener's own hearing,
 * measured once through headphones whose factory sound is known (a model in
 * the OPRA list). Later, with headphones that are NOT in any list, the
 * difference between a new test and this baseline estimates what those
 * headphones add or remove at each frequency.
 *
 * Only relative shapes are stored (dB per test frequency and ear, centred);
 * no answers, audio or device identifiers. The estimate is applied only in
 * part (it is the difference of two tests, so its error is about √2 times
 * the error of one test).
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export const HEAR3_BASELINE_KEY='hear3:hearing-baseline:v1';
/** Share of the estimated device difference that is corrected. */
export const HEAR3_BASELINE_DEVICE_SHARE=0.7;
const USABLE=new Set(['reference-deviation','within-measurement-margin']);

const median=values=>{const s=[...values].sort((a,b)=>a-b);const m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
/** Log-frequency interpolation, held flat beyond the ends. */
function interpolate(points,f){
 const p=[...points].sort((a,b)=>a.frequencyHz-b.frequencyHz);
 if(f<=p[0].frequencyHz)return p[0].db;
 if(f>=p.at(-1).frequencyHz)return p.at(-1).db;
 const i=p.findIndex(x=>x.frequencyHz>=f);
 if(p[i].frequencyHz===f)return p[i].db;
 const a=p[i-1],b=p[i],w=Math.log(f/a.frequencyHz)/Math.log(b.frequencyHz/a.frequencyHz);
 return a.db*(1-w)+b.db*w;
}
/** Usable hearing deviations per ear from a reference-EQ draft (measured frequencies). */
function deviationsByEar(draft){
 check(draft&&Array.isArray(draft.rows),'Resultado inválido.');
 const ears={};
 for(const r of draft.rows){
  if(!USABLE.has(r.source)||!finite(r.deviationDb))continue;
  (ears[r.channel??'joint']??=[]).push({frequencyHz:r.frequencyHz,db:r.deviationDb});
 }
 for(const [ear,points] of Object.entries(ears)){
  const m=median(points.map(p=>p.db));
  ears[ear]=points.map(p=>({frequencyHz:p.frequencyHz,db:Number((p.db-m).toFixed(2))}));
 }
 return ears;
}

/**
 * draft: calculateHear3ReferenceEq result computed WITH a known model's
 * correction removed (so deviations are hearing only).
 */
export function createHear3HearingBaseline({draft,mode,modelName,now=Date.now()}={}){
 check(['quick','precise'].includes(mode),'Modo inválido.');
 check(typeof modelName==='string'&&modelName.trim().length>0&&modelName.length<=120,'Falta el modelo de referencia.');
 const ears=deviationsByEar(draft);
 check(Object.values(ears).some(points=>points.length>=3),'La prueba no tiene suficientes frecuencias fiables.');
 return Object.freeze({format:'hear3-hearing-baseline-v1',createdAt:now,mode,modelName:modelName.trim(),ears});
}
export function validateHear3HearingBaseline(raw){
 check(raw?.format==='hear3-hearing-baseline-v1'&&finite(raw.createdAt)&&['quick','precise'].includes(raw.mode)&&
  typeof raw.modelName==='string'&&raw.modelName.length<=120&&raw.ears&&typeof raw.ears==='object','Audición base inválida.');
 const ears={};
 for(const [ear,points] of Object.entries(raw.ears)){
  check(['left','right','joint'].includes(ear)&&Array.isArray(points)&&points.length>=1&&points.length<=31,'Audición base inválida.');
  ears[ear]=points.map(p=>{
   check(finite(p?.frequencyHz)&&p.frequencyHz>=20&&p.frequencyHz<=20000&&finite(p.db)&&Math.abs(p.db)<=80,'Audición base inválida.');
   return {frequencyHz:p.frequencyHz,db:p.db};
  });
 }
 check(Object.values(ears).some(p=>p.length>=3),'Audición base inválida.');
 return Object.freeze({format:raw.format,createdAt:raw.createdAt,mode:raw.mode,modelName:raw.modelName,ears});
}
export function loadHear3HearingBaseline(storage=globalThis.localStorage){
 try{const raw=storage?.getItem(HEAR3_BASELINE_KEY);return raw?validateHear3HearingBaseline(JSON.parse(raw)):null;}
 catch{return null;}
}
export function saveHear3HearingBaseline(baseline,storage=globalThis.localStorage){
 const valid=validateHear3HearingBaseline(baseline);
 try{storage.setItem(HEAR3_BASELINE_KEY,JSON.stringify(valid));}
 catch{throw Error('No se pudo guardar en este navegador.');}
 return valid;
}
export function removeHear3HearingBaseline(storage=globalThis.localStorage){
 try{storage?.removeItem(HEAR3_BASELINE_KEY);}catch{}
}
const baselineFor=(baseline,ear)=>baseline.ears[ear]??
 (ear==='joint'||!baseline.ears.joint
  ?(()=>{ // joint test with a per-ear baseline: average both ears
   const sides=['left','right'].map(e=>baseline.ears[e]).filter(Boolean);
   const freqs=[...new Set(sides.flat().map(p=>p.frequencyHz))].sort((a,b)=>a-b);
   return freqs.map(f=>({frequencyHz:f,db:sides.reduce((s,pts)=>s+interpolate(pts,f),0)/sides.length}));
  })()
  :baseline.ears.joint);

/**
 * draft: reference-EQ result of the NEW test computed WITHOUT any device
 * correction. Returns a correction object (same shape as a model
 * correction) or null when there is not enough overlap.
 * atDb: the full estimated difference (to remove it from the thresholds);
 * bandDb: the applied share, averaged over the band's width.
 */
export function estimateHear3DeviceCorrection({draft,baseline}={}){
 const valid=validateHear3HearingBaseline(baseline);
 const measured=deviationsByEar(draft);
 const perFrequency=new Map();
 for(const [ear,points] of Object.entries(measured)){
  const base=baselineFor(valid,ear);
  if(!base?.length)continue;
  for(const p of points){
   // measured deviation = hearing − device sound (+ constant)
   const device=interpolate(base,p.frequencyHz)-p.db;
   (perFrequency.get(p.frequencyHz)??perFrequency.set(p.frequencyHz,[]).get(p.frequencyHz)).push(device);
  }
 }
 if(perFrequency.size<3)return null;
 // Both earpieces of one headphone are assumed alike: average the ears.
 let points=[...perFrequency].map(([f,v])=>({frequencyHz:f,device:v.reduce((a,b)=>a+b,0)/v.length}));
 const centre=median(points.map(p=>p.device));
 // Correction = the opposite of the estimated device sound (centred).
 points=points.map(p=>({frequencyHz:p.frequencyHz,db:-(p.device-centre)}));
 const atDb=f=>interpolate(points,f);
 return Object.freeze({
  estimated:true,
  model:Object.freeze({fullName:valid.modelName,creator:'baseline',createdAt:valid.createdAt,mode:valid.mode}),
  atDb,
  bandDb(f,widthOctaves=1){
   const w=Math.max(0.1,Math.min(2,widthOctaves));let sum=0;const n=9;
   for(let i=0;i<n;i++)sum+=atDb(f*2**((i/(n-1)-0.5)*w));
   return HEAR3_BASELINE_DEVICE_SHARE*sum/n;
  },
  points:Object.freeze(points.map(p=>Object.freeze({frequencyHz:p.frequencyHz,db:Number(p.db.toFixed(1))}))),
 });
}
