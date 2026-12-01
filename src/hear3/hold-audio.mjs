/**
 * AudioCal Hear — continuous (pulsed) tone for "hold while you hear it".
 *
 * One oscillator whose frequency and level follow the tracker. The tone is
 * pulsed (on 250 ms / off 150 ms), like the tone test, because steady tones
 * fade perceptually. Every level is checked against the authorized digital
 * range; a silent check mutes the tone completely. Any device or page
 * interruption stops the sound and reports it.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const dbToGain=db=>10**(db/20);
export const HEAR3_HOLD_PULSE=Object.freeze({onSeconds:0.25,offSeconds:0.15});

export function createHear3HoldAudio({env=globalThis,range,channel='joint',onInterrupted=()=>{}}={}){
 check(range&&finite(range.minDbfs)&&finite(range.maxDbfs)&&range.maxDbfs<=0,'Rango inválido.');
 check(['left','right','joint'].includes(channel),'Canal inválido.');
 const AC=env.AudioContext??env.webkitAudioContext;
 check(typeof AC==='function','Este navegador no puede reproducir los tonos.');
 let ctx=null,osc=null,level=null,pulse=null,pan=null,running=false,nextPulse=0;
 const doc=env.document;
 const onHidden=()=>{if(doc?.hidden&&running){stop();onInterrupted('hidden');}};
 async function start({frequencyHz,levelDbfs}){
  check(!running,'El tono ya está sonando.');
  check(finite(frequencyHz)&&frequencyHz>=20&&frequencyHz<=20000,'Frecuencia inválida.');
  check(finite(levelDbfs)&&levelDbfs>=range.minDbfs&&levelDbfs<=range.maxDbfs,'Nivel fuera del rango autorizado.');
  ctx=new AC();
  if(ctx.state!=='running')await ctx.resume?.();
  osc=ctx.createOscillator();osc.type='sine';
  osc.frequency.setValueAtTime(frequencyHz,ctx.currentTime);
  pulse=ctx.createGain();pulse.gain.setValueAtTime(0,ctx.currentTime);
  level=ctx.createGain();level.gain.setValueAtTime(0,ctx.currentTime);
  let out=level;
  if(channel!=='joint'&&typeof ctx.createStereoPanner==='function'){
   pan=ctx.createStereoPanner();pan.pan.setValueAtTime(channel==='left'?-1:1,ctx.currentTime);
   level.connect(pan);out=pan;
  }
  osc.connect(pulse);pulse.connect(level);out.connect(ctx.destination);
  osc.start();
  running=true;nextPulse=ctx.currentTime;
  doc?.addEventListener?.('visibilitychange',onHidden);
  update({frequencyHz,levelDbfs,silent:false});
 }
 /** Called on every tracker step (about 20 times a second). */
 function update({frequencyHz,levelDbfs,silent=false}){
  if(!running)return;
  check(finite(levelDbfs)&&levelDbfs>=range.minDbfs-1e-9&&levelDbfs<=range.maxDbfs+1e-9,'Nivel fuera del rango autorizado.');
  const now=ctx.currentTime;
  osc.frequency.exponentialRampToValueAtTime(frequencyHz,now+0.05);
  level.gain.linearRampToValueAtTime(silent?0:dbToGain(levelDbfs),now+0.03);
  // Pulse envelope scheduled ~0.6 s ahead (10 ms ramps, no clicks).
  const on=HEAR3_HOLD_PULSE.onSeconds,cycle=on+HEAR3_HOLD_PULSE.offSeconds;
  while(nextPulse<now+0.6){
   const t=Math.max(nextPulse,now);
   pulse.gain.setValueAtTime(0,t);pulse.gain.linearRampToValueAtTime(1,t+0.01);
   pulse.gain.setValueAtTime(1,t+on-0.01);pulse.gain.linearRampToValueAtTime(0,t+on);
   nextPulse+=cycle;
  }
 }
 function stop(){
  if(!running)return false;
  running=false;
  doc?.removeEventListener?.('visibilitychange',onHidden);
  try{const now=ctx.currentTime;level.gain.cancelScheduledValues?.(now);level.gain.setValueAtTime(0,now);osc.stop(now+0.02);}catch{}
  for(const n of [osc,pulse,level,pan])try{n?.disconnect();}catch{}
  try{void ctx.close?.();}catch{}
  ctx=osc=level=pulse=pan=null;
  return true;
 }
 return Object.freeze({start,update,stop,isRunning:()=>running});
}
