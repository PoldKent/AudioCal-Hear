/**
 * AudioCal Hear — the last finished test, kept in this browser.
 *
 * While the tones run, the adaptive checkpoint protects the answers. Once
 * they are done the measurements continue in memory (map stage, result
 * page, "Improve this result"), and reloading the page used to lose them.
 * This store keeps those measurements — thresholds in dBFS per frequency
 * and ear, map turning points and control counts, never audio — so the
 * result can be opened again. One test only: the next result replaces it.
 */
import {HEAR3_THRESHOLD_MODEL} from './threshold-estimator.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export const HEAR3_FINISHED_TEST_KEY='hear3:finished-test:v1';
export const HEAR3_SWEEP_EVIDENCE_KEY='hear3:sweep-evidence:v1';
const FORMAT='hear3-finished-test-v1';
const MAX_CHARS=400000;
const KINDS=new Set(['estimate','floor','ceiling','inconclusive']);
const CATEGORIES=new Set(['headphones','speaker','car','application','interface']);
const count=n=>Number.isInteger(n)&&n>=0&&n<=10000;
const frequency=f=>finite(f)&&f>=20&&f<=20000;
const channelsFor=earMode=>earMode==='binaural'?['left','right']:['joint'];

function cleanResults(list,range){
 check(Array.isArray(list)&&list.length>=2&&list.length<=31,'Mediciones inválidas.');
 let previous=0;
 const margin=HEAR3_THRESHOLD_MODEL.marginDb;
 return list.map(r=>{
  check(frequency(r?.frequencyHz)&&r.frequencyHz>previous&&KINDS.has(r.kind),'Medición inválida.');
  previous=r.frequencyHz;
  check(r.kind!=='estimate'||(finite(r.thresholdDbfs)&&r.thresholdDbfs>=range.minDbfs-margin&&r.thresholdDbfs<=range.maxDbfs+margin),
   'Umbral fuera de rango.');
  return Object.freeze({frequencyHz:r.frequencyHz,kind:r.kind,
   thresholdDbfs:finite(r.thresholdDbfs)?r.thresholdDbfs:null,seDbfs:finite(r.seDbfs)&&r.seDbfs>=0?r.seDbfs:null,
   turns:count(r.turns)?r.turns:0,
   ...(finite(r.seconds)?{seconds:r.seconds}:{}),...(count(r.repeats)?{repeats:r.repeats}:{}),
   ...(r.source==='tones'?{source:'tones'}:{})});
 });
}
function cleanTurns(list){
 check(Array.isArray(list)&&list.length<=5000,'Mapa inválido.');
 return list.map(t=>{
  check(frequency(t?.frequencyHz)&&finite(t.levelDbfs)&&t.levelDbfs<=0,'Mapa inválido.');
  return {frequencyHz:t.frequencyHz,levelDbfs:t.levelDbfs,...(finite(t.t)?{t:t.t}:{}),
   ...(t.direction==='up'||t.direction==='down'?{direction:t.direction}:{})};
 });
}
const cleanSilent=s=>({total:count(s?.total)?s.total:0,falseHolds:count(s?.falseHolds)?s.falseHolds:0});
function perEar(object,channels,clean){
 return Object.fromEntries(channels.filter(c=>object?.[c]!==undefined).map(c=>[c,clean(object[c])]));
}
/** Checks a stored (or about to be stored) test; throws when it cannot be used. */
export function validateHear3FinishedTest(raw){
 check(raw?.format===FORMAT&&finite(raw.savedAt),'Prueba guardada inválida.');
 check(['binaural','joint'].includes(raw.earMode)&&CATEGORIES.has(raw.category)&&
  ['quick','precise'].includes(raw.testMode)&&finite(raw.initialLevel),'Prueba guardada inválida.');
 const s=raw.session,range=s?.range;
 check(range&&finite(range.minDbfs)&&finite(range.maxDbfs)&&range.minDbfs<range.maxDbfs&&range.maxDbfs<=0,'Rango inválido.');
 const channels=channelsFor(raw.earMode);
 const ears=perEar(s.ears,channels,list=>cleanResults(list,range));
 check(Object.keys(ears).length===channels.length,'Falta un oído.');
 check(channels.every(c=>ears[c].length===ears[channels[0]].length&&
  ears[c].every((r,i)=>r.frequencyHz===ears[channels[0]][i].frequencyHz)),'Los oídos no coinciden.');
 const session={range:{minDbfs:range.minDbfs,maxDbfs:range.maxDbfs},freqs:null,mode:raw.testMode,ears,
  loud:perEar(s.loud,channels,list=>{check(Array.isArray(list),'Marcas inválidas.');return list.filter(frequency);}),
  silentChecks:cleanSilent(s.silentChecks)};
 const c=s.catchSummary;
 if(c&&count(c.catchTrials)&&count(c.falseYes)&&c.falseYes<=c.catchTrials)
  session.catchSummary={catchTrials:c.catchTrials,falseYes:c.falseYes};
 const r=s.retest;
 if(r&&finite(r.diffDb)&&finite(r.maxDb)&&typeof r.ok==='boolean')
  session.retest=Object.freeze({diffDb:r.diffDb,maxDb:r.maxDb,ok:r.ok,...(channels.includes(r.channel)?{channel:r.channel}:{})});
 if(s.map?.turns){
  const turns=perEar(s.map.turns,channels,cleanTurns);
  if(Object.keys(turns).length===channels.length)session.map={turns,silentChecks:cleanSilent(s.map.silentChecks)};
 }
 const out={format:FORMAT,savedAt:raw.savedAt,earMode:raw.earMode,category:raw.category,testMode:raw.testMode,
  initialLevel:raw.initialLevel,session};
 if(typeof raw.acousticCode==='string'&&raw.acousticCode.length<=60)out.acousticCode=raw.acousticCode;
 // "Improve with tones" in progress: which frequencies it repeats.
 const cr=raw.crossRefine;
 if(cr&&typeof cr.replace==='boolean')
  out.crossRefine={replace:cr.replace,targets:perEar(cr.targets,channels,list=>Array.isArray(list)?list.filter(frequency):[])};
 return out;
}
export function saveHear3FinishedTest(storage,data,now=Date.now()){
 try{
  const text=JSON.stringify(validateHear3FinishedTest({...data,format:FORMAT,savedAt:now}));
  if(!storage||text.length>MAX_CHARS)return false;
  storage.setItem(HEAR3_FINISHED_TEST_KEY,text);
  return true;
 }catch{return false;}       // private mode or full storage: the result stays on screen
}
export function loadHear3FinishedTest(storage){
 try{
  const text=storage?.getItem(HEAR3_FINISHED_TEST_KEY);
  return text&&text.length<=MAX_CHARS?validateHear3FinishedTest(JSON.parse(text)):null;
 }catch{return null;}
}
export function clearHear3FinishedTest(storage){
 try{storage?.removeItem(HEAR3_FINISHED_TEST_KEY);}catch{}
}

/** Marks of the opening sweep, kept while its tone test is unfinished. */
export function saveHear3SweepEvidence(storage,evidence){
 try{
  if(evidence?.length)storage?.setItem(HEAR3_SWEEP_EVIDENCE_KEY,JSON.stringify(evidence));
  else storage?.removeItem(HEAR3_SWEEP_EVIDENCE_KEY);
 }catch{}
}
export function loadHear3SweepEvidence(storage){
 try{
  const list=JSON.parse(storage?.getItem(HEAR3_SWEEP_EVIDENCE_KEY)??'null');
  if(!Array.isArray(list)||!list.length||list.length>31)return null;
  const ok=list.every(o=>frequency(o?.frequencyHz)&&finite(o.digitalLevelDbfs)&&o.digitalLevelDbfs<=0&&
   ['heard','not-heard'].includes(o.response)&&finite(o.weight)&&o.weight>0&&o.weight<=1);
  return ok?Object.freeze(list.map(o=>Object.freeze({frequencyHz:o.frequencyHz,digitalLevelDbfs:o.digitalLevelDbfs,
   response:o.response,weight:o.weight,source:'sweep'}))):null;
 }catch{return null;}
}
