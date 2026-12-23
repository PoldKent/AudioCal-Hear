/**
 * AudioCal Hear — listen to the visible EQ with the user's OWN audio file.
 *
 * The file stays on the device (object URL, never uploaded or stored).
 * Playback starts only after an explicit click. A fixed digital pre-gain
 * keeps the filtered peak below 0 dBFS in this ideal model. The caller can
 * ask for a lower one, so that every compared curve sounds equally loud
 * (loudness-match.mjs) and the comparison is not "louder = better".
 * This is a preview in the browser: it does not change any device EQ and
 * is not a calibrated or SPL-safe measurement.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export const HEAR3_PREVIEW_MAX_FILE_BYTES=200*1024*1024;
export const HEAR3_PREVIEW_GUARD_DB=1;
export const HEAR3_PREVIEW_REFERENCE_RATE=48000;
/** "timeupdate" arrives about 4 times per second. */
export const HEAR3_PREVIEW_MIN_FRAMES=8;
const AUDIO_NAME=/\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|webm)$/i;

/** RBJ peaking-filter Q for a bandwidth of N octaves. */
export function qForOctaves(octaves){
 check(finite(octaves)&&octaves>0,'Invalid band spacing');
 const p=2**octaves;
 return Math.min(8,Math.max(0.3,Math.sqrt(p)/(p-1)));
}
function peakingCoefficients(frequencyHz,gainDb,q,rate){
 const w=2*Math.PI*frequencyHz/rate,alpha=Math.sin(w)/(2*q),A=10**(gainDb/40);
 const a0=1+alpha/A;
 return {b0:(1+alpha*A)/a0,b1:-2*Math.cos(w)/a0,b2:(1-alpha*A)/a0,
  a1:-2*Math.cos(w)/a0,a2:(1-alpha/A)/a0};
}
function cascadeDbAt(filters,hz,rate){
 const w=2*Math.PI*hz/rate,c=Math.cos(w),s=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w);
 let db=0;
 for(const {b0,b1,b2,a1,a2} of filters){
  const nr=b0+b1*c+b2*c2,ni=-b1*s-b2*s2,dr=1+a1*c+a2*c2,di=-a1*s-a2*s2;
  db+=10*Math.log10((nr*nr+ni*ni)/(dr*dr+di*di));
 }
 return db;
}
/** Response (dB) of one planned channel at a frequency. */
export function hear3PreviewChannelDb(channel,hz,rate){
 return cascadeDbAt(channel.filters,hz,rate);
}
/**
 * Plans one peaking filter per declared band (Q from the spacing between
 * neighbouring bands) and a constant pre-gain from the modelled peak.
 */
export function planHear3PreviewFilters(rows,{sampleRateHz=HEAR3_PREVIEW_REFERENCE_RATE}={}){
 check(Array.isArray(rows)&&rows.length>=2&&rows.length<=62,'La curva debe tener de 2 a 31 bandas por canal.');
 check(finite(sampleRateHz)&&sampleRateHz>=8000&&sampleRateHz<=384000,'Frecuencia de muestreo inválida.');
 // Rows may carry channel 'left' / 'right' (one curve per ear) or 'joint'.
 const order=[],groups=new Map();
 for(const r of rows){
  const channel=r?.channel??'joint';
  check(['left','right','joint'].includes(channel),'Canal inválido.');
  if(!groups.has(channel)){groups.set(channel,[]);order.push(channel);}
  groups.get(channel).push(r);
 }
 check(order.length===1||(order.length===2&&order[0]==='left'&&order[1]==='right'),
  'Usa una curva común o una izquierda y otra derecha.');
 const nyquistSafe=sampleRateHz*0.45;
 let peakDb=0,anyActive=false;
 const channels=order.map(channel=>{
  const list=groups.get(channel);
  check(list.length>=2&&list.length<=31,'La curva debe tener de 2 a 31 bandas por canal.');
  let last=0;
  for(const r of list){
   check(finite(r.frequencyHz)&&r.frequencyHz>last&&r.frequencyHz>=20&&r.frequencyHz<=20000,
    'Frecuencias de la curva inválidas.');
   check(finite(r.gainDb)&&Math.abs(r.gainDb)<=12,'Ganancia fuera de rango.');
   last=r.frequencyHz;
  }
  const bands=list.map((r,i)=>{
   const left=list[i-1],right=list[i+1];
   const spans=[left&&Math.log2(r.frequencyHz/left.frequencyHz),
    right&&Math.log2(right.frequencyHz/r.frequencyHz)].filter(Boolean);
   const octaves=spans.reduce((a,b)=>a+b,0)/spans.length;
   return Object.freeze({channel,frequencyHz:r.frequencyHz,gainDb:r.gainDb,
    q:Number(qForOctaves(octaves).toFixed(4)),active:r.frequencyHz<nyquistSafe});
  });
  const modelled=bands.filter(b=>b.active&&b.gainDb!==0)
   .map(b=>peakingCoefficients(b.frequencyHz,b.gainDb,b.q,sampleRateHz));
  if(modelled.length){
   anyActive=true;
   const points=bands.map(b=>b.frequencyHz);
   for(let i=0;i<=480;i++)points.push(20*(1000**(i/480))); // 20 Hz – 20 kHz, log grid
   for(const hz of points)if(hz<sampleRateHz/2)peakDb=Math.max(peakDb,cascadeDbAt(modelled,hz,sampleRateHz));
  }
  return Object.freeze({channel,bands:Object.freeze(bands),filters:Object.freeze(modelled)});
 });
 const need=anyActive?Math.max(0,peakDb)+HEAR3_PREVIEW_GUARD_DB:0;
 const preGainDb=need?-Math.ceil(need*4-1e-9)/4:0;
 return Object.freeze({channels:Object.freeze(channels),
  bands:Object.freeze(channels.flatMap(c=>c.bands)),
  stereo:channels.length===2,modelledPeakDb:Number(peakDb.toFixed(3)),preGainDb,sampleRateHz});
}
export function isHear3PreviewAudioFile(file){
 return Boolean(file)&&finite(file.size)&&file.size>0&&file.size<=HEAR3_PREVIEW_MAX_FILE_BYTES&&
  ((typeof file.type==='string'&&file.type.startsWith('audio/'))||AUDIO_NAME.test(String(file.name||'')));
}
/**
 * Creates a lazily wired Web Audio preview around an <audio> element.
 * Nothing is played, decoded or connected until play({userInitiated:true}).
 */
export function createHear3EqPreviewPlayer({env=globalThis,audio,spectrumHz=null,onSpectrum=null}={}){
 check(audio&&typeof audio.play==='function','Falta el reproductor de audio.');
 // Long-term spectrum of the song, before any EQ, collected while it plays:
 // it lets the caller match the loudness of the curves for THIS song.
 let analyser=null,bins=null,power=null,frames=0;
 function resetSpectrum(){power=Array.isArray(spectrumHz)?spectrumHz.map(()=>0):null;frames=0;}
 resetSpectrum();
 function sampleSpectrum(){
  if(!analyser||!power||state!=='playing')return;
  analyser.getFloatFrequencyData(bins);
  const binHz=ctx.sampleRate/analyser.fftSize;
  let any=false;
  const next=power.map((sum,i)=>{
   // One band: from halfway to the previous centre to halfway to the next.
   const hz=spectrumHz[i],step=i?spectrumHz[i]/spectrumHz[i-1]:spectrumHz[1]/spectrumHz[0],edge=Math.sqrt(step);
   const from=Math.max(1,Math.round(hz/edge/binHz)),to=Math.max(from+1,Math.round(hz*edge/binHz));
   let p=0;
   for(let k=from;k<to&&k<bins.length;k++)if(Number.isFinite(bins[k]))p+=10**(bins[k]/10);
   // Narrow bass bands share a bin: keep the density, not the whole bin.
   p*=(hz*edge-hz/edge)/binHz/(to-from);
   if(p>1e-10)any=true;
   return sum+p;
  });
  if(any){power=next;if(++frames===HEAR3_PREVIEW_MIN_FRAMES)onSpectrum?.();}
 }
 audio.addEventListener?.('timeupdate',sampleSpectrum);
 let url=null,ctx=null,pre=null,filters=[],plan=null,rows=null,bypass=false,state='empty',disposed=false,sharedPre=null,playRequest=0;
 const withSharedPre=p=>finite(sharedPre)&&sharedPre<p.preGainDb?Object.freeze({...p,preGainDb:sharedPre}):p;
 const dbToGain=db=>10**(db/20);
 function applyGains(){
  if(!ctx||!plan)return;
  const now=ctx.currentTime;
  pre.gain.setValueAtTime(dbToGain(plan.preGainDb),now);
  plan.bands.forEach((b,i)=>{
   const f=filters[i];
   f.frequency.setValueAtTime(b.frequencyHz,now);
   f.Q.setValueAtTime(b.q,now);
   f.gain.setValueAtTime(bypass||!b.active?0:b.gainDb,now);
  });
 }
 function wire(){
  const Context=env.AudioContext||env.webkitAudioContext;
  check(typeof Context==='function','Este navegador no permite escuchar la vista previa.');
  const next=new Context();
  check(typeof next.createMediaElementSource==='function'&&typeof next.createBiquadFilter==='function',
   'Este navegador no permite escuchar la vista previa.');
  ctx=next;
  plan=withSharedPre(planHear3PreviewFilters(rows,{sampleRateHz:finite(ctx.sampleRate)?ctx.sampleRate:HEAR3_PREVIEW_REFERENCE_RATE}));
  const source=ctx.createMediaElementSource(audio);
  pre=ctx.createGain();
  source.connect(pre);
  if(power&&typeof ctx.createAnalyser==='function'){
   analyser=ctx.createAnalyser();
   analyser.fftSize=8192;analyser.smoothingTimeConstant=0;
   bins=new Float32Array(analyser.frequencyBinCount);
   source.connect(analyser);
  }
  const chain=(input,list,output,outIndex=0,inIndex=0)=>{
   let node=input,first=true;
   for(let i=0;i<list.length;i++){
    const f=ctx.createBiquadFilter();f.type='peaking';filters.push(f);
    if(first&&input.numberOfOutputs>1)node.connect(f,outIndex);else node.connect(f);
    node=f;first=false;
   }
   if(output.numberOfInputs>1)node.connect(output,0,inIndex);else node.connect(output);
  };
  filters=[];
  if(plan.stereo){
   check(typeof ctx.createChannelSplitter==='function'&&typeof ctx.createChannelMerger==='function',
    'Este navegador no permite escuchar la vista previa.');
   // Mono songs are up-mixed so each ear receives its own curve.
   pre.channelCount=2;pre.channelCountMode='explicit';pre.channelInterpretation='speakers';
   const split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2);
   pre.connect(split);
   chain(split,plan.channels[0].bands,merge,0,0);
   chain(split,plan.channels[1].bands,merge,1,1);
   merge.connect(ctx.destination);
  }else chain(pre,plan.bands,ctx.destination);
  layout=signature(plan);
  applyGains();
 }
 const signature=p=>p.channels.map(c=>c.channel+':'+c.bands.map(b=>b.frequencyHz).join(',')).join('|');
 let layout='';
 return Object.freeze({
  loadFile(file){
   check(!disposed,'Vista previa cerrada.');
   check(isHear3PreviewAudioFile(file),'Elige un archivo de audio de hasta 200 MB.');
   playRequest++;audio.pause();resetSpectrum();
   if(url)env.URL.revokeObjectURL(url);
   url=env.URL.createObjectURL(file);
   audio.src=url;audio.preload='metadata';
   state='ready';
  },
  // preGainDb (optional): a lower pre-gain, so several curves can be compared
  // at the same loudness. Never raises the planned (peak-safe) pre-gain.
  setEq(nextRows,{preGainDb}={}){
   check(Array.isArray(nextRows),'Curva inválida.');
   const candidate=nextRows.map(r=>({channel:r.channel??'joint',frequencyHz:r.frequencyHz,gainDb:r.gainDb}));
   sharedPre=finite(preGainDb)?preGainDb:null;
   const nextPlan=withSharedPre(planHear3PreviewFilters(candidate,{sampleRateHz:ctx&&finite(ctx.sampleRate)?ctx.sampleRate:HEAR3_PREVIEW_REFERENCE_RATE}));
   if(ctx&&signature(nextPlan)!==layout){
    // Different band layout: rebuild on the next explicit play.
    audio.pause();state=url?'ready':'empty';
    void ctx.close?.();ctx=null;filters=[];pre=null;analyser=null;
   }
   rows=candidate;plan=nextPlan;
   applyGains();
   return plan;
  },
  /** Song power per band, once about two seconds were heard; otherwise null. */
  getSongPower:()=>frames>=HEAR3_PREVIEW_MIN_FRAMES?power.slice():null,
  setLoop(value){audio.loop=value===true;},
  setBypass(value){bypass=value===true;applyGains();return bypass;},
  async play({userInitiated=false}={}){
   check(userInitiated===true,'La vista previa solo suena después de pulsar Reproducir.');
   check(!disposed&&url&&rows,'Primero elige una canción.');
   // Stopped (or the result closed) while the audio was still starting:
   // the song must not begin later, over another screen or a test.
   const request=++playRequest;
   if(!ctx)wire();
   await ctx.resume?.();
   if(request!==playRequest)return false;
   await audio.play();
   if(request!==playRequest){audio.pause();return false;}
   state='playing';
   return true;
  },
  pause(){playRequest++;audio.pause();if(state==='playing')state='paused';},
  stop(){
   playRequest++;audio.pause();
   try{audio.currentTime=0;}catch{}
   if(state==='playing'||state==='paused')state='ready';
  },
  getState:()=>Object.freeze({state,bypass,preGainDb:plan?.preGainDb??null,
   modelledPeakDb:plan?.modelledPeakDb??null}),
  async dispose(){
   if(disposed)return;
   disposed=true;playRequest++;audio.pause();
   if(url)env.URL.revokeObjectURL(url);
   url=null;audio.removeAttribute?.('src');state='empty';
   await ctx?.close?.();ctx=null;
  },
 });
}
