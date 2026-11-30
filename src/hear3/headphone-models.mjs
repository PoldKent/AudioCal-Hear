/**
 * AudioCal Hear — optional headphone model database (factory correction).
 *
 * Data: OPRA (https://github.com/opra-project/OPRA), CC BY-SA 4.0, which
 * includes AutoEQ (MIT) and presets by oratory1990 and other measurement
 * authors. Each model carries one parametric "factory correction" preset
 * that brings the headphone toward a neutral target curve. The file is only
 * downloaded when the user searches for a model.
 *
 * A second, small list (data/licensed-headphones-v1.json) adds models that
 * OPRA lacks, from measurements their authors allowed us to use (see
 * data/LICENSE-MEASUREMENTS.md). Those carry a correction CURVE (Hz, dB)
 * instead of parametric filters.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export const HEAR3_HEADPHONE_DB_URL='./data/opra-headphones-v1.json';
export const HEAR3_LICENSED_DB_URL='./data/licensed-headphones-v1.json';
export const HEAR3_OPRA_URL='https://github.com/opra-project/OPRA';
const SAMPLE_RATE=48000;

let cache=null;
export async function loadHear3HeadphoneModels({fetchImpl=globalThis.fetch,url=HEAR3_HEADPHONE_DB_URL,
 licensedUrl=HEAR3_LICENSED_DB_URL}={}){
 if(cache)return cache;
 check(typeof fetchImpl==='function','No se puede descargar la lista de modelos.');
 const [response,licensed]=await Promise.all([fetchImpl(url),
  licensedUrl?Promise.resolve(fetchImpl(licensedUrl)).then(r=>r?.ok?r.json():null).catch(()=>null):null]);
 check(response?.ok,'No se pudo descargar la lista de modelos.');
 cache=parseHear3HeadphoneModels(await response.json(),licensed);
 return cache;
}
const validCurve=c=>Array.isArray(c)&&c.length>=3&&c.length<=64&&c.every((p,i)=>Array.isArray(p)&&p.length===2&&
 finite(p[0])&&finite(p[1])&&p[0]>10&&p[0]<24000&&Math.abs(p[1])<=30&&(i===0||p[0]>c[i-1][0]));
export const isHear3ModelCurve=validCurve;
/** Extra models (licensed measurements). Invalid entries are skipped. */
export function parseHear3LicensedModels(raw,firstId=0){
 if(raw?.format!=='hear3-licensed-headphones-v1'||!Array.isArray(raw.models))return [];
 return raw.models.filter(m=>typeof m?.brand==='string'&&typeof m.name==='string'&&typeof m.creator==='string'&&validCurve(m.curve))
  .map((m,i)=>{
   const fullName=(m.brand+' '+m.name).trim();
   const aliases=Array.isArray(m.aliases)?m.aliases.filter(a=>typeof a==='string'):[];
   return Object.freeze({id:firstId+i,brand:m.brand,name:m.name,fullName,
    subtype:['in_ear','over_the_ear','on_ear','earbuds'].includes(m.subtype)?m.subtype:'over_the_ear',
    creator:m.creator,licensed:true,sourceUrl:typeof m.url==='string'&&/^https:\/\//.test(m.url)?m.url:'',
    filters:Object.freeze([]),curve:Object.freeze(m.curve.map(p=>Object.freeze([p[0],p[1]]))),
    search:normalize([m.brand,m.name,...aliases.map(a=>m.brand+' '+a)].join(' '))});
  });
}
export function parseHear3HeadphoneModels(raw,licensedRaw=null){
 check(raw?.format==='hear3-headphone-models-v1'&&Array.isArray(raw.vendors)&&Array.isArray(raw.models),
  'Lista de modelos inválida.');
 const models=raw.models.map(([v,name,sub,creator,flat],i)=>{
  const filters=[];
  for(let j=0;j+3<flat.length;j+=4)filters.push({type:raw.filterTypes[flat[j]],frequencyHz:flat[j+1],gainDb:flat[j+2],q:flat[j+3]});
  const brand=raw.vendors[v]??'';
  return Object.freeze({id:i,brand,name,fullName:(brand+' '+name).trim(),
   subtype:raw.subtypes[sub]??'over_the_ear',creator:String(creator),filters:Object.freeze(filters),
   search:normalize(brand+' '+name)});
 });
 const extra=parseHear3LicensedModels(licensedRaw,models.length);
 return Object.freeze({source:Object.freeze({...raw.source}),models:Object.freeze([...extra,...models])});
}
const normalize=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();

/** Up to `limit` models whose brand + name contain every typed word. */
export function searchHear3HeadphoneModels(db,query,{limit=8}={}){
 const words=normalize(query).split(' ').filter(Boolean);
 if(!words.length)return [];
 const hits=[];
 for(const m of db.models){
  if(words.every(w=>m.search.includes(w))){
   // Exact-word and shorter names rank first ("liberty 2 pro" before "liberty 2 pro ear tips").
   const score=words.filter(w=>(' '+m.search+' ').includes(' '+w+' ')).length*100-m.search.length;
   hits.push({m,score});
  }
 }
 return hits.sort((a,b)=>b.score-a.score).slice(0,limit).map(h=>h.m);
}

// RBJ Audio EQ Cookbook biquads, magnitude in dB at frequency f.
function biquadDb({type,frequencyHz:f0,gainDb,q},f){
 const A=10**(gainDb/40),w0=2*Math.PI*f0/SAMPLE_RATE,alpha=Math.sin(w0)/(2*q),cw=Math.cos(w0);
 let b0,b1,b2,a0,a1,a2;
 if(type==='peak'){
  b0=1+alpha*A;b1=-2*cw;b2=1-alpha*A;a0=1+alpha/A;a1=-2*cw;a2=1-alpha/A;
 }else{
  const s=2*Math.sqrt(A)*alpha,sign=type==='lowShelf'?1:-1;
  b0=A*((A+1)-sign*(A-1)*cw+s);b1=sign*2*A*((A-1)-sign*(A+1)*cw);b2=A*((A+1)-sign*(A-1)*cw-s);
  a0=(A+1)+sign*(A-1)*cw+s;a1=-sign*2*((A-1)+sign*(A+1)*cw);a2=(A+1)+sign*(A-1)*cw-s;
 }
 const w=2*Math.PI*f/SAMPLE_RATE,c1=Math.cos(w),s1=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w);
 const nr=b0+b1*c1+b2*c2,ni=-(b1*s1+b2*s2),dr=a0+a1*c1+a2*c2,di=-(a1*s1+a2*s2);
 return 10*Math.log10((nr*nr+ni*ni)/(dr*dr+di*di));
}
// Log-frequency interpolation, held flat beyond the first and last points.
function curveDb(curve,f){
 if(f<=curve[0][0])return curve[0][1];
 if(f>=curve.at(-1)[0])return curve.at(-1)[1];
 const i=curve.findIndex(p=>p[0]>=f);
 const [f0,v0]=curve[i-1],[f1,v1]=curve[i];
 return v0+(v1-v0)*Math.log(f/f0)/Math.log(f1/f0);
}
/** Factory correction (dB) of a model at one frequency (before centring). */
export function hear3ModelCorrectionDb(model,frequencyHz){
 check(model&&(Array.isArray(model.filters)||validCurve(model.curve)),'Modelo inválido.');
 check(finite(frequencyHz)&&frequencyHz>0&&frequencyHz<SAMPLE_RATE/2,'Frecuencia inválida.');
 if(validCurve(model.curve))return curveDb(model.curve,frequencyHz);
 return model.filters.reduce((sum,filter)=>sum+biquadDb(filter,frequencyHz),0);
}
/**
 * Correction for an equalizer band: the average over the band's width
 * (graphic EQ bands are wide; a narrow peak should not dominate), centred
 * so the median over 125 Hz–8 kHz is 0 dB (only the SHAPE matters).
 */
export function createHear3ModelCorrection(model){
 const share=finite(model?.share)&&model.share>0&&model.share<=1?model.share:1;
 const centre=(()=>{
  const v=[125,250,500,1000,2000,4000,8000].map(f=>hear3ModelCorrectionDb(model,f)).sort((a,b)=>a-b);
  return v[3];
 })();
 return Object.freeze({
  model:Object.freeze({fullName:model.fullName,creator:model.creator,licensed:Boolean(model.licensed),
   ...(model.licensed&&model.sourceUrl?{sourceUrl:model.sourceUrl}:{}),
   ...(model.own?{own:true,tests:model.tests}:{})}),
  atDb:f=>hear3ModelCorrectionDb(model,f)-centre,
  bandDb(f,widthOctaves=1){
   const w=Math.max(0.1,Math.min(2,widthOctaves));
   let sum=0;const n=9;
   for(let i=0;i<n;i++){
    const x=f*2**((i/(n-1)-0.5)*w);
    if(x>20&&x<20000)sum+=hear3ModelCorrectionDb(model,x)-centre;
   }
   // Estimated (own) models apply only part of the estimate, like the
   // hearing-baseline estimate they come from.
   return share*sum/n;
  },
 });
}
/** Width (octaves) of each band of a layout: distance to its neighbours. */
export function hear3BandWidthsOctaves(frequencies){
 const f=[...frequencies].sort((a,b)=>a-b);
 return f.map((x,i)=>{
  const lo=i>0?Math.log2(x/f[i-1]):null,hi=i<f.length-1?Math.log2(f[i+1]/x):null;
  return lo===null?(hi??1):hi===null?lo:(lo+hi)/2;
 });
}

/**
 * Adds the factory correction to an equalizer result (rows already at the
 * equalizer's bands), averaged over each band's width and kept inside the
 * device limits. The hearing part must have been computed with the same
 * correction removed from the thresholds (calculateHear3ReferenceEq option
 * deviceCorrectionDb), so nothing is counted twice.
 */
export function addHear3FactoryCorrection({rows,correction,limits}={}){
 check(Array.isArray(rows)&&correction&&typeof correction.bandDb==='function','Datos de corrección inválidos.');
 check(limits&&finite(limits.boostDb)&&finite(limits.cutDb),'Límites inválidos.');
 const half=n=>Math.round(n*2)/2;
 const out=[];
 for(const channel of [...new Set(rows.map(r=>r.channel??'joint'))]){
  const own=rows.filter(r=>(r.channel??'joint')===channel);
  const widths=hear3BandWidthsOctaves(own.map(r=>r.frequencyHz));
  const order=[...own].sort((a,b)=>a.frequencyHz-b.frequencyHz);
  for(const r of own){
   const factory=correction.bandDb(r.frequencyHz,widths[order.indexOf(r)]);
   let gain=half(Math.max(-limits.cutDb,Math.min(limits.boostDb,r.gainDb+factory)));
   if(Object.is(gain,-0))gain=0;
   out.push(Object.freeze({...r,gainDb:gain,factoryDb:Math.round(factory*10)/10}));
  }
 }
 return Object.freeze(out);
}
