/**
 * AudioCal Hear — "hold while you hear it" tracking (Békésy audiometry).
 *
 * While the listener holds (screen, mouse button or key), the tone gets
 * quieter; when they let go, it gets louder again. The level therefore
 * zig-zags around the hearing threshold. Each change of direction is a
 * "turning point"; the threshold is the average of the turning points, which
 * also cancels most of the reaction delay (late going down, late going up).
 *
 * Two modes:
 *  - fixed: one frequency at a time, until enough turning points agree;
 *  - sweep: the frequency glides slowly from low to high while tracking,
 *    giving a continuous hearing curve (detects narrow dips between the
 *    frequencies of the tone test).
 *
 * Silent checks: once per frequency (fixed mode) the tone goes silent for a
 * moment while the listener is holding. Someone who really hears the tone
 * lets go; still holding through the silence counts as a "false hold", the
 * equivalent of the silent control trials of the tone test.
 *
 * Pure logic driven by tick(seconds, held): no audio, timers or storage.
 * The digital level never leaves the authorized range.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);

export const HEAR3_HOLD_SETTINGS=Object.freeze({
 fastRateDbPerS:6,       // until the first two turning points (find the threshold quickly)
 rateDbPerS:2.5,         // then the classic Békésy rate
 warmupTurns:2,          // first turning points are not used for the estimate
 minTurns:6,             // used turning points per frequency (3 down + 3 up)
 maxTurns:10,
 targetSeDb:1.5,         // stop once the estimate is this stable
 maxSecondsPerFrequency:45,
 ceilingSeconds:4,       // at the loudest level and still not held: not heard
 floorSeconds:4,         // at the quietest level and still held: heard at the floor
 sweepOctavesPerSecond:1/24,  // ≈ 25 s per octave
 sweepStartAboveDb:10,
 silentSeconds:2.5,      // silent check length
 silentAfterHeldSeconds:1,
 silentEverySeconds:40,  // sweep: one silent check this often
});

/**
 * Fixed-frequency tracker. frequencies: test frequencies (Hz) in order.
 * range: {minDbfs,maxDbfs}. startDbfs: first level (clamped to the range).
 */
export function createHear3HoldTracker({mode='fixed',frequencies=[],minHz=null,maxHz=null,range,startDbfs=-60,
 guideDbfs=null,settings=HEAR3_HOLD_SETTINGS}={}){
 // Sweep only: guideDbfs(f) = the threshold curve already measured. The
 // level then follows that curve and the listener only moves the offset
 // from it, so steep slopes and narrow dips are tracked near threshold.
 check(guideDbfs===null||(mode==='sweep'&&typeof guideDbfs==='function'),'Guía inválida.');
 check(mode==='fixed'||mode==='sweep','Modo inválido.');
 check(range&&finite(range.minDbfs)&&finite(range.maxDbfs)&&range.minDbfs<range.maxDbfs&&range.maxDbfs<=0,'Rango inválido.');
 const clamp=v=>Math.max(range.minDbfs,Math.min(range.maxDbfs,v));
 let freqs=[];
 if(mode==='fixed'){
  check(Array.isArray(frequencies)&&frequencies.length>=1&&frequencies.length<=31&&
   frequencies.every(f=>finite(f)&&f>=20&&f<=20000),'Frecuencias inválidas.');
  freqs=[...frequencies];
 }else{
  check(finite(minHz)&&finite(maxHz)&&minHz>=20&&maxHz<=20000&&maxHz>minHz*1.5,'Barrido inválido.');
 }
 const s=settings;
 let index=0,level=clamp(startDbfs),held=false,elapsed=0,bandElapsed=0,atCeiling=0,atFloor=0;
 let offset=s.sweepStartAboveDb;   // guided sweep: dB above the measured curve
 let turns=[];                // turning points of the current frequency (fixed) or all (sweep)
 let lastDirection=null;      // 'down' while held, 'up' while released
 let done=false;
 // Silent checks.
 let silent=0,silentReleased=false,silentDoneHere=false,heldFor=0,sinceSilent=0,skipNextTurn=false;
 const silentChecks={total:0,falseHolds:0};
 const results=[];            // fixed: [{frequencyHz,kind,thresholdDbfs,seDbfs,turns,seconds}]
 const trace=[];              // sweep: [{t,frequencyHz,levelDbfs,held}] every ~0.25 s
 let traceTimer=0;
 const octaves=mode==='sweep'?Math.log2(maxHz/minHz):0;
 const frequencyNow=()=>mode==='fixed'?freqs[index]:minHz*2**Math.min(octaves,elapsed*s.sweepOctavesPerSecond);
 const guideAt=f=>{const g=guideDbfs?guideDbfs(f):null;return finite(g)?g:null;};
 if(guideAt(frequencyNow())!==null)level=clamp(guideAt(frequencyNow())+offset);

 function estimateFixed(){
  const used=turns.slice(s.warmupTurns);
  if(used.length<2)return null;
  // Midpoints of consecutive turning points: each is one down+up excursion.
  const mids=[];for(let i=1;i<used.length;i++)mids.push((used[i-1].levelDbfs+used[i].levelDbfs)/2);
  const mean=used.reduce((a,t)=>a+t.levelDbfs,0)/used.length;
  const m=mids.reduce((a,b)=>a+b,0)/mids.length;
  const sd=Math.sqrt(mids.reduce((a,b)=>a+(b-m)**2,0)/Math.max(1,mids.length-1));
  return {thresholdDbfs:mean,seDbfs:sd/Math.sqrt(mids.length),used:used.length};
 }
 function finishFrequency(kind,estimate=null){
  results.push(Object.freeze({frequencyHz:freqs[index],kind,
   thresholdDbfs:kind==='estimate'?Math.round(estimate.thresholdDbfs*10)/10:kind==='floor'?range.minDbfs:range.maxDbfs,
   seDbfs:estimate?Math.round(estimate.seDbfs*10)/10:null,turns:turns.length,seconds:Math.round(bandElapsed*10)/10}));
  index++;turns=[];lastDirection=null;bandElapsed=0;atCeiling=0;atFloor=0;silentDoneHere=false;heldFor=0;skipNextTurn=false;
  if(index>=freqs.length){done=true;return;}
  // Next frequency starts a little above the last estimate: usually heard at once.
  const last=results.at(-1);
  level=clamp((last.kind==='estimate'?last.thresholdDbfs:startDbfs)+10);
 }
 function startSilentIfDue(){
  const due=mode==='fixed'
   ?!silentDoneHere&&turns.length>=s.warmupTurns&&heldFor>=s.silentAfterHeldSeconds
   :sinceSilent>=s.silentEverySeconds&&heldFor>=s.silentAfterHeldSeconds;
  if(!due)return false;
  silent=s.silentSeconds;silentReleased=false;silentDoneHere=true;sinceSilent=0;
  return true;
 }
 function tick(dt,isHeld){
  check(finite(dt)&&dt>=0&&dt<=1,'Paso de tiempo inválido.');
  if(done)return snapshot();
  held=Boolean(isHeld);
  if(silent>0){
   // The tone is muted and the level frozen: letting go is the right answer.
   if(!held)silentReleased=true;
   silent-=dt;elapsed+=dt;bandElapsed+=dt;
   if(silent<=0){
    silent=0;silentChecks.total++;
    if(!silentReleased)silentChecks.falseHolds++;
    // The release forced by the silence is not a turning point, and neither
    // is the next press (they come in a pair, so the average stays fair).
    lastDirection=held?'down':'up';heldFor=0;skipNextTurn=!held;
   }
   return snapshot();
  }
  heldFor=held?heldFor+dt:0;sinceSilent+=dt;
  if(held&&startSilentIfDue())return snapshot();
  const direction=held?'down':'up';
  if(lastDirection!==null&&direction!==lastDirection){
   if(skipNextTurn)skipNextTurn=false;
   else turns.push({levelDbfs:level,frequencyHz:frequencyNow(),t:elapsed,direction:lastDirection});
  }
  lastDirection=direction;
  const rate=turns.length<s.warmupTurns?s.fastRateDbPerS:s.rateDbPerS;
  const step=(held?-1:1)*rate*dt;
  elapsed+=dt;bandElapsed+=dt;
  const guide=mode==='sweep'?guideAt(frequencyNow()):null;
  if(guide!==null){
   // The offset moves; the level follows the curve plus the offset.
   offset=Math.max(range.minDbfs-guide,Math.min(range.maxDbfs-guide,offset+step));
   level=clamp(guide+offset);
  }else level=clamp(level+step);
  atCeiling=!held&&level>=range.maxDbfs?atCeiling+dt:0;
  atFloor=held&&level<=range.minDbfs?atFloor+dt:0;
  if(mode==='sweep'){
   traceTimer+=dt;
   if(traceTimer>=0.25){traceTimer=0;trace.push({t:Math.round(elapsed*100)/100,frequencyHz:Math.round(frequencyNow()),levelDbfs:Math.round(level*10)/10,held});}
   if(elapsed*s.sweepOctavesPerSecond>=octaves)done=true;
   return snapshot();
  }
  if(atCeiling>=s.ceilingSeconds){finishFrequency('ceiling');return snapshot();}
  if(atFloor>=s.floorSeconds){finishFrequency('floor');return snapshot();}
  const e=estimateFixed();
  const usedTurns=Math.max(0,turns.length-s.warmupTurns);
  if(e&&((usedTurns>=s.minTurns&&e.seDbfs<=s.targetSeDb)||usedTurns>=s.maxTurns))finishFrequency('estimate',e);
  else if(bandElapsed>=s.maxSecondsPerFrequency)finishFrequency(e&&usedTurns>=3?'estimate':'inconclusive',e);
  return snapshot();
 }
 function snapshot(){
  return Object.freeze({mode,done,frequencyHz:done&&mode==='fixed'?null:Math.round(frequencyNow()*10)/10,
   levelDbfs:Math.round(level*10)/10,held,silent:silent>0,elapsedSeconds:Math.round(elapsed*10)/10,
   silentChecks:Object.freeze({...silentChecks}),
   index,total:mode==='fixed'?freqs.length:null,
   progress:mode==='fixed'?index/freqs.length:Math.min(1,elapsed*s.sweepOctavesPerSecond/octaves),
   turnsHere:turns.length,results:Object.freeze([...results]),
   turns:mode==='sweep'?Object.freeze(turns.map(t=>Object.freeze({...t}))):undefined});
 }
 return Object.freeze({tick,snapshot,
  trace:()=>Object.freeze(trace.map(x=>Object.freeze({...x}))),
  allTurns:()=>Object.freeze(turns.map(t=>Object.freeze({...t})))});
}

/**
 * Continuous curve from a sweep's turning points: at each analysis
 * frequency, the average of the turning points within ±widthOctaves/2
 * (weighted toward the centre). Returns [{frequencyHz,thresholdDbfs,n}].
 */
export function hear3CurveFromTurns(turns,{frequencies,widthOctaves=1/3,warmup=2}={}){
 const used=(turns??[]).slice(warmup).filter(t=>finite(t.levelDbfs)&&finite(t.frequencyHz));
 return frequencies.map(f=>{
  let w=0,sum=0,n=0;
  for(const t of used){
   const d=Math.abs(Math.log2(t.frequencyHz/f));
   if(d>widthOctaves/2)continue;
   const weight=1-d/(widthOctaves/2)*0.5;
   w+=weight;sum+=weight*t.levelDbfs;n++;
  }
  return Object.freeze({frequencyHz:f,thresholdDbfs:n>=2?Math.round(sum/w*10)/10:null,n});
 });
}

/**
 * Fine adjustment after each frequency (method of adjustment): the tone
 * keeps playing a few dB above the tracked threshold and the listener moves
 * it (wheel, finger drag, arrow keys) to the point where it is just still
 * heard, then confirms. The level number is hidden and the start point is
 * random, so the position on screen cannot be memorised.
 *
 * The adjusted level is combined with the tracked estimate by precision;
 * an adjustment is taken as ±2 dB (typical for the method of adjustment).
 */
export const HEAR3_FINE_ADJUST=Object.freeze({
 stepDb:0.5,          // wheel notch, arrow key, − / + button
 pxPerDb:14,          // finger or mouse drag
 startAboveMinDb:4,   // random start, clearly audible
 startAboveMaxDb:8,
 maxAboveDb:12,       // never far above the tracked threshold
 maxBelowDb:15,
 sdDb:2,
 maxSeconds:45,       // then the adjustment is skipped
});
const clampFine=(level,estimate,range,s)=>Math.min(Math.min(range.maxDbfs,estimate+s.maxAboveDb),
 Math.max(Math.max(range.minDbfs,estimate-s.maxBelowDb),level));
export function hear3FineAdjustStart(estimateDbfs,range,random=Math.random,s=HEAR3_FINE_ADJUST){
 check(finite(estimateDbfs)&&range&&finite(range.minDbfs)&&finite(range.maxDbfs),'Ajuste fino inválido.');
 const r=random();
 check(finite(r)&&r>=0&&r<=1,'Número aleatorio inválido.');
 const start=estimateDbfs+s.startAboveMinDb+(s.startAboveMaxDb-s.startAboveMinDb)*r;
 return Math.round(clampFine(start,estimateDbfs,range,s)*10)/10;
}
export function hear3FineAdjustLevel(levelDbfs,deltaDb,estimateDbfs,range,s=HEAR3_FINE_ADJUST){
 check(finite(levelDbfs)&&finite(deltaDb)&&finite(estimateDbfs),'Ajuste fino inválido.');
 return Math.round(clampFine(levelDbfs+deltaDb,estimateDbfs,range,s)*10)/10;
}
/** A tracked result combined with its fine adjustment (null: unchanged). */
export function hear3ApplyFineAdjustment(result,fineDbfs,{sdDb=HEAR3_FINE_ADJUST.sdDb}={}){
 if(!result||result.kind!=='estimate'||!finite(fineDbfs)||!finite(result.thresholdDbfs))return result;
 const trackedSd=Math.max(1.5,2*(finite(result.seDbfs)?result.seDbfs:1.5));
 const wa=1/trackedSd**2,wb=1/sdDb**2;
 const merged=(result.thresholdDbfs*wa+fineDbfs*wb)/(wa+wb);
 return Object.freeze({...result,thresholdDbfs:Math.round(merged*10)/10,
  seDbfs:Math.round(1/Math.sqrt(wa+wb)/2*10)/10,trackedDbfs:result.thresholdDbfs,fineDbfs:Math.round(fineDbfs*10)/10});
}
