/**
 * AudioCal Hear — repeatability control.
 *
 * After the last frequency of each ear, 1 kHz is measured a second time,
 * independently. The difference between the two estimates shows how
 * repeatable this particular test was (attention, fit, volume changes).
 * Both measurements are then combined for the 1 kHz result, which makes it
 * more precise. The retest band is part of the saved plan, so an
 * interrupted test resumes with it.
 */
import {estimateHear3Threshold} from './threshold-estimator.mjs';

const finite=n=>typeof n==='number'&&Number.isFinite(n);
export const HEAR3_RETEST_ID='retest-1000';
export const HEAR3_RETEST_HZ=1000;
/**
 * Largest expected difference between two measurements of the same
 * frequency (≈ 2 × the test–retest SD found in simulation: quick ≈3.5 dB,
 * precise ≈2.5 dB).
 */
export const HEAR3_RETEST_MAX_DIFF_DB=Object.freeze({quick:7,precise:5});

export const isHear3RetestBand=band=>band?.id===HEAR3_RETEST_ID;

/** Returns the sweep confirmation plan with the 1 kHz retest appended last. */
export function addHear3RetestBand(plan){
 const order=plan?.initialOrder;
 if(!Array.isArray(order)||order.length>=31||order.some(isHear3RetestBand))return plan;
 const main=order.find(b=>b.frequencyHz===HEAR3_RETEST_HZ);
 if(!main)return plan;
 return {...plan,initialOrder:[...order,{...main,id:HEAR3_RETEST_ID,retest:true}]};
}

/**
 * Bands as the EQ calculation needs them: the retest is merged into the
 * 1 kHz band (all its answers are valid evidence for that frequency).
 */
export function mergeHear3RetestBand(bands){
 if(!Array.isArray(bands))return bands;
 const retest=bands.find(isHear3RetestBand);
 if(!retest)return bands;
 return bands.filter(b=>!isHear3RetestBand(b)).map(b=>b.frequencyHz===retest.frequencyHz
  ?{...b,observations:[...(b.observations??[]),...(retest.observations??[])]}:b);
}

/**
 * Difference (dB) between the first and the repeated 1 kHz measurement of
 * each completed ear. ears: [{channel, examSnapshot, sessionSnapshot}].
 * Returns null when no ear has two usable estimates.
 */
export function summarizeHear3Retest(ears,{mode='quick'}={}){
 const maxDb=HEAR3_RETEST_MAX_DIFF_DB[mode]??HEAR3_RETEST_MAX_DIFF_DB.quick;
 const results=[];
 for(const ear of ears??[]){
  const exam=ear?.examSnapshot,session=ear?.sessionSnapshot;
  const range=session?.authorizedDigitalRangeDbfs??exam?.authorizedDigitalRangeDbfs;
  if(!Array.isArray(exam?.bands)||!range)continue;
  const retired=new Set(session?.invalidatedToneIds??[]);
  const live=b=>(b?.observations??[]).filter(o=>!retired.has(o.toneId)&&!o.catchTrial);
  const retest=exam.bands.find(isHear3RetestBand);
  const main=exam.bands.find(b=>!isHear3RetestBand(b)&&b.frequencyHz===retest?.frequencyHz);
  if(!retest||!main)continue;
  const a=estimateHear3Threshold({observations:live(main),range});
  const b=estimateHear3Threshold({observations:live(retest),range});
  if(a.kind!=='estimate'||b.kind!=='estimate'||!finite(a.thresholdDbfs)||!finite(b.thresholdDbfs))continue;
  results.push({channel:ear.channel,diffDb:Math.round(Math.abs(a.thresholdDbfs-b.thresholdDbfs)*10)/10});
 }
 if(!results.length)return null;
 const worst=results.reduce((x,y)=>y.diffDb>x.diffDb?y:x);
 return Object.freeze({ears:Object.freeze(results),diffDb:worst.diffDb,channel:worst.channel,maxDb,
  ok:worst.diffDb<=maxDb});
}
