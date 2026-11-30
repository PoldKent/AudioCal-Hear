/**
 * AudioCal Hear — the user's own headphone models.
 *
 * When a headphone has no published measurement, the app can estimate its
 * sound from the user's hearing baseline (hearing-baseline.mjs). This module
 * keeps that estimate under a name the user chooses (e.g. "Trust Roha II
 * Wireless ENC"), only in this browser, so the model can be picked again
 * like any listed one. Saving again under the same name averages the tests,
 * which makes the estimate steadier.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);

export const HEAR3_OWN_MODELS_KEY='hear3:own-headphone-models:v1';
export const HEAR3_OWN_MODELS_MAX=20;
/** Share of the estimate applied, as with the hearing-baseline estimate. */
export const HEAR3_OWN_MODEL_SHARE=0.7;

const normalizeName=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')
 .replace(/[^a-z0-9]+/g,' ').trim();
export function cleanHear3OwnModelName(name){
 const clean=String(name??'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim();
 return clean.length>=2&&clean.length<=60?clean:null;
}
function validCurve(c){
 return Array.isArray(c)&&c.length>=3&&c.length<=24&&c.every((p,i)=>Array.isArray(p)&&p.length===2&&
  finite(p[0])&&finite(p[1])&&p[0]>=20&&p[0]<=20000&&Math.abs(p[1])<=30&&(i===0||p[0]>c[i-1][0]));
}
function validModel(m){
 return m&&typeof m.id==='string'&&/^own-[a-z0-9]{1,16}$/.test(m.id)&&cleanHear3OwnModelName(m.name)===m.name&&
  validCurve(m.curve)&&Number.isInteger(m.tests)&&m.tests>=1&&m.tests<=99&&
  finite(m.createdAt)&&finite(m.updatedAt)&&Array.isArray(m.modes)&&m.modes.every(x=>x==='quick'||x==='precise');
}
export function loadHear3OwnModels(storage){
 try{
  const raw=JSON.parse(storage?.getItem(HEAR3_OWN_MODELS_KEY)??'null');
  if(raw?.format!=='hear3-own-headphone-models-v1'||!Array.isArray(raw.models))return [];
  return raw.models.filter(validModel).slice(0,HEAR3_OWN_MODELS_MAX);
 }catch{return [];}
}
function store(storage,models){
 check(storage&&typeof storage.setItem==='function','No se puede guardar en este navegador.');
 storage.setItem(HEAR3_OWN_MODELS_KEY,JSON.stringify({format:'hear3-own-headphone-models-v1',models}));
}
function interpolate(curve,f){
 if(f<=curve[0][0])return curve[0][1];
 if(f>=curve.at(-1)[0])return curve.at(-1)[1];
 const i=curve.findIndex(p=>p[0]>=f);
 const [f0,v0]=curve[i-1],[f1,v1]=curve[i];
 return v0+(v1-v0)*Math.log(f/f0)/Math.log(f1/f0);
}
const round=n=>{const r=Math.round(n*10)/10;return Object.is(r,-0)?0:r;};
function centred(curve){
 const sorted=curve.map(p=>p[1]).sort((a,b)=>a-b);
 const mid=sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
 return curve.map(([f,v])=>[f,round(v-mid)]);
}

/**
 * Saves the estimated correction (points [{frequencyHz,db}] from
 * estimateHear3DeviceCorrection) under `name`. An existing model with the
 * same name is averaged with it, weighted by its number of tests.
 * Returns {model, models, merged}.
 */
export function saveHear3OwnModel({storage,name,points,mode='quick',now=Date.now(),random=Math.random}={}){
 const clean=cleanHear3OwnModelName(name);
 check(clean,'Escribe un nombre de 2 a 60 caracteres.');
 check(Array.isArray(points)&&points.length>=3,'No hay una estimación para guardar.');
 const fresh=[...points].map(p=>[p.frequencyHz,p.db]).sort((a,b)=>a[0]-b[0]);
 check(validCurve(fresh),'Estimación inválida.');
 check(mode==='quick'||mode==='precise','Modo inválido.');
 const models=loadHear3OwnModels(storage);
 const index=models.findIndex(m=>normalizeName(m.name)===normalizeName(clean));
 let model;
 if(index>=0){
  const old=models[index];
  const freqs=[...new Set([...old.curve.map(p=>p[0]),...fresh.map(p=>p[0])])].sort((a,b)=>a-b).slice(0,24);
  const w=old.tests;
  const curve=centred(freqs.map(f=>[f,(interpolate(old.curve,f)*w+interpolate(fresh,f))/(w+1)]));
  model={...old,name:clean,curve,tests:Math.min(99,w+1),updatedAt:now,
   modes:[...new Set([...old.modes,mode])]};
  models[index]=model;
 }else{
  check(models.length<HEAR3_OWN_MODELS_MAX,'Ya tienes '+HEAR3_OWN_MODELS_MAX+' modelos propios: borra alguno.');
  model={id:'own-'+Math.floor(random()*36**8).toString(36).padStart(8,'0'),name:clean,curve:centred(fresh),
   tests:1,createdAt:now,updatedAt:now,modes:[mode]};
  models.push(model);
 }
 store(storage,models);
 return {model,models,merged:index>=0};
}
export function removeHear3OwnModel(storage,id){
 const models=loadHear3OwnModels(storage);
 const rest=models.filter(m=>m.id!==id);
 if(rest.length===models.length)return false;
 store(storage,rest);
 return true;
}
/** Shape used by the model search and factory correction. */
export function hear3OwnModelForSearch(m){
 return Object.freeze({id:m.id,brand:'',name:m.name,fullName:m.name,subtype:'over_the_ear',creator:'own',
  own:true,tests:m.tests,share:HEAR3_OWN_MODEL_SHARE,filters:Object.freeze([]),
  curve:Object.freeze(m.curve.map(p=>Object.freeze([p[0],p[1]]))),search:normalizeName(m.name)});
}
