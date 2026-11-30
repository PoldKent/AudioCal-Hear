import test from 'node:test';
import assert from 'node:assert/strict';
import {addHear3RetestBand,mergeHear3RetestBand,summarizeHear3Retest,isHear3RetestBand,
 HEAR3_RETEST_ID} from '../src/hear3/retest-control.mjs';
import {createSweepPlan,planSweepConfirmations} from '../src/hear3/sweep-planner.mjs';
import {compareStrategies} from '../tools/simulate-threshold-precision.mjs';

const plan=planSweepConfirmations(createSweepPlan({minHz:63,maxHz:12000,durationSeconds:20}),[],
 [63,250,1000,4000,12000].map(f=>({id:'test-'+f,frequencyHz:f})));

test('the 1 kHz check is appended last, once, and only when 1 kHz is tested',()=>{
 const withRetest=addHear3RetestBand(plan);
 assert.equal(withRetest.initialOrder.length,6);
 assert.equal(withRetest.initialOrder.at(-1).id,HEAR3_RETEST_ID);
 assert.equal(withRetest.initialOrder.at(-1).frequencyHz,1000);
 assert.equal(addHear3RetestBand(withRetest),withRetest);
 const no1k=planSweepConfirmations(createSweepPlan({minHz:63,maxHz:12000,durationSeconds:20}),[],
  [63,250,4000].map(f=>({id:'t'+f,frequencyHz:f})));
 assert.equal(addHear3RetestBand(no1k),no1k);
});

const obs=(id,list)=>list.map(([d,r],i)=>({toneId:id+i,digitalLevelDbfs:d,response:r}));
const ear=(first,second,channel='joint')=>({channel,
 sessionSnapshot:{authorizedDigitalRangeDbfs:{minDbfs:-80,maxDbfs:-42},invalidatedToneIds:[]},
 examSnapshot:{bands:[{id:'test-250',frequencyHz:250,observations:[]},
  {id:'test-1000',frequencyHz:1000,observations:obs('a',first)},
  {id:HEAR3_RETEST_ID,frequencyHz:1000,observations:obs('b',second)}]}});
const around=t=>[[t+8,'heard'],[t-8,'not-heard'],[t+2,'heard'],[t-2,'not-heard'],[t+1,'heard'],[t-1,'not-heard']];

test('the two 1 kHz measurements are compared, and merged for the result',()=>{
 const same=summarizeHear3Retest([ear(around(-60),around(-61))],{mode:'precise'});
 assert.ok(same.ok&&same.diffDb<=2,JSON.stringify(same));
 const far=summarizeHear3Retest([ear(around(-60),around(-70),'left'),ear(around(-60),around(-60),'right')],{mode:'quick'});
 assert.equal(far.ok,false);assert.equal(far.channel,'left');assert.ok(far.diffDb>=7);
 assert.equal(summarizeHear3Retest([ear([[-50,'heard']],[[-50,'heard']])]),null);
 const merged=mergeHear3RetestBand(ear(around(-60),around(-61)).examSnapshot.bands);
 assert.equal(merged.length,2);assert.ok(!merged.some(isHear3RetestBand));
 assert.equal(merged[1].observations.length,12);
});

test('in simulation the same listener differs by more than the limit only rarely',async()=>{
 // Retest SD from the simulator (quick ≈3.5 dB) → |difference| > 7 dB in under ~10 % of cases.
 const r=(await compareStrategies({runs:40,strategies:[{name:'q',strategy:'bayesian',
  options:{strategy:'bayesian',maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,catchTrials:true,pulsed:true,coarseStepDb:6}}]})).q;
 assert.ok(r.retestDiffSdDb<4.5,JSON.stringify(r));
});
