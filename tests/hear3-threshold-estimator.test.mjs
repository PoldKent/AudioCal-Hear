import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateHear3Threshold,chooseHear3NextLevel,isHear3ThresholdSettled,
 estimateHear3FalseYesRate} from '../src/hear3/threshold-estimator.mjs';
import {createHear3AudioSession} from '../src/hear3/audio-session-controller.mjs';
import {createHear3AdaptiveDiscreteExam} from '../src/hear3/adaptive-discrete-exam.mjs';
import {createSweepPlan,planSweepConfirmations} from '../src/hear3/sweep-planner.mjs';
import {createWebAudioToneAdapter} from '../src/hear3/web-audio-adapter.mjs';
import {compareStrategies} from '../tools/simulate-threshold-precision.mjs';

const R={minDbfs:-80,maxDbfs:-42};
const obs=list=>list.map(([d,r])=>({digitalLevelDbfs:d,response:r}));

test('a tight set of answers gives a precise estimate between heard and not heard',()=>{
 const e=estimateHear3Threshold({observations:obs([[-58,'heard'],[-62,'not-heard'],[-59,'heard'],[-61,'not-heard']]),range:R});
 assert.equal(e.kind,'estimate');
 assert.ok(Math.abs(e.thresholdDbfs+60)<=1,String(e.thresholdDbfs));
 assert.ok(e.sdDbfs<=3,String(e.sdDbfs));
 assert.ok(e.lowerDbfs<e.thresholdDbfs&&e.thresholdDbfs<e.upperDbfs);
});

test('one stray answer does not move the estimate like the old midpoint did',()=>{
 const clean=[[-50,'heard'],[-60,'heard'],[-66,'not-heard'],[-63,'heard'],[-65,'not-heard'],[-64,'heard']];
 const stray=[...clean,[-75,'heard']];   // one false "yes" far below
 const a=estimateHear3Threshold({observations:obs(clean),range:R});
 const b=estimateHear3Threshold({observations:obs(stray),range:R});
 assert.ok(Math.abs(a.thresholdDbfs-b.thresholdDbfs)<=2.5,a.thresholdDbfs+' vs '+b.thresholdDbfs);
});

test('heard at the quietest level is a floor; never heard at the loudest is a ceiling',()=>{
 const floor=estimateHear3Threshold({observations:obs([[-60,'heard'],[-70,'heard'],[-80,'heard'],[-80,'heard']]),range:R});
 assert.equal(floor.kind,'floor');
 const ceiling=estimateHear3Threshold({observations:obs([[-60,'not-heard'],[-50,'not-heard'],[-42,'not-heard'],[-42,'not-heard']]),range:R});
 assert.equal(ceiling.kind,'ceiling');
 assert.equal(estimateHear3Threshold({observations:obs([[-60,'heard']]),range:R}).kind,'inconclusive');
});

test('the next level stays inside the authorized range and moves toward the threshold',()=>{
 const first=chooseHear3NextLevel({observations:[],range:R});
 assert.ok(first>=-80&&first<=-42);
 const afterHeard=chooseHear3NextLevel({observations:obs([[-60,'heard']]),range:R});
 assert.ok(afterHeard<-60,String(afterHeard));
 const afterMiss=chooseHear3NextLevel({observations:obs([[-60,'not-heard']]),range:R});
 assert.ok(afterMiss>-60,String(afterMiss));
 const many=obs([[-42,'not-heard'],[-42,'not-heard'],[-42,'not-heard']]);
 assert.ok(chooseHear3NextLevel({observations:many,range:R})<=-42);
});

test('settling needs the minimum answers and stops at the maximum',()=>{
 const e=estimateHear3Threshold({observations:obs([[-58,'heard'],[-62,'not-heard'],[-59,'heard'],[-61,'not-heard']]),range:R});
 assert.equal(isHear3ThresholdSettled(e,{targetSdDb:3,minTrials:5,maxTrials:10}),false);
 assert.equal(isHear3ThresholdSettled(e,{targetSdDb:3,minTrials:3,maxTrials:10}),true);
 const vague=estimateHear3Threshold({observations:obs([[-60,'heard'],[-70,'not-heard']]),range:R});
 assert.equal(isHear3ThresholdSettled(vague,{targetSdDb:3,minTrials:2,maxTrials:2}),true);
});

test('false "yes" rate from catch trials starts at 5 % and rises with evidence',()=>{
 assert.equal(estimateHear3FalseYesRate({}),0.05);
 assert.ok(estimateHear3FalseYesRate({catchTrials:5,falseYes:3})>0.15);
 assert.throws(()=>estimateHear3FalseYesRate({catchTrials:1,falseYes:2}),/inválidas/);
});

function silentController(){
 let active=null;const played=[];
 const controller=createHear3AudioSession({profileId:'t',minDbfs:-80,maxDbfs:-42,
  adapterFactory:()=>({
   async playTone(tone){played.push(tone);active=tone.toneId;return {started:true,toneId:tone.toneId};},
   stop(){active=null;return true;},
   getStatus(){return {activeToneId:active,contextState:'running',visible:true};},
   async dispose(){},
  })});
 return {controller,played};
}
function bayesExam(controller,extra={}){
 const sweep=createSweepPlan({minHz:250,maxHz:4000,durationSeconds:20});
 const plan=planSweepConfirmations(sweep,[],[{id:'a',frequencyHz:250},{id:'b',frequencyHz:1000},{id:'c',frequencyHz:4000}]);
 return createHear3AdaptiveDiscreteExam({plan,sessionController:controller,initialDbfs:-60,
  durationSeconds:1,strategy:'bayesian',maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,
  catchTrials:true,pulsed:true,...extra});
}

test('Bayesian exam: one silent catch trial per band, pulsed tones, estimates with uncertainty',async()=>{
 const {controller,played}=silentController();
 const exam=bayesExam(controller);
 const truth={250:-62,1000:-70,4000:-55};
 while(exam.snapshot().status!=='completed'){
  const p=await exam.playNext({userInitiated:true});
  assert.equal(p.started,true);
  const heard=!p.tone.catchTrial&&p.tone.digitalLevelDbfs>=truth[p.tone.frequencyHz];
  exam.answer(heard?'heard':'not-heard');
 }
 const s=exam.snapshot();
 assert.equal(s.strategy,'bayesian');
 assert.deepEqual(s.catchSummary,{catchTrials:3,falseYes:0});
 assert.ok(played.every(t=>t.pulsed===true));
 assert.equal(played.filter(t=>t.silent).length,3);
 for(const band of s.bands){
  assert.equal(band.status,'estimated');
  assert.equal(band.estimate.kind,'estimate');
  assert.ok(Math.abs(band.estimate.thresholdDbfs-truth[band.frequencyHz])<=2,
   band.frequencyHz+': '+band.estimate.thresholdDbfs);
  assert.ok(band.observations.length<=9);
 }
 assert.equal(s.thresholdsEstimated,3);
});

test('Bayesian progress (with catch trials) survives export and restore',async()=>{
 const {controller}=silentController();
 const exam=bayesExam(controller);
 for(let i=0;i<5;i++){
  const p=await exam.playNext({userInitiated:true});
  exam.answer(!p.tone.catchTrial&&p.tone.digitalLevelDbfs>=-62?'heard':'not-heard');
 }
 const saved=exam.exportProgress();
 assert.equal(typeof saved.nextCatch,'boolean');
 controller.interrupt({routeMayHaveChanged:false});
 const restored=bayesExam(controller,{restoredProgress:saved});
 assert.equal(restored.snapshot().status,'paused');
 assert.deepEqual(restored.snapshot().bands,exam.snapshot().bands);
 // A different strategy cannot silently reinterpret the saved evidence.
 assert.throws(()=>bayesExam(controller,{restoredProgress:saved,targetSdDb:2}),/settings/);
});

test('catch trials need the Bayesian strategy; the bracket strategy keeps its old checkpoint shape',()=>{
 const {controller}=silentController();
 assert.throws(()=>bayesExam(controller,{strategy:'bracket'}),/Bayesian/);
 const sweep=createSweepPlan({minHz:250,maxHz:4000,durationSeconds:20});
 const plan=planSweepConfirmations(sweep,[],[{id:'a',frequencyHz:250},{id:'b',frequencyHz:1000}]);
 const old=createHear3AdaptiveDiscreteExam({plan,sessionController:controller,initialDbfs:-60});
 assert.deepEqual(Object.keys(old.exportProgress().options),
  ['initialDbfs','maxTrialsPerBand','coarseStepDb','durationSeconds','channel']);
});

test('web audio: a catch trial schedules no sound and a test tone is pulsed',async()=>{
 const ramps=[];
 class Param{setValueAtTime(v,t){ramps.push(['set',v,t]);}linearRampToValueAtTime(v,t){ramps.push(['ramp',v,t]);}}
 const quiet={setValueAtTime(){},linearRampToValueAtTime(){}};
 const ctx={state:'running',currentTime:0,sampleRate:48000,destination:{},addEventListener(){},
  createOscillator:()=>({frequency:quiet,connect(){},disconnect(){},start(){},stop(){}}),
  createGain:()=>({gain:new Param(),connect(){},disconnect(){}})};
 const adapter=createWebAudioToneAdapter({createContext:()=>ctx,isVisible:()=>true,
  onToneEnded(){},onInterrupted(){}});
 const range={minDbfs:-80,maxDbfs:-42};
 await adapter.playTone({toneId:'s',frequencyHz:1000,digitalLevelDbfs:-60,authorizedDigitalRangeDbfs:range,
  durationSeconds:3,silent:true});
 assert.ok(ramps.every(([,v])=>v===0),'silent trial never raises the gain');
 ramps.length=0;
 await adapter.playTone({toneId:'p',frequencyHz:1000,digitalLevelDbfs:-60,authorizedDigitalRangeDbfs:range,
  durationSeconds:3,pulsed:true});
 const peaks=ramps.filter(([k,v])=>k==='ramp'&&v>0);
 assert.equal(peaks.length,7,'7 pulses of 250 ms in 3 s');
 assert.ok(ramps.filter(([k,v])=>k==='ramp'&&v===0).length===7);
});

test('simulated listeners: the Bayesian search leaves almost no band unusable and repeats within 5 dB',async()=>{
 const out=await compareStrategies({runs:12,seed:3,strategies:[
  {name:'old',strategy:'bracket',options:{maxTrialsPerBand:7,coarseStepDb:6}},
  {name:'new',strategy:'bayesian',options:{maxTrialsPerBand:8,targetSdDb:3,minTrialsPerBand:3,catchTrials:true}},
 ]});
 assert.ok(out.new.unusable<=0.05,JSON.stringify(out.new));
 assert.ok(out.new.unusable<out.old.unusable,JSON.stringify(out));
 assert.ok(out.new.rmseDb<=4,JSON.stringify(out.new));
 assert.ok(out.new.retestDiffSdDb<=5,JSON.stringify(out.new));
 assert.ok(Math.abs(out.new.biasDb)<=1.5,JSON.stringify(out.new));
});

test('"not sure" is weak evidence near the threshold, never a full answer',()=>{
 const firm=estimateHear3Threshold({observations:obs([[-50,'heard'],[-62,'not-heard'],[-56,'heard']]),range:R});
 const withUnsure=estimateHear3Threshold({observations:obs([[-50,'heard'],[-62,'not-heard'],[-56,'heard'],[-58,'unsure']]),range:R});
 assert.equal(withUnsure.kind,'estimate');assert.equal(withUnsure.unsure,1);
 assert.ok(withUnsure.sdDbfs<firm.sdDbfs,'narrower');
 assert.ok(Math.abs(withUnsure.thresholdDbfs+58)<Math.abs(firm.thresholdDbfs+58),'pulled towards the doubtful level');
 // Only doubts: no estimate.
 assert.equal(estimateHear3Threshold({observations:obs([[-55,'unsure'],[-60,'unsure'],[-58,'unsure']]),range:R}).kind,'inconclusive');
 // One firm answer plus a doubt can settle on both sides.
 assert.equal(estimateHear3Threshold({observations:obs([[-50,'heard'],[-56,'unsure'],[-57,'unsure'],[-55,'unsure']]),range:R}).kind,'estimate');
});

test('the exam accepts "not sure" only in the Bayesian strategy, and it survives a checkpoint',async()=>{
 let active=null;
 const controller=()=>createHear3AudioSession({profileId:'u',minDbfs:-80,maxDbfs:-42,adapterFactory:()=>({
  async playTone(t){active=t.toneId;return {started:true,toneId:t.toneId};},stop(){},
  getStatus(){return {activeToneId:active,contextState:'running',visible:true};},async dispose(){}})});
 const plan=planSweepConfirmations(createSweepPlan({minHz:250,maxHz:4000,durationSeconds:20}),[],
  [{id:'a',frequencyHz:250},{id:'b',frequencyHz:1000}]);
 const bracket=createHear3AdaptiveDiscreteExam({plan,sessionController:controller(),initialDbfs:-60,durationSeconds:1});
 await bracket.playNext({userInitiated:true});
 assert.throws(()=>bracket.answer('unsure'),/Invalid response/);
 const c=controller();
 const options={plan,sessionController:c,initialDbfs:-60,durationSeconds:1,strategy:'bayesian',
  maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,catchTrials:false};
 const exam=createHear3AdaptiveDiscreteExam(options);
 await exam.playNext({userInitiated:true});
 exam.answer('unsure');
 await exam.playNext({userInitiated:true});
 exam.answer('heard');
 assert.deepEqual(exam.snapshot().bands[0].observations.map(o=>o.response),['unsure','heard']);
 const saved=exam.exportProgress();
 c.interrupt({routeMayHaveChanged:false});
 const again=createHear3AdaptiveDiscreteExam({...options,restoredProgress:saved});
 assert.deepEqual(again.snapshot().bands,exam.snapshot().bands);
});

test('in simulation, saying "not sure" instead of guessing makes the result more precise',async()=>{
 const strategies=[{name:'quick',strategy:'bayesian',options:{strategy:'bayesian',maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,catchTrials:true,pulsed:true,coarseStepDb:6}}];
 const guess=(await compareStrategies({runs:40,strategies})).quick;
 const unsure=(await compareStrategies({runs:40,listenerProfile:{unsure:0.6},strategies})).quick;
 assert.ok(unsure.rmseDb<guess.rmseDb,JSON.stringify({guess,unsure}));
 assert.ok(unsure.tonesPerBand<=guess.tonesPerBand+0.3);
});
