/**
 * Monte Carlo comparison of threshold-finding strategies with virtual
 * listeners. It drives the REAL exam module (adaptive-discrete-exam) through
 * the real audio-session contract with a fake, silent audio adapter, so the
 * numbers reflect exactly what the app does.
 *
 *   node tools/simulate-threshold-precision.mjs [runs]
 *
 * A virtual listener has a true threshold per band (dBFS), a psychometric
 * spread, a false-"yes" rate and a lapse rate. Reported per strategy:
 *  - bias and SD of (estimate − truth), RMSE
 *  - test–retest SD (same listener twice)
 *  - tones per band and share of bands without a usable result
 */
import {createHear3AudioSession} from '../src/hear3/audio-session-controller.mjs';
import {createHear3AdaptiveDiscreteExam} from '../src/hear3/adaptive-discrete-exam.mjs';
import {createSweepPlan,planSweepConfirmations} from '../src/hear3/sweep-planner.mjs';
import {HEAR3_TEST_MODES} from '../src/hear3/test-frequency-plan.mjs';

const RANGE={minDbfs:-80,maxDbfs:-42};
const FREQS=[250,500,1000,2000,4000,8000];

export function seededRandom(seed){
 let s=seed>>>0||1;
 return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
}
function gaussian(random){
 const u=Math.max(1e-12,random()),v=random();
 return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
}
function erfCdf(z){
 const t=1/(1+0.3275911*Math.abs(z)/Math.SQRT2);
 const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-(z*z)/2);
 return z>=0?(1+y)/2:(1-y)/2;
}
/** A listener answers like a person: probabilistic, with distractions. */
/** unsure: share of doubtful tones (yes between 30 % and 70 %) answered "not sure" instead of guessing. */
export function createVirtualListener({thresholds,spreadDb=2.5,falseYes=0.03,lapse=0.02,unsure=0,random}){
 return {
  respond({frequencyHz,digitalLevelDbfs,catchTrial}){
   if(catchTrial)return random()<falseYes?'heard':'not-heard';
   const t=thresholds[frequencyHz];
   const p=falseYes+(1-falseYes-lapse)*erfCdf((digitalLevelDbfs-t)/spreadDb);
   if(unsure>0&&p>=0.3&&p<=0.7&&random()<unsure)return 'unsure';
   return random()<p?'heard':'not-heard';
  },
 };
}
function silentSession(){
 let active=null,lifecycle=null;
 return createHear3AudioSession({profileId:'simulation',...RANGE,
  adapterFactory:cb=>{lifecycle=cb;return {
   async playTone(tone){active=tone.toneId;return {started:true,toneId:tone.toneId};},
   stop(){active=null;return true;},
   getStatus(){return {activeToneId:active,contextState:'running',visible:true};},
   async dispose(){},
  };}});
}
/** Runs one ear through the real exam and returns per-band estimates. */
export async function runExam({listener,strategy,initialDbfs=-60,options={}}){
 const controller=silentSession();
 const sweep=createSweepPlan({minHz:FREQS[0],maxHz:FREQS.at(-1),durationSeconds:20});
 const plan=planSweepConfirmations(sweep,[],FREQS.map(f=>({id:'b'+f,frequencyHz:f})));
 const exam=createHear3AdaptiveDiscreteExam({plan,sessionController:controller,initialDbfs,
  durationSeconds:1,strategy,...options});
 let tones=0;
 for(let guard=0;guard<500;guard++){
  const s=exam.snapshot();
  if(s.status==='completed')break;
  if(s.status==='awaiting-confirmation'){exam.confirmContradiction({userConfirmed:true});continue;}
  const p=await exam.playNext({userInitiated:true});
  if(!p.started)throw Error('tone did not start');
  tones++;
  exam.answer(listener.respond(p.tone));
 }
 const s=exam.snapshot();
 if(s.status!=='completed')throw Error('exam did not finish');
 const results={};
 for(const band of s.bands){
  const valid=band.observations.filter(o=>!o.catchTrial);
  let threshold=null;
  if(strategy==='bayesian'){
   if(band.estimate?.kind==='estimate')threshold=band.estimate.thresholdDbfs;
  }else{
   // What the current app does: midpoint of the reported bracket.
   const heard=valid.filter(o=>o.response==='heard').map(o=>o.digitalLevelDbfs);
   const missed=valid.filter(o=>o.response==='not-heard').map(o=>o.digitalLevelDbfs);
   const qh=heard.length?Math.min(...heard):null,lm=missed.length?Math.max(...missed):null;
   if(qh!==null&&lm!==null&&lm<qh&&qh-lm<=12)threshold=(qh+lm)/2;
  }
  results[band.frequencyHz]=threshold;
 }
 return {results,tones,catchTrials:s.catchSummary??null};
}
const stats=values=>{
 const n=values.length,mean=values.reduce((a,b)=>a+b,0)/n;
 const sd=Math.sqrt(values.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,n-1));
 return {mean,sd,rmse:Math.sqrt(values.reduce((a,b)=>a+b*b,0)/n)};
};
export async function compareStrategies({runs=200,seed=7,listenerProfile={},strategies}={}){
 const random=seededRandom(seed);
 const out={};
 for(const {name,strategy,options} of strategies){
  const errors=[],retest=[];let tones=0,missing=0,bands=0;
  const r=seededRandom(seed);
  for(let i=0;i<runs;i++){
   const thresholds={};
   const base=-74+r()*20;   // listener and device sensitivity
   for(const f of FREQS)thresholds[f]=listenerProfile.outOfRange
    ?base+gaussian(r)*12        // some bands beyond what can be played
    :Math.max(-78,Math.min(-46,base+gaussian(r)*5));
   const {outOfRange,...profile}=listenerProfile;
   const a=await runExam({listener:createVirtualListener({thresholds,random:r,...profile}),strategy,options});
   const b=await runExam({listener:createVirtualListener({thresholds,random:r,...profile}),strategy,options});
   tones+=a.tones;
   for(const f of FREQS){
    bands++;
    if(thresholds[f]<RANGE.minDbfs||thresholds[f]>RANGE.maxDbfs)continue; // cannot be measured
    if(a.results[f]===null){missing++;continue;}
    errors.push(a.results[f]-thresholds[f]);
    if(b.results[f]!==null)retest.push(a.results[f]-b.results[f]);
   }
  }
  const e=stats(errors),t=stats(retest);
  out[name]={biasDb:+e.mean.toFixed(2),errorSdDb:+e.sd.toFixed(2),rmseDb:+e.rmse.toFixed(2),
   retestDiffSdDb:+t.sd.toFixed(2),
   tonesPerBand:+(tones/(runs*FREQS.length)).toFixed(2),unusable:+(missing/bands).toFixed(3)};
 }
 void random;
 return out;
}

if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const runs=Number(process.argv[2]??150);
 const strategies=[
  {name:'actual (horquilla)',strategy:'bracket',options:{maxTrialsPerBand:7,coarseStepDb:6}},
  {name:'rápida (app)',strategy:'bayesian',options:HEAR3_TEST_MODES.quick},
  {name:'precisa (app)',strategy:'bayesian',options:HEAR3_TEST_MODES.precise},
 ];
 for(const [label,profile] of [['oyente atento',{}],['oyente con falsos "sí" (15 %)',{falseYes:0.15}],
  ['oyente impreciso (dispersión 4 dB)',{spreadDb:4}],['bandas fuera de rango (volumen alto o bajo)',{outOfRange:true}]]){
  console.log('\n== '+label);
  console.table(await compareStrategies({runs,listenerProfile:profile,strategies}));
 }
}
