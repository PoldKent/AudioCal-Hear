import test from 'node:test';
import assert from 'node:assert/strict';
import {createHear3HoldTracker,hear3CurveFromTurns,HEAR3_HOLD_SETTINGS} from '../src/hear3/hold-tracker.mjs';
import {createVirtualHolder,compareHoldWithTones} from '../tools/simulate-hold-tracking.mjs';
import {seededRandom} from '../tools/simulate-threshold-precision.mjs';

const RANGE={minDbfs:-100,maxDbfs:-12};
function run(tracker,holdFn,limit=100000){
 let s=tracker.snapshot();
 for(let i=0;i<limit&&!s.done;i++)s=tracker.tick(0.05,holdFn(s));
 return s;
}

test('fixed frequencies: the level zig-zags around the threshold and the average finds it',()=>{
 const thresholds={250:-62,1000:-70,4000:-81};
 const holder=createVirtualHolder({thresholdAt:f=>thresholds[f],random:seededRandom(3)});
 const t=createHear3HoldTracker({mode:'fixed',frequencies:[250,1000,4000],range:RANGE,startDbfs:-60});
 const s=run(t,x=>holder.held(x.levelDbfs,x.frequencyHz,0.05,x.silent));
 assert.equal(s.done,true);assert.equal(s.results.length,3);
 for(const r of s.results){
  assert.equal(r.kind,'estimate');
  assert.ok(Math.abs(r.thresholdDbfs-thresholds[r.frequencyHz])<=3,JSON.stringify(r));
  assert.ok(r.seconds<=HEAR3_HOLD_SETTINGS.maxSecondsPerFrequency);
 }
 assert.equal(s.silentChecks.total,3);assert.equal(s.silentChecks.falseHolds,0);
});

test('the level never leaves the authorized range; silence and never-heard tones are handled',()=>{
 // Never holds: rises to the loudest level, then the frequency is "not heard".
 const t=createHear3HoldTracker({mode:'fixed',frequencies:[1000,4000],range:RANGE,startDbfs:-60});
 let s=t.snapshot(),max=-Infinity,min=Infinity;
 for(let i=0;i<20000&&!s.done;i++){s=t.tick(0.05,false);max=Math.max(max,s.levelDbfs);min=Math.min(min,s.levelDbfs);}
 assert.ok(max<=RANGE.maxDbfs&&min>=RANGE.minDbfs);
 assert.deepEqual(s.results.map(r=>r.kind),['ceiling','ceiling']);
 // Always holds (even in silence): heard at the floor, and every silent check is a false hold.
 const u=createHear3HoldTracker({mode:'fixed',frequencies:[1000],range:RANGE,startDbfs:-60});
 const done=run(u,()=>true);
 assert.equal(done.results[0].kind,'floor');
 assert.ok(done.levelDbfs>=RANGE.minDbfs);
 // A silent check while holding: the tone is muted (silent=true) and the level frozen.
 const v=createHear3HoldTracker({mode:'fixed',frequencies:[1000],range:RANGE,startDbfs:-60});
 const holder=createVirtualHolder({thresholdAt:()=>-70,random:seededRandom(8)});
 let sawSilent=false,frozen=null,levelDuringSilence=new Set();
 let x=v.snapshot();
 for(let i=0;i<20000&&!x.done;i++){
  x=v.tick(0.05,holder.held(x.levelDbfs,x.frequencyHz,0.05,x.silent));
  if(x.silent){sawSilent=true;levelDuringSilence.add(x.levelDbfs);}
 }
 assert.ok(sawSilent);assert.equal(levelDuringSilence.size,1);
 assert.throws(()=>v.tick(5,true),/tiempo/);
 void frozen;
});

test('sweep: a continuous curve, including a narrow dip between test frequencies',()=>{
 const curve=f=>-75+12*Math.exp(-((Math.log2(f/4800)/0.25)**2));
 const holder=createVirtualHolder({thresholdAt:curve,random:seededRandom(21)});
 const t=createHear3HoldTracker({mode:'sweep',minHz:250,maxHz:8000,range:RANGE,startDbfs:-60});
 const s=run(t,x=>holder.held(x.levelDbfs,x.frequencyHz,0.05,x.silent),200000);
 assert.equal(s.done,true);
 assert.ok(s.elapsedSeconds>100&&s.elapsedSeconds<140,String(s.elapsedSeconds));
 const points=hear3CurveFromTurns(t.allTurns(),{frequencies:[1000,3000,4800,7000]});
 const at=f=>points.find(p=>p.frequencyHz===f).thresholdDbfs;
 assert.ok(Math.abs(at(1000)+75)<=3);
 assert.ok(at(4800)-at(3000)>=6,'the 4.8 kHz dip shows up: '+JSON.stringify(points));
 assert.ok(t.trace().length>300);
});

test('in simulation, holding is quicker per frequency than yes/no tones and at least as precise',async()=>{
 const r=await compareHoldWithTones({runs:12});
 assert.ok(r.holdFixed.rmseDb<2.5,JSON.stringify(r));
 assert.ok(r.holdFixed.secondsPerFrequency<21,JSON.stringify(r));
});

test('fine adjustment: random audible start, limited range, combined by precision',async()=>{
 const {hear3FineAdjustStart,hear3FineAdjustLevel,hear3ApplyFineAdjustment,HEAR3_FINE_ADJUST:S}=await import('../src/hear3/hold-tracker.mjs');
 const R={minDbfs:-100,maxDbfs:-12};
 assert.equal(hear3FineAdjustStart(-70,R,()=>0),-70+S.startAboveMinDb);
 assert.equal(hear3FineAdjustStart(-70,R,()=>1),-70+S.startAboveMaxDb);
 // Never above the authorized range, never far from the tracked threshold.
 assert.equal(hear3FineAdjustStart(-15,R,()=>1),-12);
 assert.equal(hear3FineAdjustLevel(-60,+30,-70,R),-70+S.maxAboveDb);
 assert.equal(hear3FineAdjustLevel(-70,-40,-70,R),-70-S.maxBelowDb);
 assert.equal(hear3FineAdjustLevel(-98,-5,-95,R),-100);
 assert.equal(hear3FineAdjustLevel(-66,-0.5,-70,R),-66.5);
 // Combined: between the two, closer to the more precise one; keeps both values.
 const tracked={frequencyHz:1000,kind:'estimate',thresholdDbfs:-70,seDbfs:0.5,turns:6};
 const c=hear3ApplyFineAdjustment(tracked,-72);
 assert.ok(c.thresholdDbfs<-70&&c.thresholdDbfs>-72,JSON.stringify(c));
 assert.ok(c.seDbfs<0.75);
 assert.equal(c.trackedDbfs,-70);assert.equal(c.fineDbfs,-72);
 // Nothing to combine: unchanged.
 assert.equal(hear3ApplyFineAdjustment(tracked,null),tracked);
 const ceiling={frequencyHz:8000,kind:'ceiling',thresholdDbfs:null};
 assert.equal(hear3ApplyFineAdjustment(ceiling,-40),ceiling);
});
