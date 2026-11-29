import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHear3NoiseFrames,isHear3NoiseSpike,openHear3NoiseMeter,HEAR3_NOISE_LIMITS}
 from '../src/hear3/ambient-noise-meter.mjs';
import {createHear3AudioSession} from '../src/hear3/audio-session-controller.mjs';
import {createHear3AdaptiveDiscreteExam,HEAR3_MAX_NOISE_DISCARDS} from '../src/hear3/adaptive-discrete-exam.mjs';
import {createSweepPlan,planSweepConfirmations} from '../src/hear3/sweep-planner.mjs';

const frames=(level,bands={})=>Array.from({length:10},()=>({levelDbfs:level,bands}));

test('noise verdict: quiet, acceptable or too noisy, with the dominant band',()=>{
 assert.equal(analyzeHear3NoiseFrames(frames(-85)).verdict,'quiet');
 assert.equal(analyzeHear3NoiseFrames(frames(-66)).verdict,'acceptable');
 const noisy=analyzeHear3NoiseFrames(frames(-50,{125:-55,250:-60,1000:-70}));
 assert.equal(noisy.verdict,'noisy');
 assert.equal(noisy.dominantBandHz,125);
 assert.equal(noisy.lowFrequencyNoise,true);
 assert.equal(analyzeHear3NoiseFrames(frames(-85),{reliable:false}).reliable,false);
 assert.throws(()=>analyzeHear3NoiseFrames([{levelDbfs:-80}]),/corta/);
});

test('a short burst counts as noise only when clearly above the background',()=>{
 assert.equal(isHear3NoiseSpike(-80,-85),false);
 assert.equal(isHear3NoiseSpike(-60,-85),true);
 assert.equal(isHear3NoiseSpike(-70,-85),false,'must also be loud enough to mask a tone');
 assert.equal(HEAR3_NOISE_LIMITS.spikeDb,10);
});

test('the meter asks for raw audio, closes the microphone and reports reliability',async()=>{
 let stopped=0,closed=0,constraints=null;
 const env={
  setTimeout:(fn)=>{fn();return 0;},
  navigator:{mediaDevices:{async getUserMedia(c){constraints=c;return {
   getAudioTracks:()=>[{getSettings:()=>({autoGainControl:false,noiseSuppression:false})}],
   getTracks:()=>[{stop(){stopped++;}}]};}}},
  AudioContext:class{constructor(){this.state='running';this.sampleRate=48000;}
   createMediaStreamSource(){return {connect(){}};}
   createAnalyser(){return {fftSize:4096,frequencyBinCount:2048,
    getFloatFrequencyData(a){a.fill(-120);},getFloatTimeDomainData(a){a.fill(0.0001);}};}
   close(){closed++;}},
 };
 const r=await openHear3NoiseMeter({env,durationMs:500});
 assert.deepEqual(constraints.audio,{echoCancellation:false,noiseSuppression:false,autoGainControl:false});
 assert.equal(r.verdict,'quiet');
 assert.equal(r.reliable,true);
 assert.equal(stopped,1);assert.equal(closed,1);
 await assert.rejects(openHear3NoiseMeter({env:{navigator:{}}}),/micrófono/);
});

test('a "not heard" during room noise is retired and repeated at the same level, at most 3 times',async()=>{
 let active=null;
 const controller=createHear3AudioSession({profileId:'n',minDbfs:-80,maxDbfs:-42,adapterFactory:()=>({
  async playTone(t){active=t.toneId;return {started:true,toneId:t.toneId};},stop(){},
  getStatus(){return {activeToneId:active,contextState:'running',visible:true};},async dispose(){}})});
 const plan=planSweepConfirmations(createSweepPlan({minHz:250,maxHz:4000,durationSeconds:20}),[],
  [{id:'a',frequencyHz:250},{id:'b',frequencyHz:1000}]);
 const exam=createHear3AdaptiveDiscreteExam({plan,sessionController:controller,initialDbfs:-60,durationSeconds:1,
  strategy:'bayesian',maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,catchTrials:false});
 const levels=[];
 for(let i=0;i<HEAR3_MAX_NOISE_DISCARDS+1;i++){
  const p=await exam.playNext({userInitiated:true});
  levels.push(p.tone.digitalLevelDbfs);
  const s=exam.answer('not-heard',{maskedByNoise:true});
  if(i<HEAR3_MAX_NOISE_DISCARDS)assert.equal(s.repeatedForNoise,true);
  else assert.equal(s.repeatedForNoise,undefined);
 }
 assert.deepEqual(levels.slice(0,HEAR3_MAX_NOISE_DISCARDS+1),Array(HEAR3_MAX_NOISE_DISCARDS+1).fill(-60));
 assert.equal(controller.getSession().invalidatedToneIds.length,HEAR3_MAX_NOISE_DISCARDS);
 assert.equal(exam.snapshot().bands[0].noiseDiscards,HEAR3_MAX_NOISE_DISCARDS);
 // "Heard" answers are never retired for noise.
 const p=await exam.playNext({userInitiated:true});
 assert.equal(exam.answer('heard',{maskedByNoise:true}).repeatedForNoise,undefined);
 void p;
 // Progress with retired answers still restores.
 const saved=exam.exportProgress();
 controller.interrupt({routeMayHaveChanged:false});
 const again=createHear3AdaptiveDiscreteExam({plan,sessionController:controller,initialDbfs:-60,durationSeconds:1,
  strategy:'bayesian',maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,catchTrials:false,restoredProgress:saved});
 assert.deepEqual(again.snapshot().bands,exam.snapshot().bands);
});
