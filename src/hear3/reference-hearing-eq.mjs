/**
 * AudioCal Hear — HearID-style EQ: compare each tested frequency with a
 * NORMAL-HEARING reference instead of the listener's own average.
 *
 * Hear has no calibrated output (dBFS ≠ dB SPL), so absolute loss cannot be
 * known. We remove one common offset (the lower-quartile deviation of all
 * reliable bands, across both ears) and compensate only the RELATIVE deviation from the
 * ISO 226:2003 hearing-threshold shape. A listener whose thresholds follow the
 * normal shape receives an almost flat curve; frequencies (or an ear) heard
 * worse than that shape are boosted, frequencies heard better are reduced.
 *
 * Partial compensation with device caps: 45 % of a deficit by default (60 %
 * when the listener says they listen at low volume) and 50 % of an excess.
 * Why partial: hearing-aid practice gives about half the threshold loss
 * (Lybarger's half-gain rule; Byrne measured 0.46 dB per dB) and NAL-R
 * 0.31 dB per dB at each frequency; listeners' preferred treble boost also
 * grows much less than their thresholds, more so at louder levels (Knowles
 * white paper on insert-earphone targets). Above threshold loudness grows
 * faster, so full compensation sounds exaggerated at normal volume. Not a hearing test, diagnosis, SPL-safe or calibrated measurement,
 * and never applied automatically.
 */
import {mergeHear3RetestBand} from './retest-control.mjs';
import {estimateHear3Threshold,estimateHear3FalseYesRate,HEAR3_THRESHOLD_MODEL} from './threshold-estimator.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const half=n=>Math.round(n*2)/2;
export const HEAR3_REFERENCE_EQ_FORMAT='hear3-reference-hearing-eq-v1';
export const HEAR3_REFERENCE_EQ_METHOD='iso226-relative-partial-compensation-v2';
/** Device limits in dB (boost / cut). Speakers and cars stay gentler. */
export const HEAR3_REFERENCE_EQ_LIMITS=Object.freeze({
 headphones:Object.freeze({boostDb:12,cutDb:8}),
 application:Object.freeze({boostDb:12,cutDb:8}),
 interface:Object.freeze({boostDb:12,cutDb:8}),
 speaker:Object.freeze({boostDb:8,cutDb:6}),
 car:Object.freeze({boostDb:8,cutDb:6}),
});
export const HEAR3_REFERENCE_BOOST_RATIO=0.45;
/** At low listening volume music sits closer to threshold: more boost. */
export const HEAR3_REFERENCE_BOOST_RATIO_LOW_VOLUME=0.6;
export const HEAR3_REFERENCE_CUT_RATIO=0.5;
/**
 * Strength chosen by ear on the result screen. 'normal' is the recommended
 * calculation and stays exactly as above; the others only offer less or
 * more of the same curve. Never a full compensation: music is played well
 * above threshold, where hearing recovers part of the difference.
 */
export const HEAR3_REFERENCE_STRENGTHS=Object.freeze({
 soft:Object.freeze({boost:0.3,boostLowVolume:0.45,cut:0.35}),
 normal:Object.freeze({boost:HEAR3_REFERENCE_BOOST_RATIO,boostLowVolume:HEAR3_REFERENCE_BOOST_RATIO_LOW_VOLUME,
  cut:HEAR3_REFERENCE_CUT_RATIO}),
 strong:Object.freeze({boost:0.6,boostLowVolume:0.7,cut:0.6}),
});
export function hear3StrengthRatios(strength='normal',{lowVolume=false}={}){
 const s=HEAR3_REFERENCE_STRENGTHS[strength]??HEAR3_REFERENCE_STRENGTHS.normal;
 return Object.freeze({boostRatio:lowVolume?s.boostLowVolume:s.boost,cutRatio:s.cut});
}
/** Smallest recommended change: below it the difference is within the margin of the test. */
export const HEAR3_REFERENCE_MIN_CHANGE_DB=2;
// ISO 226:2003 threshold of hearing (free field, dB SPL), 20 Hz–12.5 kHz.
const ISO226_HZ=[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,
 1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500];
const ISO226_TF=[78.5,68.7,59.5,51.1,44.0,37.5,31.5,26.5,22.1,17.9,14.4,11.4,8.6,
 6.2,4.4,3.0,2.2,2.4,3.5,1.7,-1.3,-4.2,-6.0,-5.4,-1.5,6.0,12.6,13.9,12.3];
// Above 12.5 kHz ISO 226 gives no value: a cautious 12 dB/octave rise is used
// and flagged as an approximation (it limits treble boosts, not raises them).
const EXTRAPOLATION_DB_PER_OCTAVE=12;
export function hear3NormalThresholdDb(frequencyHz){
 check(finite(frequencyHz)&&frequencyHz>=20&&frequencyHz<=20000,'Frecuencia fuera de 20–20000 Hz.');
 if(frequencyHz>=12500)return ISO226_TF.at(-1)+EXTRAPOLATION_DB_PER_OCTAVE*Math.log2(frequencyHz/12500);
 let i=ISO226_HZ.findIndex(f=>f>=frequencyHz);
 if(ISO226_HZ[i]===frequencyHz)return ISO226_TF[i];
 const share=Math.log(frequencyHz/ISO226_HZ[i-1])/Math.log(ISO226_HZ[i]/ISO226_HZ[i-1]);
 return ISO226_TF[i-1]*(1-share)+ISO226_TF[i]*share;
}
function percentile(values,p){
 const s=[...values].sort((a,b)=>a-b),pos=(s.length-1)*p,lo=Math.floor(pos),hi=Math.ceil(pos);
 return s[lo]+(s[hi]-s[lo])*(pos-lo);
}
/** Share of best-heard reliable bands taken as "normal" (lower quartile). */
export const HEAR3_REFERENCE_ANCHOR_PERCENTILE=0.25;
// The same broad prior the exam used while testing: the nearest band that
// already has an estimate guides (never decides) this band's estimate.
// Without it, a band settled by the exam could look inconclusive here when
// the playable range is wide.
function neighbourPrior(bands,index){
 for(let d=1;d<bands.length;d++){
  for(const j of [index-d,index+d]){
   const t=bands[j]?.estimate;
   if(t&&t.kind&&t.kind!=='inconclusive'&&finite(t.thresholdDbfs))return t.thresholdDbfs;
  }
 }
 return null;
}
function earFalseYesRate(bands,retired){
 const catches=bands.flatMap(b=>(b.observations??[]).filter(o=>o.catchTrial&&!retired.has(o.toneId)));
 return estimateHear3FalseYesRate({catchTrials:catches.length,
  falseYes:catches.filter(o=>o.response==='heard').length});
}
/** Reads one completed ear (or joint) exam into per-band evidence. */
function readEar(ear,deviceCorrectionDb=null){
 const {channel,examSnapshot:exam,sessionSnapshot:session,loudToneReports=[],sweepEvidence=[]}=ear??{};
 // Weak yes/no marks from the constant-level sweep (hear3SweepEvidence).
 check(Array.isArray(sweepEvidence)&&sweepEvidence.every(o=>o&&finite(o.frequencyHz)&&finite(o.digitalLevelDbfs)&&
  ['heard','not-heard'].includes(o.response)&&finite(o.weight)&&o.weight>0&&o.weight<=1),'Evidencia del barrido inválida.');
 check(['left','right','joint'].includes(channel),'Canal inválido.');
 check(exam?.status==='completed'&&session?.status==='completed'&&exam.channel===channel&&
  Array.isArray(exam.bands)&&exam.bands.length>=2&&exam.bands.length<=31,
  'Cada oído necesita una prueba terminada.');
 const range=session.authorizedDigitalRangeDbfs??exam.authorizedDigitalRangeDbfs;
 check(range&&finite(range.minDbfs)&&finite(range.maxDbfs)&&range.minDbfs<range.maxDbfs,
  'Falta el rango digital autorizado.');
 const retired=new Set(session.invalidatedToneIds??[]);
 const sessionTones=new Map((session.observations??[]).map(o=>[o.toneId,o]));
 const fyRate=earFalseYesRate(exam.bands,retired);
 let previous=0;
 // The repeated 1 kHz measurement is merged into the 1 kHz band.
 const mergedBands=mergeHear3RetestBand(exam.bands);
 const bands=mergedBands.map((band,index)=>{
  check(typeof band.id==='string'&&finite(band.frequencyHz)&&band.frequencyHz>previous&&
   band.frequencyHz>=20&&band.frequencyHz<=20000,'Bandas inválidas o desordenadas.');
  previous=band.frequencyHz;
  const live=(band.observations??[]).filter(o=>!retired.has(o.toneId));
  for(const o of live){
   const logged=sessionTones.get(o.toneId);
   check(logged&&logged.response===o.response&&logged.digitalLevelDbfs===o.digitalLevelDbfs&&
    Boolean(logged.catchTrial)===Boolean(o.catchTrial)&&
    o.channel===channel&&o.frequencyHz===band.frequencyHz&&['heard','not-heard','unsure'].includes(o.response),
    'Las respuestas no coinciden con el registro de audio.');
  }
  // Silent control trials are never threshold evidence. The sweep marks at
  // this frequency are added as weak evidence (and only inside the range).
  const valid=[...live.filter(o=>!o.catchTrial),
   ...sweepEvidence.filter(o=>o.frequencyHz===band.frequencyHz&&o.digitalLevelDbfs>=range.minDbfs&&o.digitalLevelDbfs<=range.maxDbfs)
    .map(o=>({digitalLevelDbfs:o.digitalLevelDbfs,response:o.response,weight:o.weight}))];
  // Bayesian estimate from every answer (robust to a stray "yes" or "no"),
  // instead of the old midpoint between two single answers.
  const e=estimateHear3Threshold({observations:valid,range,falseYesRate:fyRate,
   priorMeanDbfs:neighbourPrior(mergedBands,index)});
  let kind='inconclusive',thresholdDbfs=null,width=null;
  // A known headphone plays some frequencies louder than neutral. Its
  // factory correction C(f) tells by how much (louder → negative C), so the
  // hearing-only threshold is the measured one minus C.
  const device=typeof deviceCorrectionDb==='function'?deviceCorrectionDb(band.frequencyHz):0;
  check(finite(device),'Corrección del auricular inválida.');
  if(e.kind==='estimate'){
   kind='bracket';thresholdDbfs=e.thresholdDbfs-device;width=2*e.sdDbfs;
  }else if(e.kind==='floor'){
   // The device part is removed from the bounds too, exactly like from a
   // measured threshold: the factory correction is added back later.
   kind='floor';thresholdDbfs=range.minDbfs-device;      // real threshold is at or below
  }else if(e.kind==='ceiling'){
   kind='ceiling';thresholdDbfs=range.maxDbfs-device;    // real threshold is above
  }
  return {bandId:band.id,frequencyHz:band.frequencyHz,kind,thresholdDbfs,width,
   sdDbfs:e.kind==='estimate'?e.sdDbfs:null,
   reference:hear3NormalThresholdDb(band.frequencyHz),observations:valid.length};
 });
 const loudIds=new Set();
 for(const r of loudToneReports){
  const tone=sessionTones.get(r?.toneId);
  if(tone&&!retired.has(r.toneId)&&tone.response==='heard'&&tone.frequencyHz===r.frequencyHz)
   loudIds.add(tone.frequencyHz);
 }
 return {channel,bands,loudFrequencies:loudIds};
}
/**
 * One ear measured with "hold while you hear it" (hold-tracker results).
 * The uncertainty of a held estimate is taken as at least 1.5 dB (twice its
 * standard error), because real listeners drift more than the model.
 */
export const HEAR3_HOLD_MIN_SD_DB=1.5;
/**
 * A finished tone-test ear as per-frequency measurements, in the same shape
 * as hold results ({frequencyHz, kind, thresholdDbfs, seDbfs}), so results
 * of both tests can be combined (improving one test with the other).
 * No device correction: that is applied when the EQ is calculated.
 */
export function hear3ToneEarMeasurements(ear){
 const read=readEar(ear,null);
 return Object.freeze({channel:read.channel,
  results:Object.freeze(read.bands.map(b=>Object.freeze({frequencyHz:b.frequencyHz,
   kind:b.kind==='bracket'?'estimate':b.kind,
   thresholdDbfs:b.kind==='inconclusive'?null:b.thresholdDbfs,
   seDbfs:finite(b.sdDbfs)?Math.round(b.sdDbfs/2*10)/10:null,turns:0,source:'tones'}))),
  loudFrequencies:Object.freeze([...read.loudFrequencies])});
}
function readHoldEar(ear,deviceCorrectionDb=null){
 const {channel,holdResults,range,loudFrequencies=[]}=ear??{};
 check(['left','right','joint'].includes(channel),'Canal inválido.');
 check(Array.isArray(holdResults)&&holdResults.length>=2&&holdResults.length<=31,'Cada oído necesita una prueba terminada.');
 check(range&&finite(range.minDbfs)&&finite(range.maxDbfs)&&range.minDbfs<range.maxDbfs,'Falta el rango digital autorizado.');
 let previous=0;
 const bands=holdResults.map((r,i)=>{
  check(finite(r?.frequencyHz)&&r.frequencyHz>previous&&r.frequencyHz>=20&&r.frequencyHz<=20000,'Bandas inválidas o desordenadas.');
  check(['estimate','floor','ceiling','inconclusive'].includes(r.kind),'Resultado inválido.');
  previous=r.frequencyHz;
  const device=typeof deviceCorrectionDb==='function'?deviceCorrectionDb(r.frequencyHz):0;
  check(finite(device),'Corrección del auricular inválida.');
  let kind='inconclusive',thresholdDbfs=null,width=null,sd=null;
  if(r.kind==='estimate'){
   // A tone-test estimate at the very edge can lie a little outside what
   // was played (the estimator's own margin): valid, as in readEar.
   const margin=HEAR3_THRESHOLD_MODEL.marginDb;
   check(finite(r.thresholdDbfs)&&r.thresholdDbfs>=range.minDbfs-margin&&r.thresholdDbfs<=range.maxDbfs+margin,'Umbral fuera de rango.');
   sd=Math.max(HEAR3_HOLD_MIN_SD_DB,2*(finite(r.seDbfs)?r.seDbfs:HEAR3_HOLD_MIN_SD_DB));
   kind='bracket';thresholdDbfs=r.thresholdDbfs-device;width=2*sd;
  }else if(r.kind==='floor'){kind='floor';thresholdDbfs=range.minDbfs-device;}
  else if(r.kind==='ceiling'){kind='ceiling';thresholdDbfs=range.maxDbfs-device;}
  return {bandId:'hold-'+i,frequencyHz:r.frequencyHz,kind,thresholdDbfs,width,sdDbfs:sd,
   reference:hear3NormalThresholdDb(r.frequencyHz),observations:r.kind==='estimate'?Math.max(4,r.turns??4):1};
 });
 // "Too loud" marks carried over from a tone test that was combined in.
 return {channel,bands,loudFrequencies:new Set(Array.isArray(loudFrequencies)?loudFrequencies.filter(finite):[])};
}
/**
 * ears: [{channel:'left'|'right'|'joint', examSnapshot, sessionSnapshot,
 * loudToneReports}] — one joint exam, or left + right with the SAME bands.
 * An ear measured by holding gives {channel, holdResults, range} instead.
 */
export function calculateHear3ReferenceEq({ears,deviceCategory='headphones',deviceCorrectionDb=null,
 boostRatio=HEAR3_REFERENCE_BOOST_RATIO,cutRatio=HEAR3_REFERENCE_CUT_RATIO}={}){
 check([boostRatio,cutRatio].every(r=>finite(r)&&r>=0.2&&r<=0.8),'Proporción de compensación inválida.');
 check(Object.hasOwn(HEAR3_REFERENCE_EQ_LIMITS,deviceCategory),'Tipo de equipo desconocido.');
 check(Array.isArray(ears)&&(ears.length===1||ears.length===2),'Se necesita uno o dos oídos.');
 const read=ears.map(ear=>ear?.holdResults?readHoldEar(ear,deviceCorrectionDb):readEar(ear,deviceCorrectionDb));
 if(read.length===2){
  check(read[0].channel==='left'&&read[1].channel==='right','El orden debe ser izquierdo y derecho.');
  check(read[0].bands.length===read[1].bands.length&&
   read[0].bands.every((b,i)=>b.frequencyHz===read[1].bands[i].frequencyHz),
   'Ambos oídos deben usar las mismas frecuencias.');
 }else check(read[0].channel==='joint','Una sola curva requiere la prueba conjunta.');
 const limits=HEAR3_REFERENCE_EQ_LIMITS[deviceCategory];
 const reliable=read.flatMap(e=>e.bands.filter(b=>b.kind==='bracket'));
 // The common offset absorbs unknown device sensitivity and volume. Like
 // HearID, the best-heard frequencies (lower quartile of the deviations,
 // across BOTH ears) are treated as normal: healthy bands stay near 0 dB and
 // only what is heard worse is boosted.
 const offset=reliable.length>=2?percentile(reliable.map(b=>b.thresholdDbfs-b.reference),
  HEAR3_REFERENCE_ANCHOR_PERCENTILE):null;
 const rows=read.flatMap(ear=>ear.bands.map(b=>{
  let gainDb=0,source='neutral-inconclusive',confidence='none',deviationDb=null,marginDb=null;
  if(offset===null){
   source='neutral-insufficient-coverage';
  }else if(b.kind==='bracket'){
   deviationDb=b.thresholdDbfs-b.reference-offset;
   const reliability=b.width<=4?1:b.width<=8?0.85:0.7;
   const ratio=(deviationDb>0?boostRatio:cutRatio)*reliability;
   gainDb=ratio*deviationDb;
   // Margin of the recommended gain: the threshold's uncertainty (robust SD)
   // scaled by the same compensation ratio, never below 0.5 dB.
   if(finite(b.sdDbfs))marginDb=Math.max(0.5,Math.round(ratio*b.sdDbfs*2)/2);
   source='reference-deviation';confidence=b.observations>=4?'medium':'low';
  }else if(b.kind==='floor'){
   // Heard even at the lowest level: at least this sensitive. Only a cut
   // can be justified, and only by the guaranteed part of the difference.
   deviationDb=b.thresholdDbfs-b.reference-offset;
   gainDb=Math.min(0,cutRatio*deviationDb);
   source='floor-bound';confidence='low';
  }else if(b.kind==='ceiling'){
   // Not heard even at the highest level: at least this much less sensitive.
   // The boost is limited to half the device boost (equipment, fit or
   // device range may explain the silence).
   deviationDb=b.thresholdDbfs-b.reference-offset;
   gainDb=Math.max(0,Math.min(limits.boostDb/2,boostRatio*deviationDb));
   source='ceiling-bound';confidence='low';
  }
  // Changes smaller than the test can resolve (≈±3 dB per frequency) are
  // noise, not hearing: they are not recommended.
  if(source==='reference-deviation'&&Math.abs(gainDb)<HEAR3_REFERENCE_MIN_CHANGE_DB){
   gainDb=0;source='within-measurement-margin';
  }
  if(ear.loudFrequencies.has(b.frequencyHz)){
   gainDb=Math.min(gainDb,-1);source='explicit-too-loud-attenuate';confidence='subjective-single-response';
  }
  gainDb=half(Math.max(-limits.cutDb,Math.min(limits.boostDb,gainDb)));
  if(Object.is(gainDb,-0))gainDb=0;
  return Object.freeze({channel:ear.channel,bandId:b.bandId,frequencyHz:b.frequencyHz,gainDb,source,marginDb,
   confidence,deviationDb:deviationDb===null?null:Number(deviationDb.toFixed(2)),
   referenceExtrapolated:b.frequencyHz>12500});
 }));
 return Object.freeze({
  format:HEAR3_REFERENCE_EQ_FORMAT,method:HEAR3_REFERENCE_EQ_METHOD,deviceCategory,boostRatio,cutRatio,
  mode:read.length===2?'binaural':'joint',
  limits,capDb:Math.max(limits.boostDb,limits.cutDb),
  reliableBands:reliable.length,offsetDb:offset===null?null:Number(offset.toFixed(2)),
  rows:Object.freeze(rows),
  autoApplyAllowed:false,validatedForProduction:false,acousticCalibration:'not-established',
 });
}
/**
 * Explains WHY bands stay at 0 dB when the physical volume made the test
 * run out of digital range. floorHeard: heard even at the lowest authorized
 * digital level (physical volume probably too high to compare).
 * ceilingMissed: never heard, even at the highest authorized level (check
 * connection, mute, fit or the device's range — never "raise the volume").
 */
export function summarizeHear3DigitalRangeCoverage({examSnapshot,sessionSnapshot}={}){
 check(examSnapshot?.status==='completed'&&Array.isArray(examSnapshot.bands)&&
  sessionSnapshot&&Array.isArray(sessionSnapshot.invalidatedToneIds??[]),
  'Coverage requires a completed exam');
 const range=sessionSnapshot.authorizedDigitalRangeDbfs??examSnapshot.authorizedDigitalRangeDbfs;
 check(range&&finite(range.minDbfs)&&finite(range.maxDbfs),'Coverage requires the authorized range');
 const retired=new Set(sessionSnapshot.invalidatedToneIds??[]);
 const fyRate=earFalseYesRate(examSnapshot.bands,retired);
 const floorHeard=[],ceilingMissed=[];
 const merged=mergeHear3RetestBand(examSnapshot.bands);
 for(const [index,band] of merged.entries()){
  const valid=(band.observations??[]).filter(o=>!retired.has(o.toneId)&&!o.catchTrial);
  const e=estimateHear3Threshold({observations:valid,range,falseYesRate:fyRate,
   priorMeanDbfs:neighbourPrior(merged,index)});
  if(e.kind==='floor')floorHeard.push(band.frequencyHz);
  if(e.kind==='ceiling')ceilingMissed.push(band.frequencyHz);
 }
 const total=merged.length;
 // One silent extreme band (e.g. 16 kHz) is normal; advise only on a pattern.
 const advice=floorHeard.length>=2?'volume-too-high':
  ceilingMissed.length>=2?'not-heard-at-ceiling':null;
 return Object.freeze({total,floorHeard:Object.freeze(floorHeard),
  ceilingMissed:Object.freeze(ceilingMissed),advice,
  minDbfs:range.minDbfs,maxDbfs:range.maxDbfs});
}
