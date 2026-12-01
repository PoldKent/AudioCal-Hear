/**
 * Hear 3.0 P0 research pilot — sweep-confirmation -> discrete-tone coordinator.
 * D-003/004/006/021/028–034/037/038/054–057/063.
 *
 * It consumes a validated sweep confirmation plan and the existing verified
 * Web Audio session controller. It NEVER synthesizes threshold numbers or EQ,
 * and no dBFS value establishes a physical sound-pressure limit.
 */
const check=(condition,message)=>{if(!condition)throw Error(message);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const clone=x=>JSON.parse(JSON.stringify(x));
import {estimateHear3Threshold,chooseHear3NextLevel,isHear3ThresholdSettled,
  estimateHear3FalseYesRate} from './threshold-estimator.mjs';
// Silent catch trial position within a band (after 2–4 real answers),
// derived from the band id so a recovered exam schedules the same trial.
// A "not heard" answer during a burst of room noise is repeated at most
// this many times per frequency (then the answer counts as given).
export const HEAR3_MAX_NOISE_DISCARDS=3;
const catchSlot=id=>2+[...id].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7)%3;

export function createHear3AdaptiveDiscreteExam({
  plan,sessionController,initialDbfs,maxTrialsPerBand=7,
  coarseStepDb=6,durationSeconds=3,channel='joint',restoredProgress=null,
  strategy='bracket',targetSdDb=3,minTrialsPerBand=3,catchTrials=false,pulsed=false,
}={}) {
  check(['bracket','bayesian'].includes(strategy),'Invalid threshold strategy');
  const bayesian=strategy==='bayesian';
  check(finite(targetSdDb)&&targetSdDb>=1&&targetSdDb<=8,'Invalid precision target');
  check(Number.isInteger(minTrialsPerBand)&&minTrialsPerBand>=2&&minTrialsPerBand<=maxTrialsPerBand,
    'Invalid minimum answers per band');
  check(typeof catchTrials==='boolean'&&(!catchTrials||bayesian),'Catch trials need the Bayesian strategy');
  check(typeof pulsed==='boolean','Invalid pulsed option');
  check(plan?.interpretation==='preliminary-sweep-navigation-only'
    && Array.isArray(plan.initialOrder) && plan.initialOrder.length>=2
    && plan.initialOrder.length<=31,'Valid sweep confirmation plan required');
  check(sessionController && typeof sessionController.getSession==='function'
    && typeof sessionController.startTone==='function'
    && typeof sessionController.answer==='function'
    && typeof sessionController.interrupt==='function'
    && typeof sessionController.invalidateReviewedTones==='function'
    && typeof sessionController.resume==='function', 'Verified audio-session controller required');
  const base=sessionController.getSession();
  check((restoredProgress===null?base?.status==='ready':
    ['paused','completed'].includes(base?.status)) && base?.authorizedDigitalRangeDbfs,
    'Start with a ready, authorized audio session');
  const limits=clone(base.authorizedDigitalRangeDbfs);
  check(finite(limits.minDbfs)&&finite(limits.maxDbfs)&&limits.minDbfs<=limits.maxDbfs
    && limits.maxDbfs<=0,'Invalid digital authorization');
  check(finite(initialDbfs)&&initialDbfs>=limits.minDbfs&&initialDbfs<=limits.maxDbfs,
    'Initial level must be within already-authorized limits');
  check(Number.isInteger(maxTrialsPerBand)&&maxTrialsPerBand>=2&&maxTrialsPerBand<=20,
    'Invalid examination budget');
  check(finite(coarseStepDb)&&coarseStepDb>0&&coarseStepDb<=18,
    'Invalid exploratory intensity step');
  check(finite(durationSeconds)&&durationSeconds>0&&durationSeconds<=30,
    'Invalid exploratory tone duration');
  check(['left','right','joint'].includes(channel),'Invalid channel');
  const uniqueIds=new Set();
  const bands=plan.initialOrder.map(b=>{
    check(b&&typeof b.id==='string'&&b.id.trim()&&!uniqueIds.has(b.id)
      && finite(b.frequencyHz)&&b.frequencyHz>=20&&b.frequencyHz<=20000
      && b.mustConfirmWithDiscreteTone===true,'Invalid discrete band');
    uniqueIds.add(b.id);
    return {id:b.id,frequencyHz:b.frequencyHz,observations:[],
      status:'pending',intervalDbfs:null,confidence:'inconclusive',
      verificationAsked:false,reviewedOnce:false,
      ...(bayesian?{estimate:null,catchAsked:false,noiseDiscards:0}:{})};
  });
  let position=0,sequence=0,phase='ready',nextDbfs=initialDbfs;
  let activeTone=null,requestEpoch=0,contradiction=null,nextCatch=false;
  const taken=new Set();

  const PROGRESS_FORMAT='hear3-adaptive-discrete-progress-v1';
  const planBands=plan.initialOrder.map(b=>({id:b.id,frequencyHz:b.frequencyHz}));
  // Older checkpoints (bracket strategy) keep their exact option shape.
  const progressOptions=bayesian||pulsed
    ?{initialDbfs,maxTrialsPerBand,coarseStepDb,durationSeconds,channel,
      strategy,targetSdDb,minTrialsPerBand,catchTrials,pulsed}
    :{initialDbfs,maxTrialsPerBand,coarseStepDb,durationSeconds,channel};

  function exportProgress(){
    syncControllerStatus();
    return clone({
      format:PROGRESS_FORMAT,profileId:base.profileId,
      authorizedDigitalRangeDbfs:limits,
      planBands,sweepReportCount:plan.reportCount,options:progressOptions,
      position,sequence,phase,nextDbfs,contradiction,bands,
      ...(bayesian?{nextCatch}:{}),
      thresholdsEstimated:0,eqGainsCalculated:0,
    });
  }

  function applyRestoredProgress(raw){
    check(raw&&raw.format===PROGRESS_FORMAT&&raw.profileId===base.profileId,
      'Recovered adaptive progress has an unknown format or profile');
    const p=clone(raw);
    check(JSON.stringify(p.authorizedDigitalRangeDbfs)===JSON.stringify(limits),
      'Recovered adaptive progress exceeds or changes authorized digital bounds');
    check(JSON.stringify(p.options)===JSON.stringify(progressOptions),
      'Recovered adaptive settings do not match current authorized settings');
    check(JSON.stringify(p.planBands)===JSON.stringify(planBands)&&
      p.sweepReportCount===plan.reportCount,
      'Recovered adaptive plan does not match this exam');
    check(p.thresholdsEstimated===0&&p.eqGainsCalculated===0,
      'Recovered progress cannot claim clinical thresholds or EQ gains');
    check(Number.isSafeInteger(p.position)&&p.position>=0&&p.position<=bands.length,
      'Invalid saved adaptive position');
    check(Number.isSafeInteger(p.sequence)&&p.sequence>=0&&p.sequence<=100000,
      'Invalid saved tone sequence');
    check(['ready','starting','playing','paused','awaiting-confirmation','completed']
      .includes(p.phase),'Invalid saved adaptive phase');
    check(Array.isArray(p.bands)&&p.bands.length===bands.length,
      'Invalid recovered band count');
    check((p.position===bands.length)===(p.phase==='completed'),
      'Recovered band coverage and completion phase disagree');
    // A deliberate correction can revisit one earlier pending frequency while
    // later completed frequencies retain their original verified evidence.
    // There may not be an unexplained gap or a second active frequency.
    const activeReview=p.position<bands.length &&
      p.bands[p.position].reviewedOnce===true &&
      p.bands.slice(p.position+1).some(b=>b.status!=='pending');
    // "Improve this result": several chosen frequencies are pending again,
    // each marked with the number of answers it had when refinement began.
    const refining=b=>bayesian&&Number.isInteger(b?.refineFrom)&&b.refineFrom>=0&&b.refineFrom<=200;
    if(p.position===bands.length)check(p.bands.every(b=>b.status!=='pending'),
      'Completed review contains a pending frequency');
    else{
      check(p.bands.slice(0,p.position).every(b=>b.status!=='pending')&&
        p.bands[p.position].status==='pending',
        'Recovered active frequency position is invalid');
      let pendingRemainder=false;
      const refineActive=refining(p.bands[p.position]);
      for(const band of p.bands.slice(p.position+1)){
        if(refineActive){
          check(band.status!=='pending'||refining(band),'Refinement plan is inconsistent');
          continue;
        }
        if(band.status==='pending')pendingRemainder=true;
        else check(activeReview&&!pendingRemainder,
          'A completed future band requires a single explicit correction');
      }
    }
    check(p.position===bands.length ? p.nextDbfs===null :
      finite(p.nextDbfs)&&p.nextDbfs>=limits.minDbfs&&p.nextDbfs<=limits.maxDbfs,
      'Invalid saved next digital level');
    check(p.contradiction==null || (typeof p.contradiction==='object'&&
      finite(p.contradiction.retryDbfs)&&
      p.contradiction.retryDbfs>=limits.minDbfs&&
      p.contradiction.retryDbfs<=limits.maxDbfs),
      'Invalid saved contradiction level');
    check((p.phase==='awaiting-confirmation')===(p.contradiction!==null),
      'Saved contradiction and confirmation phase disagree');
    const recorded=[];
    const ids=new Set();
    let highest=0;
    for(let i=0;i<bands.length;i++){
      const original=bands[i],b=p.bands[i];
      check(b&&b.id===original.id&&b.frequencyHz===original.frequencyHz&&
        (bayesian?['pending','inconclusive','estimated']:['pending','inconclusive','bounded-subjective-interval']).includes(b.status)&&
        typeof b.verificationAsked==='boolean'&&
        (b.reviewedOnce===undefined||typeof b.reviewedOnce==='boolean')&&
        ['inconclusive','low','medium','high'].includes(b.confidence)&&
        Array.isArray(b.observations)&&
        (b.refinements===undefined||(bayesian&&Number.isInteger(b.refinements)&&b.refinements>=0&&b.refinements<=9))&&
        (b.refineFrom===undefined||(refining(b)&&b.status==='pending'))&&
        b.observations.filter(o=>!o?.catchTrial).length<=maxTrialsPerBand*((b.reviewedOnce===true?2:1)+
          (b.refinements??0)+(b.refineFrom!==undefined?1:0))+
          (bayesian?HEAR3_MAX_NOISE_DISCARDS*(1+(b.refinements??0)+(b.refineFrom!==undefined?1:0)):0)&&
        b.observations.filter(o=>o?.catchTrial).length<=(b.reviewedOnce===true?2:1)&&
        (!bayesian||(typeof b.catchAsked==='boolean'&&
          (b.noiseDiscards===undefined||(Number.isInteger(b.noiseDiscards)&&b.noiseDiscards>=0&&
            b.noiseDiscards<=HEAR3_MAX_NOISE_DISCARDS))&&(b.estimate===null||(typeof b.estimate==='object'&&
          finite(b.estimate.thresholdDbfs)&&finite(b.estimate.sdDbfs))))),
        'Invalid saved band status or observations');
      // Band coverage/order were verified together before this loop.
      // Do not reinterpret old evidence based solely on array position.
      const hears=[],misses=[];
      const invalidated=new Set(sessionController.getSession().invalidatedToneIds);
      if(b.reviewedOnce===true)check(
        b.observations.some(o=>invalidated.has(o.toneId)),
        'Reviewed band has no corresponding invalidated evidence');
      for(const observation of b.observations){
        check(observation&&typeof observation.toneId==='string'&&
          /^hear3-[1-9][0-9]*$/.test(observation.toneId)&&
          !ids.has(observation.toneId),'Invalid or duplicate saved tone');
        ids.add(observation.toneId);
        highest=Math.max(highest,Number(observation.toneId.slice(6)));
        check(Number.isSafeInteger(highest)&&highest<=p.sequence&&
          observation.frequencyHz===b.frequencyHz&&
          finite(observation.digitalLevelDbfs)&&
          observation.digitalLevelDbfs>=limits.minDbfs&&
          observation.digitalLevelDbfs<=limits.maxDbfs&&
          observation.channel===channel&&
          (['heard','not-heard'].includes(observation.response)||(bayesian&&observation.response==='unsure'))&&
          observation.provenance==='user-response'&&
          (observation.catchTrial===undefined||(observation.catchTrial===true&&catchTrials)),
          'Recovered observation is incompatible with authorized audio');
        if(!invalidated.has(observation.toneId)&&!observation.catchTrial&&observation.response!=='unsure')
          (observation.response==='heard'?hears:misses).push(observation.digitalLevelDbfs);
        recorded.push(observation);
      }
      if(b.status==='estimated'){
        check(b.intervalDbfs===null&&b.estimate!==null,'Estimated band lacks its estimate');
      }else if(b.status==='bounded-subjective-interval'){
        const lower=misses.length?Math.max(...misses):null;
        const upper=hears.length?Math.min(...hears):null;
        check(lower!==null&&upper!==null&&lower<upper&&
          b.intervalDbfs?.notHeardAtDbfs===lower&&
          b.intervalDbfs?.heardAtDbfs===upper&&
          b.confidence===(b.observations.filter(o=>!invalidated.has(o.toneId)).length>=4?'medium':'low'),
          'Recovered interval is not supported by recorded responses');
      }else{
        check(b.intervalDbfs===null&&b.confidence==='inconclusive'&&
          (!bayesian||b.status!=='pending'||b.estimate===null),
          'Inconclusive or pending band cannot claim an interval');
      }
      if(i>p.position&&b.status==='pending'&&!refining(b))
        check(b.observations.length===0&&!b.verificationAsked,
          'Unvisited future bands cannot contain recorded observations');
      // An ordinary in-progress band may contain valid responses while still
      // pending. A reviewed one may also contain both retired and new answers;
      // the original evidence is preserved and checked against the session.
    }
    const session=sessionController.getSession();
    // After non-adjacent correction, a band's historical list contains old
    // and new responses, while the verified session log is chronological.
    // Numerical tone IDs have strictly increasing generation order.
    recorded.sort((a,b)=>Number(a.toneId.slice(6))-Number(b.toneId.slice(6)));
    check(JSON.stringify(session.observations)===JSON.stringify(recorded),
      'Adaptive progress and verified audio-session evidence disagree');
    if(p.contradiction!==null){
      const last=p.bands[p.position]?.observations.at(-1);
      check(last&&last.digitalLevelDbfs===p.contradiction.retryDbfs,
        'Saved contradiction does not match its final response');
    }
    check(session.status!=='completed'||p.phase==='completed',
      'Completed audio session conflicts with adaptive progress');
    if(bayesian)check(typeof p.nextCatch==='boolean','Invalid saved catch-trial state');
    for(let i=0;i<bands.length;i++)Object.assign(bands[i],clone(p.bands[i]));
    position=p.position;sequence=p.sequence;nextDbfs=p.nextDbfs;
    nextCatch=bayesian?p.nextCatch:false;
    contradiction=p.contradiction;
    // Recovered sessions are never already audible, not even if their
    // checkpoint was captured while an oscillator was active.
    phase=session.status==='completed'?'completed':'paused';
    activeTone=null;requestEpoch++;
    for(const id of ids)taken.add(id);
  }
  if(restoredProgress!==null)applyRestoredProgress(restoredProgress);

  function syncControllerStatus() {
    const data=sessionController.getSession();
    // The audio adapter can pause asynchronously when a tone expires or a
    // browser route is lost. Invalidate the coordinator's cached tone state
    // as soon as it is observed; manual resume must remain possible.
    if(data.status==='paused' && phase!=='paused' && phase!=='completed'){
      requestEpoch++;activeTone=null;phase='paused';
    }
    return data;
  }
  function snapshot() {
    const data=syncControllerStatus();
    const status=data.status==='paused'?'paused':phase;
    const reviewIndex=reviewableBandIndex();
    return clone({
      status,profileId:base.profileId,channel,
      authorizedDigitalRangeDbfs:limits,
      sweepReportCount:plan.reportCount,
      bands,completedBands:bands.filter(b=>b.status!=='pending').length,
      totalBands:bands.length,currentBandId:bands[position]?.id??null,
      canReviewPreviousBand:reviewIndex>=0,
      reviewableFrequencyHz:reviewIndex<0?null:bands[reviewIndex].frequencyHz,
      reviewableBands:reviewableBands(),
      nextDigitalLevelDbfs:status==='ready'?nextDbfs:null,
      strategy,
      catchSummary:bayesian?catchSummary():null,
      activeToneId:status==='playing'?activeTone?.toneId??null:null,
      needsContradictionConfirmation:status==='awaiting-confirmation',
      contradictionExplanation:status==='awaiting-confirmation'
        ?'Se detectaron respuestas incompatibles al mismo nivel o a niveles más intensos. Confirma antes de repetir, o conserva la banda como inconclusa.':null,
      thresholdsEstimated:bayesian?bands.filter(b=>b.estimate?.kind==='estimate').length:0,
      eqGainsCalculated:0,
      measurementLimit:'Intervalos subjetivos de detección digital; no umbrales audiométricos, dB SPL ni calibración física.',
    });
  }

  // Live = not retired by a correction (silent catch trials included).
  const liveObservations=band=>{
    const retired=new Set(sessionController.getSession().invalidatedToneIds);
    return band.observations.filter(o=>!retired.has(o.toneId));
  };
  // Effective = live answers to real tones: the only threshold evidence.
  const effectiveObservations=band=>liveObservations(band).filter(o=>!o.catchTrial);
  function catchSummary(){
    const live=bands.flatMap(b=>liveObservations(b).filter(o=>o.catchTrial));
    return {catchTrials:live.length,falseYes:live.filter(o=>o.response==='heard').length};
  }
  const falseYesRate=()=>estimateHear3FalseYesRate(catchSummary());
  // The nearest already-estimated band guides the first tones of the next.
  function priorFor(index){
    for(let d=1;d<bands.length;d++){
      for(const j of [index-d,index+d]){
        const t=bands[j]?.estimate;
        if(t&&t.kind!=='inconclusive')return t.thresholdDbfs;
      }
    }
    return null;
  }
  function reviewableBandIndex(){
    if(!['ready','completed'].includes(phase)||position<1)return -1;
    const session=sessionController.getSession();
    if(session.status!=='ready'||session.routeCheckRequired)return -1;
    const current=bands[position];
    if(current&&(current.status!=='pending'||current.observations.length>0))return -1;
    const previous=bands[position-1];
    if(!previous||previous.status==='pending'||previous.reviewedOnce===true)return -1;
    const valid=liveObservations(previous);
    if(valid.length===0)return -1;
    const allValid=session.observations.filter(o=>!session.invalidatedToneIds.includes(o.toneId));
    return valid.every((o,i)=>allValid.at(i-valid.length)?.toneId===o.toneId)
      ?position-1:-1;
  }
  function retakePreviousBand({userConfirmed=false}={}){
    check(userConfirmed===true,'Explicit frequency review confirmation required');
    const index=reviewableBandIndex();
    check(index>=0,'Previous frequency cannot be safely reviewed in this state');
    const band=bands[index];
    const ids=liveObservations(band).map(o=>o.toneId);
    // Preserve immutable recorded answers; only remove their influence.
    sessionController.invalidateReviewedTones({toneIds:ids,userConfirmed:true});
    band.reviewedOnce=true;band.status='pending';
    band.intervalDbfs=null;band.confidence='inconclusive';
    band.verificationAsked=false;
    if(bayesian){band.estimate=null;band.catchAsked=false;band.noiseDiscards=0;}
    position=index;phase='ready';nextDbfs=initialDbfs;nextCatch=false;
    contradiction=null;activeTone=null;requestEpoch++;
    return snapshot();
  }
  function reviewableBands(){
    const session=sessionController.getSession();
    if(!['ready','completed'].includes(phase)||
      !['ready','completed'].includes(session.status)||
      session.routeCheckRequired||session.currentTone)return [];
    const current=bands[position];
    if(current&&(current.status!=='pending'||current.observations.length>0))
      return [];
    return bands.map((b,i)=>({
      bandId:b.id,frequencyHz:b.frequencyHz,index:i,
      eligible:i<position&&b.status!=='pending'&&!b.reviewedOnce&&
       liveObservations(b).length>0,
    })).filter(x=>x.eligible).map(({eligible,...b})=>b);
  }
  function retakeBand({bandId,userConfirmed=false}={}){
    check(userConfirmed===true,'Explicit selected-frequency review confirmation required');
    check(typeof bandId==='string'&&bandId.length>0,
      'A verified band ID must be selected');
    const choices=reviewableBands();
    const selected=choices.find(b=>b.bandId===bandId);
    check(selected,'Selected frequency is not safely reviewable in this state');
    const band=bands[selected.index];
    const ids=liveObservations(band).map(o=>o.toneId);
    check(typeof sessionController.reviseVerifiedBand==='function',
      'Selected-frequency review is not supported by this audio controller');
    // This exact, complete set of verified responses is retired atomically.
    // Other bands, their intervals and the immutable audio log survive.
    sessionController.reviseVerifiedBand({toneIds:ids,userConfirmed:true});
    band.reviewedOnce=true;
    band.status='pending';
    band.intervalDbfs=null;
    band.confidence='inconclusive';
    band.verificationAsked=false;
    if(bayesian){band.estimate=null;band.catchAsked=false;band.noiseDiscards=0;}
    position=selected.index;
    phase='ready';
    nextDbfs=initialDbfs;
    nextCatch=false;
    contradiction=null;
    activeTone=null;
    requestEpoch++;
    return snapshot();
  }
  /**
   * "Improve this result" after the exam finished: the chosen bands are
   * measured again and the NEW answers are added to the old ones (a more
   * precise estimate). Bands in replaceBandIds (not heard at all, usually a
   * connection or volume problem) start over instead: their answers are
   * retired but kept in the audit log. Needs a new route/volume check.
   */
  function refineBands({bandIds=[],replaceBandIds=[],userConfirmed=false}={}){
    check(userConfirmed===true,'Explicit refinement confirmation required');
    check(bayesian,'Refinement needs the Bayesian strategy');
    check(phase==='completed'&&position>=bands.length,'Refinement starts from a finished exam');
    check(typeof sessionController.reopenForRefinement==='function','Refinement is not supported by this audio controller');
    const chosen=new Set([...bandIds,...replaceBandIds]);
    check(chosen.size>=1&&[...chosen].every(id=>bands.some(b=>b.id===id&&b.status!=='pending')),
      'Choose finished frequencies to improve');
    const replace=new Set(replaceBandIds);
    const retire=bands.filter(b=>replace.has(b.id)).flatMap(b=>effectiveObservations(b).map(o=>o.toneId));
    sessionController.reopenForRefinement({toneIds:retire,userConfirmed:true});
    for(const band of bands){
      if(!chosen.has(band.id))continue;
      band.status='pending';band.estimate=null;band.intervalDbfs=null;band.confidence='inconclusive';
      band.noiseDiscards=0;
      band.refineFrom=effectiveObservations(band).length;
    }
    position=bands.findIndex(b=>b.status==='pending');
    phase='ready';nextCatch=false;contradiction=null;activeTone=null;requestEpoch++;
    nextDbfs=refineStartLevel(position);
    return snapshot();
  }
  function refineStartLevel(index){
    const effective=effectiveObservations(bands[index]);
    if(!effective.length)return firstLevelFor(index);
    return chooseHear3NextLevel({observations:effective,range:limits,
      priorMeanDbfs:priorFor(index),falseYesRate:falseYesRate()});
  }
  function estimateFor(index){
    return estimateHear3Threshold({observations:effectiveObservations(bands[index]),
      range:limits,priorMeanDbfs:priorFor(index),falseYesRate:falseYesRate()});
  }
  function advance(){
    // Skip frequencies already completed and preserved during a correction.
    const next=bands.findIndex((item,i)=>i>position&&item.status==='pending');
    position=next<0?bands.length:next;
    contradiction=null;activeTone=null;nextCatch=false;
    if(position>=bands.length){phase='completed';nextDbfs=null;}
    else {phase='ready';nextDbfs=bands[position].refineFrom!==undefined?refineStartLevel(position):firstLevelFor(position);}
  }
  function firstLevelFor(index){
    if(!bayesian)return initialDbfs;
    // Start a little above the neighbour's estimate (clearly audible, never
    // louder than needed), otherwise at the confirmed starting level.
    const guide=priorFor(index);
    if(guide===null)return initialDbfs;
    return Math.max(limits.minDbfs,Math.min(limits.maxDbfs,Math.round(guide+8)));
  }
  function completeEstimatedBand(){
    const band=bands[position];
    check(band,'No pending band');
    const e=estimateFor(position);
    band.estimate={kind:e.kind,thresholdDbfs:e.thresholdDbfs,sdDbfs:e.sdDbfs,
      lowerDbfs:e.lowerDbfs,upperDbfs:e.upperDbfs,trials:e.trials};
    band.status=e.kind==='inconclusive'?'inconclusive':'estimated';
    band.intervalDbfs=null;
    band.confidence=band.status==='inconclusive'?'inconclusive':
      e.kind!=='estimate'?'low':e.sdDbfs<=3?'high':e.sdDbfs<=5?'medium':'low';
    if(band.refineFrom!==undefined){delete band.refineFrom;band.refinements=(band.refinements??0)+1;}
    advance();
  }
  function planBayesian(){
    const band=bands[position];
    if(band.observations.at(-1)?.catchTrial){
      // A silent control trial changes no estimate: continue as planned.
      nextCatch=false;phase='ready';return;
    }
    const effective=effectiveObservations(band);
    const e=estimateFor(position);
    // Refinement: at least 3 new answers and a tighter target, never more
    // than one more full band budget.
    const refine=band.refineFrom!==undefined;
    const settle=refine
      ?{targetSdDb:Math.max(1.5,targetSdDb*0.75),minTrials:band.refineFrom+3,maxTrials:band.refineFrom+maxTrialsPerBand}
      :{targetSdDb,minTrials:minTrialsPerBand,maxTrials:maxTrialsPerBand};
    if(isHear3ThresholdSettled(e,settle)){
      completeEstimatedBand();return;
    }
    nextDbfs=chooseHear3NextLevel({observations:effective,range:limits,
      priorMeanDbfs:priorFor(position),falseYesRate:falseYesRate()});
    if(catchTrials&&!band.catchAsked&&effective.length===catchSlot(band.id)){
      band.catchAsked=true;nextCatch=true;
    }
    phase='ready';
  }
  function completeBand(status) {
    const band=bands[position];
    check(band,'No pending band');
    const effective=effectiveObservations(band);
    const heard=effective.filter(o=>o.response==='heard').map(o=>o.digitalLevelDbfs);
    const notHeard=effective.filter(o=>o.response==='not-heard').map(o=>o.digitalLevelDbfs);
    const quietestHeard=heard.length?Math.min(...heard):null;
    const loudestNotHeard=notHeard.length?Math.max(...notHeard):null;
    const coherent=quietestHeard!==null&&loudestNotHeard!==null&&loudestNotHeard<quietestHeard;
    band.status=status==='bounded-subjective-interval'&&coherent?status:'inconclusive';
    // This is a *bracket of user reports*, not an inferred audiometric threshold.
    band.intervalDbfs=band.status==='bounded-subjective-interval'&&coherent
      ?{notHeardAtDbfs:loudestNotHeard,heardAtDbfs:quietestHeard}:null;
    band.confidence=band.status==='bounded-subjective-interval'
      ?(effective.length>=4?'medium':'low'):'inconclusive';
    // Skip prior frequencies that were already completed and preserved during
    // an arbitrary re-take; never replay them or invent fresh measurements.
    const next=bands.findIndex((item,i)=>i>position&&item.status==='pending');
    position=next<0?bands.length:next;
    contradiction=null;activeTone=null;
    if(position>=bands.length){phase='completed';nextDbfs=null;}
    else {phase='ready';nextDbfs=initialDbfs;}
  }

  function planAfterAnswer() {
    if(bayesian){planBayesian();return;}
    const band=bands[position];
    const effective=effectiveObservations(band);
    const hears=effective.filter(o=>o.response==='heard').map(o=>o.digitalLevelDbfs);
    const misses=effective.filter(o=>o.response==='not-heard').map(o=>o.digitalLevelDbfs);
    const quietestHeard=hears.length?Math.min(...hears):null;
    const loudestMiss=misses.length?Math.max(...misses):null;
    const conflicting=hears.length>0&&misses.length>0&&loudestMiss>=quietestHeard;
    if(effective.length>=maxTrialsPerBand) {
      completeBand(conflicting?'inconclusive':'bounded-subjective-interval');
      return;
    }
    if(conflicting) {
      phase='awaiting-confirmation';
      contradiction={retryDbfs:band.observations.at(-1).digitalLevelDbfs};
      return;
    }
    let target;
    if(quietestHeard!==null&&loudestMiss!==null){
      const gap=quietestHeard-loudestMiss;
      if(gap<=2){
        // A selective confirmation repeats the quietest heard endpoint once.
        // A disagreeing answer at that same digital level is an explicit
        // contradiction and MUST enter the consent gate rather than being
        // silently replaced by the latest observation.
        if(!band.verificationAsked && effective.length<maxTrialsPerBand) {
          band.verificationAsked=true;
          nextDbfs=quietestHeard;phase='ready';return;
        }
        completeBand('bounded-subjective-interval');return;
      }
      target=Number(((quietestHeard+loudestMiss)/2).toFixed(2));
    } else if(quietestHeard!==null){
      target=Math.max(limits.minDbfs,quietestHeard-coarseStepDb);
      if(target>=quietestHeard){completeBand('inconclusive');return;}
    } else if(loudestMiss!==null) {
      target=Math.min(limits.maxDbfs,loudestMiss+coarseStepDb);
      if(target<=loudestMiss){completeBand('inconclusive');return;}
    } else throw Error('Internal evidence is incomplete');

    // Repeating exactly the same level after exhausting its useful
    // information is not a valid reason to continue indefinitely.
    const previouslyTested=effective.some(o=>o.digitalLevelDbfs===target);
    if(previouslyTested){completeBand('inconclusive');return;}
    nextDbfs=target;phase='ready';
  }

  async function playNext({userInitiated=false}={}){
    check(userInitiated===true,'Explicit action required to play a test tone');
    check(phase==='ready'&&bands[position],'No eligible tone; review pause or contradiction');
    check(sessionController.getSession().status==='ready',
      'Audio session must be ready and authorized');
    check(!contradiction,'Contradiction requires confirmation');
    const band=bands[position];
    const toneId='hear3-'+(++sequence);
    const tone={toneId,frequencyHz:band.frequencyHz,
      digitalLevelDbfs:nextDbfs,channel,durationSeconds,
      ...(nextCatch?{catchTrial:true}:{}),...(pulsed?{pulsed:true}:{})};
    const request=++requestEpoch;
    activeTone=tone;phase='starting';
    try{
      const result=await sessionController.startTone(tone);
      const state=sessionController.getSession();
      if(request!==requestEpoch || result?.started!==true ||
        state.status!=='playing'||state.currentTone?.toneId!==toneId){
        if(request===requestEpoch){activeTone=null;phase=state.status==='paused'?'paused':'ready';}
        return {started:false,reason:'unverified-or-interrupted'};
      }
      phase='playing';
      return {started:true,tone:clone(tone)};
    }catch(error){
      if(request===requestEpoch){activeTone=null;phase='paused';}
      throw error;
    }
  }

  function answer(response,{maskedByNoise=false}={}){
    check(phase==='playing'&&activeTone,'No verified planned tone is playing');
    // "Not sure" is weak evidence that only the Bayesian estimate can use.
    check(['heard','not-heard'].includes(response)||(bayesian&&response==='unsure'),'Invalid response');
    const expected=activeTone;
    let state;
    try{state=sessionController.answer(response);}
    catch(error){requestEpoch++;activeTone=null;phase='paused';throw error;}
    const recorded=state.observations.at(-1);
    const valid=state.status==='ready' && recorded &&
      recorded.toneId===expected.toneId &&
      recorded.frequencyHz===expected.frequencyHz &&
      recorded.digitalLevelDbfs===expected.digitalLevelDbfs &&
      recorded.channel===expected.channel &&
      Boolean(recorded.catchTrial)===Boolean(expected.catchTrial) &&
      recorded.response===response &&
      recorded.provenance==='user-response' &&
      !taken.has(recorded.toneId);
    if(!valid){
      requestEpoch++;activeTone=null;phase='paused';
      sessionController.interrupt({routeMayHaveChanged:true});
      throw Error('Unverified or duplicate tone observation');
    }
    taken.add(recorded.toneId);
    const band=bands[position];
    band.observations.push(clone(recorded));
    activeTone=null;phase='ready';
    // Room noise during a real tone answered "not heard": the answer may
    // only mean the tone was masked. It is kept in the audit log but
    // retired, and the same level is offered again.
    if(bayesian&&maskedByNoise===true&&response==='not-heard'&&!recorded.catchTrial&&
      (band.noiseDiscards??0)<HEAR3_MAX_NOISE_DISCARDS){
      sessionController.invalidateReviewedTones({toneIds:[recorded.toneId],userConfirmed:true});
      band.noiseDiscards=(band.noiseDiscards??0)+1;
      return {...snapshot(),repeatedForNoise:true};
    }
    planAfterAnswer();
    return snapshot();
  }

  function confirmContradiction({userConfirmed=false}={}){
    check(phase==='awaiting-confirmation'&&contradiction,
      'No contradiction is waiting for consent');
    if(userConfirmed!==true){completeBand('inconclusive');return snapshot();}
    nextDbfs=contradiction.retryDbfs;
    contradiction=null;phase='ready';
    return snapshot();
  }

  function interrupt({routeMayHaveChanged=false}={}){
    requestEpoch++;activeTone=null;phase='paused';
    sessionController.interrupt({routeMayHaveChanged});
    return snapshot();
  }
  function confirmRoute({userConfirmed=false}={}){
    check(phase==='paused','Session is not paused');
    check(typeof sessionController.confirmRoute==='function','Route confirmation unavailable');
    sessionController.confirmRoute({userConfirmed});
    return snapshot();
  }
  function resume({userInitiated=false}={}){
    check(phase==='paused'&&userInitiated===true,'Explicit action required to resume');
    sessionController.resume({userInitiated:true});
    phase=position>=bands.length?'completed':contradiction?'awaiting-confirmation':'ready';
    activeTone=null;
    return snapshot();
  }
  function finish(){
    check(phase==='completed','All bands must be reviewed before finishing');
    return sessionController.finish();
  }
  return Object.freeze({snapshot,exportProgress,playNext,answer,
    retakePreviousBand,retakeBand,refineBands,confirmContradiction,interrupt,
    confirmRoute,resume,finish});
}
