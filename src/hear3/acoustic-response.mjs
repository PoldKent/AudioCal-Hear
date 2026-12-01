/**
 * AudioCal Hear — acoustic check of speakers or a car with a microphone.
 *
 * The device plays a short sequence of warble tones (one per third-octave
 * band, 63 Hz–5 kHz) through the speakers while its microphone listens at
 * the listening position. Each band is identified by frequency, so no
 * timing synchronisation is needed. Microphones in phones and computers are
 * not calibrated, so only the SHAPE between 63 Hz and 5 kHz is used, and
 * mainly to reduce peaks (room or cabin resonances).
 */
import {hear3MicrophoneConstraints} from './microphone-choice.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);

export const HEAR3_ACOUSTIC_FREQUENCIES=Object.freeze([63,80,100,125,160,200,250,315,400,500,630,800,
 1000,1250,1600,2000,2500,3150,4000,5000]);
export const HEAR3_ACOUSTIC_SETTINGS=Object.freeze({levelDbfs:-24,stepSeconds:0.45,gapSeconds:0.05,
 minSnrDb:10,share:0.5,maxBoostDb:3});
const median=v=>{const s=[...v].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};

/** Plays the measurement sequence. Returns {done: Promise, stop()}. */
export function playHear3MeasurementSignal({env=globalThis,levelDbfs=HEAR3_ACOUSTIC_SETTINGS.levelDbfs,
 frequencies=HEAR3_ACOUSTIC_FREQUENCIES,onStep=null}={}){
 check(finite(levelDbfs)&&levelDbfs<=-18&&levelDbfs>=-60,'Nivel de medición no permitido.');
 const AC=env.AudioContext??env.webkitAudioContext;
 check(typeof AC==='function','Este navegador no permite reproducir la señal.');
 const ctx=new AC();
 const {stepSeconds,gapSeconds}=HEAR3_ACOUSTIC_SETTINGS;
 const amplitude=10**(levelDbfs/20);
 let stopped=false,timer=null,resolveDone;
 const done=new Promise(r=>{resolveDone=r;});
 const nodes=[];
 const start=async()=>{
  if(ctx.state!=='running')await ctx.resume?.();
  const t0=ctx.currentTime+0.15;
  frequencies.forEach((f,i)=>{
   const at=t0+i*(stepSeconds+gapSeconds);
   const osc=ctx.createOscillator(),gain=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain();
   osc.type='sine';osc.frequency.setValueAtTime(f,at);
   // Warble ±5 % at 8 Hz: avoids a single standing-wave null in the room.
   lfo.frequency.setValueAtTime(8,at);depth.gain.setValueAtTime(f*0.05,at);
   lfo.connect(depth);depth.connect(osc.frequency);
   gain.gain.setValueAtTime(0,at);
   gain.gain.linearRampToValueAtTime(amplitude,at+0.03);
   gain.gain.setValueAtTime(amplitude,at+stepSeconds-0.03);
   gain.gain.linearRampToValueAtTime(0,at+stepSeconds);
   osc.connect(gain);gain.connect(ctx.destination);
   osc.start(at);osc.stop(at+stepSeconds);lfo.start(at);lfo.stop(at+stepSeconds);
   nodes.push(osc,lfo);
  });
  const total=frequencies.length*(stepSeconds+gapSeconds)+0.3;
  let step=0;
  timer=env.setInterval(()=>{
   step++;onStep?.(Math.min(1,step*0.1/total));
   if(step*0.1>=total)finish();
  },100);
 };
 const finish=()=>{
  if(timer!==null)env.clearInterval(timer);timer=null;
  for(const n of nodes){try{n.stop?.();}catch{}}
  try{void ctx.close?.();}catch{}
  resolveDone(!stopped);
 };
 start().catch(()=>{stopped=true;finish();});
 return Object.freeze({done,stop(){stopped=true;finish();}});
}

/**
 * Listens with the microphone and keeps, for every measurement frequency,
 * the loudest third-octave level heard, plus the quietest (background).
 */
export async function listenHear3MeasurementSignal({env=globalThis,frequencies=HEAR3_ACOUSTIC_FREQUENCIES,deviceId=null}={}){
 const media=env.navigator?.mediaDevices;
 check(typeof media?.getUserMedia==='function','Este navegador no permite usar el micrófono.');
 const AC=env.AudioContext??env.webkitAudioContext;
 check(typeof AC==='function','Este navegador no permite analizar el micrófono.');
 const stream=await media.getUserMedia(hear3MicrophoneConstraints(deviceId));
 const settings=stream.getAudioTracks?.()[0]?.getSettings?.()??{};
 const reliable=settings.autoGainControl!==true&&settings.noiseSuppression!==true&&settings.echoCancellation!==true;
 const ctx=new AC();
 let closed=false,timer=null;
 const peak=Object.fromEntries(frequencies.map(f=>[f,-200])),floor=Object.fromEntries(frequencies.map(f=>[f,0]));
 const close=()=>{
  if(closed)return;closed=true;
  if(timer!==null)env.clearInterval(timer);
  for(const t of stream.getTracks?.()??[])t.stop();
  try{void ctx.close?.();}catch{}
 };
 try{
  if(ctx.state!=='running')await ctx.resume?.();
  const source=ctx.createMediaStreamSource(stream);
  const analyser=ctx.createAnalyser();
  analyser.fftSize=8192;analyser.smoothingTimeConstant=0;
  source.connect(analyser);
  const bins=new Float32Array(analyser.frequencyBinCount);
  const binHz=ctx.sampleRate/analyser.fftSize;
  timer=env.setInterval(()=>{
   analyser.getFloatFrequencyData(bins);
   for(const f of frequencies){
    const lo=Math.max(1,Math.floor(f*2**(-1/6)/binHz)),hi=Math.min(bins.length-1,Math.ceil(f*2**(1/6)/binHz));
    let e=0;for(let i=lo;i<=hi;i++)if(finite(bins[i]))e+=10**(bins[i]/10);
    const db=e>0?10*Math.log10(e):-200;
    if(db>peak[f])peak[f]=db;
    if(db<floor[f])floor[f]=db;
   }
  },50);
 }catch(error){close();throw error;}
 return Object.freeze({
  stop(){close();return Object.freeze({reliable,levels:Object.freeze(frequencies.map(f=>Object.freeze({frequencyHz:f,
   peakDb:Number(peak[f].toFixed(1)),floorDb:Number(floor[f].toFixed(1))})))});},
 });
}

/**
 * Turns measured band levels into a correction (same interface as a model
 * correction): bands without enough signal over the background are left
 * out; the response is centred and lightly smoothed; atDb is the full
 * estimated difference and bandDb applies HALF of it with boosts ≤ +3 dB.
 */
export function analyzeHear3AcousticResponse({levels,reliable=true}={}){
 check(Array.isArray(levels)&&levels.length>=3,'Medición incompleta.');
 const usable=levels.filter(l=>finite(l.peakDb)&&finite(l.floorDb)&&l.peakDb-l.floorDb>=HEAR3_ACOUSTIC_SETTINGS.minSnrDb);
 if(usable.length<Math.ceil(levels.length*0.6))return Object.freeze({ok:false,reason:'low-signal',usable:usable.length,total:levels.length});
 const centre=median(usable.map(l=>l.peakDb));
 let points=usable.map(l=>({frequencyHz:l.frequencyHz,db:l.peakDb-centre}));
 // Three-band smoothing (≈ one octave): a single narrow reading is not a trend.
 points=points.map((p,i)=>{
  const near=points.slice(Math.max(0,i-1),i+2).map(x=>x.db);
  return {frequencyHz:p.frequencyHz,db:near.reduce((a,b)=>a+b,0)/near.length};
 });
 return correctionFromResponse(points,reliable);
}
/** Correction (same interface as a model correction) from a measured response. */
function correctionFromResponse(points,reliable){
 // Correction = opposite of the measured response.
 const corr=points.map(p=>({frequencyHz:p.frequencyHz,db:-p.db}));
 const interpolate=f=>{
  if(f<=corr[0].frequencyHz)return corr[0].db;
  if(f>=corr.at(-1).frequencyHz)return 0;           // above 5 kHz: not measured, no change
  const i=corr.findIndex(x=>x.frequencyHz>=f);
  if(corr[i].frequencyHz===f)return corr[i].db;
  const a=corr[i-1],b=corr[i],w=Math.log(f/a.frequencyHz)/Math.log(b.frequencyHz/a.frequencyHz);
  return a.db*(1-w)+b.db*w;
 };
 const {share,maxBoostDb}=HEAR3_ACOUSTIC_SETTINGS;
 return Object.freeze({ok:true,estimated:true,reliable,
  model:Object.freeze({fullName:'acoustic',creator:'microphone'}),
  atDb:interpolate,
  bandDb(f,widthOctaves=1){
   const w=Math.max(0.1,Math.min(2,widthOctaves));let sum=0;const n=9;
   for(let i=0;i<n;i++)sum+=interpolate(f*2**((i/(n-1)-0.5)*w));
   return Math.min(maxBoostDb,share*sum/n);
  },
  points:Object.freeze(points.map(p=>Object.freeze({frequencyHz:p.frequencyHz,db:Number(p.db.toFixed(1))}))),
 });
}

/*
 * Two devices (e.g. a car over Bluetooth, where opening the microphone on
 * the playing phone would switch it to "hands-free"): one device plays the
 * tones, another listens at the seat and shows a short code that carries
 * the measured response to the first one. Nothing is sent anywhere: the
 * user types the code.
 *
 * Code: "A" (version), one character per band (response in whole dB,
 * -15…+15, or "missing"), one for reliability, one checksum, grouped by 4.
 */
const CODE_ALPHABET='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MISSING=31;
export function encodeHear3AcousticCode(analysis){
 check(analysis?.ok&&Array.isArray(analysis.points)&&analysis.points.length>=3,'No hay una medición para compartir.');
 const byHz=new Map(analysis.points.map(p=>[p.frequencyHz,p.db]));
 const values=HEAR3_ACOUSTIC_FREQUENCIES.map(f=>byHz.has(f)?Math.max(-15,Math.min(15,Math.round(byHz.get(f))))+15:MISSING);
 values.push(analysis.reliable?1:0);
 const sum=values.reduce((a,v,i)=>a+v*(i+1),0)%32;
 const raw='A'+[...values,sum].map(v=>CODE_ALPHABET[v]).join('');
 return raw.match(/.{1,4}/g).join('-');
}
/** Returns the correction carried by a code, or null when the code is wrong. */
export function decodeHear3AcousticCode(code){
 const raw=String(code??'').toUpperCase().replace(/[^0-9A-Z]/g,'');
 const n=HEAR3_ACOUSTIC_FREQUENCIES.length;
 if(raw.length!==n+3||raw[0]!=='A')return null;
 const values=[...raw.slice(1)].map(c=>CODE_ALPHABET.indexOf(c));
 if(values.some(v=>v<0))return null;
 const sum=values.pop();
 if(values.reduce((a,v,i)=>a+v*(i+1),0)%32!==sum)return null;
 const reliable=values.pop();
 if(reliable>1)return null;
 const points=[];
 for(let i=0;i<n;i++){
  if(values[i]===MISSING)continue;
  if(values[i]>30)return null;
  points.push({frequencyHz:HEAR3_ACOUSTIC_FREQUENCIES[i],db:values[i]-15});
 }
 if(points.length<Math.ceil(n*0.6))return null;
 return correctionFromResponse(points,reliable===1);
}
