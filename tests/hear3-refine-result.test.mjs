import test from 'node:test';
import assert from 'node:assert/strict';
import {createHear3AudioSession} from '../src/hear3/audio-session-controller.mjs';
import {createHear3AdaptiveDiscreteExam} from '../src/hear3/adaptive-discrete-exam.mjs';
import {createSweepPlan,planSweepConfirmations} from '../src/hear3/sweep-planner.mjs';
import {seededRandom,createVirtualListener} from '../tools/simulate-threshold-precision.mjs';

const FREQS=[250,1000,4000,8000];
const OPTIONS={strategy:'bayesian',maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,catchTrials:true,pulsed:true};
function setup(){
 let active=null;
 const controller=createHear3AudioSession({profileId:'refine',minDbfs:-80,maxDbfs:-42,adapterFactory:()=>({
  async playTone(t){active=t.toneId;return {started:true,toneId:t.toneId};},stop(){active=null;return true;},
  getStatus(){return {activeToneId:active,contextState:'running',visible:true};},async dispose(){}})});
 const plan=planSweepConfirmations(createSweepPlan({minHz:250,maxHz:8000,durationSeconds:20}),[],
  FREQS.map(f=>({id:'b'+f,frequencyHz:f})));
 const options={plan,sessionController:controller,initialDbfs:-60,durationSeconds:1,...OPTIONS};
 return {controller,options,exam:createHear3AdaptiveDiscreteExam(options)};
}
async function runUntilDone(exam,listener,limit=200){
 let tones=0;
 for(let i=0;i<limit&&exam.snapshot().status!=='completed';i++){
  const p=await exam.playNext({userInitiated:true});tones++;
  exam.answer(listener.respond(p.tone));
 }
 return tones;
}
const thresholds={250:-62,1000:-60,4000:-55,8000:-20};          // 8 kHz: never heard (above the loudest level)
const listener=()=>createVirtualListener({thresholds,random:seededRandom(5),falseYes:0,lapse:0});

test('"Improve this result" adds answers to the chosen bands and tightens them; not-heard bands start over',async()=>{
 const {controller,options,exam}=setup();
 await runUntilDone(exam,listener());
 controller.finish();
 const before=exam.snapshot().bands;
 const b1k=before.find(b=>b.id==='b1000'),b8k=before.find(b=>b.id==='b8000');
 assert.equal(b8k.estimate.kind,'ceiling');
 const old1k=b1k.observations.filter(o=>!o.catchTrial).length;
 // Only finished bands can be chosen; the exam must be finished.
 assert.throws(()=>exam.refineBands({bandIds:['nope'],userConfirmed:true}),/finished frequencies/);
 const s=exam.refineBands({bandIds:['b1000'],replaceBandIds:['b8000'],userConfirmed:true});
 assert.equal(s.status,'paused');                                      // needs a new volume/route check
 assert.equal(s.currentBandId,'b1000');
 assert.equal(controller.getSession().routeCheckRequired,true);
 // Not-heard answers were retired (kept in the log), 1 kHz answers kept.
 const retired=new Set(controller.getSession().invalidatedToneIds);
 assert.ok(b8k.observations.filter(o=>!o.catchTrial).every(o=>retired.has(o.toneId)));
 assert.ok(b1k.observations.every(o=>!retired.has(o.toneId)));
 // Checkpoint in the middle of a refinement restores exactly.
 const saved=exam.exportProgress();
 const again=createHear3AdaptiveDiscreteExam({...options,restoredProgress:saved});
 assert.deepEqual(again.snapshot().bands,exam.snapshot().bands);
 exam.confirmRoute({userConfirmed:true});exam.resume({userInitiated:true});
 // Now the connection is fixed: 8 kHz is audible at -58.
 const fixed=createVirtualListener({thresholds:{...thresholds,8000:-58},random:seededRandom(9),falseYes:0,lapse:0});
 await runUntilDone(exam,fixed);
 const after=exam.snapshot().bands;
 const a1k=after.find(b=>b.id==='b1000'),a8k=after.find(b=>b.id==='b8000');
 assert.ok(a1k.observations.filter(o=>!o.catchTrial).length>=old1k+3,'at least 3 new answers');
 assert.ok(a1k.estimate.sdDbfs<=b1k.estimate.sdDbfs,'not less precise');
 assert.equal(a1k.refinements,1);assert.equal(a1k.refineFrom,undefined);
 assert.equal(a8k.estimate.kind,'estimate');
 assert.ok(Math.abs(a8k.estimate.thresholdDbfs+58)<=4,JSON.stringify(a8k.estimate));
 // Untouched bands keep their result.
 assert.deepEqual(after.find(b=>b.id==='b250'),before.find(b=>b.id==='b250'));
 // The finished, refined exam restores too.
 controller.finish();
 const done=createHear3AdaptiveDiscreteExam({...options,restoredProgress:exam.exportProgress()});
 assert.deepEqual(done.snapshot().bands,after);
 // And it can be refined again.
 exam.refineBands({bandIds:['b4000'],userConfirmed:true});
 assert.equal(exam.snapshot().currentBandId,'b4000');
});
