import test from 'node:test';
import assert from 'node:assert/strict';
import {planHear3TestFrequencies,mapHear3EqToBands,estimateHear3TestMinutes,HEAR3_TEST_MODES,
 hear3ModeFromOptions,HEAR3_TEST_LADDER} from '../src/hear3/test-frequency-plan.mjs';
import {resolveHear3GraphicBandLayout} from '../src/hear3/eq-band-layouts.mjs';
import {calculateHear3ReferenceEq,HEAR3_REFERENCE_MIN_CHANGE_DB} from '../src/hear3/reference-hearing-eq.mjs';

const hz=list=>list.map(x=>x.frequencyHz);
const layout=p=>resolveHear3GraphicBandLayout({preset:p}).map(b=>b.frequencyHz);

test('tested frequencies are fixed audiometric points covering the equalizer range',()=>{
 assert.deepEqual(hz(planHear3TestFrequencies({mode:'quick',eqFrequencies:layout('android-5')})),[63,250,1000,4000,12000]);
 assert.deepEqual(hz(planHear3TestFrequencies({mode:'precise',eqFrequencies:layout('android-5')})),
  [63,125,250,500,1000,2000,3000,4000,6000,8000,12000]);
 // A 31-band and a 10-band equalizer are measured the same way.
 assert.deepEqual(hz(planHear3TestFrequencies({mode:'quick',eqFrequencies:layout('31')})),
  hz(planHear3TestFrequencies({mode:'quick',eqFrequencies:layout('10')})));
 // A narrow equalizer still gets at least three points.
 assert.deepEqual(hz(planHear3TestFrequencies({mode:'quick',eqFrequencies:[1000,1200]})),[500,1000,2000]);
 for(const f of hz(planHear3TestFrequencies({mode:'precise',eqFrequencies:layout('31')})))
  assert.ok(HEAR3_TEST_LADDER.includes(f));
 assert.throws(()=>planHear3TestFrequencies({mode:'ultra',eqFrequencies:[1000]}),/Modo/);
});

test('duration estimates: quick ≈4 min for both ears, precise longer',()=>{
 assert.equal(estimateHear3TestMinutes({mode:'quick',frequencies:5,ears:2}),4);
 assert.ok(estimateHear3TestMinutes({mode:'precise',frequencies:11,ears:2})>=10);
 assert.equal(estimateHear3TestMinutes({mode:'quick',frequencies:1,ears:1}),1);
});

test('modes are recognized from saved exam options',()=>{
 assert.equal(hear3ModeFromOptions(HEAR3_TEST_MODES.quick),'quick');
 assert.equal(hear3ModeFromOptions({...HEAR3_TEST_MODES.precise,initialDbfs:-60}),'precise');
 assert.equal(hear3ModeFromOptions({strategy:'bracket'}),null);
});

test('gains are interpolated on a log axis per ear and held flat beyond the tested range',()=>{
 const rows=[
  {channel:'left',frequencyHz:250,gainDb:0,source:'reference-deviation',confidence:'high'},
  {channel:'left',frequencyHz:1000,gainDb:4,source:'reference-deviation',confidence:'medium'},
  {channel:'left',frequencyHz:4000,gainDb:8,source:'reference-deviation',confidence:'high'},
  {channel:'right',frequencyHz:250,gainDb:2,source:'reference-deviation',confidence:'high'},
  {channel:'right',frequencyHz:1000,gainDb:2,source:'reference-deviation',confidence:'high'},
  {channel:'right',frequencyHz:4000,gainDb:2,source:'reference-deviation',confidence:'high'},
 ];
 const out=mapHear3EqToBands({rows,eqFrequencies:[60,500,1000,2000,14000],limits:{boostDb:12,cutDb:8}});
 const left=out.filter(r=>r.channel==='left'),right=out.filter(r=>r.channel==='right');
 assert.deepEqual(hz(left),[60,500,1000,2000,14000]);
 assert.deepEqual(left.map(r=>r.gainDb),[0,2,4,6,8]);
 assert.equal(left[0].source,'held-from-nearest-test');
 assert.equal(left[1].source,'interpolated');
 assert.equal(left[1].confidence,'medium');
 assert.equal(left[2].source,'reference-deviation');
 assert.ok(right.every(r=>r.gainDb===2));
 const capped=mapHear3EqToBands({rows:[{channel:'joint',frequencyHz:1000,gainDb:12,source:'x'}],
  eqFrequencies:[1000],limits:{boostDb:8,cutDb:6}});
 assert.equal(capped[0].gainDb,8);
});

test('a "too loud" report keeps a cut at the nearby equalizer band',()=>{
 const rows=[
  {channel:'joint',frequencyHz:1000,gainDb:0,source:'reference-deviation',confidence:'high'},
  {channel:'joint',frequencyHz:4000,gainDb:-1,source:'explicit-too-loud-attenuate',confidence:'subjective-single-response'},
  {channel:'joint',frequencyHz:8000,gainDb:3,source:'reference-deviation',confidence:'high'},
 ];
 const out=mapHear3EqToBands({rows,eqFrequencies:[1000,3600,6000],limits:{boostDb:12,cutDb:8}});
 assert.equal(out[1].source,'explicit-too-loud-attenuate');
 assert.ok(out[1].gainDb<=-1);
 assert.notEqual(out[2].source,'explicit-too-loud-attenuate');   // 6 kHz is more than ½ octave away
});

test('deviations smaller than the test margin are not recommended',()=>{
 assert.equal(HEAR3_REFERENCE_MIN_CHANGE_DB,2);
 const range={minDbfs:-80,maxDbfs:-42};let n=0;
 const band=(f,t)=>({id:'b'+f,frequencyHz:f,observations:[[t+2,'heard'],[t-2,'not-heard'],[t+1,'heard'],[t-1,'not-heard']]
  .map(([d,r])=>({toneId:'t'+(++n),frequencyHz:f,digitalLevelDbfs:d,channel:'joint',response:r,provenance:'user-response'}))});
 // ISO-shaped thresholds; 1 kHz is 2 dB worse (too small to act on), 4 kHz is 12 dB worse.
 const bands=[band(250,-70+11.4-2.4),band(1000,-70+2),band(4000,-70-5.4-2.4+12),band(8000,-70+12.6-2.4)];
 const observations=bands.flatMap(b=>b.observations);
 const r=calculateHear3ReferenceEq({ears:[{channel:'joint',
  examSnapshot:{status:'completed',channel:'joint',bands,authorizedDigitalRangeDbfs:range},
  sessionSnapshot:{status:'completed',authorizedDigitalRangeDbfs:range,invalidatedToneIds:[],observations}}]});
 const at=f=>r.rows.find(x=>x.frequencyHz===f);
 assert.equal(at(1000).gainDb,0);
 assert.equal(at(1000).source,'within-measurement-margin');
 assert.ok(at(4000).gainDb>=5,String(at(4000).gainDb));
});

test('each recommended value carries its margin through mapping and the guide',async()=>{
 const {planHear3EqGuide}=await import('../src/hear3/eq-apply-guide.mjs');
 const rows=[{channel:'left',frequencyHz:1000,gainDb:4,source:'reference-deviation',marginDb:1},
  {channel:'left',frequencyHz:4000,gainDb:8,source:'reference-deviation',marginDb:2.5},
  {channel:'right',frequencyHz:1000,gainDb:2,source:'reference-deviation',marginDb:1.5},
  {channel:'right',frequencyHz:4000,gainDb:6,source:'reference-deviation',marginDb:2}];
 const mapped=mapHear3EqToBands({rows,eqFrequencies:[500,2000,8000],limits:{boostDb:12,cutDb:8}});
 assert.deepEqual(mapped.filter(r=>r.channel==='left').map(r=>r.marginDb),[1,2.5,2.5]);
 const single=planHear3EqGuide({rows:mapped});
 assert.deepEqual(single.map(s=>s.marginDb),[1.5,2.5,2.5]);
});

test('in-between bands follow a smooth, shape-preserving curve (no overshoot)',async()=>{
 const {hear3SmoothCurveAt}=await import('../src/hear3/test-frequency-plan.mjs');
 const pts=list=>list.map(([f,g])=>({frequencyHz:f,gainDb:g}));
 // Exact at the tested frequencies.
 const p=pts([[63,2],[250,0],[1000,0],[4000,6],[12000,8]]);
 for(const q of p)assert.ok(Math.abs(hear3SmoothCurveAt(p,q.frequencyHz)-q.gainDb)<1e-9);
 // A flat stretch stays flat (no ripple from the neighbours).
 assert.ok(Math.abs(hear3SmoothCurveAt(p,500))<1e-9);
 // Collinear points (on log frequency) give the straight line.
 const line=pts([[250,0],[1000,2],[4000,4]]);
 assert.ok(Math.abs(hear3SmoothCurveAt(line,2000)-3)<1e-9);
 // Never outside the two neighbouring measurements, for random curves.
 let seed=7;const r=()=>((seed=(seed*16807)%2147483647)/2147483647);
 for(let k=0;k<200;k++){
  const q=pts([[63,r()*12-6],[250,r()*12-6],[1000,r()*12-6],[4000,r()*12-6],[12000,r()*12-6]]);
  for(let f=64;f<12000;f*=1.13){
   const i=q.findIndex(x=>x.frequencyHz>f);
   const lo=Math.min(q[i-1].gainDb,q[i].gainDb)-1e-9,hi=Math.max(q[i-1].gainDb,q[i].gainDb)+1e-9;
   const v=hear3SmoothCurveAt(q,f);
   assert.ok(v>=lo&&v<=hi,JSON.stringify({f,v,lo,hi}));
  }
 }
 // A rising high end is followed rather than cut straight across (2 kHz between 1 kHz = 0 and 4 kHz = 6).
 const v=hear3SmoothCurveAt(p,2000);
 assert.ok(v>0&&v<6);
});
