/**
 * AudioCal Hear — ambient noise check with the device's own microphone.
 *
 * The microphone is opened only after the user asks for it, analysed in
 * memory (levels per octave band), and closed again. Nothing is recorded,
 * stored or sent. Phone and computer microphones are not calibrated, so the
 * verdict is an orientation (quiet / acceptable / too noisy), not a sound
 * level in dB SPL.
 */
import {hear3MicrophoneConstraints} from './microphone-choice.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);

/** Octave bands used for the check (Hz). */
export const HEAR3_NOISE_BANDS=Object.freeze([125,250,500,1000,2000,4000,8000]);
/**
 * Broadband limits in microphone dBFS with automatic gain control off.
 * Typical phone/computer microphones put a quiet room (≈35 dB SPL) near
 * −85 dBFS and conversation (≈60 dB SPL) near −60 dBFS.
 */
export const HEAR3_NOISE_LIMITS=Object.freeze({quietDbfs:-72,acceptableDbfs:-60,spikeDb:10});

const percentile=(values,p)=>{
 const s=[...values].sort((a,b)=>a-b);
 return s[Math.min(s.length-1,Math.max(0,Math.round((s.length-1)*p)))];
};

/**
 * frames: [{levelDbfs, bands:{125:dBFS,…}}] sampled every ~100 ms.
 * Uses the 90th percentile (steady noise plus frequent bursts) for the
 * verdict, and names the band that dominates the noise.
 */
export function analyzeHear3NoiseFrames(frames,{reliable=true}={}){
 check(Array.isArray(frames)&&frames.length>=3,'Medición de ruido demasiado corta.');
 for(const f of frames)check(f&&finite(f.levelDbfs),'Medición de ruido inválida.');
 const level=percentile(frames.map(f=>f.levelDbfs),0.9);
 const bands={};
 for(const hz of HEAR3_NOISE_BANDS){
  const values=frames.map(f=>f.bands?.[hz]).filter(finite);
  if(values.length)bands[hz]=Number(percentile(values,0.9).toFixed(1));
 }
 const entries=Object.entries(bands);
 const loudest=entries.length?Number(entries.sort((a,b)=>b[1]-a[1])[0][0]):null;
 const verdict=level<=HEAR3_NOISE_LIMITS.quietDbfs?'quiet':level<=HEAR3_NOISE_LIMITS.acceptableDbfs?'acceptable':'noisy';
 return Object.freeze({levelDbfs:Number(level.toFixed(1)),bands:Object.freeze(bands),
  dominantBandHz:loudest,lowFrequencyNoise:loudest!==null&&loudest<=250,
  verdict,reliable:reliable===true});
}

/** True when a short burst is clearly above the steady background. */
export function isHear3NoiseSpike(levelDbfs,baselineDbfs){
 return finite(levelDbfs)&&finite(baselineDbfs)&&levelDbfs>=Math.max(baselineDbfs+HEAR3_NOISE_LIMITS.spikeDb,
  HEAR3_NOISE_LIMITS.acceptableDbfs-6);
}

function bandLevels(analyser,sampleRate,buffer){
 analyser.getFloatFrequencyData(buffer);
 const binHz=sampleRate/analyser.fftSize,out={};
 for(const hz of HEAR3_NOISE_BANDS){
  const lo=Math.max(1,Math.floor(hz/Math.SQRT2/binHz)),hi=Math.min(buffer.length-1,Math.ceil(hz*Math.SQRT2/binHz));
  let energy=0;
  for(let i=lo;i<=hi;i++)if(finite(buffer[i]))energy+=10**(buffer[i]/10);
  out[hz]=energy>0?10*Math.log10(energy):-160;
 }
 return out;
}
function rmsDbfs(analyser,buffer){
 analyser.getFloatTimeDomainData(buffer);
 let sum=0;for(const v of buffer)sum+=v*v;
 const rms=Math.sqrt(sum/buffer.length);
 return rms>0?20*Math.log10(rms):-160;
}

/**
 * Opens the microphone, samples `durationMs`, closes it and returns the
 * analysis. `onLevel` (optional) gets each level for a live meter.
 * With `keepOpen`, returns a monitor instead: {analysis, sample(), close()}.
 */
export async function openHear3NoiseMeter({env=globalThis,durationMs=5000,intervalMs=100,onLevel=null,keepOpen=false,deviceId=null}={}){
 const media=env.navigator?.mediaDevices;
 check(typeof media?.getUserMedia==='function','Este navegador no permite usar el micrófono.');
 const AC=env.AudioContext??env.webkitAudioContext;
 check(typeof AC==='function','Este navegador no permite analizar el micrófono.');
 const stream=await media.getUserMedia(hear3MicrophoneConstraints(deviceId));
 const track=stream.getAudioTracks?.()[0];
 const settings=track?.getSettings?.()??{};
 // If the browser keeps automatic gain on, levels are only an orientation.
 const reliable=settings.autoGainControl!==true&&settings.noiseSuppression!==true;
 const ctx=new AC();
 let closed=false;
 const close=()=>{
  if(closed)return;closed=true;
  for(const t of stream.getTracks?.()??[])t.stop();
  try{void ctx.close?.();}catch{}
 };
 try{
  if(ctx.state!=='running')await ctx.resume?.();
  const source=ctx.createMediaStreamSource(stream);
  const analyser=ctx.createAnalyser();
  analyser.fftSize=4096;analyser.smoothingTimeConstant=0;
  source.connect(analyser);
  const freq=new Float32Array(analyser.frequencyBinCount),time=new Float32Array(analyser.fftSize);
  const sample=()=>{
   const frame={levelDbfs:rmsDbfs(analyser,time),bands:bandLevels(analyser,ctx.sampleRate,freq)};
   onLevel?.(frame.levelDbfs);
   return frame;
  };
  const frames=[];
  const steps=Math.max(3,Math.round(durationMs/intervalMs));
  for(let i=0;i<steps&&!closed;i++){
   await new Promise(resolve=>env.setTimeout(resolve,intervalMs));
   frames.push(sample());
  }
  const analysis=analyzeHear3NoiseFrames(frames,{reliable});
  if(!keepOpen){close();return analysis;}
  return Object.freeze({analysis,sample,close});
 }catch(error){close();throw error;}
}
