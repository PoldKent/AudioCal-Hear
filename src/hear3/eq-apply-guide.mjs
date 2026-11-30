/**
 * AudioCal Hear — steps to apply an EQ by hand on a device or app.
 * A per-ear curve can be applied per ear (devices with separate L/R EQ) or
 * as one shared curve: the average of both ears for each frequency.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const half=n=>Math.round(n*2)/2;
export function planHear3EqGuide({rows,perEar=false}={}){
 check(Array.isArray(rows)&&rows.length>=2,'No hay un EQ para aplicar.');
 const binaural=rows.some(r=>r.channel==='left'||r.channel==='right');
 if(!binaural||perEar)
  return Object.freeze(rows.map(r=>Object.freeze({channel:r.channel??'joint',frequencyHz:r.frequencyHz,gainDb:r.gainDb,
   source:r.source??null,marginDb:Number.isFinite(r.marginDb)?r.marginDb:null})));
 const byHz=new Map();
 for(const r of rows){
  const entry=byHz.get(r.frequencyHz)??[];entry.push(r);byHz.set(r.frequencyHz,entry);
 }
 return Object.freeze([...byHz.entries()].sort((a,b)=>a[0]-b[0]).map(([frequencyHz,list])=>{
  let gain=half(list.reduce((sum,r)=>sum+r.gainDb,0)/list.length);
  if(Object.is(gain,-0))gain=0;
  const margins=list.map(r=>r.marginDb).filter(Number.isFinite);
  return Object.freeze({channel:'joint',frequencyHz,gainDb:gain,source:'average-of-both-ears',
   marginDb:margins.length?Math.max(...margins):null});
 }));
}
