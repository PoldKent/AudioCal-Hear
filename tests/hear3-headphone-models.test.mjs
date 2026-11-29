import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHear3HeadphoneModels,searchHear3HeadphoneModels,hear3ModelCorrectionDb,createHear3ModelCorrection,
 addHear3FactoryCorrection,hear3BandWidthsOctaves,loadHear3HeadphoneModels} from '../src/hear3/headphone-models.mjs';
import {calculateHear3ReferenceEq,hear3NormalThresholdDb} from '../src/hear3/reference-hearing-eq.mjs';

const raw=JSON.parse(readFileSync(new URL('../data/opra-headphones-v1.json',import.meta.url),'utf8'));
const db=parseHear3HeadphoneModels(raw);

test('the OPRA-derived list is licensed, attributed and searchable',()=>{
 assert.equal(db.source.license,'CC BY-SA 4.0');
 assert.ok(db.models.length>5000);
 const hits=searchHear3HeadphoneModels(db,'liberty 2 pro');
 assert.equal(hits[0].fullName,'Anker Soundcore Liberty 2 Pro');
 assert.equal(hits[0].creator,'oratory1990');
 assert.deepEqual(searchHear3HeadphoneModels(db,'  '),[]);
 assert.ok(searchHear3HeadphoneModels(db,'sennheiser hd 600').some(m=>m.fullName==='Sennheiser HD 600'));
 assert.ok(readFileSync(new URL('../data/LICENSE-OPRA.md',import.meta.url),'utf8').includes('CC BY-SA 4.0'));
});

test('filters follow the audio cookbook: peak, low and high shelves',()=>{
 const peak={filters:[{type:'peak',frequencyHz:1000,gainDb:6,q:1}]};
 assert.ok(Math.abs(hear3ModelCorrectionDb(peak,1000)-6)<0.05);
 assert.ok(Math.abs(hear3ModelCorrectionDb(peak,100))<0.2);
 const low={filters:[{type:'lowShelf',frequencyHz:105,gainDb:-6,q:0.7}]};
 assert.ok(Math.abs(hear3ModelCorrectionDb(low,20)+6)<0.1);
 assert.ok(Math.abs(hear3ModelCorrectionDb(low,4000))<0.1);
 const high={filters:[{type:'highShelf',frequencyHz:10000,gainDb:4,q:0.7}]};
 assert.ok(Math.abs(hear3ModelCorrectionDb(high,20000)-4)<0.3);
 assert.deepEqual(hear3BandWidthsOctaves([250,500,1000]).map(x=>+x.toFixed(2)),[1,1,1]);
});

test('the correction is centred (shape only) and averaged over wide bands',()=>{
 const c=createHear3ModelCorrection({fullName:'X',creator:'t',filters:[{type:'peak',frequencyHz:3500,gainDb:8,q:6}]});
 assert.ok(Math.abs(c.atDb(1000))<0.5);
 assert.ok(c.atDb(3500)>7);
 assert.ok(c.bandDb(3500,1)<c.atDb(3500)/2,'a narrow peak is diluted in a one-octave band');
});

test('a known headphone is not counted twice: normal hearing gets only its factory correction',()=>{
 // Headphone plays +6 dB in the bass and −4 dB at 4 kHz (relative to neutral).
 const model={fullName:'Test',creator:'t',filters:[{type:'lowShelf',frequencyHz:150,gainDb:-6,q:0.7},
  {type:'peak',frequencyHz:4000,gainDb:4,q:1.4}]};
 const correction=createHear3ModelCorrection(model);
 const range={minDbfs:-80,maxDbfs:-42};let n=0;
 const freqs=[63,250,1000,4000,12000];
 // Normal ear through that headphone: thresholds shift by the device response (= −correction).
 const t=f=>-76+(hear3NormalThresholdDb(f)-hear3NormalThresholdDb(1000))+correction.atDb(f);
 const bands=freqs.map(f=>({id:'b'+f,frequencyHz:f,observations:[[t(f)+2,'heard'],[t(f)-2,'not-heard'],[t(f)+1,'heard'],[t(f)-1,'not-heard']]
  .map(([d,r])=>({toneId:'t'+(++n),frequencyHz:f,digitalLevelDbfs:Math.max(-80,Math.min(-42,d)),channel:'joint',response:r,provenance:'user-response'}))}));
 const ear={channel:'joint',examSnapshot:{status:'completed',channel:'joint',bands,authorizedDigitalRangeDbfs:range},
  sessionSnapshot:{status:'completed',authorizedDigitalRangeDbfs:range,invalidatedToneIds:[],observations:bands.flatMap(b=>b.observations)}};
 const withModel=calculateHear3ReferenceEq({ears:[ear],deviceCorrectionDb:f=>correction.atDb(f)});
 assert.ok(withModel.rows.every(r=>Math.abs(r.gainDb)<=0.5),'hearing part ≈ 0: '+withModel.rows.map(r=>r.gainDb));
 const rows=addHear3FactoryCorrection({rows:withModel.rows,correction,limits:withModel.limits});
 const at=f=>rows.find(r=>r.frequencyHz===f);
 assert.ok(at(63).gainDb<=-4,'bass cut from the factory correction: '+at(63).gainDb);
 assert.ok(at(4000).gainDb>=1.5,'4 kHz boost from the factory correction: '+at(4000).gainDb);
 assert.ok(rows.every(r=>typeof r.factoryDb==='number'));
});

test('the list is downloaded once and only on demand',async()=>{
 let calls=0;
 const fetchImpl=async()=>{calls++;return {ok:true,json:async()=>raw};};
 const a=await loadHear3HeadphoneModels({fetchImpl});
 const b=await loadHear3HeadphoneModels({fetchImpl});
 assert.equal(a,b);assert.ok(calls<=1);
});
