/**
 * Compares "hold while you hear it" tracking (Békésy, fixed frequency and
 * sweep) with the tone test (Bayesian yes/no) using virtual listeners.
 *
 *   node tools/simulate-hold-tracking.mjs [runs]
 *
 * The virtual holder perceives the tone when its level is above its
 * threshold plus a slowly varying internal noise, and reacts after a human
 * delay (≈0.45 s). Reported: error and test–retest SD of the threshold, and
 * seconds per frequency.
 */
import {createHear3HoldTracker,hear3CurveFromTurns} from '../src/hear3/hold-tracker.mjs';
import {compareStrategies,seededRandom} from './simulate-threshold-precision.mjs';
import {HEAR3_TEST_MODES} from '../src/hear3/test-frequency-plan.mjs';

const RANGE={minDbfs:-100,maxDbfs:-12};
const FREQS=[250,500,1000,2000,4000,8000];
const SECONDS_PER_TONE=4.2;
function gaussian(r){const u=Math.max(1e-12,r()),v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}

export function createVirtualHolder({thresholdAt,random,noiseDb=2,reactionS=0.45,reactionSdS=0.12,biasDb=0,falseHold=0}){
 let noise=0,pressed=false,pending=null,stubborn=false;
 return {
  held(levelDbfs,frequencyHz,dt,silent=false){
   if(silent){if(stubborn===null)stubborn=random()<falseHold;if(stubborn)return pressed;}else stubborn=null;
   // Internal noise varies slowly (≈0.5 s correlation).
   noise=noise*Math.exp(-dt/0.5)+gaussian(random)*noiseDb*Math.sqrt(1-Math.exp(-2*dt/0.5));
   const perceives=!silent&&levelDbfs>thresholdAt(frequencyHz)-biasDb+noise;
   if(perceives!==pressed){
    if(!pending||pending.want!==perceives)pending={want:perceives,at:Math.max(0.15,reactionS+gaussian(random)*reactionSdS)};
    pending.at-=dt;
    if(pending.at<=0){pressed=perceives;pending=null;}
   }else pending=null;
   return pressed;
  },
 };
}
function runFixed({thresholds,random,profile}){
 const holder=createVirtualHolder({thresholdAt:f=>thresholds[f],random,...profile});
 const t=createHear3HoldTracker({mode:'fixed',frequencies:FREQS,range:RANGE,startDbfs:-60});
 let s=t.snapshot(),guard=0;
 while(!s.done&&guard++<200000)s=t.tick(0.05,holder.held(s.levelDbfs,s.frequencyHz,0.05,s.silent));
 return Object.assign([...s.results],{silentChecks:s.silentChecks});
}
function runSweep({curve,random,profile}){
 const holder=createVirtualHolder({thresholdAt:curve,random,...profile});
 const t=createHear3HoldTracker({mode:'sweep',minHz:200,maxHz:10000,range:RANGE,startDbfs:-60});
 let s=t.snapshot(),guard=0;
 while(!s.done&&guard++<400000)s=t.tick(0.05,holder.held(s.levelDbfs,s.frequencyHz,0.05,s.silent));
 return {seconds:s.elapsedSeconds,turns:t.allTurns()};
}
const stats=v=>{const n=v.length,m=v.reduce((a,b)=>a+b,0)/n;return {mean:m,sd:Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/Math.max(1,n-1)),
 rmse:Math.sqrt(v.reduce((a,b)=>a+b*b,0)/n)};};
const r2=x=>Math.round(x*100)/100;

export async function compareHoldWithTones({runs=100,seed=11,profile={}}={}){
 const r=seededRandom(seed);
 const err=[],retest=[],secs=[];let incon=0,bands=0,checks=0,falseHolds=0;
 const sweepErr=[],sweepRetest=[],sweepSecs=[],dipErr=[];
 for(let i=0;i<runs;i++){
  const base=-85+r()*40;
  const thresholds=Object.fromEntries(FREQS.map(f=>[f,base+gaussian(r)*6]));
  const a=runFixed({thresholds,random:r,profile}),b=runFixed({thresholds,random:r,profile});
  checks+=a.silentChecks.total;falseHolds+=a.silentChecks.falseHolds;
  for(let k=0;k<FREQS.length;k++){
   bands++;
   if(a[k].kind!=='estimate'){incon++;continue;}
   err.push(a[k].thresholdDbfs-thresholds[FREQS[k]]);secs.push(a[k].seconds);
   if(b[k].kind==='estimate')retest.push(a[k].thresholdDbfs-b[k].thresholdDbfs);
  }
  // Sweep: a smooth curve with a narrow 12 dB dip at 4–6 kHz (noise notch).
  const smooth=f=>base+3*Math.sin(Math.log2(f/200)*1.3);
  const dip=f=>{const d=Math.log2(f/4800);return 12*Math.exp(-((d/0.25)**2));};
  const curve=f=>smooth(f)+dip(f);
  const sa=runSweep({curve,random:r,profile}),sb=runSweep({curve,random:r,profile});
  sweepSecs.push(sa.seconds);
  const fs=[250,500,1000,2000,3000,4000,4800,6000,8000];
  const ca=hear3CurveFromTurns(sa.turns,{frequencies:fs}),cb=hear3CurveFromTurns(sb.turns,{frequencies:fs});
  ca.forEach((p,k)=>{
   if(p.thresholdDbfs===null)return;
   sweepErr.push(p.thresholdDbfs-curve(p.frequencyHz));
   if(cb[k].thresholdDbfs!==null)sweepRetest.push(p.thresholdDbfs-cb[k].thresholdDbfs);
  });
  const at48=ca.find(p=>p.frequencyHz===4800),at3=ca.find(p=>p.frequencyHz===3000);
  if(at48?.thresholdDbfs!=null&&at3?.thresholdDbfs!=null)dipErr.push((at48.thresholdDbfs-at3.thresholdDbfs)-(curve(4800)-curve(3000)));
 }
 const e=stats(err),t=stats(retest),se=stats(sweepErr),st=stats(sweepRetest),de=stats(dipErr);
 return {
  holdFixed:{biasDb:r2(e.mean),rmseDb:r2(e.rmse),retestDiffSdDb:r2(t.sd),secondsPerFrequency:r2(secs.reduce((a,b)=>a+b,0)/secs.length),unusable:r2(incon/bands),
   silentChecksPerFrequency:r2(checks/(runs*FREQS.length)),falseHoldShare:r2(falseHolds/Math.max(1,checks))},
  holdSweep:{biasDb:r2(se.mean),rmseDb:r2(se.rmse),retestDiffSdDb:r2(st.sd),secondsPerEar:r2(sweepSecs.reduce((a,b)=>a+b,0)/sweepSecs.length),
   dipDepthErrorDb:r2(de.mean),dipDepthSdDb:r2(de.sd)},
 };
}

if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop())){
 const runs=Number(process.argv[2]??60);
 for(const [label,profile] of [['oyente atento',{}],['oyente impreciso (ruido 4 dB)',{noiseDb:4}],['reacción lenta (0,8 s)',{reactionS:0.8}],
  ['oyente que «exagera» (criterio 4 dB más liberal)',{biasDb:4}]]){
  const hold=await compareHoldWithTones({runs,profile});
  const toneProfile=profile.noiseDb?{spreadDb:4}:profile.biasDb?{falseYes:0.15}:{};
  const tones=await compareStrategies({runs,listenerProfile:toneProfile,strategies:[
   {name:'tonos rápida',strategy:'bayesian',options:HEAR3_TEST_MODES.quick},{name:'tonos precisa',strategy:'bayesian',options:HEAR3_TEST_MODES.precise}]});
  for(const k of Object.keys(tones))tones[k].secondsPerFrequency=r2(tones[k].tonesPerBand*SECONDS_PER_TONE);
  console.log('\n== '+label);
  console.log(JSON.stringify({...hold,...tones},null,1));
 }
}
