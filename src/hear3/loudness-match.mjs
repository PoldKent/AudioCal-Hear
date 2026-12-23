/**
 * AudioCal Hear — equal-LOUDNESS comparison for the song preview.
 *
 * Playing every curve with the same pre-gain is not a fair comparison: a
 * curve that boosts sounds louder, and louder is easily taken for better.
 * Here each curve gets its own pre-gain, so that the K-weighted level
 * (the frequency weighting of ITU-R BS.1770) comes out the same.
 * The spectrum is the song's own, collected while it plays; until there is
 * enough of it, a typical music spectrum is used. Loudness is a model, not
 * a measurement of what this person hears.
 */
import {hear3PreviewChannelDb,planHear3PreviewFilters} from './eq-preview-player.mjs';

const finite=n=>typeof n==='number'&&Number.isFinite(n);
/** Band centres, 1/6 octave, 31 Hz – 16 kHz. */
export const HEAR3_LOUDNESS_HZ=Object.freeze(Array.from({length:55},(_,i)=>31.25*2**(i/6)));
/** Power per band of typical music: level up to 1 kHz, then −3 dB per octave. */
const TYPICAL_POWER=HEAR3_LOUDNESS_HZ.map(f=>10**(-(f>1000?3*Math.log2(f/1000):0)/10));
/** K-weighting: low cut near 38 Hz and +4 dB above about 1.7 kHz. */
export function hear3KWeightDb(hz){
 const low=(hz/38)**2;
 return 20*Math.log10(low/Math.sqrt((1-low)**2+(hz/19)**2))+4/(1+(1700/hz)**4);
}
/** Song spectrum usable? One finite, non-negative power per band and some energy. */
export const isHear3SongPower=power=>Array.isArray(power)&&power.length===HEAR3_LOUDNESS_HZ.length&&
 power.every(p=>finite(p)&&p>=0)&&power.some(p=>p>0);
/** How much louder (dB) a planned curve plays than the same song without EQ. */
export function hear3CurveLoudnessDb(plan,{power=null}={}){
 const spectrum=isHear3SongPower(power)?power:TYPICAL_POWER;
 let flat=0,shaped=0;
 HEAR3_LOUDNESS_HZ.forEach((hz,i)=>{
  if(hz>=plan.sampleRateHz/2)return;
  const w=spectrum[i]*10**(hear3KWeightDb(hz)/10);
  for(const channel of plan.channels){
   flat+=w;
   shaped+=w*10**(hear3PreviewChannelDb(channel,hz,plan.sampleRateHz)/10);
  }
 });
 return flat>0?10*Math.log10(shaped/flat):0;
}
/**
 * sets: {name: rows}. Returns {name: {preGainDb, loudnessDb}} with equal
 * loudness for all, as loud as the peaks allow: no curve gets more than its
 * own peak-safe pre-gain and none is ever amplified.
 */
export function planHear3MatchedLevels({sets,power=null,sampleRateHz}={}){
 const plans=Object.entries(sets??{}).map(([name,rows])=>{
  const plan=planHear3PreviewFilters(rows,sampleRateHz?{sampleRateHz}:{});
  return {name,safe:plan.preGainDb,loudnessDb:hear3CurveLoudnessDb(plan,{power})};
 });
 const target=Math.min(...plans.map(p=>p.safe+p.loudnessDb));
 return Object.freeze(Object.fromEntries(plans.map(p=>[p.name,Object.freeze({
  loudnessDb:Number(p.loudnessDb.toFixed(2)),
  preGainDb:Math.min(p.safe,Math.floor((target-p.loudnessDb)*100+1e-6)/100),
 })])));
}
