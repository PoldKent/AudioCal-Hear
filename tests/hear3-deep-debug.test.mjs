// Regressions found in the full review of 2026-12-23.
import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateHear3ReferenceEq} from '../src/hear3/reference-hearing-eq.mjs';
import {addHear3MapDetail} from '../src/hear3/hearing-map.mjs';
import {classifyHear3Microphone,pickHear3Microphone} from '../src/hear3/microphone-choice.mjs';
import {createSweepPlan,hear3SweepEvidence} from '../src/hear3/sweep-planner.mjs';
import {createHear3HoldAudio} from '../src/hear3/hold-audio.mjs';
import {createHear3EqPreviewPlayer} from '../src/hear3/eq-preview-player.mjs';
import {saveHear3FinishedTest,loadHear3FinishedTest,clearHear3FinishedTest,HEAR3_FINISHED_TEST_KEY,
 saveHear3SweepEvidence,loadHear3SweepEvidence} from '../src/hear3/finished-test-store.mjs';
import {isHear3StorageKey} from '../src/hear3/clear-hear-data.mjs';

const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};};
const range={minDbfs:-100,maxDbfs:-42};
const estimates=[[250,-75],[500,-82],[1000,-84],[2000,-86],[4000,-90]]
 .map(([frequencyHz,thresholdDbfs])=>({frequencyHz,kind:'estimate',thresholdDbfs,seDbfs:0.7,turns:6}));

test('a known headphone is removed from "heard at the floor" and "not heard" bounds too',()=>{
 const deviation=(kind,device)=>calculateHear3ReferenceEq({deviceCorrectionDb:f=>f===8000?device:0,
  ears:[{channel:'joint',range,holdResults:[...estimates,{frequencyHz:8000,kind,thresholdDbfs:kind==='floor'?-100:-42}]}]}).rows.at(-1).deviationDb;
 for(const kind of ['floor','ceiling']){
  assert.ok(Math.abs(deviation(kind,-10)-deviation(kind,0)-10)<0.01,kind);
  assert.ok(Math.abs(deviation(kind,10)-deviation(kind,0)+10)<0.01,kind);
 }
});

test('an estimate just outside the playable range still gives a result',()=>{
 // Tone test at the limit of the range, then the map: this used to stop
 // with "Umbral fuera de rango" and no result at all.
 const results=[...estimates,{frequencyHz:8000,kind:'estimate',thresholdDbfs:-40.5,seDbfs:2}];
 const eq=calculateHear3ReferenceEq({ears:[{channel:'joint',range,holdResults:results}]});
 assert.ok(eq.rows.at(-1).gainDb>0);
 const storage=memory();
 assert.equal(saveHear3FinishedTest(storage,{earMode:'joint',category:'speaker',testMode:'quick',initialLevel:-60,
  session:{range,ears:{joint:results},silentChecks:{total:0,falseHolds:0}}}),true);
 assert.equal(loadHear3FinishedTest(storage).session.ears.joint.at(-1).thresholdDbfs,-40.5);
 assert.throws(()=>calculateHear3ReferenceEq({ears:[{channel:'joint',range,holdResults:[...estimates,{frequencyHz:8000,kind:'estimate',thresholdDbfs:5}]}]}),/fuera de rango/);
});

test('map detail uses the same compensation as the measured bands (45 %, or 60 % at low volume)',()=>{
 const frequencies=[];for(let f=200;f<=10000;f*=2**(1/12))frequencies.push(Math.round(f));
 const curve=frequencies.map(f=>({frequencyHz:f,relativeDb:Math.abs(Math.log2(f/2000))<0.2?10:0,n:3}));
 const rows=[{channel:'joint',frequencyHz:2000,gainDb:0,source:'interpolated'}];
 const base={rows,curves:{joint:curve},measured:{joint:[1000,4000]},limits:{boostDb:12,cutDb:8}};
 assert.equal(addHear3MapDetail(base)[0].gainDb,4.5);
 assert.equal(addHear3MapDetail({...base,boostRatio:0.6})[0].gainDb,6);
});

test('a microphone is "built-in" only when its name says so',()=>{
 for(const l of ['Microphone (Blue Yeti Nano)','Headphones (WH-1000)','USB Microphone'])assert.equal(classifyHear3Microphone(l),'other',l);
 for(const l of ['iPhone Microphone','Phone microphone','Microphone Array (Realtek)'])assert.equal(classifyHear3Microphone(l),'built-in',l);
 const list=['Microphone (USB Capture)','Microphone Array (Realtek)'].map((label,i)=>({deviceId:'m'+i,label,kind:classifyHear3Microphone(label),isDefault:false}));
 assert.equal(pickHear3Microphone(list).deviceId,'m1');
});

test('a sweep where nobody pressed says nothing',()=>{
 const plan=createSweepPlan({minHz:60,maxHz:14000,durationSeconds:20});
 const bands=[60,230,910,3600,14000].map(f=>({id:'b'+f,frequencyHz:f}));
 assert.deepEqual(hear3SweepEvidence({plan,events:[],bands,levelDbfs:-60,startHeard:false,untilSeconds:20}),[]);
});

function audioEnv({state='running',resume=async function(){this.state='running';}}={}){
 const env={contexts:[],oscillators:0,document:new EventTarget(),navigator:{mediaDevices:new EventTarget()}};
 env.document.hidden=false;
 const param=()=>({setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}});
 const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),pan:param(),start(){env.oscillators++;},stop(){}});
 env.AudioContext=class extends EventTarget{
  constructor(){super();this.state=state;this.currentTime=0;this.destination={};env.contexts.push(this);}
  resume(){return resume.call(this);}
  async close(){this.state='closed';}
  createOscillator(){return node();}createGain(){return node();}createStereoPanner(){return node();}
 };
 return env;
}
test('hold test audio: a call, a new output or a hidden page interrupts it',async()=>{
 for(const [reason,fire] of [
  ['context-suspended',env=>{env.contexts[0].state='interrupted';env.contexts[0].dispatchEvent(new Event('statechange'));}],
  ['devicechange',env=>env.navigator.mediaDevices.dispatchEvent(new Event('devicechange'))],
  ['hidden',env=>{env.document.hidden=true;env.document.dispatchEvent(new Event('visibilitychange'));}]]){
  const env=audioEnv(),seen=[];
  const audio=createHear3HoldAudio({env,range,channel:'left',onInterrupted:r=>seen.push(r)});
  assert.equal(await audio.start({frequencyHz:1000,levelDbfs:-60}),true);
  fire(env);
  assert.deepEqual(seen,[reason]);assert.equal(audio.isRunning(),false);
  fire(env);assert.equal(seen.length,1,'reported once');
 }
});
test('hold test audio: stop while the sound is still starting cancels it',async()=>{
 let release;
 const env=audioEnv({state:'suspended',resume(){return new Promise(r=>{release=()=>{this.state='running';r();};});}});
 const audio=createHear3HoldAudio({env,range});
 const starting=audio.start({frequencyHz:1000,levelDbfs:-60});
 audio.stop();release();
 assert.equal(await starting,false);
 assert.equal(env.oscillators,0);assert.equal(env.contexts[0].state,'closed');
});
test('hold test audio: a context that stays suspended is an error, not silence',async()=>{
 const env=audioEnv({state:'suspended',resume:async()=>{}});
 await assert.rejects(createHear3HoldAudio({env,range}).start({frequencyHz:1000,levelDbfs:-60}),/activo/);
 assert.equal(env.oscillators,0);
});

test('preview: a song stopped while it was starting never begins later',async()=>{
 let release,plays=0;
 const node=()=>({connect(){},gain:{setValueAtTime(){}},frequency:{setValueAtTime(){}},Q:{setValueAtTime(){}}});
 const env={URL:{createObjectURL:()=>'blob:x',revokeObjectURL(){}},AudioContext:class{
  constructor(){this.currentTime=0;this.sampleRate=48000;this.destination={};}
  createMediaElementSource(){return node();}createBiquadFilter(){return node();}createGain(){return node();}
  resume(){return new Promise(r=>{release=r;});}async close(){}}};
 const player=createHear3EqPreviewPlayer({env,audio:{pause(){},async play(){plays++;}}});
 player.loadFile({name:'a.mp3',size:10,type:'audio/mpeg'});
 player.setEq([{frequencyHz:100,gainDb:2},{frequencyHz:1000,gainDb:0}]);
 const starting=player.play({userInitiated:true});
 player.stop();release();
 assert.equal(await starting,false);assert.equal(plays,0);assert.equal(player.getState().state,'ready');
 const again=player.play({userInitiated:true});release();
 assert.equal(await again,true);assert.equal(plays,1);
});

const finished=()=>({earMode:'binaural',category:'headphones',testMode:'quick',initialLevel:-60,
 session:{range,freqs:[250],mode:'quick',ears:{left:estimates,right:estimates},loud:{left:[4000],right:[]},
  catchSummary:{catchTrials:10,falseYes:1},silentChecks:{total:4,falseHolds:0},retest:{diffDb:1.5,maxDb:7,ok:true,channel:'left',ears:[]},
  map:{turns:{left:[{levelDbfs:-70,frequencyHz:300,t:1,direction:'up'}],right:[{levelDbfs:-71,frequencyHz:310,t:1,direction:'down'}]},
   silentChecks:{total:2,falseHolds:1}}}});
test('the last finished test is kept and read back; damaged data is ignored',()=>{
 const storage=memory();
 assert.equal(loadHear3FinishedTest(storage),null);
 assert.equal(saveHear3FinishedTest(storage,{...finished(),crossRefine:{replace:false,targets:{left:[1000],right:[]}}},123),true);
 const back=loadHear3FinishedTest(storage);
 assert.equal(back.savedAt,123);assert.equal(back.session.ears.right.length,5);
 assert.deepEqual(back.session.loud.left,[4000]);assert.equal(back.session.map.turns.left.length,1);
 assert.deepEqual(back.crossRefine,{replace:false,targets:{left:[1000],right:[]}});
 // The EQ is the same as before saving it.
 const eq=s=>calculateHear3ReferenceEq({ears:['left','right'].map(channel=>({channel,holdResults:s.ears[channel],range:s.range,loudFrequencies:s.loud[channel]}))}).rows.map(r=>r.gainDb);
 assert.deepEqual(eq(back.session),eq(finished().session));
 for(const bad of ['{','null','{"format":"x"}',JSON.stringify({...back,session:{...back.session,ears:{left:back.session.ears.left}}}),
  JSON.stringify({...back,session:{...back.session,range:{minDbfs:0,maxDbfs:-5}}})]){
  storage.setItem(HEAR3_FINISHED_TEST_KEY,bad);assert.equal(loadHear3FinishedTest(storage),null,bad.slice(0,30));
 }
 clearHear3FinishedTest(storage);assert.equal(storage.m.size,0);
 assert.ok(isHear3StorageKey(HEAR3_FINISHED_TEST_KEY),'«Borrar mis datos» removes it');
 assert.equal(saveHear3FinishedTest({setItem(){throw Error('full');}},finished()),false);
});
test('sweep marks survive a reload and are validated',()=>{
 const storage=memory(),list=[{frequencyHz:4000,digitalLevelDbfs:-60,response:'not-heard',weight:0.5,source:'sweep'}];
 saveHear3SweepEvidence(storage,list);
 assert.deepEqual(loadHear3SweepEvidence(storage),list);
 storage.setItem('hear3:sweep-evidence:v1','[{"frequencyHz":4000,"digitalLevelDbfs":-60,"response":"maybe","weight":0.5}]');
 assert.equal(loadHear3SweepEvidence(storage),null);
 saveHear3SweepEvidence(storage,null);assert.equal(storage.m.size,0);
});
