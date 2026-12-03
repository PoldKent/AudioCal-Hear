import test from 'node:test';
import assert from 'node:assert/strict';
import {createHear3HearingBaseline,validateHear3HearingBaseline,estimateHear3DeviceCorrection,
 saveHear3HearingBaseline,loadHear3HearingBaseline,removeHear3HearingBaseline,HEAR3_BASELINE_KEY,
 HEAR3_BASELINE_DEVICE_SHARE} from '../src/hear3/hearing-baseline.mjs';
import {calculateHear3ReferenceEq,hear3NormalThresholdDb} from '../src/hear3/reference-hearing-eq.mjs';
import {createHear3ModelCorrection} from '../src/hear3/headphone-models.mjs';

const RANGE={minDbfs:-80,maxDbfs:-42};
let n=0;
// One ear (joint) answering exactly at threshold t(f).
function ear(freqs,t){
 const bands=freqs.map(f=>({id:'b'+f,frequencyHz:f,observations:[[t(f)+2,'heard'],[t(f)-2,'not-heard'],[t(f)+1,'heard'],[t(f)-1,'not-heard']]
  .map(([d,r])=>({toneId:'t'+(++n),frequencyHz:f,digitalLevelDbfs:Math.max(-80,Math.min(-42,d)),channel:'joint',response:r,provenance:'user-response'}))}));
 return {channel:'joint',examSnapshot:{status:'completed',channel:'joint',bands,authorizedDigitalRangeDbfs:RANGE},
  sessionSnapshot:{status:'completed',authorizedDigitalRangeDbfs:RANGE,invalidatedToneIds:[],observations:bands.flatMap(b=>b.observations)}};
}
const PRECISE=[125,250,500,1000,2000,3000,4000,6000,8000];
const QUICK=[250,1000,4000,8000];
const iso=f=>hear3NormalThresholdDb(f)-hear3NormalThresholdDb(1000);
// The listener hears 4 kHz 10 dB worse than normal.
const hearing=f=>f>=3000&&f<=6000?10:0;

test('a baseline through known headphones lets the app estimate unknown headphones',()=>{
 // Reference headphones (known): +5 dB bass bump, so their correction cuts bass.
 const ref=createHear3ModelCorrection({fullName:'Ref',creator:'t',filters:[{type:'lowShelf',frequencyHz:200,gainDb:-5,q:0.7}]});
 const tRef=f=>-72+iso(f)+hearing(f)+ref.atDb(f);
 const draftRef=calculateHear3ReferenceEq({ears:[ear(PRECISE,tRef)],deviceCorrectionDb:f=>ref.atDb(f)});
 const baseline=createHear3HearingBaseline({draft:draftRef,mode:'precise',modelName:'Ref',now:1});
 assert.equal(baseline.ears.joint.length,PRECISE.length);
 const at=f=>baseline.ears.joint.find(p=>p.frequencyHz===f).db;
 assert.ok(at(4000)-at(1000)>=8,'baseline keeps the 4 kHz hearing loss');
 assert.ok(Math.abs(at(250)-at(1000))<=1.5,'and not the reference headphone bass');
 // Unknown headphones: 6 dB too quiet at 4 kHz (a dip). Measured with the quick test.
 const deviceSound=f=>f===4000?-6:0;
 const tNew=f=>-66+iso(f)+hearing(f)-deviceSound(f);
 const plain=calculateHear3ReferenceEq({ears:[ear(QUICK,tNew)]});
 const est=estimateHear3DeviceCorrection({draft:plain,baseline});
 assert.ok(est.estimated);
 assert.ok(Math.abs(est.atDb(4000)-6)<=1.5,'correction ≈ +6 dB at 4 kHz: '+est.atDb(4000));
 assert.ok(Math.abs(est.atDb(1000))<=1,'flat elsewhere: '+est.atDb(1000));
 // Only a share is applied to the equalizer bands.
 assert.ok(est.bandDb(4000,0.2)<=HEAR3_BASELINE_DEVICE_SHARE*est.atDb(4000)+0.1);
 // With the device removed, the hearing part equals the hearing loss again.
 const draft=calculateHear3ReferenceEq({ears:[ear(QUICK,tNew)],deviceCorrectionDb:est.atDb});
 const row=f=>draft.rows.find(r=>r.frequencyHz===f);
 assert.ok(row(4000).gainDb>=4,'hearing boost at 4 kHz kept (45 % of 10 dB): '+row(4000).gainDb);
});

test('baseline storage validates, saves, loads and deletes only its own key',()=>{
 const store=new Map();
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const b={format:'hear3-hearing-baseline-v1',createdAt:5,mode:'quick',modelName:'X',
  ears:{left:[{frequencyHz:250,db:0},{frequencyHz:1000,db:1},{frequencyHz:4000,db:6}]}};
 saveHear3HearingBaseline(b,storage);
 assert.ok(store.has(HEAR3_BASELINE_KEY));
 assert.deepEqual(loadHear3HearingBaseline(storage).ears.left[2],{frequencyHz:4000,db:6});
 store.set(HEAR3_BASELINE_KEY,'{"format":"x"}');
 assert.equal(loadHear3HearingBaseline(storage),null);
 removeHear3HearingBaseline(storage);
 assert.equal(store.has(HEAR3_BASELINE_KEY),false);
 assert.throws(()=>validateHear3HearingBaseline({...b,ears:{left:[{frequencyHz:5,db:0}]}}),/inválida/);
 assert.throws(()=>createHear3HearingBaseline({draft:{rows:[]},mode:'quick',modelName:'X'}),/fiables/);
});

test('a per-ear baseline also serves a single-curve test (average of both ears)',()=>{
 const baseline={format:'hear3-hearing-baseline-v1',createdAt:1,mode:'precise',modelName:'R',
  ears:{left:[{frequencyHz:250,db:0},{frequencyHz:1000,db:0},{frequencyHz:4000,db:4}],
   right:[{frequencyHz:250,db:0},{frequencyHz:1000,db:0},{frequencyHz:4000,db:8}]}};
 const plain=calculateHear3ReferenceEq({ears:[ear([250,1000,4000],f=>-66+iso(f)+(f===4000?6:0))]});
 const est=estimateHear3DeviceCorrection({draft:plain,baseline});
 assert.ok(Math.abs(est.atDb(4000))<=1.5,'average baseline (6) matches the measured 6: '+est.atDb(4000));
});
