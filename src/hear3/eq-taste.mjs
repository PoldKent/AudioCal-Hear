/**
 * AudioCal Hear — personal taste, kept apart from the hearing measurement.
 *
 * A hearing threshold cannot tell how much bass or treble somebody likes.
 * Two broad shelves (bass and treble, ±6 dB) are added to the finished EQ,
 * inside the device limits. A band the user marked as too loud during the
 * test is never raised by taste.
 */
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const half=v=>Math.round(v*2)/2;
export const HEAR3_TASTE_LIMIT_DB=6;
export const HEAR3_TASTE_STEP_DB=1;
export const HEAR3_TASTE_KEY='hear3:taste:v1';
export const HEAR3_NEUTRAL_TASTE=Object.freeze({strength:'normal',bassDb:0,trebleDb:0});
const STRENGTHS=new Set(['soft','normal','strong']);
const BASS_HZ=250,TREBLE_HZ=4000;
const cleanDb=v=>finite(v)?Math.max(-HEAR3_TASTE_LIMIT_DB,Math.min(HEAR3_TASTE_LIMIT_DB,Math.round(v)))+0:0;
export function normalizeHear3Taste(value){
 return Object.freeze({strength:STRENGTHS.has(value?.strength)?value.strength:'normal',
  bassDb:cleanDb(value?.bassDb),trebleDb:cleanDb(value?.trebleDb)});
}
export const isHear3NeutralTaste=t=>t.strength==='normal'&&t.bassDb===0&&t.trebleDb===0;
/** Taste gain at a frequency: half of the bass value at 250 Hz, half of the treble one at 4 kHz. */
export function hear3TasteDb(hz,{bassDb=0,trebleDb=0}={}){
 return bassDb/(1+(hz/BASS_HZ)**2)+trebleDb/(1+(TREBLE_HZ/hz)**2);
}
export function addHear3Taste({rows,taste,limits}={}){
 if(!taste||(!taste.bassDb&&!taste.trebleDb))return rows;
 return Object.freeze(rows.map(row=>{
  let add=hear3TasteDb(row.frequencyHz,taste);
  if(row.source==='explicit-too-loud-attenuate')add=Math.min(0,add);
  const gainDb=half(Math.max(-limits.cutDb,Math.min(limits.boostDb,row.gainDb+add)))+0;
  return gainDb===row.gainDb?row:Object.freeze({...row,gainDb});
 }));
}
export function loadHear3Taste(storage){
 try{return normalizeHear3Taste(JSON.parse(storage?.getItem(HEAR3_TASTE_KEY)||'null'));}
 catch{return HEAR3_NEUTRAL_TASTE;}
}
export function saveHear3Taste(storage,taste){
 try{
  if(isHear3NeutralTaste(taste))storage?.removeItem(HEAR3_TASTE_KEY);
  else storage?.setItem(HEAR3_TASTE_KEY,JSON.stringify(taste));
 }catch{}
}
