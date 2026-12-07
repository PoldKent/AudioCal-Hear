/**
 * AudioCal Hear — Bayesian hearing-threshold estimator (Psi-method style).
 *
 * Keeps a probability distribution over the listener's threshold (in digital
 * dBFS, NOT dB SPL) and updates it after every yes/no answer. The model of an
 * answer is a psychometric function with a false "yes" rate (saying "I hear
 * it" when nothing is audible) and a lapse rate (missing an audible tone):
 *
 *   P(yes | level, threshold) = falseYes + (1 - falseYes - lapse) · Φ((level - threshold) / spread)
 *
 * "Not sure" is weak evidence that the level is close to the threshold: its
 * likelihood is √(P(yes)·P(no)), largest where yes and no are equally likely.
 *
 * The next level is the one that most reduces the expected uncertainty
 * (minimum expected posterior entropy). Everything here is pure arithmetic:
 * no audio, storage or timing.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);

/** Answers a listener can give to a tone. "unsure" exists only in the Bayesian exam. */
export const HEAR3_RESPONSES=Object.freeze(['heard','not-heard','unsure']);
export const HEAR3_THRESHOLD_MODEL=Object.freeze({
 spreadDb:2.5,        // psychometric spread of a yes/no detection task
 lapse:0.02,          // audible tone answered "no" by distraction
 falseYes:0.05,       // prior false "yes" rate (updated with silent catch trials)
 gridStepDb:0.5,
 marginDb:30,         // the threshold may lie outside the playable range…
 outsideSdDb:10,      // …but the further outside, the less plausible
 priorSdDb:15,        // prior around the neighbouring band (if known)
});

// Φ(z) with |error| < 1.5e-7 (Abramowitz & Stegun 7.1.26).
function normalCdf(z){
 const t=1/(1+0.3275911*Math.abs(z)/Math.SQRT2);
 const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*
  Math.exp(-(z*z)/2);
 return z>=0?(1+y)/2:(1-y)/2;
}
function validRange(range){
 check(range&&finite(range.minDbfs)&&finite(range.maxDbfs)&&range.minDbfs<range.maxDbfs,
  'Rango digital inválido.');
 return range;
}
function grid(range,model){
 const values=[];
 for(let v=range.minDbfs-model.marginDb;v<=range.maxDbfs+model.marginDb+1e-9;v+=model.gridStepDb)
  values.push(Number(v.toFixed(3)));
 return values;
}
/** Probability of a "yes" for one level given each candidate threshold. */
function yesProbabilities(level,thresholds,model,falseYes){
 const scale=1-falseYes-model.lapse;
 return thresholds.map(t=>falseYes+scale*normalCdf((level-t)/model.spreadDb));
}
function normalize(weights){
 const total=weights.reduce((a,b)=>a+b,0);
 check(total>0&&finite(total),'Distribución inválida.');
 return weights.map(w=>w/total);
}
function prior(thresholds,range,priorMeanDbfs,model){
 // Flat inside the playable range, fading outside it (a threshold far
 // beyond what can be played is possible but needs evidence).
 const outside=t=>{
  const d=t<range.minDbfs?range.minDbfs-t:t>range.maxDbfs?t-range.maxDbfs:0;
  return Math.exp(-0.5*(d/model.outsideSdDb)**2);
 };
 if(!finite(priorMeanDbfs))return normalize(thresholds.map(outside));
 // A broad bump around the neighbour plus a flat part: a neighbour guides
 // the first tones but can never rule out a very different result.
 return normalize(thresholds.map(t=>outside(t)*(0.25+
  Math.exp(-0.5*((t-priorMeanDbfs)/model.priorSdDb)**2))));
}
/** Estimated false "yes" rate from silent catch trials (Beta(1,19) prior). */
export function estimateHear3FalseYesRate({catchTrials=0,falseYes=0}={}){
 check(Number.isInteger(catchTrials)&&Number.isInteger(falseYes)&&falseYes>=0&&falseYes<=catchTrials,
  'Pruebas de control inválidas.');
 return Math.min(0.4,(falseYes+1)/(catchTrials+20));
}
function posteriorFor({observations,range,priorMeanDbfs=null,falseYesRate=null,model}){
 const thresholds=grid(range,model);
 const fy=finite(falseYesRate)?falseYesRate:model.falseYes;
 let weights=prior(thresholds,range,priorMeanDbfs,model);
 for(const o of observations){
  check(o&&finite(o.digitalLevelDbfs)&&HEAR3_RESPONSES.includes(o.response),'Respuesta inválida.');
  // weight (0–1, optional): weaker evidence, e.g. a mark during the sweep.
  check(o.weight===undefined||(finite(o.weight)&&o.weight>0&&o.weight<=1),'Peso de respuesta inválido.');
  const k=o.weight??1;
  const p=yesProbabilities(o.digitalLevelDbfs,thresholds,model,fy);
  weights=normalize(weights.map((w,i)=>w*(o.response==='heard'?p[i]:o.response==='not-heard'?1-p[i]:
   Math.sqrt(p[i]*(1-p[i])))**k));
 }
 return {thresholds,weights,falseYes:fy};
}
// Median and a robust spread ((84th − 16th percentile) / 2, equal to the SD
// for a normal distribution): a few stray answers create long, thin tails
// that would otherwise inflate a plain standard deviation.
function summarize(thresholds,weights){
 const q=p=>{let c=0;for(let i=0;i<weights.length;i++){c+=weights[i];if(c>=p)return thresholds[i];}return thresholds.at(-1);};
 const p16=q(0.16),p84=q(0.84);
 return {mean:q(0.5),sd:(p84-p16)/2,lower:q(0.025),upper:q(0.975)};
}
function entropy(weights){
 let h=0;for(const w of weights)if(w>0)h-=w*Math.log(w);
 return h;
}

/**
 * observations: [{digitalLevelDbfs,response:'heard'|'not-heard'|'unsure'}] for ONE
 * frequency and ear (silent catch trials must be excluded by the caller).
 * Returns the threshold estimate (posterior median), its uncertainty and kind:
 *  - 'estimate': the threshold lies inside the playable range
 *  - 'floor': heard even at the quietest level (real threshold at or below)
 *  - 'ceiling': not heard even at the loudest level (real threshold above)
 *  - 'inconclusive': not enough or contradictory evidence
 */
export function estimateHear3Threshold({observations=[],range,priorMeanDbfs=null,falseYesRate=null,
 model=HEAR3_THRESHOLD_MODEL}={}){
 validRange(range);
 check(Array.isArray(observations),'Respuestas inválidas.');
 const {thresholds,weights}=posteriorFor({observations,range,priorMeanDbfs,falseYesRate,model});
 const s=summarize(thresholds,weights);
 let below=0,above=0;
 for(let i=0;i<weights.length;i++){
  if(thresholds[i]<range.minDbfs)below+=weights[i];
  if(thresholds[i]>range.maxDbfs)above+=weights[i];
 }
 const heard=observations.filter(o=>o.response==='heard').length;
 const unsure=observations.filter(o=>o.response==='unsure').length;
 const notHeard=observations.length-heard-unsure;
 let kind='inconclusive';
 if(observations.length>=2){
  if(below>=0.8&&heard>0)kind='floor';
  else if(above>=0.8&&notHeard>0)kind='ceiling';
  // "Not sure" places the threshold near that level, so it can stand in for
  // either side, but at least one firm answer is required.
  else if(heard+notHeard>0&&heard+unsure>0&&notHeard+unsure>0&&s.sd<=8)kind='estimate';
 }
 const round=n=>n===null?null:Number(n.toFixed(2));
 return Object.freeze({kind,thresholdDbfs:round(s.mean),sdDbfs:round(s.sd),
  lowerDbfs:round(s.lower),upperDbfs:round(s.upper),
  probabilityBelowRange:round(below),probabilityAboveRange:round(above),
  trials:observations.length,heard,notHeard,unsure});
}

/** True when the band has enough evidence for the requested precision. */
export function isHear3ThresholdSettled(estimate,{targetSdDb=3,minTrials=3,maxTrials=10}={}){
 if(estimate.trials>=maxTrials)return true;
 if(estimate.trials<minTrials)return false;
 if(estimate.kind==='floor'&&estimate.probabilityBelowRange>=0.85)return true;
 if(estimate.kind==='ceiling'&&estimate.probabilityAboveRange>=0.85)return true;
 return estimate.kind==='estimate'&&estimate.sdDbfs<=targetSdDb;
}

/**
 * Next digital level (multiple of stepDb inside the range) that minimises the
 * expected posterior entropy. Among near-equal choices the quieter one wins:
 * it is gentler on the listener and costs no information.
 */
export function chooseHear3NextLevel({observations=[],range,priorMeanDbfs=null,falseYesRate=null,
 stepDb=1,model=HEAR3_THRESHOLD_MODEL}={}){
 validRange(range);
 check(finite(stepDb)&&stepDb>0&&stepDb<=6,'Paso inválido.');
 const {thresholds,weights,falseYes}=posteriorFor({observations,range,priorMeanDbfs,falseYesRate,model});
 let best=null;
 for(let level=range.maxDbfs;level>=range.minDbfs-1e-9;level-=stepDb){
  const L=Number(level.toFixed(3));
  const p=yesProbabilities(L,thresholds,model,falseYes);
  let pYes=0;for(let i=0;i<p.length;i++)pYes+=weights[i]*p[i];
  if(pYes<=0||pYes>=1)continue;
  const afterYes=weights.map((w,i)=>w*p[i]/pYes);
  const afterNo=weights.map((w,i)=>w*(1-p[i])/(1-pYes));
  const expected=pYes*entropy(afterYes)+(1-pYes)*entropy(afterNo);
  if(best===null||expected<best.expected-1e-6||Math.abs(expected-best.expected)<=1e-6)
   best={level:L,expected};
 }
 check(best,'No hay un nivel siguiente válido.');
 return best.level;
}
