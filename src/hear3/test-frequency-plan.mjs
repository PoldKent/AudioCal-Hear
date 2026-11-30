/**
 * AudioCal Hear — which frequencies to TEST, independent of the user's
 * equalizer, and how a result measured there is carried to the equalizer's
 * own bands.
 *
 * Measuring at fixed, audiometry-like frequencies means the precision no
 * longer depends on how many bands the user's equalizer has: a 31-band
 * graphic EQ and a 5-band phone EQ get the same, well-sampled hearing curve,
 * interpolated on a logarithmic frequency axis.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const half=n=>Math.round(n*2)/2;

/** Audiometric frequencies (octaves from 1 kHz plus 3 and 6 kHz). */
export const HEAR3_TEST_LADDER=Object.freeze([63,125,250,500,1000,2000,3000,4000,6000,8000,12000]);
const OCTAVES=Object.freeze([63,125,250,500,1000,2000,4000,8000,12000]);

/** Threshold-search settings per mode (validated by simulation, see tools/). */
export const HEAR3_TEST_MODES=Object.freeze({
 quick:Object.freeze({strategy:'bayesian',maxTrialsPerBand:8,minTrialsPerBand:3,targetSdDb:3,
  catchTrials:true,pulsed:true,coarseStepDb:6}),
 precise:Object.freeze({strategy:'bayesian',maxTrialsPerBand:12,minTrialsPerBand:4,targetSdDb:2,
  catchTrials:true,pulsed:true,coarseStepDb:6}),
});
/** Average tones per frequency (including the silent control) in simulation. */
const TONES_PER_FREQUENCY=Object.freeze({quick:6.1,precise:8.4});
/** Seconds per tone: 3 s of sound plus the time to answer. */
const SECONDS_PER_TONE=4.2;

export function hear3ModeFromOptions(options){
 for(const [mode,settings] of Object.entries(HEAR3_TEST_MODES)){
  if(options&&options.strategy===settings.strategy&&options.targetSdDb===settings.targetSdDb&&
   options.maxTrialsPerBand===settings.maxTrialsPerBand)return mode;
 }
 return null;
}

/**
 * eqFrequencies: the equalizer's band frequencies (Hz).
 * quick: every other octave around 1 kHz (plus both ends) — about as many
 * tones as a 5-band test. precise: every audiometric frequency in range.
 */
export function planHear3TestFrequencies({mode='quick',eqFrequencies}={}){
 check(Object.hasOwn(HEAR3_TEST_MODES,mode),'Modo de prueba desconocido.');
 check(Array.isArray(eqFrequencies)&&eqFrequencies.length>=1&&eqFrequencies.every(f=>finite(f)&&f>=20&&f<=20000),
  'Frecuencias del ecualizador inválidas.');
 const low=Math.min(...eqFrequencies)/Math.SQRT2,high=Math.max(...eqFrequencies)*Math.SQRT2;
 let chosen;
 if(mode==='precise'){
  chosen=HEAR3_TEST_LADDER.filter(f=>f>=low&&f<=high);
 }else{
  const inRange=OCTAVES.filter(f=>f>=low&&f<=high);
  chosen=inRange.filter(f=>{
   const steps=Math.round(Math.log2(f/1000));
   return steps%2===0||f===inRange[0]||f===inRange.at(-1);
  });
 }
 // A very narrow equalizer still needs a few points to draw a curve.
 const ladder=mode==='precise'?HEAR3_TEST_LADDER:OCTAVES;
 const centre=Math.sqrt(Math.min(...eqFrequencies)*Math.max(...eqFrequencies));
 const byDistance=[...ladder].sort((a,b)=>Math.abs(Math.log(a/centre))-Math.abs(Math.log(b/centre)));
 for(const f of byDistance){if(chosen.length>=3)break;if(!chosen.includes(f))chosen.push(f);}
 return chosen.sort((a,b)=>a-b).map(frequencyHz=>({id:'test-'+frequencyHz,frequencyHz}));
}

/** Approximate test duration in minutes. */
export function estimateHear3TestMinutes({mode='quick',frequencies,ears=1}={}){
 check(Object.hasOwn(TONES_PER_FREQUENCY,mode),'Modo de prueba desconocido.');
 check(Number.isInteger(frequencies)&&frequencies>0&&(ears===1||ears===2),'Datos de duración inválidos.');
 return Math.max(1,Math.round(frequencies*ears*TONES_PER_FREQUENCY[mode]*SECONDS_PER_TONE/60));
}

/**
 * Carries a result measured at test frequencies to the equalizer's bands:
 * gains are interpolated linearly on a log-frequency axis per ear and held
 * flat beyond the measured ends (never extrapolated upward). A "too loud"
 * report keeps its cut at the nearest band within half an octave.
 */
export function mapHear3EqToBands({rows,eqFrequencies,limits}={}){
 check(Array.isArray(rows)&&rows.length>=1,'Resultado vacío.');
 check(Array.isArray(eqFrequencies)&&eqFrequencies.length>=1,'Frecuencias del ecualizador inválidas.');
 check(limits&&finite(limits.boostDb)&&finite(limits.cutDb),'Límites inválidos.');
 const channels=[...new Set(rows.map(r=>r.channel??'joint'))];
 const bands=[...new Set(eqFrequencies)].sort((a,b)=>a-b);
 return Object.freeze(channels.flatMap(channel=>{
  const measured=rows.filter(r=>(r.channel??'joint')===channel).sort((a,b)=>a.frequencyHz-b.frequencyHz);
  return bands.map(f=>{
   let gain,source,confidence,from,margin;
   const exact=measured.find(r=>r.frequencyHz===f);
   if(exact){gain=exact.gainDb;source=exact.source;confidence=exact.confidence;from=[f];margin=exact.marginDb??null;}
   else if(f<measured[0].frequencyHz||f>measured.at(-1).frequencyHz){
    const edge=f<measured[0].frequencyHz?measured[0]:measured.at(-1);
    gain=edge.gainDb;source='held-from-nearest-test';confidence='low';from=[edge.frequencyHz];
    margin=edge.marginDb??null;
   }else{
    const i=measured.findIndex(r=>r.frequencyHz>f);
    const a=measured[i-1],b=measured[i];
    const w=Math.log(f/a.frequencyHz)/Math.log(b.frequencyHz/a.frequencyHz);
    gain=a.gainDb*(1-w)+b.gainDb*w;
    source='interpolated';
    const rank={none:0,'subjective-single-response':1,low:1,medium:2,high:3};
    confidence=(rank[a.confidence]??0)<=(rank[b.confidence]??0)?a.confidence:b.confidence;
    from=[a.frequencyHz,b.frequencyHz];
    const m=[a.marginDb,b.marginDb].filter(finite);
    margin=m.length?Math.max(...m):null;
   }
   const nearest=[...measured].sort((x,y)=>Math.abs(Math.log(x.frequencyHz/f))-Math.abs(Math.log(y.frequencyHz/f)))[0];
   if(nearest.source==='explicit-too-loud-attenuate'&&Math.abs(Math.log2(nearest.frequencyHz/f))<=0.5){
    gain=Math.min(gain,-1);source='explicit-too-loud-attenuate';confidence='subjective-single-response';
   }
   // An in-between band inherits the shape, not sub-decibel noise.
   if(source==='interpolated'&&Math.abs(gain)<1)gain=0;
   gain=half(Math.max(-limits.cutDb,Math.min(limits.boostDb,gain)));
   if(Object.is(gain,-0))gain=0;
   return Object.freeze({channel,bandId:'eq-'+f,frequencyHz:f,gainDb:gain,source,confidence,marginDb:margin,
    deviationDb:null,referenceExtrapolated:f>12500,measuredFromHz:Object.freeze(from)});
  });
 }));
}
