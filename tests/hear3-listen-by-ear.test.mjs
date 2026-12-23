import test from 'node:test';
import assert from 'node:assert/strict';
import {planHear3PreviewFilters,createHear3EqPreviewPlayer,HEAR3_PREVIEW_MIN_FRAMES} from '../src/hear3/eq-preview-player.mjs';
import {planHear3MatchedLevels,hear3CurveLoudnessDb,hear3KWeightDb,HEAR3_LOUDNESS_HZ} from '../src/hear3/loudness-match.mjs';
import {createHear3BlindComparison,HEAR3_BLIND_ROUNDS} from '../src/hear3/blind-comparison.mjs';
import {addHear3Taste,hear3TasteDb,normalizeHear3Taste,loadHear3Taste,saveHear3Taste,HEAR3_TASTE_KEY} from '../src/hear3/eq-taste.mjs';
import {calculateHear3ReferenceEq,hear3NormalThresholdDb,hear3StrengthRatios,HEAR3_REFERENCE_STRENGTHS} from '../src/hear3/reference-hearing-eq.mjs';

const HZ=[60,230,910,3600,14000];
const curve=gains=>HZ.map((frequencyHz,i)=>({channel:'joint',frequencyHz,gainDb:gains[i]}));
const flat=curve([0,0,0,0,0]);

test('every compared curve is as loud as the others and never above its peak-safe level',()=>{
 const sets={off:flat,full:curve([2,0,0,9,12]),cut:curve([-6,-3,0,0,0])};
 for(const power of [null,HEAR3_LOUDNESS_HZ.map(f=>f<200?1:0.01),HEAR3_LOUDNESS_HZ.map(f=>f>2000?1:0.01)]){
  const levels=planHear3MatchedLevels({sets,power});
  const heard=Object.entries(levels).map(([,l])=>l.preGainDb+l.loudnessDb);
  assert.ok(Math.max(...heard)-Math.min(...heard)<0.03,'equal loudness: '+heard);
  for(const [name,rows] of Object.entries(sets)){
   assert.ok(levels[name].preGainDb<=planHear3PreviewFilters(rows).preGainDb+1e-9,name+' stays below clipping');
   assert.ok(levels[name].preGainDb<=0);
  }
  assert.ok(levels.full.preGainDb<levels.off.preGainDb,'the boosting curve is turned down');
 }
});
test('loudness depends on the song: treble boost matters more in a bright song',()=>{
 const plan=planHear3PreviewFilters(curve([0,0,0,9,9]));
 const dark=hear3CurveLoudnessDb(plan,{power:HEAR3_LOUDNESS_HZ.map(f=>f<300?1:1e-4)});
 const bright=hear3CurveLoudnessDb(plan,{power:HEAR3_LOUDNESS_HZ.map(f=>f>2000?1:1e-4)});
 assert.ok(dark<0.5&&bright>5,`${dark} ${bright}`);
 assert.equal(hear3CurveLoudnessDb(planHear3PreviewFilters(flat)),0);
 // An unusable spectrum falls back to typical music.
 assert.equal(hear3CurveLoudnessDb(plan,{power:[1,2]}),hear3CurveLoudnessDb(plan));
 // BS.1770: ≈0 dB at 1 kHz, about +4 dB in the treble, strong cut at 20 Hz.
 assert.ok(Math.abs(hear3KWeightDb(1000))<0.6&&Math.abs(hear3KWeightDb(10000)-4)<0.2&&hear3KWeightDb(20)<-10);
});
test('the two ears count together when each has its own curve',()=>{
 const both=[...curve([0,0,0,8,8]).map(r=>({...r,channel:'left'})),...flat.map(r=>({...r,channel:'right'}))];
 const one=hear3CurveLoudnessDb(planHear3PreviewFilters(curve([0,0,0,8,8])));
 const half=hear3CurveLoudnessDb(planHear3PreviewFilters(both));
 assert.ok(half>0&&half<one);
});

const seeded=seed=>()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
test('blind rounds are balanced, need both sides heard and hide the answer',()=>{
 for(let s=1;s<=50;s++){
  const t=createHear3BlindComparison({options:['full','off'],random:seeded(s)});
  let eqIsA=0;
  for(let i=0;i<HEAR3_BLIND_ROUNDS;i++){
   assert.throws(()=>t.answer('A'),/Escucha A y B/);
   const a=t.listen('A');
   assert.equal(t.getState().canAnswer,false);
   const b=t.listen('B');
   assert.notEqual(a,b);
   assert.equal(t.getState().canAnswer,true);
   assert.ok(!JSON.stringify(t.getState()).includes('full'),'the state never says which one plays');
   if(a==='full')eqIsA++;
   t.answer(a==='full'?'A':'B');
  }
  assert.equal(eqIsA,HEAR3_BLIND_ROUNDS/2);
  const r=t.result();
  assert.deepEqual([r.wins.full,r.wins.off,r.same,r.preferred],[8,0,0,'full']);
  assert.throws(()=>t.listen('A'));
 }
});
test('a clear preference needs 7 of 8; always pressing A or "no difference" never gives one',()=>{
 const play=choose=>{
  const t=createHear3BlindComparison({options:['full','off'],random:seeded(7)});
  for(let i=0;i<8;i++){const a=t.listen('A');t.listen('B');t.answer(choose(i,a));}
  return t.result();
 };
 const pick=(want,a)=>a===want?'A':'B';
 assert.equal(play((i,a)=>pick(i<7?'full':'off',a)).preferred,'full');
 assert.equal(play((i,a)=>pick(i<6?'full':'off',a)).preferred,null);
 assert.equal(play((i,a)=>pick(i<7?'off':'full',a)).preferred,'off');
 assert.equal(play(()=>'A').preferred,null);
 assert.deepEqual([play(()=>'same').same,play(()=>'same').preferred],[8,null]);
});

const ISO_HZ=[250,500,1000,2000,4000,8000];
const hold=dev=>[{channel:'joint',range:{minDbfs:-100,maxDbfs:-12},holdResults:ISO_HZ.map((f,i)=>
 ({frequencyHz:f,kind:'estimate',thresholdDbfs:hear3NormalThresholdDb(f)-75+dev[i],seDbfs:0.4,turns:8}))}];
const gains=(strength,opts)=>calculateHear3ReferenceEq({ears:hold([0,0,0,0,14,20]),deviceCategory:'speaker',
 ...hear3StrengthRatios(strength,opts)}).rows.map(r=>r.gainDb);
test('strength: the recommended one is the unchanged calculation, soft gives less and strong more',()=>{
 assert.deepEqual(hear3StrengthRatios(),{boostRatio:0.45,cutRatio:0.5});
 assert.deepEqual(hear3StrengthRatios('normal',{lowVolume:true}),{boostRatio:0.6,cutRatio:0.5});
 assert.deepEqual(hear3StrengthRatios('unknown'),hear3StrengthRatios());
 assert.deepEqual(gains('normal'),calculateHear3ReferenceEq({ears:hold([0,0,0,0,14,20]),deviceCategory:'speaker'}).rows.map(r=>r.gainDb));
 const [soft,normal,strong]=['soft','normal','strong'].map(s=>gains(s)[4]);
 assert.ok(soft<normal&&normal<strong,`${soft} ${normal} ${strong}`);
 for(const s of Object.values(HEAR3_REFERENCE_STRENGTHS))assert.ok(s.boostLowVolume>=s.boost&&s.boostLowVolume<=0.7,'never close to a full compensation');
 assert.ok(gains('strong',{lowVolume:true}).every(g=>g<=8),'device limit kept');
});

test('taste adds broad bass and treble inside the limits and never raises a "too loud" band',()=>{
 const limits={boostDb:12,cutDb:8};
 const rows=curve([0,0,0,9,11]);
 assert.equal(addHear3Taste({rows,taste:{bassDb:0,trebleDb:0},limits}),rows);
 const out=addHear3Taste({rows,taste:{bassDb:4,trebleDb:4},limits}).map(r=>r.gainDb);
 assert.equal(out[0],4);assert.ok(out[2]<=0.5);assert.equal(out[4],12);
 const less=addHear3Taste({rows,taste:{bassDb:-6,trebleDb:0},limits}).map(r=>r.gainDb);
 assert.ok(less[0]<=-5.5&&less[3]===9);
 const loud=rows.map((r,i)=>i===4?{...r,gainDb:-1,source:'explicit-too-loud-attenuate'}:r);
 assert.equal(addHear3Taste({rows:loud,taste:{bassDb:0,trebleDb:6},limits})[4].gainDb,-1);
 assert.ok(addHear3Taste({rows:loud,taste:{bassDb:0,trebleDb:-3},limits})[4].gainDb<-1);
 assert.ok(out.every(g=>Number.isInteger(g*2)));
 assert.ok(Math.abs(hear3TasteDb(250,{bassDb:6})-3)<1e-9);
});
test('taste is cleaned, remembered under a Hear key and forgotten when neutral',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 assert.deepEqual(normalizeHear3Taste({strength:'x',bassDb:99,trebleDb:'3'}),{strength:'normal',bassDb:6,trebleDb:0});
 saveHear3Taste(storage,normalizeHear3Taste({strength:'soft',bassDb:2,trebleDb:-1}));
 assert.deepEqual(loadHear3Taste(storage),{strength:'soft',bassDb:2,trebleDb:-1});
 saveHear3Taste(storage,normalizeHear3Taste(null));
 assert.equal(data.has(HEAR3_TASTE_KEY),false);
 data.set(HEAR3_TASTE_KEY,'{broken');
 assert.equal(loadHear3Taste(storage).strength,'normal');
});

test('the player reads the song spectrum before the EQ, tells once when it is ready and forgets it with another song',async()=>{
 const param=()=>({setValueAtTime(){}}),node=extra=>({connect(){},...extra});
 class Context{
  sampleRate=48000;currentTime=0;destination=node();
  createMediaElementSource(){return node();}createGain(){return node({gain:param()});}
  createBiquadFilter(){return node({frequency:param(),Q:param(),gain:param()});}
  createAnalyser(){return node({fftSize:0,frequencyBinCount:4096,getFloatFrequencyData(a){a.fill(-200);a.fill(-30,0,40);}});}
  async resume(){}async close(){}
 }
 let tick=null,ready=0;
 const audio={async play(){},pause(){},addEventListener:(t,f)=>{if(t==='timeupdate')tick=f;}};
 const player=createHear3EqPreviewPlayer({env:{AudioContext:Context,URL:{createObjectURL:()=>'blob:x',revokeObjectURL(){}}},audio,
  spectrumHz:HEAR3_LOUDNESS_HZ,onSpectrum:()=>ready++});
 const song={name:'a.mp3',type:'audio/mpeg',size:10};
 player.loadFile(song);player.setEq(flat);
 tick();assert.equal(player.getSongPower(),null,'nothing is read before Play');
 await player.play({userInitiated:true});
 for(let i=0;i<HEAR3_PREVIEW_MIN_FRAMES+3;i++)tick();
 assert.equal(ready,1);
 const power=player.getSongPower();
 assert.equal(power.length,HEAR3_LOUDNESS_HZ.length);
 assert.ok(power[10]>1e3*power[50],'bass-heavy song');
 player.loadFile(song);
 assert.equal(player.getSongPower(),null);
});
