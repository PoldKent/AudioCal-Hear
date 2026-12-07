import test from 'node:test';
import assert from 'node:assert/strict';
import {createSweepPlan,hear3SweepEvidence,frequencyAtSweepTime} from '../src/hear3/sweep-planner.mjs';
import {estimateHear3Threshold} from '../src/hear3/threshold-estimator.mjs';
import {createHear3HoldTracker} from '../src/hear3/hold-tracker.mjs';

const plan=createSweepPlan({minHz:60,maxHz:14000,durationSeconds:20});
const bands=[60,230,910,3600,14000].map(f=>({id:'b'+f,frequencyHz:f}));
const timeAt=f=>{let lo=0,hi=20;for(let i=0;i<50;i++){const m=(lo+hi)/2;if(frequencyAtSweepTime(plan,m)<f)lo=m;else hi=m;}return hi;};

test('the constant-level sweep becomes weak yes/no evidence per test frequency',()=>{
 // Held from just above 60 Hz, released near 6 kHz (14 kHz not heard).
 const events=[{elapsedSeconds:timeAt(100),heard:true},{elapsedSeconds:timeAt(6000),heard:false}];
 const ev=hear3SweepEvidence({plan,events,bands,levelDbfs:-40,startHeard:false});
 const at=f=>ev.find(e=>e.frequencyHz===f);
 assert.equal(at(60),undefined);                      // too close to the start and to the first press
 assert.equal(at(230).response,'heard');assert.equal(at(910).response,'heard');assert.equal(at(3600).response,'heard');
 assert.equal(at(14000).response,'not-heard');
 for(const e of ev){assert.equal(e.digitalLevelDbfs,-40);assert.equal(e.weight,0.5);}
 // Binaural: the sweep played to both ears, only "not heard" counts per ear.
 const bin=hear3SweepEvidence({plan,events,bands,levelDbfs:-40,startHeard:false,binaural:true});
 assert.deepEqual(bin.map(e=>e.frequencyHz),[14000]);
 // A change right at a band leaves that band out (reaction time).
 const near=hear3SweepEvidence({plan,events:[{elapsedSeconds:timeAt(900),heard:true}],bands,levelDbfs:-40,startHeard:false});
 assert.equal(near.find(e=>e.frequencyHz===910),undefined);
 // Stopped early at about 1 kHz: nothing about 3.6 kHz or 14 kHz.
 const early=hear3SweepEvidence({plan,events,bands,levelDbfs:-40,startHeard:false,untilSeconds:timeAt(1100)});
 assert.ok(early.every(e=>e.frequencyHz<1100));
 // No marks and no start state: nothing.
 assert.deepEqual(hear3SweepEvidence({plan,events:[],bands,levelDbfs:-40}),[]);
});

test('weighted evidence moves the estimate less than a full answer',()=>{
 const range={minDbfs:-100,maxDbfs:-12};
 const base=[{digitalLevelDbfs:-70,response:'heard'},{digitalLevelDbfs:-80,response:'not-heard'},{digitalLevelDbfs:-75,response:'heard'}];
 const plain=estimateHear3Threshold({observations:base,range});
 const full=estimateHear3Threshold({observations:[...base,{digitalLevelDbfs:-72,response:'not-heard'}],range});
 const half=estimateHear3Threshold({observations:[...base,{digitalLevelDbfs:-72,response:'not-heard',weight:0.5}],range});
 assert.ok(full.thresholdDbfs>half.thresholdDbfs&&half.thresholdDbfs>plain.thresholdDbfs,
  `${plain.thresholdDbfs} < ${half.thresholdDbfs} < ${full.thresholdDbfs}`);
 assert.throws(()=>estimateHear3Threshold({observations:[{digitalLevelDbfs:-70,response:'heard',weight:2}],range}),/Peso/);
});

test('the guided map follows the measured curve and the listener moves only the offset',()=>{
 const range={minDbfs:-100,maxDbfs:-12};
 const guide=f=>-80+10*Math.log2(f/1000);           // rises 10 dB per octave
 const t=createHear3HoldTracker({mode:'sweep',minHz:200,maxHz:10000,range,startDbfs:-12,guideDbfs:guide});
 const s0=t.snapshot();
 assert.ok(Math.abs(s0.levelDbfs-(guide(200)+10))<0.2,String(s0.levelDbfs));   // starts 10 dB above the curve, not at −12
 // Releasing for 1 s raises the offset; the level follows the curve as the frequency rises.
 let s=s0;for(let i=0;i<20;i++)s=t.tick(0.05,false);
 assert.ok(Math.abs(s.levelDbfs-(guide(s.frequencyHz)+10+6))<0.6,`${s.levelDbfs} vs ${guide(s.frequencyHz)+16}`);
 assert.throws(()=>createHear3HoldTracker({mode:'fixed',frequencies:[1000],range,guideDbfs:guide}),/Guía/);
});
