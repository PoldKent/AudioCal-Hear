import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateHear3ReferenceEq,hear3NormalThresholdDb,HEAR3_REFERENCE_EQ_LIMITS,HEAR3_REFERENCE_BOOST_RATIO_LOW_VOLUME}
 from '../src/hear3/reference-hearing-eq.mjs';
import {planHear3PreviewFilters} from '../src/hear3/eq-preview-player.mjs';

const F=[60,230,910,3600,14000];
const RANGE={minDbfs:-80,maxDbfs:-42};
let n=0;
// Builds a completed ear exam from a threshold function (dBFS per Hz).
function ear(channel,threshold,{range=RANGE,freqs=F,loud=[]}={}){
 const bands=freqs.map(f=>{
  const t=threshold(f);
  let obs;
  if(t<=range.minDbfs)obs=[[-60,'heard'],[-70,'heard'],[range.minDbfs,'heard']];
  else if(t>range.maxDbfs)obs=[[-60,'not-heard'],[-48,'not-heard'],[range.maxDbfs,'not-heard']];
  else obs=[[t+2,'heard'],[t-2,'not-heard'],[t+1,'heard'],[t-1,'not-heard']];
  return {id:'band-'+f,frequencyHz:f,observations:obs.map(([d,r])=>({toneId:'t'+(++n),frequencyHz:f,
   digitalLevelDbfs:Math.max(range.minDbfs,Math.min(range.maxDbfs,d)),channel,response:r,provenance:'user-response'}))};
 });
 const observations=bands.flatMap(b=>b.observations);
 const loudToneReports=loud.map(f=>{const o=observations.find(x=>x.frequencyHz===f&&x.response==='heard');return {toneId:o.toneId,frequencyHz:f};});
 return {channel,examSnapshot:{status:'completed',channel,bands,authorizedDigitalRangeDbfs:range},
  sessionSnapshot:{status:'completed',authorizedDigitalRangeDbfs:range,invalidatedToneIds:[],observations},loudToneReports};
}
// A normal ear on a flat device follows the ISO 226 shape (here 910 Hz at -66).
const normal=(f,base=-66)=>base+hear3NormalThresholdDb(f)-hear3NormalThresholdDb(910);
const gains=r=>r.rows.map(x=>x.gainDb);

test('ISO 226 reference values and cautious extrapolation above 12.5 kHz',()=>{
 assert.equal(hear3NormalThresholdDb(1000),2.4);
 assert.equal(hear3NormalThresholdDb(125),22.1);
 assert.equal(hear3NormalThresholdDb(4000),-5.4);
 assert.ok(hear3NormalThresholdDb(14000)>hear3NormalThresholdDb(12500));
 assert.throws(()=>hear3NormalThresholdDb(10),/Frecuencia/);
});

test('a normal-hearing listener gets an almost flat curve on both ears',()=>{
 const r=calculateHear3ReferenceEq({ears:[ear('left',f=>normal(f)),ear('right',f=>normal(f))]});
 assert.equal(r.mode,'binaural');
 assert.ok(gains(r).every(g=>Math.abs(g)<=0.5),String(gains(r)));
});

test('a band heard worse is boosted (partial compensation) and healthy bands stay at 0',()=>{
 const th=f=>normal(f)+(f===3600?16:0);
 const r=calculateHear3ReferenceEq({ears:[ear('left',th),ear('right',th)]});
 const at=(ch,f)=>r.rows.find(x=>x.channel===ch&&x.frequencyHz===f).gainDb;
 // 45 % of a 16 dB deficit by default (half-gain / NAL-R range), not all of it.
 assert.equal(r.boostRatio,0.45);
 assert.ok(at('left',3600)>=6&&at('left',3600)<=7.5,String(at('left',3600)));
 assert.equal(at('right',910),0);
 assert.equal(at('left',230),0);
 // Listening at low volume: 60 %.
 const low=calculateHear3ReferenceEq({ears:[ear('left',th),ear('right',th)],boostRatio:HEAR3_REFERENCE_BOOST_RATIO_LOW_VOLUME});
 const lowAt=low.rows.find(x=>x.channel==='left'&&x.frequencyHz===3600).gainDb;
 assert.ok(lowAt>=8&&lowAt<=10,String(lowAt));
 assert.throws(()=>calculateHear3ReferenceEq({ears:[ear('left',th),ear('right',th)],boostRatio:1}),/Proporción/);
});

test('the weaker ear is boosted while the better ear stays flat',()=>{
 const r=calculateHear3ReferenceEq({ears:[ear('left',f=>normal(f)),ear('right',f=>normal(f)+12)]});
 const left=r.rows.filter(x=>x.channel==='left'),right=r.rows.filter(x=>x.channel==='right');
 assert.ok(left.every(x=>Math.abs(x.gainDb)<=0.5));
 assert.ok(right.filter(x=>x.source==='reference-deviation').every(x=>x.gainDb>=4.5));
});

test('device limits: +12/−8 for headphones, +8/−6 for speakers and cars',()=>{
 assert.deepEqual(HEAR3_REFERENCE_EQ_LIMITS.headphones,{boostDb:12,cutDb:8});
 assert.deepEqual(HEAR3_REFERENCE_EQ_LIMITS.car,{boostDb:8,cutDb:6});
 const wide={minDbfs:-80,maxDbfs:-12};
 const huge=f=>normal(f)+(f===3600?40:0);
 const h=calculateHear3ReferenceEq({ears:[ear('joint',huge,{range:wide})],deviceCategory:'headphones'});
 const s=calculateHear3ReferenceEq({ears:[ear('joint',huge,{range:wide})],deviceCategory:'speaker'});
 assert.equal(h.rows[3].gainDb,12);
 assert.equal(s.rows[3].gainDb,8);
 assert.ok(gains(h).every(g=>g>=-8&&g<=12));
});

test('silence at the ceiling gives at most half the boost; heard at the floor only cuts',()=>{
 const th=f=>f===14000?-30:f===60?-95:normal(f);
 const r=calculateHear3ReferenceEq({ears:[ear('joint',th)],deviceCategory:'headphones'});
 const top=r.rows.find(x=>x.frequencyHz===14000),low=r.rows.find(x=>x.frequencyHz===60);
 assert.equal(top.source,'ceiling-bound');
 assert.ok(top.gainDb>0&&top.gainDb<=6);
 assert.equal(low.source,'floor-bound');
 assert.ok(low.gainDb<=0);
});

test('"too loud" always cuts at least 1 dB and keeps a deeper cut',()=>{
 const th=f=>normal(f)+(f===3600?16:0);
 const r=calculateHear3ReferenceEq({ears:[ear('joint',th,{loud:[3600,910]})]});
 assert.equal(r.rows.find(x=>x.frequencyHz===3600).gainDb,-1);
 assert.ok(r.rows.find(x=>x.frequencyHz===910).gainDb<=-1);
 assert.equal(r.rows.find(x=>x.frequencyHz===910).source,'explicit-too-loud-attenuate');
});

test('insufficient reliable bands stay neutral; mismatched ears are rejected',()=>{
 const r=calculateHear3ReferenceEq({ears:[ear('joint',()=>-95)]});
 assert.equal(r.offsetDb,null);
 assert.ok(gains(r).every(g=>g<=0));
 assert.throws(()=>calculateHear3ReferenceEq({ears:[ear('left',normal),ear('right',normal,{freqs:[60,250,910,3600,14000]})]}),/mismas frecuencias/);
 assert.throws(()=>calculateHear3ReferenceEq({ears:[ear('right',normal),ear('left',normal)]}),/izquierdo y derecho/);
 assert.throws(()=>calculateHear3ReferenceEq({ears:[ear('left',normal)]}),/conjunta/);
});

test('stereo preview plans one curve per ear with a shared pre-gain',()=>{
 const rows=[...F.map((f,i)=>({channel:'left',frequencyHz:f,gainDb:[0,0,0,9,0][i]})),
  ...F.map(f=>({channel:'right',frequencyHz:f,gainDb:0}))];
 const plan=planHear3PreviewFilters(rows);
 assert.equal(plan.stereo,true);
 assert.equal(plan.channels.length,2);
 assert.equal(plan.bands.length,10);
 assert.ok(plan.preGainDb<=-(plan.modelledPeakDb+1)+1e-9);
 assert.throws(()=>planHear3PreviewFilters([...rows.slice(5),...rows.slice(0,5)]),/izquierda y otra derecha/);
});
