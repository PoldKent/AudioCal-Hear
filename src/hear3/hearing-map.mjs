/**
 * AudioCal Hear — continuous hearing map (complementary test).
 *
 * The "hold while you hear it" tracker in sweep mode glides from 200 Hz to
 * 10 kHz while the listener holds and releases. Its turning points become a
 * continuous curve that shows detail BETWEEN the frequencies of the main
 * test (narrow dips, e.g. around 4 kHz), as a record of the listener's ears.
 * Done as the last stage of the main test, it improves the result in two
 * ways (see the end of this file): at the test frequencies it is combined
 * with the measurement (with less weight), and between them it adds the
 * detail the test cannot see to the equalizer bands that fall there.
 *
 * Values are relative: the digital threshold minus the ISO 226 normal shape
 * (and minus the headphone's known factory deviation, when there is one),
 * then shifted so the ear's best-heard quarter is 0 dB. Positive = that zone
 * needs more level than the best zones of the same ear. Not an audiogram.
 */
import {hear3NormalThresholdDb} from './reference-hearing-eq.mjs';
import {hear3CurveFromTurns} from './hold-tracker.mjs';
import {hear3SmoothCurveAt} from './test-frequency-plan.mjs';

const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);

export const HEAR3_MAP_FORMAT='hear3-hearing-map-v1';
export const HEAR3_MAP_STORAGE_KEY='hear3:hearing-map:v1';
export const HEAR3_MAP_LIMITS=Object.freeze({minHz:200,maxHz:10000,pointsPerOctave:12,keep:5,dipDb:6});

/** Analysis frequencies: 1/12 octave from 200 Hz to 10 kHz. */
export function hear3MapFrequencies({minHz=HEAR3_MAP_LIMITS.minHz,maxHz=HEAR3_MAP_LIMITS.maxHz,
 perOctave=HEAR3_MAP_LIMITS.pointsPerOctave}={}){
 const n=Math.floor(Math.log2(maxHz/minHz)*perOctave+1e-9);
 return Array.from({length:n+1},(_,i)=>Math.round(minHz*2**(i/perOctave)));
}
function quantile(values,q){
 const s=[...values].sort((a,b)=>a-b);
 const i=(s.length-1)*q,lo=Math.floor(i),hi=Math.ceil(i);
 return s[lo]+(s[hi]-s[lo])*(i-lo);
}
/**
 * Relative curve of one ear from its sweep turning points.
 * Returns [{frequencyHz, relativeDb|null, n}].
 */
export function hear3MapCurve(turns,{deviceCorrectionDb=null,frequencies=hear3MapFrequencies()}={}){
 const raw=hear3CurveFromTurns(turns,{frequencies}).map(p=>{
  if(p.thresholdDbfs===null)return {frequencyHz:p.frequencyHz,value:null,n:p.n};
  const device=typeof deviceCorrectionDb==='function'?deviceCorrectionDb(p.frequencyHz):0;
  check(finite(device),'Corrección del auricular inválida.');
  return {frequencyHz:p.frequencyHz,value:p.thresholdDbfs-device-hear3NormalThresholdDb(p.frequencyHz),n:p.n};
 });
 const known=raw.filter(p=>p.value!==null).map(p=>p.value);
 const anchor=known.length?quantile(known,0.25):0;
 return Object.freeze(raw.map(p=>Object.freeze({frequencyHz:p.frequencyHz,
  relativeDb:p.value===null?null:Math.round((p.value-anchor)*10)/10,n:p.n})));
}
/**
 * Narrow less-sensitive zones: a point at least dipDb above the average of
 * the curve half an octave below and above it (local maximum only).
 */
export function hear3MapDips(curve,{dipDb=HEAR3_MAP_LIMITS.dipDb}={}){
 const pts=curve.filter(p=>p.relativeDb!==null);
 const around=(f,side)=>{
  const vals=pts.filter(p=>{const d=Math.log2(p.frequencyHz/f)*side;return d>=0.35&&d<=0.65;}).map(p=>p.relativeDb);
  return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null;
 };
 const dips=[];
 pts.forEach((p,i)=>{
  const lo=around(p.frequencyHz,-1),hi=around(p.frequencyHz,1);
  if(lo===null||hi===null)return;
  const depth=p.relativeDb-(lo+hi)/2;
  if(depth<dipDb)return;
  const prev=pts[i-1]?.relativeDb??-Infinity,next=pts[i+1]?.relativeDb??-Infinity;
  if(p.relativeDb<prev||p.relativeDb<next)return;
  // Keep only the deepest of neighbouring candidates (within 1/3 octave).
  const last=dips.at(-1);
  if(last&&Math.abs(Math.log2(p.frequencyHz/last.frequencyHz))<1/3){
   if(depth>last.depthDb)dips[dips.length-1]={frequencyHz:p.frequencyHz,depthDb:Math.round(depth*10)/10};
   return;
  }
  dips.push({frequencyHz:p.frequencyHz,depthDb:Math.round(depth*10)/10});
 });
 return Object.freeze(dips.map(d=>Object.freeze(d)));
}
/** ears: {left?:turns, right?:turns, joint?:turns}. */
export function buildHear3HearingMap({ears,deviceCorrectionDb=null,deviceLabel='',createdAt=new Date().toISOString(),
 silentChecks={total:0,falseHolds:0}}={}){
 const channels=Object.keys(ears??{}).filter(c=>['left','right','joint'].includes(c));
 check(channels.length>=1,'El mapa necesita al menos un oído.');
 const out={};
 for(const c of channels){
  check(Array.isArray(ears[c]),'Recorrido inválido.');
  const curve=hear3MapCurve(ears[c],{deviceCorrectionDb});
  check(curve.filter(p=>p.relativeDb!==null).length>=12,'El recorrido no tiene suficientes puntos.');
  out[c]=Object.freeze({curve,dips:hear3MapDips(curve)});
 }
 return Object.freeze({format:HEAR3_MAP_FORMAT,createdAt,deviceLabel:String(deviceLabel).slice(0,80),
  corrected:typeof deviceCorrectionDb==='function',
  silentChecks:Object.freeze({total:silentChecks.total|0,falseHolds:silentChecks.falseHolds|0}),ears:Object.freeze(out)});
}
function validMap(m){
 return m&&m.format===HEAR3_MAP_FORMAT&&typeof m.createdAt==='string'&&m.ears&&typeof m.ears==='object'&&
  Object.entries(m.ears).every(([c,e])=>['left','right','joint'].includes(c)&&Array.isArray(e?.curve)&&
   e.curve.every(p=>finite(p?.frequencyHz)&&(p.relativeDb===null||finite(p.relativeDb)))&&Array.isArray(e?.dips));
}
/** Stored maps, newest first (invalid entries are skipped). */
export function loadHear3HearingMaps(storage){
 try{
  const list=JSON.parse(storage?.getItem(HEAR3_MAP_STORAGE_KEY)??'[]');
  return Array.isArray(list)?list.filter(validMap):[];
 }catch{return [];}
}
export function saveHear3HearingMap(storage,map){
 check(validMap(map),'Mapa inválido.');
 const list=[map,...loadHear3HearingMaps(storage)].slice(0,HEAR3_MAP_LIMITS.keep);
 storage.setItem(HEAR3_MAP_STORAGE_KEY,JSON.stringify(list));
 return list;
}
export function clearHear3HearingMaps(storage){storage?.removeItem(HEAR3_MAP_STORAGE_KEY);}

const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/**
 * SVG chart: frequency (log) across, relative level down (like an
 * audiogram: lower = needs more level). labels: {left,right,joint,best,worse}.
 */
export function hear3MapSvg(map,labels={}){
 check(validMap(map),'Mapa inválido.');
 const W=640,H=300,L=46,R=14,T=16,B=34;
 const {minHz,maxHz}=HEAR3_MAP_LIMITS;
 const all=Object.values(map.ears).flatMap(e=>e.curve.map(p=>p.relativeDb)).filter(finite);
 const top=Math.min(-5,Math.floor((Math.min(...all,0)-3)/5)*5),bottom=Math.max(20,Math.ceil((Math.max(...all,0)+5)/10)*10);
 const x=f=>L+(W-L-R)*Math.log2(f/minHz)/Math.log2(maxHz/minHz);
 const y=v=>T+(H-T-B)*(v-top)/(bottom-top);
 const parts=[`<svg viewBox="0 0 ${W} ${H}" class="map-chart" role="img" aria-label="${esc(labels.aria??'')}" xmlns="http://www.w3.org/2000/svg">`];
 for(let v=0;v<=bottom;v+=10){
  parts.push(`<line class="grid" x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`,
   `<text class="axis" x="${L-6}" y="${(y(v)+4).toFixed(1)}" text-anchor="end">${v===0?'0':'+'+v}</text>`);
 }
 for(const f of [250,500,1000,2000,4000,8000]){
  parts.push(`<line class="grid" x1="${x(f).toFixed(1)}" x2="${x(f).toFixed(1)}" y1="${T}" y2="${H-B}"/>`,
   `<text class="axis" x="${x(f).toFixed(1)}" y="${H-B+16}" text-anchor="middle">${f>=1000?f/1000+'k':f}</text>`);
 }
 for(const [c,e] of Object.entries(map.ears)){
  let d='',pen=false;
  for(const p of e.curve){
   if(p.relativeDb===null){pen=false;continue;}
   d+=(pen?'L':'M')+x(p.frequencyHz).toFixed(1)+' '+y(p.relativeDb).toFixed(1);pen=true;
  }
  parts.push(`<path class="ear ear-${c}" d="${d}"/>`);
  for(const dip of e.dips){
   const p=e.curve.find(q=>q.frequencyHz===dip.frequencyHz);
   if(p)parts.push(`<circle class="dip ear-${c}" cx="${x(p.frequencyHz).toFixed(1)}" cy="${y(p.relativeDb).toFixed(1)}" r="5"/>`);
  }
 }
 parts.push(`<text class="axis note" x="${L+4}" y="${T+12}">${esc(labels.best??'')}</text>`,
  `<text class="axis note" x="${L+4}" y="${H-B-6}">${esc(labels.worse??'')}</text>`,'</svg>');
 return parts.join('');
}

/**
 * How the map changes the result.
 * - combineSdDb: a map threshold counts as ±3 dB (the measurement usually
 *   counts as ±1.5–4 dB), so it moves a measured value only a little.
 * - widthOctaves: map turning points used around a test frequency.
 * - detailMinDb: detail smaller than this is noise (map error ≈1.5 dB).
 * - disagreeDb: map and test differ this much → suggest improving.
 */
export const HEAR3_MAP_EQ=Object.freeze({combineSdDb:3,widthOctaves:1/3,minTurns:2,detailMinDb:3,disagreeDb:6,
 boostRatio:0.6,cutRatio:0.5});
const inMapRange=f=>f>=HEAR3_MAP_LIMITS.minHz&&f<=HEAR3_MAP_LIMITS.maxHz;
/** Map thresholds (dBFS) at the test frequencies inside 200 Hz–10 kHz. */
export function hear3MapThresholdsAt(turns,frequencies,{widthOctaves=HEAR3_MAP_EQ.widthOctaves,
 minTurns=HEAR3_MAP_EQ.minTurns}={}){
 check(Array.isArray(turns)&&Array.isArray(frequencies),'Datos del mapa inválidos.');
 const inside=frequencies.filter(f=>finite(f)&&inMapRange(f));
 const at=new Map(hear3CurveFromTurns(turns,{frequencies:inside,widthOctaves})
  .map(p=>[p.frequencyHz,p.n>=minTurns?p.thresholdDbfs:null]));
 return Object.freeze(frequencies.map(f=>Object.freeze({frequencyHz:f,thresholdDbfs:at.get(f)??null})));
}
/** A measured result combined with the map at the same frequency. */
export function hear3CombineWithMap(result,mapDbfs,{sdDb=HEAR3_MAP_EQ.combineSdDb}={}){
 if(!result||result.kind!=='estimate'||!finite(mapDbfs)||!finite(result.thresholdDbfs))return result;
 const measuredSd=Math.max(1.5,2*(finite(result.seDbfs)?result.seDbfs:1.5));
 const wa=1/measuredSd**2,wb=1/sdDb**2;
 const merged=(result.thresholdDbfs*wa+mapDbfs*wb)/(wa+wb);
 return Object.freeze({...result,thresholdDbfs:Math.round(merged*10)/10,
  seDbfs:Math.round(1/Math.sqrt(wa+wb)/2*10)/10,beforeMapDbfs:result.thresholdDbfs,mapDbfs:Math.round(mapDbfs*10)/10});
}
function curveAt(curve,f){
 const pts=curve.filter(p=>p.relativeDb!==null);
 if(!pts.length||f<pts[0].frequencyHz||f>pts.at(-1).frequencyHz)return null;
 const i=pts.findIndex(p=>p.frequencyHz>=f);
 if(pts[i].frequencyHz===f)return pts[i].relativeDb;
 const a=pts[i-1],b=pts[i];
 // A gap wider than 1/4 octave in the map: no value there.
 if(Math.log2(b.frequencyHz/a.frequencyHz)>0.25)return null;
 const t=Math.log2(f/a.frequencyHz)/Math.log2(b.frequencyHz/a.frequencyHz);
 return a.relativeDb+(b.relativeDb-a.relativeDb)*t;
}
/**
 * What the map shows at f beyond the smooth curve through the test
 * frequencies (the part the test cannot see). null: no detail available
 * (outside the map, not between two test frequencies, or no map data).
 */
export function hear3MapDetailDb(curve,measuredHz,f){
 check(Array.isArray(curve)&&Array.isArray(measuredHz)&&finite(f),'Detalle del mapa inválido.');
 if(!inMapRange(f))return null;
 const here=curveAt(curve,f);
 if(here===null)return null;
 const pts=[...new Set(measuredHz)].filter(g=>finite(g)&&inMapRange(g))
  .map(g=>({frequencyHz:g,gainDb:curveAt(curve,g)})).filter(p=>p.gainDb!==null);
 if(pts.length<2||!pts.some(p=>p.frequencyHz<f)||!pts.some(p=>p.frequencyHz>f))return null;
 return here-hear3SmoothCurveAt(pts,f);
}
const half=x=>Math.round(x*2)/2;
/**
 * Equalizer bands BETWEEN test frequencies get the map detail, with the
 * same partial compensation as measured bands and at most half the boost
 * limit. Bands at a test frequency, or outside the tested span, unchanged.
 * curves: {left|right|joint: map curve}; measured: {channel: test Hz}.
 */
export function addHear3MapDetail({rows,curves,measured,limits,minDb=HEAR3_MAP_EQ.detailMinDb}={}){
 check(Array.isArray(rows)&&limits&&finite(limits.boostDb)&&finite(limits.cutDb),'Resultado inválido.');
 const cap=limits.boostDb/2;
 return Object.freeze(rows.map(row=>{
  const channel=row.channel??'joint';
  const curve=curves?.[channel];
  if(!curve||row.source!=='interpolated')return row;
  const detail=hear3MapDetailDb(curve,measured?.[channel]??[],row.frequencyHz);
  if(detail===null||Math.abs(detail)<minDb)return row;
  const add=Math.max(-cap,Math.min(cap,detail*(detail>0?HEAR3_MAP_EQ.boostRatio:HEAR3_MAP_EQ.cutRatio)));
  let gainDb=half(Math.max(-limits.cutDb,Math.min(limits.boostDb,row.gainDb+add)));
  if(Object.is(gainDb,-0))gainDb=0;
  return Object.freeze({...row,gainDb,source:'interpolated-map-detail',mapDetailDb:Math.round(detail*10)/10});
 }));
}
/** Where the map and the test disagree (test frequencies, dBFS). */
export function hear3MapDisagreements(results,mapAt,{limitDb=HEAR3_MAP_EQ.disagreeDb}={}){
 const byHz=new Map(mapAt.map(p=>[p.frequencyHz,p.thresholdDbfs]));
 return Object.freeze(results.filter(r=>r.kind==='estimate'&&finite(r.thresholdDbfs)&&finite(byHz.get(r.frequencyHz))&&
  Math.abs(r.thresholdDbfs-byHz.get(r.frequencyHz))>limitDb).map(r=>r.frequencyHz));
}
