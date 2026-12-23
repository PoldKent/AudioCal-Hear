/**
 * Hear — brand-new focused user journey.
 * Deliberately not mounted over the old dashboard. The validated Web Audio,
 * adaptive state, checkpoint and bounded-EQ modules remain the only engines.
 * No remote requests, autoplay, microphone, hearing diagnosis or EQ auto-apply.
 */
import {createSweepPlan,planSweepConfirmations,frequencyAtSweepTime,hear3SweepEvidence} from './sweep-planner.mjs';
import {createSweepAudioRunner} from './sweep-audio-runner.mjs';
import {createHear3EqPreviewPlayer} from './eq-preview-player.mjs';
import {calculateHear3ReferenceEq,summarizeHear3DigitalRangeCoverage,hear3ToneEarMeasurements,
 hear3StrengthRatios} from './reference-hearing-eq.mjs';
import {planHear3MatchedLevels,HEAR3_LOUDNESS_HZ} from './loudness-match.mjs';
import {createHear3BlindComparison} from './blind-comparison.mjs';
import {addHear3Taste,loadHear3Taste,saveHear3Taste,normalizeHear3Taste,isHear3NeutralTaste,
 HEAR3_NEUTRAL_TASTE,HEAR3_TASTE_LIMIT_DB,HEAR3_TASTE_STEP_DB} from './eq-taste.mjs';
import {createHear3MyEqStore} from './my-eq-store.mjs';
import {clearHear3BrowserData,removeHear3OfflineCopy} from './clear-hear-data.mjs';
import {planHear3EqGuide} from './eq-apply-guide.mjs';
import {openHear3NoiseMeter,isHear3NoiseSpike} from './ambient-noise-meter.mjs';
import {HEAR3_ICONS,HEAR3_FLAGS,HEAR3_CATEGORY_ICONS,addHear3Icon,enhanceHear3SelectAsPicker} from './ui-icons.mjs';
import {listHear3Microphones,pickHear3Microphone,loadHear3MicrophoneChoice,saveHear3MicrophoneChoice}
 from './microphone-choice.mjs';
import {createHear3HoldTracker,hear3FineAdjustStart,hear3FineAdjustLevel,hear3ApplyFineAdjustment,
 HEAR3_FINE_ADJUST} from './hold-tracker.mjs';
import {createHear3HoldAudio} from './hold-audio.mjs';
import {buildHear3HearingMap,hear3MapSvg,hear3MapThresholdsAt,hear3CombineWithMap,addHear3MapDetail,hear3MapDisagreements,
 HEAR3_MAP_LIMITS} from './hearing-map.mjs';
import {addHear3RetestBand,summarizeHear3Retest,isHear3RetestBand} from './retest-control.mjs';
import {loadHear3OwnModels,saveHear3OwnModel,removeHear3OwnModel,hear3OwnModelForSearch,
 cleanHear3OwnModelName,HEAR3_OWN_MODEL_SHARE} from './own-headphone-models.mjs';
import {loadHear3HeadphoneModels,searchHear3HeadphoneModels,createHear3ModelCorrection,isHear3ModelCurve,
 addHear3FactoryCorrection} from './headphone-models.mjs';
import {playHear3MeasurementSignal,listenHear3MeasurementSignal,analyzeHear3AcousticResponse,
 encodeHear3AcousticCode,decodeHear3AcousticCode}
 from './acoustic-response.mjs';
import {createHear3HearingBaseline,loadHear3HearingBaseline,saveHear3HearingBaseline,
 removeHear3HearingBaseline,estimateHear3DeviceCorrection} from './hearing-baseline.mjs';
import {planHear3TestFrequencies,mapHear3EqToBands,estimateHear3TestMinutes,HEAR3_TEST_MODES,
 hear3ModeFromOptions,hear3SmoothCurveAt} from './test-frequency-plan.mjs';
import {resolveHear3GraphicBandLayout} from './eq-band-layouts.mjs';
import {inspectHear3AudioCapabilities} from './audio-capability-preflight.mjs';
import {createHear3AdaptiveProgressStore} from './adaptive-progress-store.mjs';
import {createHear3ResumableAdaptiveExam} from './resumable-adaptive-exam.mjs';
import {translateHear3Ui} from './app-i18n.mjs';
import {saveHear3FinishedTest,loadHear3FinishedTest,clearHear3FinishedTest,
 saveHear3SweepEvidence,loadHear3SweepEvidence} from './finished-test-store.mjs';
import {createHear3EqEditHistory} from './eq-edit-history.mjs';
import {createWebAudioToneAdapter} from './web-audio-adapter.mjs';

export const HEAR_FOCUS_PROFILE_ID='hear3-integrated-pilot';
// Quietest digital level: -100 dBFS. Many listeners still hear high
// frequencies at -80 dBFS (the old floor), which left those bands as
// "heard at the minimum" instead of a real estimate.
export const HEAR_FOCUS_FLOOR_DBFS=-100;
export const HEAR_FOCUS_LIMITS=Object.freeze({minDbfs:HEAR_FOCUS_FLOOR_DBFS,maxDbfs:-42});
// Bayesian threshold search with pulsed tones and silent catch trials.
// In simulation (quick): ±3 dB per frequency, two tests differ by ≈4 dB (SD),
// and almost no band is left without a result (the old bracket left ≈40 %).
export const HEAR_FOCUS_THRESHOLD_OPTIONS=HEAR3_TEST_MODES.quick;
export const HEAR_FOCUS_TONE_DURATION_SECONDS=3;
export const HEAR_FOCUS_START_LEVELS=Object.freeze([-60,-54,-48,-12]);
export const HEAR_FOCUS_REFERENCE_STEPS=Object.freeze([-60,-54,-48,-42,-36,-30,-24,-18,-12]);
export function hearFocusLimitsForLevel(level){
 if(!HEAR_FOCUS_START_LEVELS.includes(level))throw Error('Invalid initial digital level');
 return level===-12?Object.freeze({minDbfs:HEAR_FOCUS_FLOOR_DBFS,maxDbfs:-12}):HEAR_FOCUS_LIMITS;
}
const VIEWS=['welcome','ready','sweep','tones','hold','result','guide','saved'];
// Errors meant for the listener carry a text already in their language.
// Anything else is internal: the screen shows a general sentence instead.
const uiError=text=>Object.assign(Error(text),{shown:true});

export const HEAR_FOCUS_DEFAULT_BAND_PRESET='android-5';
export function buildHearFocusLayout({preset=HEAR_FOCUS_DEFAULT_BAND_PRESET,custom=''}={}){
 return resolveHear3GraphicBandLayout({
  preset,customFrequencies:custom,
 });
}
export function formatHearFocusGain(gain){return (gain>0?'+':'')+gain+' dB';}

export function mountHearFocus({doc=document,env=window}={}){
 if(!doc?.getElementById)throw Error('Hear necesita una pantalla válida');
 const element=id=>doc.getElementById(id);
 const output=(id,value)=>{const target=element(id);if(target.textContent!==String(value))target.textContent=String(value);};
 // Icons on buttons; device types and languages as icon/flag pickers.
 const BUTTON_ICONS={'tone-play':'play','tone-stop':'stop','sweep-stop':'stop','eq-preview-play':'play','eq-preview-stop':'stop',
  'noise-measure':'mic','acoustic-measure':'mic','acoustic-listen-only':'mic','acoustic-play-only':'play','acoustic-listen-stop':'stop',
  'improve-result':'improve','save-open':'save','new-test':'plus','guide-start':'sliders','focus-edit-undo':'undo',
  'focus-edit-restore':'reset','open-saved':'list','clear-data':'trash','retest-unheard':'reset','baseline-save':'save',
  'own-save-button':'save','tone-yes':'check','tone-no':'x','tone-loud':'loud','tone-unsure':'help',
  'sweep-loud':'loud'};
 for(const [id,icon] of Object.entries(BUTTON_ICONS))addHear3Icon(element(id),icon,{doc});
 addHear3Icon(doc.querySelector('#eq-preview .file-pick'),'music',{doc});
 const pickers=[enhanceHear3SelectAsPicker(element('category'),
  {graphic:v=>HEAR3_ICONS[HEAR3_CATEGORY_ICONS[v]],testidPrefix:'focus-category',className:'category-picker'})];
 const themeSelect=element('hear3-theme-choice');
 if(themeSelect)pickers.push(enhanceHear3SelectAsPicker(themeSelect,
  {graphic:v=>HEAR3_ICONS[{system:'system',light:'sun',dark:'moon'}[v]],testidPrefix:'hear3-theme',className:'theme-picker'}));
 pickers.push(enhanceHear3SelectAsPicker(element('test-type'),
  {graphic:v=>HEAR3_ICONS[v==='hold'?'hold':'check'],testidPrefix:'focus-test-type',className:'type-picker'}));
 const languageSelect=doc.querySelector('[data-hear-language]');
 if(languageSelect)pickers.push(enhanceHear3SelectAsPicker(languageSelect,
  {graphic:v=>HEAR3_FLAGS[v],testidPrefix:'hear-language',className:'language-picker'}));
 const tr=(key,values={})=>{
  const lang=doc.documentElement.lang?.split('-')[0]||'es';
  let result=translateHear3Ui('focus.d.'+key,lang)??key;
  for(const [name,value] of Object.entries(values))
   result=result.replaceAll('{'+name+'}',String(value));
  return result;
 };
 const msg=(key,values={})=>{
  const lang=doc.documentElement.lang?.split('-')[0]||'es';
  let result=translateHear3Ui('focus.m.'+key,lang)??key;
  for(const [name,value] of Object.entries(values))
   result=result.replaceAll('{'+name+'}',String(value));
  return result;
 };
 const errMsg=key=>translateHear3Ui('focus.err.'+key,doc.documentElement.lang?.split('-')[0]||'es')??key;
 const fail=key=>uiError(errMsg(key));
 const safeError=e=>e?.shown===true?e.message:errMsg('generic');
 // HearID-style headphone test: left ear uses the main store (so every
 // existing "unfinished test" tool still finds it); the right ear has its own.
 const mainStore=createHear3AdaptiveProgressStore({profileId:HEAR_FOCUS_PROFILE_ID});
 const rightStore=createHear3AdaptiveProgressStore({profileId:HEAR_FOCUS_PROFILE_ID+'-right'});
 let store=mainStore,currentEar='joint',earMode='joint',examPlan=null,completedEars={},earSwitching=false;
 const storeFor=ear=>ear==='right'?rightStore:mainStore;
 const profileFor=ear=>ear==='right'?HEAR_FOCUS_PROFILE_ID+'-right':HEAR_FOCUS_PROFILE_ID;
 function setEar(ear){currentEar=ear;store=storeFor(ear);}
 const checkpointChannel=cp=>cp?.progress?.options?.channel??'joint';
 function locateResume(){
  const right=rightStore.load().checkpoint,main=mainStore.load().checkpoint;
  // "Improve this result" re-opens the left ear while the right one waits.
  if(right&&main&&checkpointChannel(main)==='left'&&main.progress?.phase!=='completed')
   return {mode:'binaural',ear:'left',checkpoint:main};
  if(right&&main&&checkpointChannel(main)==='left')
   return {mode:'binaural',ear:'right',checkpoint:right,leftCheckpoint:main};
  if(main&&checkpointChannel(main)==='left')
   return main.progress?.phase==='completed'
    ?{mode:'binaural',ear:'right',checkpoint:null,leftCheckpoint:main}
    :{mode:'binaural',ear:'left',checkpoint:main};
  if(main)return {mode:'joint',ear:'joint',checkpoint:main};
  return null;
 }
 // Only equipment category and declared EQ frequencies are remembered.
 // The verified tone checkpoint remains the source of truth for progression.
 const eqEquipmentKey='hear3:focus-equipment:v1';
 const allowedCategories=new Set(['headphones','speaker','car','application','interface']);
 const allowedBandPresets=new Set(['4','5','android-5','7','10','15','31','custom']);
 let chosenModel=null;
 // Maps saved on their own by an earlier version (the map is now part of
 // the result): nothing reads them any more, so they are not kept.
 try{env.localStorage?.removeItem('hear3:hearing-map:v1');}catch{}
 let hearingBaseline=loadHear3HearingBaseline(env.localStorage);
 // Speakers or car measured with the microphone, and which of them it was.
 let acousticCorrection=null,acousticCategory=null;
 function setAcoustic(analysis,category=element('category').value){
  acousticCorrection=analysis;acousticCategory=analysis?category:null;
 }
 function restoreEquipment(){
  try{
   const saved=JSON.parse(env.localStorage?.getItem(eqEquipmentKey)||'null');
   if(!saved||!allowedCategories.has(saved.category)||!allowedBandPresets.has(saved.preset))return;
   const custom=typeof saved.custom==='string'&&saved.custom.length<=360?saved.custom:'';
   buildHearFocusLayout({preset:saved.preset,custom});
   element('category').value=saved.category;
   element('bands').value=saved.preset;
   element('custom-bands').value=custom;
   element('custom-bands').hidden=saved.preset!=='custom';
   element('custom-label').hidden=saved.preset!=='custom';
   const m=saved.model;
   if(m&&typeof m.fullName==='string'&&m.fullName.length<=120&&typeof m.creator==='string'&&
    Array.isArray(m.filters)&&m.filters.length<=40&&m.filters.every(f=>['peak','lowShelf','highShelf'].includes(f?.type)&&
     [f.frequencyHz,f.gainDb,f.q].every(Number.isFinite)&&f.frequencyHz>10&&f.frequencyHz<24000&&f.q>0&&Math.abs(f.gainDb)<=30)&&
    (m.curve===undefined||isHear3ModelCurve(m.curve))){
    chosenModel=copyModel(m);
    // An own model may have been averaged with newer tests or deleted since.
    if(chosenModel.own){
     const current=loadHear3OwnModels(env.localStorage).find(x=>x.id===chosenModel.ownId);
     chosenModel=current?copyModel(hear3OwnModelForSearch(current)):null;
    }
   }
  }catch{}
 }
 function rememberEquipment(){
  try{env.localStorage?.setItem(eqEquipmentKey,JSON.stringify({
   category:element('category').value,preset:element('bands').value,
   custom:element('custom-bands').value,model:chosenModel,
  }));}catch{}
 }
 restoreEquipment();
 // iPhone: play the test even with the ring/silent switch on (Safari 16.4+).
 try{if(env.navigator?.audioSession)env.navigator.audioSession.type='playback';}catch{}
 // Sound effects that change the test tones, by platform (shown before starting).
 function platformTips(){
  const ua=env.navigator?.userAgent??'';
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&(env.navigator?.maxTouchPoints??0)>1);
  const android=/Android/.test(ua);
  const windows=/Windows/.test(ua);
  const mac=!ios&&/Macintosh/.test(ua);
  const keys=ios?['ios','iosSilent']:android?['android']:windows?['windows','vendor']:mac?['mac','vendor']:['vendor'];
  return [...keys,'apps'];
 }
 function renderTips(){
  const lang=uiLang();
  element('effects-list').replaceChildren(...platformTips().map(k=>{
   const li=doc.createElement('li');li.textContent=translateHear3Ui('focus.fx.'+k,lang)??'';return li;
  }));
 }
 // The result offers the same equalizer layouts to re-map a finished test.
 element('result-bands').replaceChildren(...[...element('bands').options].map(o=>o.cloneNode(true)));
 function syncEarPlan(){element('ear-plan-note').hidden=element('category').value!=='headphones'||
  !inspectHear3AudioCapabilities(env).canAttemptIndependentDigitalChannels;}
 syncEarPlan();
 const myEqs=createHear3MyEqStore({storage:env.localStorage});
 let view='welcome',pendingRecovery=false,exam=null,eq=null,review=null;
 let levelCoverage=null,preview=null,previewStatus={key:'empty',values:{}};
 let bands=null,sweepPlan=null,starting=false,disposed=false;
 let initialLevel=-60,sweepLevel=-60;
 // The constant-level sweep: whether it is held now, and what it says
 // about each test frequency (weak evidence added to the tone answers).
 let sweepHeld=false,sweepEvidence=null;
 let referenceIndex=0,referencePhase='idle',referenceAdapter=null,referenceId=0,referenceActive=null;
 let referenceBlocked=false;
 const referenceMsg=(key,values={})=>{
  const lang=doc.documentElement.lang?.split('-')[0]||'es';
  return Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),translateHear3Ui('focus.reference.'+key,lang));
 };
 // A test that continues (recovered, paused or being improved) keeps its
 // level: the selector only applies to a new test.
 const levelIsFixed=()=>Boolean(pendingRecovery||pausedHold||pendingHoldPlan||pendingToneRefine);
 function wantsElevated(){
  return levelIsFixed()?initialLevel===-12:Number(element('start-level').value)===-12;
 }
 function resetReference(){
  referenceActive=null;referenceIndex=0;referencePhase='idle';
  referenceAdapter?.stop();
 }
 function renderReference(){
  const elevated=wantsElevated();
  element('reference-gate').hidden=!elevated;
  if(!elevated)return;
  const done=referencePhase==='done',playing=referencePhase==='playing';
  element('reference-play').disabled=referenceBlocked||done||playing||referencePhase==='ended'||!element('volume-ok').checked;
  element('reference-accept').disabled=referenceBlocked||referencePhase!=='ended'||!element('volume-ok').checked;
  output('reference-status',referenceBlocked?referenceMsg('discomfort'):
   done?referenceMsg('done'):playing?referenceMsg('playing'):
   referencePhase==='ended'?referenceMsg('ended'):
   referenceMsg('step',{i:referenceIndex+1,n:HEAR_FOCUS_REFERENCE_STEPS.length,db:HEAR_FOCUS_REFERENCE_STEPS[referenceIndex]}));
 }
 function cancelReference(){
  resetReference();
  element('volume-ok').checked=false;
  if(!levelIsFixed()){initialLevel=-60;element('start-level').value='-60';}
  notice(referenceMsg('cancelled'));renderReference();
 }
 async function playReference(){
  if(view!=='ready'||!wantsElevated()||referenceBlocked||referencePhase!=='idle'||!element('volume-ok').checked)return;
  if(!referenceAdapter)referenceAdapter=createWebAudioToneAdapter({
   onToneEnded:({toneId})=>{
    if(toneId!==referenceActive||referencePhase!=='playing')return;
    referenceActive=null;referencePhase='ended';renderReference();
   },
   onInterrupted:()=>{
    if(disposed)return;
    resetReference();
    if(wantsElevated()||initialLevel===-12){
     element('volume-ok').checked=false;
     if(exam&&exam.getSession().status!=='completed'){
      exam.interrupt({routeMayHaveChanged:true});pendingRecovery=true;
      element('recovery-options').hidden=false;
      element('start-level-options').hidden=true;
      output('confirm',tr('recover')+' →');go('ready');
     }
     renderReference();
    }
   },
  });
  const id='hear-reference-'+(++referenceId);
  referenceActive=id;referencePhase='playing';renderReference();
  try{
   const level=HEAR_FOCUS_REFERENCE_STEPS[referenceIndex];
   const started=await referenceAdapter.playTone({toneId:id,frequencyHz:1000,digitalLevelDbfs:level,
    channel:'joint',durationSeconds:1,authorizedDigitalRangeDbfs:{minDbfs:HEAR_FOCUS_FLOOR_DBFS,maxDbfs:level}});
   if(referenceActive===id&&!started.started){resetReference();renderReference();}
  }catch(e){resetReference();renderReference();throw e;}
 }
 function acceptReference(){
  if(view!=='ready'||!wantsElevated()||referenceBlocked||referencePhase!=='ended'||!element('volume-ok').checked)return;
  referenceIndex++;
  referencePhase=referenceIndex===HEAR_FOCUS_REFERENCE_STEPS.length?'done':'idle';
  renderReference();
 }
 function checkElevatedReference(){
  if(initialLevel!==-12)return true;
  if(referenceBlocked){notice(referenceMsg('discomfort'));return false;}
  if(referencePhase!=='done'){notice(referenceMsg('required'));renderReference();return false;}
  return true;
 }
 let lastAnnouncedToneId=null;
 let activeToneStartedAt=null;
 let savedEqId=null,eqHistory=null,originalReview=null,resultCategory='headphones',resultFromSaved=false;
 // "Hold while you hear it" test (hold-tracker): live run and finished data.
 // pausedHold: a hold test interrupted or stopped, waiting to continue.
 let hold=null,pausedHold=null,holdSession=null,pendingHoldPlan=null,pendingHoldPlanReplace=false,resultSource='tones';
 // Continuous hearing map (sweep mode of the hold test): pending start and the map shown.
 // The map is the last stage of the main test (hold gesture, both test types).
 let shownMap=null,toneRefining=false,mapEffect=null,mapNote=null,drawnMap='';
 let hearingOnlyRows=null,deviceOnlyRows=null;
 // Chosen by ear on the result: strength of the hearing part, bass, treble.
 // resultEars: the measurement shown, to calculate it again with another strength.
 let taste=loadHear3Taste(env.localStorage),resultEars=null;
 // Blind A/B test in progress, and the message shown when there is none.
 let blind=null,blindMessage=null;
 // Gains as last saved in (or opened from) «Mis EQ».
 let savedGains=null;
 // Improving a result with the OTHER test type (chosen on the ready screen):
 // pendingToneRefine waits for that choice for a tone result; crossRefine
 // marks a tone exam that improves a hold result (measured-bands result).
 let pendingToneRefine=null,crossRefine=null;
 let testMode='quick',measuredDraft=null,resultCorrection=null;
 let guideSteps=[],guideIndex=0;
 const preflight=inspectHear3AudioCapabilities(env);
 // A perception of 'too loud' is never a hearing threshold or acoustic
 // measurement. Keep it scoped to the current local exam and verify every
 // marked tone ID against the finished audio session before using it.
 const loudKey='hear3:focus-loudness:v1';
 function restoreLoud(){
  try{
   const parsed=JSON.parse(env.sessionStorage?.getItem(loudKey)||'null');
   return parsed?.profileId===HEAR_FOCUS_PROFILE_ID&&
    Array.isArray(parsed.reports)&&parsed.reports.length<=64?parsed.reports:[];
  }catch{return [];}
 }
 let loudReports=restoreLoud();
 function clearLoud(){
  loudReports=[];
  try{env.sessionStorage?.removeItem(loudKey);}catch{}
 }
 function verifiedLoudReports(session){
  const retired=new Set(session.invalidatedToneIds??[]);
  // The verified checkpoint is authoritative across tabs or reloads.
  // Legacy tab-session marks may still exist; merge only unique, non-retired
  // IDs. The experimental EQ module verifies every matched audible tone.
  const stored=exam?.getLoudToneReports?.()??[];
  const all=[...stored,...loudReports];
  const seen=new Set();
  return all.filter(r=>{
   if(retired.has(r.toneId)||seen.has(r.toneId))return false;
   seen.add(r.toneId);return true;
  });
 }
 function markLoud(report){
  // The checkpoint commits this report only after the corresponding verified
  // "heard" observation exists. An invalid record fails without contaminating
  // the optional experimental EQ calculation.
  exam?.rememberLoudTone?.(report);
  if(loudReports.some(x=>x.toneId===report.toneId))return;
  loudReports.push({toneId:report.toneId,frequencyHz:report.frequencyHz});
  if(loudReports.length>64)loudReports=loudReports.slice(-64);
  try{env.sessionStorage?.setItem(loudKey,JSON.stringify({
   profileId:HEAR_FOCUS_PROFILE_ID,reports:loudReports,
  }));}catch{}
 }
 // A test saved by an older measurement engine cannot be continued with the
 // new one (its answers were chosen differently): start it again cleanly.
 // The chosen starting level is remembered (the elevated one still needs
 // its comfort check every time).
 const startLevelKey='hear3:start-level:v1';
 const rememberedStartLevel=()=>{
  try{const v=Number(env.localStorage?.getItem(startLevelKey));return HEAR_FOCUS_START_LEVELS.includes(v)?v:-60;}catch{return -60;}
 };
 let retiredOldProgress=false;
 for(const old of [mainStore,rightStore]){
  try{
   const saved=old.load().checkpoint;
   // Older engine, or older digital range (floor -80 dBFS): start again.
   if(saved&&(saved.progress?.options?.strategy!==HEAR_FOCUS_THRESHOLD_OPTIONS.strategy||
    saved.audioSession?.authorizedDigitalRangeDbfs?.minDbfs!==HEAR_FOCUS_FLOOR_DBFS)){
    old.clear({confirmed:true});retiredOldProgress=true;
   }
  }catch{/* unreadable progress is handled by the normal recovery checks */}
 }
 if(!mainStore.load().checkpoint&&!rightStore.load().checkpoint)clearLoud();
 const sweep=createSweepAudioRunner({
  onEnded:()=>{if(!disposed&&view==='sweep')void run(prepareTonesFromSweep);},
  onInterrupted:()=>{if(!disposed&&view==='sweep'){
   go('ready');notice(msg('sweepInterrupted'));
  }},
 });
 const themeKey='hear3:ui-theme:v1',themeChoice=element('hear3-theme-choice');
 const allowedThemes=new Set(['system','light','dark']);
 const media=env.matchMedia?.('(prefers-color-scheme: dark)');
 let theme='system';
 try{const stored=env.localStorage?.getItem(themeKey);
  if(allowedThemes.has(stored))theme=stored;}catch{}
 function applyTheme(){
  doc.documentElement.dataset.hear3Theme=theme==='system'
   ?media?.matches?'dark':'light':theme;
  themeChoice.value=theme;
 }
 applyTheme();
 themeChoice.addEventListener('change',()=>{
  if(!allowedThemes.has(themeChoice.value))return;
  theme=themeChoice.value;
  try{if(theme==='system')env.localStorage.removeItem(themeKey);
   else env.localStorage.setItem(themeKey,theme);}catch{}
  applyTheme();
 });
 const onThemeChange=()=>{if(theme==='system')applyTheme();};
 media?.addEventListener?.('change',onThemeChange);
 const support=element('ajustes');
 const openHelp=()=>{if(env.location?.hash==='#ajustes')support.open=true;};
 env.addEventListener('hashchange',openHelp);
 openHelp();
 // Offline use was retired: remove any copy installed by earlier versions.
 void removeHear3OfflineCopy(env);
 function error(e){
  const target=element('app-error');
  if(e?.shown!==true)env.console?.warn?.('Hear:',e);
  target.textContent=safeError(e);
  target.hidden=false;
  if(view==='ready')notice(safeError(e));
 }
 function clearError(){const target=element('app-error');target.hidden=true;target.textContent='';}
 async function run(task){
  if(disposed||starting)return;
  starting=true;clearError();
  try{await task();}
  catch(e){error(e);}
  finally{starting=false;render();}
 }
 function notice(message){output('ready-hint',message);}
 function go(next){
  if(!VIEWS.includes(next))throw Error('Pantalla desconocida');
  const changed=view!==next;
  // «Mis EQ» and other links are always reachable: a test left that way is
  // silenced and paused, never left sounding behind another screen.
  if(changed&&view==='sweep'&&sweep.snapshot().status==='playing')sweep.stop('left-screen');
  if(changed&&view==='tones'&&exam&&!earSwitching&&['playing','starting'].includes(exam.snapshot().status))
   exam.interrupt({routeMayHaveChanged:false});
  if(changed&&view==='hold'&&hold)keepPausedHold();
  // Back from a test (stopped, interrupted): straight to the last step.
  if(next==='ready'&&changed)readyStep=['sweep','tones','hold'].includes(view)?'start':null;
  view=next;
  if(next!=='result'){endBlind();stopPreview();}
  if(next==='tones')void noiseWatch.start();else noiseWatch.stop();
  if(next!=='ready')stopAcousticTwo();
  if(changed){hideFrequencySwitch('tones');hideFrequencySwitch('hold');lastToneBand=null;}
  for(const id of VIEWS)element(id).hidden=id!==next;
  const step=next==='welcome'||next==='ready'||next==='saved'?1:next==='result'||next==='guide'?3:2;
  if(next==='welcome')renderWelcomeSaved();
  if(next==='result')renderSaveButton();
  for(let i=1;i<=3;i++)element('p-'+i).classList.toggle('filled',i<=step);
  render();
  // Stage transitions must not strand keyboard focus on a hidden button.
  // Focusing headings never schedules audio playback.
  if(changed&&view===next){
   // Preparation: the heading of the step on screen (render() picked it).
   const heading=next==='ready'||next==='result'
    ?element(next).querySelector('.ready-step:not([hidden]) h1,.result-step:not([hidden]) h1')
    :element(next).querySelector('h1');
   heading?.setAttribute('tabindex','-1');
   heading?.focus({preventScroll:true});
  }
 }
 function readCheckpoint(){return rightStore.load().checkpoint??mainStore.load().checkpoint;}
 // The equalizer's own bands (what the result is shown in) …
 function eqLayout(){
  const preset=element('bands').value;
  const custom=element('custom-bands').value;
  try{return buildHearFocusLayout({preset,custom});}
  catch{throw fail('customBands');}
 }
 const selectedMode=()=>Object.hasOwn(HEAR3_TEST_MODES,element('test-mode').value)?element('test-mode').value:'quick';
 // … and the fixed frequencies actually tested, independent of that layout.
 function chooseBands(){
  return planHear3TestFrequencies({mode:testMode,eqFrequencies:eqLayout().map(b=>b.frequencyHz)});
 }
 // The map: ≈135 s per ear plus starting it.
 const mapMinutes=ears=>element('map-include-toggle').checked?ears*2.4:0;
 function renderModeEstimate(){
  let text='';
  try{
   const mode=selectedMode();
   const n=planHear3TestFrequencies({mode,eqFrequencies:eqLayout().map(b=>b.frequencyHz)}).length;
   const ears=element('category').value==='headphones'&&preflight.canAttemptIndependentDigitalChannels?2:1;
   // Tones: +1 for the repeated 1 kHz check at the end of each ear.
   // Hold: about 17 s per frequency (simulation), no 1 kHz repeat.
   text=element('test-type').value==='hold'
    ?modeMsg(ears===2?'estimateEars':'estimate',{n,m:Math.max(1,Math.round(n*ears*(17+(element('hold-fine-toggle').checked?12:0))/60+mapMinutes(ears)))})
    :modeMsg(ears===2?'estimateEars':'estimate',{n,m:estimateHear3TestMinutes({mode,frequencies:n+1,ears})+Math.round(mapMinutes(ears))});
  }catch{/* custom frequencies still being typed */}
  output('test-mode-estimate',text);
 }
 const modeMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.mode.'+key,doc.documentElement.lang?.split('-')[0]||'es')??key);
 function currentExamOptions(plan){
  return {plan,profileId:profileFor(currentEar),channel:currentEar,
   ...hearFocusLimitsForLevel(initialLevel),
   initialDbfs:initialLevel,durationSeconds:HEAR_FOCUS_TONE_DURATION_SECONDS,progressStore:store,
   ...HEAR3_TEST_MODES[testMode]};
 }
 function createExam(plan){
  if(exam)throw Error('Esta prueba ya está en curso');
  exam=createHear3ResumableAdaptiveExam(currentExamOptions(plan));
  examPlan=plan;
  return exam;
 }
 async function loadCompletedEar(ear,checkpoint){
  // Reads a finished ear from its verified checkpoint without playing audio.
  const previous=currentEar;setEar(ear);
  const past=createHear3ResumableAdaptiveExam(currentExamOptions(checkpoint.plan));
  try{
   await past.recover({userInitiated:true});
   if(past.snapshot().status!=='completed')throw Error('La prueba del oído izquierdo no está completa.');
   if(past.getSession().status==='ready')past.finish();
   completedEars[ear]={channel:ear,examSnapshot:past.snapshot(),sessionSnapshot:past.getSession(),
    loudToneReports:past.getLoudToneReports?.()??[]};
  }finally{await past.dispose();setEar(previous);}
 }
 async function completeEar(){
  if(!exam||earSwitching)return false;
  if(exam.snapshot().status!=='completed')return false;
  if(exam.getSession().status==='ready')exam.finish();
  if(earMode==='binaural'&&currentEar==='left'){
   earSwitching=true;
   try{
    const session=exam.getSession();
    completedEars.left={channel:'left',examSnapshot:exam.snapshot(),sessionSnapshot:session,
     loudToneReports:verifiedLoudReports(session)};
    const plan=examPlan;
    await exam.dispose();exam=null;
    // Tone IDs restart per ear: never mix discomfort marks between ears.
    clearLoud();
    setEar('right');
    const savedRight=rightStore.load().checkpoint;
    if(savedRight){
     // Improving a finished result: the right ear continues from its own
     // verified checkpoint (its chosen frequencies are already reopened).
     createExam(savedRight.plan);
     await exam.recover({userInitiated:true});
     const session=exam.getSession();
     if(session.status==='paused'){
      if(session.routeCheckRequired)exam.confirmRoute({userConfirmed:true});
      exam.resume({userInitiated:true});
     }
     if(exam.snapshot().status==='completed'){
      if(exam.getSession().status==='ready')exam.finish();
      return buildEq();
     }
    }else createExam(plan);
    go('tones');
   }finally{earSwitching=false;}
   render();
   return true;
  }
  return buildEq();
 }
 function editMsg(key,values={}){
  const lang=doc.documentElement.lang?.split('-')[0]||'es';
  return Object.entries(values).reduce((s,[k,v])=>s.replaceAll('{'+k+'}',String(v)),translateHear3Ui('focus.edit.'+key,lang));
 }
 function eqReason(row){
  if(row.source==='manual-user-adjustment')return editMsg('manual');
  return row.source==='explicit-too-loud-attenuate'?msg('eqCut'):
   row.source==='inaudible-at-digital-ceiling-hypothesis'?msg('eqBoost'):
   row.source==='heard-without-contrast-maintain'?msg('eqMaintain'):
   row.gainDb>0?msg('eqBoost'):row.gainDb<0?msg('eqCutExplore'):msg('eqMaintain');
 }
 function renderEqText(){
  if(!review)return;
  output('eq-quality',msg('eqSummaryRef',{
   boost:eq.limits.boostDb,cut:eq.limits.cutDb,
   up:review.rows.filter(r=>r.gainDb>0).length,
   down:review.rows.filter(r=>r.gainDb<0).length,
   flat:review.rows.filter(r=>r.gainDb===0).length,
  })+marginNote());
  renderLevelAdvice();
  renderPreview();
 }
 // Typical margin of the recommended values (median over the bands).
 function marginNote(){
  const m=review.rows.map(r=>r.marginDb).filter(Number.isFinite).sort((a,b)=>a-b);
  if(!m.length)return '';
  const typical=m[m.length>>1];
  const r=levelCoverage?.retest;
  const lang=doc.documentElement.lang||undefined;
  return ' '+msg('marginNote',{m:typical.toLocaleString(lang)})+
   (r?.ok?' '+msg('retestOk',{d:r.diffDb.toLocaleString(lang),max:r.maxDb}):'');
 }
 function renderLevelAdvice(){
  const node=element('eq-level-advice');
  const c=levelCoverage;
  const parts=[];
  if(c?.advice)parts.push(c.advice==='volume-too-high'
   ?msg('floorAdvice',{n:c.floorHeard.length,total:c.total,min:c.minDbfs})
   :msg('ceilingAdvice',{n:c.ceilingMissed.length,total:c.total}));
  // Silent control trials answered "heard": the result is less reliable.
  if(c?.falseYes)parts.push(msg('falseYesAdvice',{n:c.falseYes.falseYes,m:c.falseYes.catchTrials}));
  if(mapNote)parts.push(mapMsg(mapNote));
  if(c?.falseHold)parts.push(holdMsg('falseHoldAdvice',{n:c.falseHold.falseHolds,m:c.falseHold.total}));
  element('retest-unheard').hidden=!(c?.advice==='not-heard-at-ceiling'&&canRefine());
  element('improve-result').hidden=!canRefine();
  if(c?.retest&&!c.retest.ok)parts.push(msg('retestWarn',
   {d:c.retest.diffDb.toLocaleString(doc.documentElement.lang||undefined),max:c.retest.maxDb}));
  if(!parts.length){node.hidden=true;output('eq-level-advice','');return;}
  output('eq-level-advice',parts.join(' '));
  node.hidden=false;
 }
 const previewMsg=(key,values={})=>{
  const lang=doc.documentElement.lang?.split('-')[0]||'es';
  return Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
   translateHear3Ui('focus.preview.'+key,lang)??key);
 };
 function setPreviewStatus(key,values={}){previewStatus={key,values};renderPreview();}
 function renderPreview(){
  const state=preview?.getState().state??'empty';
  const playing=state==='playing';
  element('eq-preview-play').disabled=state==='empty';
  element('eq-preview-stop').disabled=!(playing||state==='paused');
  element('eq-preview-modes').disabled=state==='empty';
  // «Solo el auricular» / «Solo tu audición» exist only with a headphone correction.
  const parts=Boolean(deviceOnlyRows);
  element('preview-mode-device').hidden=!parts;element('preview-mode-hearing').hidden=!parts;
  if(!parts&&['device','hearing'].includes(previewMode()))doc.querySelector('input[name="preview-mode"][value="full"]').checked=true;
  output('eq-preview-play-label',previewMsg(playing?'pause':'play'));
  addHear3Icon(element('eq-preview-play'),playing?'pause':'play',{doc});
  output('eq-preview-status',previewMsg(previewStatus.key,previewStatus.values));
  renderBlind();
 }
 const previewMode=()=>doc.querySelector('input[name="preview-mode"]:checked')?.value??'full';
 const plainRows=rows=>rows.map(r=>({channel:r.channel??'joint',frequencyHz:r.frequencyHz,gainDb:r.gainDb}));
 // Every option sounds equally LOUD (a curve that boosts is turned down), so
 // switching compares sound, not volume.
 function applyPreviewMode(player,mode=blind?.mode??previewMode()){
  if(!review)return;
  const full=plainRows(review.rows);
  const sets={off:full.map(r=>({...r,gainDb:0})),full,
   hearing:hearingOnlyRows?plainRows(hearingOnlyRows):full,device:deviceOnlyRows?plainRows(deviceOnlyRows):full};
  let levels=null;
  try{levels=planHear3MatchedLevels({sets,power:player.getSongPower()});}catch{}
  player.setEq(sets[mode],{preGainDb:levels?.[mode]?.preGainDb});
  player.setBypass(mode==='off');
 }
 function ensurePreview(){
  if(!preview){
   // A detached media element is created only after the user picks a file:
   // the page never contains an <audio> element that could autoplay.
   const audio=doc.createElement('audio');
   audio.preload='none';
   audio.addEventListener('ended',()=>{preview?.stop();setPreviewStatus('stopped');});
   preview=createHear3EqPreviewPlayer({env,audio,spectrumHz:HEAR3_LOUDNESS_HZ,
    // The song itself is known now: match the levels to it, not to typical music.
    onSpectrum:()=>{try{applyPreviewMode(preview);}catch{}}});
  }
  return preview;
 }
 function stopPreview(){
  if(!preview)return;
  const state=preview.getState().state;
  preview.stop();
  if(state==='playing'||state==='paused')setPreviewStatus('stopped');
 }
 function previewFile(){
  const file=element('eq-preview-file').files?.[0];
  if(!file)return;
  endBlind();blindMessage=null;
  try{
   const player=ensurePreview();
   player.loadFile(file);
   applyPreviewMode(player);
   setPreviewStatus('ready',{name:file.name.slice(0,80)});
  }catch{
   element('eq-preview-file').value='';
   setPreviewStatus('invalid');
  }
 }
 async function togglePreview(){
  const player=ensurePreview();
  if(player.getState().state==='playing'){player.pause();setPreviewStatus('paused');return;}
  applyPreviewMode(player);
  try{if(!await player.play({userInitiated:true}))return;}
  catch{player.stop();setPreviewStatus('unsupported');return;}
  previewPlayingStatus();
 }
 function previewPlayingStatus(){
  const st=preview?.getState();
  if(st?.state!=='playing'||blind)return;
  const mode=previewMode();
  if(st.bypass)setPreviewStatus('playingFlat');
  else if(mode==='device')setPreviewStatus('playingDevice');
  else if(mode==='hearing')setPreviewStatus('playingHearing');
  else setPreviewStatus('playingEq');
 }
 // ---- Adjust it by ear: strength, bass and treble (never the measurement) ----
 const tasteMsg=key=>translateHear3Ui('focus.taste.'+key,uiLang())??key;
 function renderTaste(){
  element('taste').hidden=Boolean(blind)||!(measuredDraft&&resultEars&&!resultFromSaved);
  for(const radio of element('taste-strength').querySelectorAll('input'))radio.checked=radio.value===taste.strength;
  for(const [id,value] of [['bass',taste.bassDb],['treble',taste.trebleDb]]){
   output('taste-'+id,formatHearFocusGain(value));
   element('taste-'+id+'-down').disabled=value<=-HEAR3_TASTE_LIMIT_DB;
   element('taste-'+id+'-up').disabled=value>=HEAR3_TASTE_LIMIT_DB;
  }
  element('taste-reset').disabled=isHear3NeutralTaste(taste);
 }
 function changeTaste(change){
  if(!measuredDraft||!resultEars||resultFromSaved||blind)return;
  const next=normalizeHear3Taste({...taste,...change});
  const strengthChanged=next.strength!==taste.strength;
  taste=next;saveHear3Taste(env.localStorage,taste);
  if(strengthChanged)measuredDraft=calculateHear3ReferenceEq({ears:resultEars,deviceCategory:resultCategory,...resultRatios(),
   deviceCorrectionDb:resultCorrection?f=>resultCorrection.atDb(f):null});
  // The change must be heard: leave «Sin EQ» and the partial options.
  if(previewMode()!=='full')doc.querySelector('input[name="preview-mode"][value="full"]').checked=true;
  applyEqLayout({keepEdits:true});
  renderRatioNote();renderTaste();
 }
 // A new test starts from the recommended result, not from an old taste.
 function resetTaste(){taste=HEAR3_NEUTRAL_TASTE;saveHear3Taste(env.localStorage,taste);}
 // ---- Blind test: your EQ against another option, without saying which ----
 const blindMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.blind.'+key,uiLang())??key);
 const blindOther=mode=>previewMsg(mode==='device'?'modeDevice':'modeOff');
 function blindText(){
  if(!blindMessage)return (preview?.getState().state??'empty')==='empty'?blindMsg('pickFirst'):'';
  if(blindMessage.key!=='result')return blindMsg(blindMessage.key);
  const {result:r,other}=blindMessage;
  return blindMsg('score',{eq:r.wins.full,other:blindOther(other),n:r.wins[other],same:r.same})+' '+
   blindMsg(r.preferred==='full'?'clearEq':r.preferred?'clearOther':'unclear');
 }
 function renderBlind(){
  const st=blind?.test.getState();
  element('blind-intro').hidden=Boolean(blind);
  element('blind-round').hidden=!blind;
  element('eq-preview').hidden=Boolean(blind);
  element('blind-pair-row').hidden=!deviceOnlyRows;
  element('blind-start').disabled=(preview?.getState().state??'empty')==='empty';
  output('blind-start',blindMsg(blindMessage?.key==='result'?'again':'start'));
  output('blind-message',blindText());
  if(!st)return;
  output('blind-count',blindMsg('round',{n:st.round,total:st.rounds}));
  for(const side of ['A','B']){
   const node=element('blind-'+side.toLowerCase());
   node.setAttribute('aria-pressed',String(st.playing===side&&preview?.getState().state==='playing'));
   element('blind-prefer-'+side.toLowerCase()).disabled=!st.canAnswer;
  }
  element('blind-same').disabled=!st.canAnswer;
 }
 function startBlind(){
  if(!review||!preview||preview.getState().state==='empty')return;
  const other=deviceOnlyRows&&element('blind-pair').value==='device'?'device':'off';
  const base=other==='device'?deviceOnlyRows.map(r=>r.gainDb):review.rows.map(()=>0);
  if(review.rows.every((r,i)=>r.gainDb===base[i])){blindMessage={key:'identical'};renderBlind();return;}
  stopPreview();preview.setLoop(true);
  blindMessage=null;
  blind={test:createHear3BlindComparison({options:['full',other]}),other,mode:'full'};
  renderTaste();renderBlind();
  element('blind-a').focus({preventScroll:true});
 }
 async function listenBlind(side){
  if(!blind)return;
  const current=blind;
  current.mode=current.test.listen(side);
  applyPreviewMode(preview);
  if(preview.getState().state!=='playing'){
   try{await preview.play({userInitiated:true});}
   catch{if(blind===current){endBlind('failed');renderBlind();}return;}
  }
  if(blind===current)renderBlind();
 }
 function answerBlind(side){
  if(!blind||!blind.test.getState().canAnswer)return;
  const {test,other}=blind;
  if(test.answer(side)){
   endBlind();blindMessage={key:'result',result:test.result(),other};
   renderBlind();element('blind-start').focus({preventScroll:true});
   return;
  }
  renderBlind();element('blind-a').focus({preventScroll:true});
 }
 // Closes the test (finished, left, or the EQ changed) and silences it.
 function endBlind(key=null){
  if(!blind)return;
  blind=null;blindMessage=key?{key}:null;
  preview?.setLoop(false);stopPreview();
  setPreviewStatus('stopped');
  renderTaste();
 }
 function buildEq(){
  if(!exam)return false;
  const state=exam.snapshot(),session=exam.getSession();
  if(state.status!=='completed'||session.status!=='completed')return false;
  const current={channel:currentEar,examSnapshot:state,sessionSnapshot:session,
   loudToneReports:verifiedLoudReports(session)};
  if(earMode==='binaural'&&!completedEars.left)throw Error('Falta la prueba del oído izquierdo.');
  if(crossRefine){finishToneCrossRefine(earMode==='binaural'?[completedEars.left,current]:[current]);return true;}
  const ears=(earMode==='binaural'?[completedEars.left,current]:[current]).map(withSweep);
  const refining=toneRefining;toneRefining=false;
  if(mapIncluded()&&!refining){startTestMap(ears);return true;}
  shownMap=null;mapNote=null;
  clearHear3FinishedTest(env.localStorage);
  const draft=presentResultDraft(ears);
  const floorHeard=ears.flatMap(e=>summarizeHear3DigitalRangeCoverage(e).floorHeard);
  const ceilingBoosts=draft.rows.filter(r=>r.source==='ceiling-bound'&&r.gainDb>0);
  resultSource='tones';
  levelCoverage=Object.freeze({total:draft.rows.length,floorHeard,
   ceilingMissed:ceilingBoosts.map(r=>r.frequencyHz),
   advice:floorHeard.length>=2&&draft.reliableBands<draft.rows.length/2?'volume-too-high':
    ceilingBoosts.length>=2?'not-heard-at-ceiling':null,
   falseYes:(()=>{
    const all=ears.map(e=>e.examSnapshot.catchSummary).filter(Boolean);
    const total={catchTrials:all.reduce((a,c)=>a+c.catchTrials,0),falseYes:all.reduce((a,c)=>a+c.falseYes,0)};
    return total.falseYes>=2||(total.catchTrials>=3&&total.falseYes/total.catchTrials>0.3)?total:null;
   })(),
   retest:summarizeHear3Retest(ears,{mode:testMode}),
   minDbfs:session.authorizedDigitalRangeDbfs.minDbfs});
  applyEqLayout();
  go('result');return true;
 }
 // Shared by both tests: picks the device correction and computes the EQ draft.
 function presentResultDraft(ears){
  const category=earMode==='binaural'?'headphones':element('category').value;
  resultCategory=category;savedEqId=null;savedGains=null;resultFromSaved=false;
  resultEars=ears;blindMessage=null;
  // HearID-style: deviation from a normal-hearing reference, per ear.
  const model=category==='headphones'?chosenModel:null;
  resultCorrection=model?createHear3ModelCorrection(model):null;
  // Headphones not in the list: estimate their sound from the listener's
  // saved hearing baseline (measured earlier through known headphones).
  // Speakers or car measured with the microphone: their sound is separated
  // from hearing exactly like a headphone's factory sound.
  if(category===acousticCategory&&acousticCorrection)resultCorrection=acousticCorrection;
  if(!model&&category==='headphones'&&hearingBaseline&&element('baseline-use').checked){
   const plain=calculateHear3ReferenceEq({ears,deviceCategory:category,...resultRatios()});
   resultCorrection=estimateHear3DeviceCorrection({draft:plain,baseline:hearingBaseline});
  }
  const draft=calculateHear3ReferenceEq({ears,deviceCategory:category,...resultRatios(),
   deviceCorrectionDb:resultCorrection?f=>resultCorrection.atDb(f):null});
  measuredDraft=draft;
  return draft;
 }
 // Shows the measured result in the equalizer's own bands (any layout).
 // keepEdits: the same bands with another strength or taste, so what was
 // adjusted by hand stays on top.
 function applyEqLayout({keepEdits=false}={}){
  const draft=measuredDraft;
  const edits=keepEdits&&eqHistory?eqHistory.current().map((v,i)=>v-eqHistory.original()[i]):null;
  let rows=mapHear3EqToBands({rows:draft.rows,eqFrequencies:eqLayout().map(b=>b.frequencyHz),limits:draft.limits});
  // Bands between test frequencies get the map detail the test cannot see.
  if(shownMap&&!resultFromSaved){
   const measured={};
   for(const r of draft.rows)(measured[r.channel??'joint']??=[]).push(r.frequencyHz);
   rows=addHear3MapDetail({rows,limits:draft.limits,measured,boostRatio:draft.boostRatio,cutRatio:draft.cutRatio,
    curves:Object.fromEntries(Object.entries(shownMap.ears).map(([c,e])=>[c,e.curve]))});
  }
  // Parts of the EQ, to compare while listening: your hearing only, and
  // the headphone's known factory sound only.
  hearingOnlyRows=rows;
  deviceOnlyRows=null;
  if(resultCorrection&&element('factory-toggle').checked){
   deviceOnlyRows=addHear3FactoryCorrection({rows:rows.map(r=>({...r,gainDb:0})),correction:resultCorrection,limits:draft.limits});
   rows=addHear3FactoryCorrection({rows,correction:resultCorrection,limits:draft.limits});
  }
  rows=addHear3Taste({rows,taste,limits:draft.limits});
  originalReview=Object.freeze({rows,capDb:draft.capDb,limits:draft.limits,
   mode:draft.mode,warning:msg('copyCaution')});
  eq=Object.freeze({...draft,rows});
  eqHistory=createHear3EqEditHistory({initial:originalReview.rows.map(r=>r.gainDb),capDb:originalReview.capDb});
  dragValues=null;
  if(edits){
   if(edits.some(v=>v!==0))eqHistory.record(eqHistory.original().map((v,i)=>clampGain(v+edits[i])));
  }else{selectedBand=null;graphKey='';}
  syncEqEdits();
  renderResultLayout();
 }
 function renderResultLayout(){
  const box=element('result-layout');
  box.hidden=!measuredDraft;
  if(!measuredDraft)return;
  if(element('result-bands').value!==element('bands').value)element('result-bands').value=element('bands').value;
  output('result-layout-note',modeMsg('layoutNote',{n:new Set(measuredDraft.rows.map(r=>r.frequencyHz)).size,
   b:new Set(originalReview.rows.map(r=>r.frequencyHz)).size}));
  element('factory-label').hidden=!resultCorrection;
  element('factory-block').hidden=!resultCorrection;
  if(resultCorrection)output('factory-text',resultCorrection.model.fullName==='acoustic'
   ?acousticMsg('factory'):resultCorrection.estimated
   ?baselineMsg('estimated',{date:formatDate(resultCorrection.model.createdAt),model:resultCorrection.model.fullName})
   :resultCorrection.model.own?ownMsg('factory',{model:resultCorrection.model.fullName,n:resultCorrection.model.tests})
   :modelMsg(resultCorrection.model.licensed?'factoryLicensed':'factory',
    {model:resultCorrection.model.fullName,creator:resultCorrection.model.creator}));
  // A new hearing baseline needs a MEASURED headphone, never an estimated one.
  element('baseline-save').hidden=!(resultCorrection&&!resultCorrection.estimated&&!resultCorrection.model.own&&
   resultCorrection.model.fullName!=='acoustic');
  element('own-save').hidden=!resultCorrection?.estimated;
  renderSource('factory-source',resultCorrection&&!resultCorrection.estimated?resultCorrection.model:null);
 }
 function changeResultLayout(){
  const next=element('result-bands').value;
  if(next==='custom'&&!element('custom-bands').value.trim()){
   element('result-bands').value=element('bands').value;
   throw uiError(modeMsg('customFirst'));
  }
  if(changedBands()&&!env.confirm(modeMsg('layoutDiscard'))){element('result-bands').value=element('bands').value;return;}
  const previous=element('bands').value;
  element('bands').value=next;
  try{eqLayout();}catch(error){element('bands').value=previous;element('result-bands').value=previous;throw error;}
  rememberEquipment();
  savedEqId=null;
  applyEqLayout();
  renderModeEstimate();
 }
 const compactHz=f=>f>=1000?Number((f/1000).toFixed(f%1000===0?0:1))+' kHz':f+' Hz';
 function labelFor(row){
  const ear=row.channel==='left'?msg('earShortLeft')+' · ':row.channel==='right'?msg('earShortRight')+' · ':'';
  return ear+compactHz(row.frequencyHz);
 }
 const earCaption=channel=>channel==='left'?msg('earLeftLong'):channel==='right'?msg('earRightLong'):'';
 // ---- Result graph: also the editor (drag a bar, or select it and use − / +) ----
 let dragValues=null,selectedBand=null,graphKey='';
 const editLimits=()=>({min:-(originalReview?.limits?.cutDb??originalReview?.capDb??8),
  max:originalReview?.limits?.boostDb??originalReview?.capDb??12});
 const clampGain=v=>{const {min,max}=editLimits();const r=Math.round(v*2)/2;return Math.max(min,Math.min(max,Object.is(r,-0)?0:r));};
 const currentValues=()=>dragValues??(eqHistory?[...eqHistory.current()]:[]);
 // ---- EQ chart: one line per ear, both ears overlaid ----
 // Plot: 156 px for ±cap (6.5 px per dB at ±12 dB), 14 px margin above and below.
 const CHART={height:184,pad:14,plot:156,xPad:6,earShift:0.9};
 const SVG_NS='http://www.w3.org/2000/svg';
 function chartX(f,freqs){
  const lo=Math.log2(freqs[0]),hi=Math.log2(freqs.at(-1));
  return hi>lo?CHART.xPad+(Math.log2(f)-lo)/(hi-lo)*(100-2*CHART.xPad):50;
 }
 const chartY=(gain,cap)=>CHART.pad+(cap-Math.max(-cap,Math.min(cap,gain)))/(2*cap)*CHART.plot;
 const earShift=channel=>channel==='left'?-CHART.earShift:channel==='right'?CHART.earShift:0;
 let editEar='left';
 function buildEqGraph(){
  const graph=element('eq-graph');
  graph.classList.add('is-lines');
  const channels=[...new Set(review.rows.map(r=>r.channel??'joint'))];
  const legend=doc.createElement('div');legend.className='eq-line-legend';
  // Both ears overlap: the legend chooses which ear's points take the taps.
  if(channels.length>1)for(const c of channels){
   const key=doc.createElement('button');key.type='button';key.className='eq-graph-caption key-'+c;
   key.textContent=earCaption(c);key.dataset.channel=c;key.dataset.testid='focus-eq-ear-'+c;
   key.addEventListener('click',()=>{
    editEar=c;
    if(selectedBand!==null&&(review.rows[selectedBand]?.channel??'joint')!==c)selectedBand=null;
    syncAdjustPanel();renderEqGraph();
   });
   legend.append(key);
  }
  if(deviceOnlyRows){
   const key=doc.createElement('span');key.className='eq-line-key-device';key.textContent=editMsg('deviceLine');
   legend.append(key);
  }
  const chart=doc.createElement('div');chart.className='eq-line-chart';
  const svg=doc.createElementNS(SVG_NS,'svg');
  svg.setAttribute('class','eq-line-svg');svg.setAttribute('viewBox',`0 0 1000 ${CHART.height}`);
  svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
  chart.append(svg);
  review.rows.forEach((row,i)=>{
   const cell=doc.createElement('div');cell.className='eq-graph-band';
   cell.dataset.index=String(i);cell.dataset.channel=row.channel??'joint';
   cell.dataset.testid='focus-eq-band-'+i;
   const area=doc.createElement('div');area.className='eq-graph-area';
   area.setAttribute('role','slider');area.tabIndex=0;
   const db=doc.createElement('small');db.className='eq-graph-gain';
   const hz=doc.createElement('small');hz.className='eq-graph-frequency';
   cell.append(area,db,hz);
   bindBandEditing(area,i);
   chart.append(cell);
  });
  const axis=doc.createElement('div');axis.className='eq-line-axis';axis.setAttribute('aria-hidden','true');
  graph.replaceChildren(...(legend.children.length?[legend]:[]),chart,axis);
  const scroller=graph.closest('.eq-graph-scroll');
  if(scroller)scroller.tabIndex=-1;
 }
 function renderEqGraph(){
  const key=review.rows.map(r=>(r.channel??'joint')+r.frequencyHz).join('|')+'|'+uiLang()+'|'+Boolean(deviceOnlyRows);
  if(key!==graphKey||element('eq-graph').children.length===0){graphKey=key;buildEqGraph();}
  const {min,max}=editLimits();
  const cap=review.capDb||12;
  const freqs=[...new Set(review.rows.map(r=>r.frequencyHz))].sort((a,b)=>a-b);
  const graph=element('eq-graph');
  const pos=row=>({x:chartX(row.frequencyHz,freqs)+earShift(row.channel??'joint'),y:chartY(row.gainDb,cap)});
  const binaural=review.rows.some(r=>r.channel==='left')&&review.rows.some(r=>r.channel==='right');
  if(binaural&&!['left','right'].includes(editEar))editEar='left';
  for(const key of graph.querySelectorAll('.eq-graph-caption'))key.setAttribute('aria-pressed',String(key.dataset.channel===editEar));
  for(const cell of graph.querySelectorAll('.eq-graph-band')){
   const i=Number(cell.dataset.index),row=review.rows[i];
   const [area,db,hz]=cell.children;
   const {x,y}=pos(row);
   cell.style.left=x+'%';cell.style.top=y+'px';
   cell.dataset.direction=row.gainDb>0?'up':row.gainDb<0?'down':'neutral';
   cell.dataset.edited=row.source==='manual-user-adjustment'?'true':'false';
   cell.classList.toggle('is-selected',selectedBand===i);
   const passive=binaural&&(row.channel??'joint')!==editEar;
   cell.classList.toggle('is-passive',passive);
   area.tabIndex=passive?-1:0;
   db.textContent=formatHearFocusGain(row.gainDb);
   hz.textContent=compactHz(row.frequencyHz);
   area.setAttribute('aria-label',editMsg('gainLabel',{band:labelFor(row)}));
   area.setAttribute('aria-valuemin',String(min));area.setAttribute('aria-valuemax',String(max));
   area.setAttribute('aria-valuenow',String(row.gainDb));area.setAttribute('aria-valuetext',formatHearFocusGain(row.gainDb));
  }
  // Lines: grid, 0 dB, one line per ear, and the headphone part dashed.
  const svg=graph.querySelector('.eq-line-svg');
  const line=(cls,points)=>{
   const el=doc.createElementNS(SVG_NS,'polyline');el.setAttribute('class',cls);
   el.setAttribute('points',points.map(p=>`${(p.x*10).toFixed(1)},${p.y.toFixed(1)}`).join(' '));
   return el;
  };
  const parts=[];
  for(const g of [-cap/2,0,cap/2]){
   parts.push(line(g===0?'eq-line-zero':'eq-line-grid',[{x:0,y:chartY(g,cap)},{x:100,y:chartY(g,cap)}]));
  }
  if(deviceOnlyRows){
   const first=deviceOnlyRows.filter(r=>(r.channel??'joint')===(deviceOnlyRows[0].channel??'joint'))
    .sort((a,b)=>a.frequencyHz-b.frequencyHz);
   parts.push(line('eq-line-device',first.map(r=>({x:chartX(r.frequencyHz,freqs),y:chartY(r.gainDb,cap)}))));
  }
  for(const c of [...new Set(review.rows.map(r=>r.channel??'joint'))]){
   const pts=review.rows.filter(r=>(r.channel??'joint')===c).sort((a,b)=>a.frequencyHz-b.frequencyHz).map(pos);
   parts.push(line('eq-line ear-'+c,pts));
  }
  svg.replaceChildren(...parts);
  // Frequency labels (thinned out on 15 and 31 bands).
  const step=Math.ceil(freqs.length/10);
  const axis=graph.querySelector('.eq-line-axis');
  axis.replaceChildren(...freqs.filter((_,k)=>k%step===0||k===freqs.length-1&&freqs.length<=10).map(f=>{
   const label=doc.createElement('span');label.textContent=compactHz(f);label.style.left=chartX(f,freqs)+'%';return label;
  }));
  renderEqText();
 }
 function setBandValue(i,value,{record=true}={}){
  if(!eqHistory)return;
  const next=[...currentValues()];next[i]=clampGain(value);
  if(record){dragValues=null;eqHistory.record(next);}else dragValues=next;
  syncEqEdits();
 }
 function selectBand(i){
  selectedBand=i;
  syncAdjustPanel();renderEqGraph();
 }
 function bindBandEditing(area,i){
  let drag=null;
  area.addEventListener('pointerdown',event=>{
   if(event.button!==undefined&&event.button!==0)return;
   drag={id:event.pointerId,y:event.clientY,start:currentValues()[i],moved:false};
   try{area.setPointerCapture?.(event.pointerId);}catch{}
  });
  area.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;
   const dy=drag.y-event.clientY;
   if(!drag.moved&&Math.abs(dy)<5)return;
   if(!drag.moved){drag.moved=true;if(selectedBand!==i){selectedBand=i;syncAdjustPanel();}}
   event.preventDefault();
   const pxPerDb=CHART.plot/(2*(review.capDb||12));
   setBandValue(i,drag.start+dy/pxPerDb,{record:false});
  });
  const finish=event=>{
   if(!drag||event.pointerId!==drag.id)return;
   const moved=drag.moved;drag=null;
   if(moved&&dragValues){const values=dragValues;dragValues=null;eqHistory.record(values);syncEqEdits();}
   else selectBand(i);
  };
  area.addEventListener('pointerup',finish);
  area.addEventListener('pointercancel',event=>{
   if(!drag||event.pointerId!==drag.id)return;
   drag=null;dragValues=null;syncEqEdits();
  });
  area.addEventListener('focus',()=>{if(selectedBand!==i)selectBand(i);});
  area.addEventListener('keydown',event=>{
   const step={ArrowUp:0.5,ArrowRight:0.5,ArrowDown:-0.5,ArrowLeft:-0.5,PageUp:3,PageDown:-3}[event.key];
   if(step===undefined)return;
   event.preventDefault();
   setBandValue(i,currentValues()[i]+step);
  });
 }
 const changedBands=()=>eqHistory?eqHistory.current().filter((v,i)=>v!==eqHistory.original()[i]).length:0;
 function syncAdjustPanel(){
  if(!eqHistory||!originalReview)return;
  const values=currentValues();
  const row=selectedBand===null?null:originalReview.rows[selectedBand];
  element('eq-adjust-band').hidden=!row;
  if(row){
   const {min,max}=editLimits();
   output('eq-adjust-label',labelFor(row));
   output('eq-adjust-value',formatHearFocusGain(values[selectedBand]));
   element('eq-adjust-down').disabled=values[selectedBand]<=min;
   element('eq-adjust-up').disabled=values[selectedBand]>=max;
  }
  const count=changedBands();
  element('focus-edit-undo').disabled=!eqHistory.canUndo();
  element('focus-edit-restore').disabled=count===0;
  output('focus-edit-status',count?editMsg('changed',{n:count}):editMsg('original'));
 }
 function syncEqEdits(){
  if(!eqHistory||!originalReview)return;
  // A blind test compares one fixed curve; an old score is not about this one.
  if(blind)endBlind('changed');else blindMessage=null;
  const values=currentValues();
  if(selectedBand!==null&&selectedBand>=values.length)selectedBand=null;
  const edited=values.some((v,i)=>v!==originalReview.rows[i].gainDb);
  review=Object.freeze({...originalReview,
   warning:msg('copyCaution')+(edited?' '+msg('copyManual'):''),
   rows:Object.freeze(originalReview.rows.map((r,i)=>Object.freeze({
    ...r,gainDb:values[i],source:values[i]===r.gainDb?r.source:'manual-user-adjustment',
   }))),
  });
  renderEqGraph();
  syncAdjustPanel();
  if(preview&&preview.getState().state!=='empty'){
   try{applyPreviewMode(preview);}catch{}
   previewPlayingStatus();
  }
 }
 async function prepareTonesFromSweep(){
  if(view!=='sweep'||exam||!bands||!sweepPlan)return;
  const finished=sweep.lastResult();
  const reports=finished?.reports??[];
  sweepHeld=false;
  try{
   sweepEvidence=hear3SweepEvidence({plan:sweepPlan,bands,levelDbfs:sweepLevel,startHeard:false,
    events:reports.map(r=>({elapsedSeconds:r.elapsedSeconds,heard:r.heard})),
    untilSeconds:finished?.elapsedSeconds??null,binaural:earMode==='binaural'});
  }catch{sweepEvidence=null;}
  saveHear3SweepEvidence(env.localStorage,sweepEvidence);
  // 1 kHz is measured again at the end of each ear: a repeatability check.
  const plan=addHear3RetestBand(planSweepConfirmations(sweepPlan,reports,bands));
  createExam(plan);
  // Always silent after the sweep. Each discrete tone needs an explicit click.
  go('tones');
 }
 function markSweep(heard){
  if(view!=='sweep'||sweep.snapshot().status!=='playing')return;
  const report=sweep.recordResponse(heard);
  output('sweep-feedback',msg(heard?'sweepHeard':'sweepNotHeard',
   {hz:Math.round(report.frequencyHz)}));
 }
 function skipSweep(){
  if(view!=='sweep')return;
  sweep.stop('user-skipped');
  return prepareTonesFromSweep();
 }
 function loudSweep(){
  if(view!=='sweep'||sweep.snapshot().status!=='playing')return;
  // A discomfort indication immediately silences this continuous tone.
  // Sweep reports are only navigation hints and must be retested separately.
  try{sweep.recordResponse(true);}
  catch{/* The stop remains mandatory even if the audio clock rejects the mark. */}
  finally{sweep.stop('reported-uncomfortable');}
  resetReference();initialLevel=-60;
  element('start-level').value='-60';
  output('sweep-feedback',msg('sweepLoud'));
  return prepareTonesFromSweep();
 }
 async function begin(){
  // The primary journey always takes precedence over secondary tools.
  support.open=false;
  if(pausedHold){showPausedHold(holdMsg('stopped'));return;}
  const checkpoint=readCheckpoint();
  pendingRecovery=Boolean(checkpoint);
  resetReference();
  initialLevel=checkpoint?.progress?.options?.initialDbfs??-60;
  referenceBlocked=initialLevel===-12&&Boolean(checkpoint?.loudToneReports?.length);
  element('start-level-options').hidden=pendingRecovery;
  element('start-level').value=String(rememberedStartLevel());
  element('recovery-options').hidden=!pendingRecovery;
  element('recovery-options').open=false;
  element('volume-ok').checked=false;
  notice('');
  output('confirm',(pendingRecovery?tr('recover'):tr('confirm'))+' →');
  if(pendingRecovery){
   output('ready-hint',msg('resumeHint'));
  }
  go('ready');
  if(retiredOldProgress){notice(msg('oldProgressRetired'));retiredOldProgress=false;}
 }
 const resetMsg=key=>translateHear3Ui('focus.reset.'+key,uiLang())??key;
 const unsavedResult=()=>Boolean(review)&&JSON.stringify(currentValues())!==savedGains;
 // Everything a finished, paused or refined test keeps in this page.
 function forgetTestState(){
  completedEars={};earMode='joint';setEar('joint');
  hold=null;pausedHold=null;pendingHoldPlan=null;holdSession=null;resultSource='tones';
  shownMap=null;mapEffect=null;mapNote=null;toneRefining=false;
  sweepEvidence=null;sweepHeld=false;saveHear3SweepEvidence(env.localStorage,null);
  pendingToneRefine=null;crossRefine=null;pendingRecovery=false;
  // The kept result stays; its unfinished repetition does not.
  const kept=loadHear3FinishedTest(env.localStorage);
  if(kept?.crossRefine){delete kept.crossRefine;saveHear3FinishedTest(env.localStorage,kept,kept.savedAt);}
  resetReference();referenceBlocked=false;initialLevel=-60;
  element('start-level').value=String(rememberedStartLevel());
  closeResult();
  sweepPlan=null;sweep.stop('reset');clearLoud();
  element('recovery-options').hidden=true;element('recovery-options').open=false;
  element('volume-ok').checked=false;
  output('confirm',tr('confirm')+' →');
 }
 async function resetProgress(){
  const wasResult=view==='result';
  if(pausedHold){
   if(!env.confirm(resetMsg('confirmUnfinished')))return;
   if(pausedHold.improving&&holdSession){
    // Only the repetition is discarded: the result it improves is intact.
    pausedHold=null;element('recovery-options').hidden=true;buildHoldResult();return;
   }
   forgetTestState();readyStep=null;go('ready');notice(resetMsg('done'));return;
  }
  if(!readCheckpoint()&&wasResult){
   if(unsavedResult()&&!env.confirm(resetMsg('confirmResult')))return;
   if(!resultFromSaved)clearHear3FinishedTest(env.localStorage);
   if(exam){await exam.dispose();exam=null;}
   forgetTestState();notice('');go('ready');return;
  }
  if(!readCheckpoint())throw fail('noPrevious');
  if(!exam){const resume=locateResume();if(resume)setEar(resume.ear==='right'&&!resume.checkpoint?'left':resume.ear);}
  if(!env.confirm(resetMsg(wasResult?'confirmResult':'confirmUnfinished')))return;
  let outcome;
  if(exam){
   outcome=exam.clearCheckpoint({confirmed:true});
   await exam.dispose();
   exam=null;
  }else outcome=store.clear({confirmed:true});
  if(!outcome.cleared)throw fail('notCleared');
  for(const other of [mainStore,rightStore]){
   if(other!==store&&other.load().checkpoint&&!other.clear({confirmed:true}).cleared)throw fail('notCleared');
  }
  if(wasResult&&!resultFromSaved)clearHear3FinishedTest(env.localStorage);
  forgetTestState();
  readyStep=null;go('ready');
  notice(resetMsg('done'));
 }
 // The last finished test (measurements only): its result can be opened
 // again after a reload, or after leaving the result page.
 function rememberFinishedTest(){
  let acousticCode;
  if(acousticCorrection&&acousticCategory===element('category').value){
   try{acousticCode=encodeHear3AcousticCode(acousticCorrection);}catch{}
  }
  saveHear3FinishedTest(env.localStorage,{earMode,category:earMode==='binaural'?'headphones':element('category').value,
   testMode,initialLevel,session:holdSession,acousticCode,...(crossRefine?{crossRefine}:{})});
 }
 function restoreFinishedTest(saved){
  holdSession=saved.session;earMode=saved.earMode;testMode=saved.testMode;initialLevel=saved.initialLevel;
  element('category').value=saved.category;element('test-mode').value=saved.testMode;
  if(saved.acousticCode&&!acousticCorrection){
   const analysis=decodeHear3AcousticCode(saved.acousticCode);
   if(analysis)setAcoustic(analysis,saved.category);
  }
  renderModelPicker();syncEarPlan();
 }
 function openLastResult(){
  const saved=loadHear3FinishedTest(env.localStorage);
  if(!saved||!HEAR_FOCUS_START_LEVELS.includes(saved.initialLevel))throw fail('noPrevious');
  support.open=false;
  pendingHoldPlan=null;pendingToneRefine=null;
  restoreFinishedTest(saved);
  buildHoldResult();
 }
 async function confirmReady(){
  if(!element('volume-ok').checked){
   notice(msg('lowVolumeRequired'));
   element('volume-ok').focus();
   return;
  }
  if(!preflight.canAttemptJointTone){
   throw fail('unsupported');
  }
  if(pausedHold){
   if(!checkElevatedReference())return;
   hold=pausedHold;pausedHold=null;
   element('recovery-options').hidden=true;
   output('confirm',tr('confirm')+' →');
   prepareHoldEar();go('hold');return;
  }
  if(pendingHoldPlan){
   if(!checkElevatedReference())return;
   const plan=pendingHoldPlan;pendingHoldPlan=null;
   if(testType()==='tones'){startToneCrossRefine(plan,pendingHoldPlanReplace);return;}
   startHoldSession({plan,replace:pendingHoldPlanReplace});return;
  }
  if(pendingToneRefine){
   if(!checkElevatedReference())return;
   const r=pendingToneRefine;pendingToneRefine=null;
   if(testType()==='hold'){
    await toneResultToHoldSession(r);
    startHoldSession({plan:r.hzPlan,replace:r.kind==='unheard'});return;
   }
   await reopenToneRefinement(r);
   pendingRecovery=true;
  }
  if(pendingRecovery){
   if(!exam){
    const resume=locateResume();
    if(!resume)throw fail('noPrevious');
    const existing=resume.checkpoint??resume.leftCheckpoint;
    const savedLevel=existing.progress?.options?.initialDbfs;
    testMode=hear3ModeFromOptions(existing.progress?.options)??'quick';
    element('test-mode').value=testMode;
    if(!HEAR_FOCUS_START_LEVELS.includes(savedLevel))throw Error('Invalid saved initial digital level');
    initialLevel=savedLevel;
    earMode=resume.mode;
    // Reloaded page: the marks of the opening sweep belong to this test, or
    // the test was improving an earlier result (its measurements are kept).
    sweepEvidence??=loadHear3SweepEvidence(env.localStorage);
    const improving=loadHear3FinishedTest(env.localStorage);
    const planned=new Set(existing.plan.initialOrder.map(b=>b.frequencyHz));
    if(!crossRefine&&improving?.crossRefine&&improving.earMode===resume.mode&&
     Object.values(improving.crossRefine.targets).flat().every(f=>planned.has(f))){
     const level=initialLevel,mode=testMode;
     restoreFinishedTest(improving);
     initialLevel=level;testMode=mode;crossRefine=improving.crossRefine;
    }
    if(earMode==='binaural')element('category').value='headphones';
    if(resume.ear==='right'&&!completedEars.left)await loadCompletedEar('left',resume.leftCheckpoint);
    setEar(resume.ear);
    if(resume.checkpoint){
     // Completed data remains viewable without any elevated audio permission.
     if(existing.audioSession?.status!=='completed'&&!checkElevatedReference())return;
     createExam(existing.plan);
     await exam.recover({userInitiated:true});
     // One-time migration from older tab-only discomfort reports: the
     // checkpoint strictly validates them against the restored audio log.
     for(const report of loudReports){
      try{exam.rememberLoudTone(report);}catch{/* invalid legacy hints are ignored */}
     }
    }else{
     // Left ear finished; the right ear starts silently with the same bands.
     if(!checkElevatedReference())return;
     clearLoud();
     createExam(resume.leftCheckpoint.plan);
     go('tones');return;
    }
   }
   // Recover only for a newly opened page. A still-live paused exam must
   // resume from its own verified controller, never re-import over itself.
   // This user click confirms output/volume, not automatic audio playback.
   const session=exam.getSession();
   if(session.status!=='completed'&&!checkElevatedReference())return;
   if(session.status==='paused'){
    if(session.routeCheckRequired)exam.confirmRoute({userConfirmed:true});
    exam.resume({userInitiated:true});
   }
   if(exam.snapshot().status==='completed'){
    if(exam.getSession().status==='ready')exam.finish();
    if(await completeEar())return;
   }
   go('tones');return;
  }
  if(readCheckpoint())throw fail('pending');
  resetTaste();
  const selectedLevel=Number(element('start-level').value);
  try{env.localStorage?.setItem(startLevelKey,String(selectedLevel));}catch{}
  if(!HEAR_FOCUS_START_LEVELS.includes(selectedLevel))throw Error('Invalid initial digital level');
  initialLevel=selectedLevel;
  if(!checkElevatedReference())return;
  sweepLevel=Math.min(initialLevel,HEAR_FOCUS_LIMITS.maxDbfs);
  eqLayout();     // validates the equalizer's frequencies before any sound
  testMode=selectedMode();
  bands=chooseBands();
  rememberEquipment();
  clearLoud();
  // HearID-style: headphones are tested ear by ear (left, then right).
  completedEars={};
  // Without a stereo panner each ear cannot be isolated: fall back to one curve.
  earMode=element('category').value==='headphones'&&preflight.canAttemptIndependentDigitalChannels
   ?'binaural':'joint';
  setEar(earMode==='binaural'?'left':'joint');
  holdSession=null;crossRefine=null;toneRefining=false;
  if(testType()==='hold'){startHoldSession();return;}
  sweepPlan=createSweepPlan({
   minHz:bands[0].frequencyHz,maxHz:bands.at(-1).frequencyHz,
   durationSeconds:20,
  });
  sweepHeld=false;sweepEvidence=null;saveHear3SweepEvidence(env.localStorage,null);
  element('sweep-pad').classList.remove('is-held');element('sweep-pad').setAttribute('aria-pressed','false');
  go('sweep');
  stopRequested=false;
  try{
   const started=await sweep.start({
    plan:sweepPlan,digitalLevelDbfs:sweepLevel,
    authorizedDigitalRangeDbfs:HEAR_FOCUS_LIMITS,
    channel:'joint',userInitiated:true,
   });
   if(!started.started){if(stopRequested||view!=='sweep')return;throw fail('notPlayed');}
  }catch(e){
   sweep.stop('failed-to-start');go('ready');throw e?.shown?e:fail('notPlayed');
  }
 }
 async function toneAction(){
  if(!exam)throw Error('Todavía no hay tonos preparados.');
  stopRequested=false;
  await noiseWatch.start();   // re-opens only if the user chose noise watching
  if(initialLevel===-12&&(referenceBlocked||referencePhase!=='done')){
   exam.interrupt({routeMayHaveChanged:true});pendingRecovery=true;
   element('volume-ok').checked=false;element('start-level-options').hidden=true;
   element('recovery-options').hidden=false;output('confirm',tr('recover')+' →');go('ready');
   notice(referenceMsg(referenceBlocked?'discomfort':'required'));return;
  }
  const status=exam.snapshot().status;
  if(status==='paused'){
   // Normal completion without an answer leaves no new hearing evidence.
   // If the audio route has not changed, a single deliberate replay click
   // resumes the existing silent session without another setup form.
   if(!exam.getSession().routeCheckRequired){
    exam.resume({userInitiated:true});
    const replay=await exam.playNext({userInitiated:true});
    if(!replay.started){if(stopRequested)return;throw fail('notPlayed');}
    activeToneStartedAt=env.performance?.now?.()??Date.now();
    noiseWatch.toneStarted();
    render();return;
   }
   pendingRecovery=true;
   resetReference();element('start-level-options').hidden=true;
   element('recovery-options').hidden=false;
   element('volume-ok').checked=false;
   notice(msg('routeChanged'));
   output('confirm',tr('recover')+' →');
   go('ready');return;
  }
  if(status==='completed'){
   if(exam.getSession().status==='ready')exam.finish();
   await completeEar();return;
  }
  if(status!=='ready')return;
  const started=await exam.playNext({userInitiated:true});
  if(!started.started){if(stopRequested)return;throw fail('notPlayed');}
  activeToneStartedAt=env.performance?.now?.()??Date.now();
  noiseWatch.toneStarted();
  render();
 }
 function answer(response){
  if(!exam||exam.snapshot().status!=='playing')throw Error('Primero escucha el tono.');
  const active=exam.snapshot();
  const band=active.bands.find(b=>b.id===active.currentBandId);
  const masked=response==='no'||response==='not-heard'?noiseWatch.toneWasNoisy():false;
  const after=exam.answer(response==='too-loud'?'heard':response,{maskedByNoise:masked});
  if(after?.repeatedForNoise){render();output('tone-feedback',noiseMsg('repeat'));return;}
  // A silent control trial has no sound to attenuate: never mark it "too loud".
  const silentControl=exam.snapshot().bands.find(b=>b.id===band?.id)?.observations.at(-1)?.catchTrial===true;
  if(response==='too-loud'&&band&&!silentControl){
   markLoud({toneId:active.activeToneId,frequencyHz:band.frequencyHz});
  }
  const state=exam.snapshot();
  if(state.status==='completed'){
   exam.finish();return completeEar();
  }
  if(response==='too-loud'&&initialLevel===-12){
   referenceBlocked=true;resetReference();
   exam.interrupt({routeMayHaveChanged:true});pendingRecovery=true;
   element('volume-ok').checked=false;element('start-level-options').hidden=true;
   element('recovery-options').hidden=false;output('confirm',tr('recover')+' →');
   go('ready');notice(referenceMsg('discomfort'));return;
  }
  render();
 }
 function contradiction(repeat){
  if(!exam||exam.snapshot().status!=='awaiting-confirmation')
   throw Error('No hay respuestas contradictorias por revisar.');
  exam.confirmContradiction({userConfirmed:repeat});
  render();
 }
 // Stop pressed while the sound was still starting: not an error.
 let stopRequested=false;
 function interrupt(){
  stopRequested=true;
  if(view==='hold'&&hold){abortHold('stopped');return;}
  if(view==='sweep'){
   sweep.stop('user-stop');
   go('ready');
   notice(msg('sweepStopped'));
  }else if(exam&&['playing','ready','starting'].includes(exam.snapshot().status)){
   exam.interrupt({routeMayHaveChanged:false});noiseWatch.stop();render();
  }
 }
 function reviewPrevious(){
  if(!exam?.snapshot().canReviewPreviousBand)return;
  const band=exam.snapshot().reviewableFrequencyHz;
  if(!env.confirm((translateHear3Ui('focus.review.confirm',uiLang())??'').replace('{hz}',String(band))))return;
  exam.retakePreviousBand({userConfirmed:true});render();
 }
 function updateCorrectionOptions(scope,choices=[]){
  const details=element(scope+'-correction-options');
  const select=element(scope+'-correction-band');
  const key=choices.map(x=>x.bandId+':'+x.frequencyHz).join('|');
  if(select.dataset.choices!==key){
   const previous=select.value;
   const nodes=choices.map(x=>{
    const option=doc.createElement('option');
    option.value=x.bandId;
    option.textContent=x.frequencyHz+' Hz';
    return option;
   });
   select.replaceChildren(...nodes);
   if(choices.some(x=>x.bandId===previous))select.value=previous;
   select.dataset.choices=key;
  }
  details.hidden=choices.length===0;
  if(details.hidden)details.open=false;
 }
 // ---- Test type: tones (yes / no) or hold while you hear it ----
 const testTypeKey='hear3:test-type:v1';
 const holdMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.hold.'+key,uiLang())??key);
 const testType=()=>element('test-type').value==='hold'?'hold':'tones';
 // Fine adjustment after each held frequency (wheel, finger or arrow keys).
 const fineKey='hear3:hold-fine:v1';
 const mapKey='hear3:map-include:v1';
 // Low listening volume: music sits closer to threshold, so 60 % instead of 45 %.
 const lowVolumeKey='hear3:low-volume:v1';
 const resultRatios=()=>hear3StrengthRatios(taste.strength,{lowVolume:element('low-volume-toggle').checked});
 const mapIncluded=()=>element('map-include-toggle').checked;
 const fineEnabled=()=>element('hold-fine-toggle').checked;
 const fineMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.fine.'+key,uiLang())??key);
 function holdSpeed(){const v=Number(env.__hearHoldSpeed);return Number.isFinite(v)&&v>=1&&v<=20?v:1;}
 function stopHoldAudio(){
  if(hold?.timer){env.clearInterval(hold.timer);hold.timer=null;}
  if(hold)hold.fineState=null;
  leaveFineMode();
  try{hold?.audio?.stop();}catch{}
  if(hold){hold.audio=null;hold.pressed=false;}
 }
 // plan: {ear:[frequencies]} to repeat only some frequencies (improve);
 // replace: frequencies whose earlier result is discarded (not heard at all).
 function startHoldSession({plan=null,replace=false,map=false,inTest=false}={}){
  const range=hearFocusLimitsForLevel(initialLevel);
  const freqs=plan||map?null:chooseBands().map(b=>b.frequencyHz);
  const ears=earMode==='binaural'?['left','right']:['joint'];
  const queue=map?Object.fromEntries(ears.map(e=>[e,[]])):plan??Object.fromEntries(ears.map(e=>[e,freqs]));
  hold={range,ears:map?ears:ears.filter(e=>queue[e]?.length),queue,earIndex:0,replace,improving:Boolean(plan),
   mode:map?'sweep':'fixed',turns:{},inTest,partial:{},
   results:{},silentChecks:{total:0,falseHolds:0},tracker:null,audio:null,timer:null,pressed:false,last:0,snap:null};
  if(!hold.ears.length){hold=null;throw uiError(refineMsg('nothing'));}
  if(!plan&&!map)holdSession={range,freqs,mode:testMode,ears:{},silentChecks:{total:0,falseHolds:0}};
  prepareHoldEar();
  go('hold');
 }
 function prepareHoldEar(){
  const ear=hold.ears[hold.earIndex];
  setEar(ear);
  hold.snap=null;
  element('hold-start').hidden=false;element('hold-pad').hidden=true;
  renderHoldReady();
  element('hold-map-note').hidden=hold.mode!=='sweep';
  element('hold-map-skip').hidden=!(hold.mode==='sweep'&&hold.inTest);
  renderHold();
  element('hold-start').focus({preventScroll:true});
 }
 function renderHoldReady(){
  if(!hold||hold.timer)return;
  output('hold-start-text',holdMsg(hold.earIndex>0?'startNext':'start'));
  output('hold-status',hold.mode==='sweep'?mapMsg('ready'):holdMsg('ready',{n:hold.queue[hold.ears[hold.earIndex]].length}));
 }
 async function startHoldEar(){
  if(!hold||hold.timer||hold.audio)return;
  const mine=hold;
  const ear=hold.ears[hold.earIndex];
  const tracker=hold.mode==='sweep'
   ?createHear3HoldTracker({mode:'sweep',minHz:HEAR3_MAP_LIMITS.minHz,maxHz:HEAR3_MAP_LIMITS.maxHz,range:hold.range,startDbfs:initialLevel,
     guideDbfs:mapGuide(ear)})
   :createHear3HoldTracker({mode:'fixed',frequencies:hold.queue[ear],range:hold.range,startDbfs:initialLevel});
  const audio=createHear3HoldAudio({env,range:hold.range,channel:ear,
   onInterrupted:()=>holdAction(()=>abortHold('interrupted'))});
  const first=tracker.snapshot();
  // Known to the session before it sounds, so Stop also cancels the start.
  hold.audio=audio;
  let started=false;
  try{started=await audio.start({frequencyHz:first.frequencyHz,levelDbfs:first.levelDbfs});}
  catch{if(hold===mine)hold.audio=null;throw fail('notPlayed');}
  if(hold!==mine||hold.audio!==audio||!started){
   audio.stop();
   if(hold===mine&&hold.audio===audio)hold.audio=null;
   return;
  }
  hold.tracker=tracker;hold.pressed=false;hold.snap=first;
  hold.resultsSeen=0;hold.fineState=null;hold.fine??={};hold.fine[ear]={};
  hold.last=env.performance?.now?.()??Date.now();
  hold.timer=env.setInterval(()=>holdAction(holdStep),50);
  element('hold-start').hidden=true;element('hold-pad').hidden=false;
  element('hold-pad').focus({preventScroll:true});
  output('hold-status',holdMsg('running'));
  renderHold();
 }
 // Clock steps, Stop and interruptions act at once: they never wait for (or
 // get lost behind) another action, and an error stops the sound.
 function holdAction(action){
  if(disposed)return;
  try{action();}
  catch(e){
   try{if(hold){keepPausedHold();showPausedHold(errMsg('generic'));}}catch{}
   error(e);
  }
 }
 function holdStep(){
  if(!hold?.timer)return;
  const now=env.performance?.now?.()??Date.now();
  const dt=Math.min(0.2,Math.max(0,(now-hold.last)/1000))*holdSpeed();
  hold.last=now;
  if(hold.fineState){
   // Fine adjustment in progress: the tracker waits; give up after a while.
   if(now-hold.fineState.startedAt>HEAR3_FINE_ADJUST.maxSeconds*1000)finishFine(null);
   return;
  }
  if(hold.pauseUntil&&now<hold.pauseUntil){renderHold();return;}
  hold.pauseUntil=0;
  const before=hold.snap?.index;
  const snap=hold.tracker.tick(Math.min(1,dt),hold.pressed);
  hold.snap=snap;
  if(hold.mode==='fixed'&&snap.results.length>hold.resultsSeen){
   const finished=snap.results.at(-1);
   hold.resultsSeen=snap.results.length;
   if(fineEnabled()&&finished.kind==='estimate'){startFine(finished,snap,now);return;}
  }
  if(snap.done){finishHoldEar(snap);return;}
  if(hold.mode==='fixed'&&before!==undefined&&snap.index!==before&&nextFrequencyCard(snap,now))return;
  hold.audio.update({frequencyHz:snap.frequencyHz,levelDbfs:snap.levelDbfs,silent:snap.silent});
  renderHold();
 }
 // Next frequency: a short silent pause with the change card.
 function nextFrequencyCard(snap,now){
  const ear=hold.ears[hold.earIndex];
  const before=hold.partial[ear]?.length??0;
  const ms=showFrequencySwitch('hold',snap.frequencyHz,holdMsg('count',{i:before+snap.index+1,n:before+hold.queue[ear].length}));
  if(!ms)return false;
  hold.pauseUntil=now+ms/holdSpeed();
  hold.audio.update({frequencyHz:snap.frequencyHz,levelDbfs:snap.levelDbfs,silent:true});
  renderHold();return true;
 }
 // The map follows the thresholds already measured for this ear (smooth
 // curve through them); the listener only moves the level around it.
 function mapGuide(ear){
  const pts=(holdSession?.ears?.[ear]??[]).filter(r=>r.kind==='estimate'&&Number.isFinite(r.thresholdDbfs))
   .map(r=>({frequencyHz:r.frequencyHz,gainDb:r.thresholdDbfs}));
  return pts.length>=2?f=>hear3SmoothCurveAt(pts,f):null;
 }
 function startFine(result,snap,now){
  hold.pressed=false;
  const level=hear3FineAdjustStart(result.thresholdDbfs,hold.range);
  hold.fineState={frequencyHz:result.frequencyHz,estimate:result.thresholdDbfs,start:level,level,startedAt:now,after:snap,drag:null};
  hold.audio.update({frequencyHz:result.frequencyHz,levelDbfs:level,silent:false});
  // Same screen, same pad: it turns into the fine control and back.
  const pad=element('hold-pad');
  pad.classList.add('is-fine');pad.classList.remove('is-held');
  pad.setAttribute('role','slider');pad.setAttribute('aria-valuemin','-60');pad.setAttribute('aria-valuemax','60');
  pad.setAttribute('aria-label',fineMsg('aria'));pad.removeAttribute('aria-pressed');
  element('hold-fine').hidden=false;
  output('hold-status',fineMsg('status',{hz:compactHz(result.frequencyHz)}));
  renderHold();
  pad.focus({preventScroll:true});
 }
 function leaveFineMode(){
  const pad=element('hold-pad');
  pad.classList.remove('is-fine');
  for(const a of ['role','aria-valuemin','aria-valuemax','aria-valuenow','aria-label'])pad.removeAttribute(a);
  pad.setAttribute('aria-pressed','false');
  element('hold-fine').hidden=true;
 }
 function adjustFine(deltaDb){
  const f=hold?.fineState;
  if(!f||!Number.isFinite(deltaDb)||!deltaDb)return;
  const next=hear3FineAdjustLevel(f.level,deltaDb,f.estimate,hold.range);
  if(next===f.level)return;
  f.level=next;
  hold.audio.update({frequencyHz:f.frequencyHz,levelDbfs:next,silent:false});
  renderHold();
 }
 function finishFine(value){
  const f=hold?.fineState;
  if(!f)return;
  const ear=hold.ears[hold.earIndex];
  if(Number.isFinite(value))hold.fine[ear][f.frequencyHz]=value;
  hold.fineState=null;
  leaveFineMode();
  output('hold-status',holdMsg('running'));
  const now=env.performance?.now?.()??Date.now();
  hold.last=now;
  const snap=f.after;
  if(snap.done){finishHoldEar(snap);return;}
  if(!nextFrequencyCard(snap,now))hold.audio.update({frequencyHz:snap.frequencyHz,levelDbfs:snap.levelDbfs,silent:snap.silent});
  element('hold-pad').focus({preventScroll:true});
  renderHold();
 }
 const holdSd=r=>Math.max(1.5,2*(Number.isFinite(r?.seDbfs)?r.seDbfs:1.5));
 // Two measurements of the same frequency: weighted by their precision.
 function mergeHoldResult(base,next,replace){
  if(!base||replace||base.kind!=='estimate')return next.kind==='inconclusive'&&base?base:next;
  if(next.kind!=='estimate')return base;
  const wa=1/holdSd(base)**2,wb=1/holdSd(next)**2;
  const sd=1/Math.sqrt(wa+wb);
  return Object.freeze({...base,thresholdDbfs:Math.round((base.thresholdDbfs*wa+next.thresholdDbfs*wb)/(wa+wb)*10)/10,
   seDbfs:Math.round(sd/2*10)/10,turns:(base.turns??0)+(next.turns??0),seconds:(base.seconds??0)+(next.seconds??0),repeats:(base.repeats??1)+1});
 }
 function finishHoldEar(snap){
  const ear=hold.ears[hold.earIndex];
  stopHoldAudio();
  if(hold.mode==='sweep')hold.turns[ear]=hold.tracker.allTurns();
  hold.results[ear]=[...(hold.partial[ear]??[]),
   ...snap.results.map(r=>hear3ApplyFineAdjustment(r,hold.fine?.[ear]?.[r.frequencyHz]))];
  hold.silentChecks.total+=snap.silentChecks.total;hold.silentChecks.falseHolds+=snap.silentChecks.falseHolds;
  hold.earIndex++;
  if(hold.earIndex<hold.ears.length){prepareHoldEar();return;}
  if(hold.mode==='sweep'){finishMap();return;}
  // Merge into the session (a first test simply fills it).
  for(const e of hold.ears){
   const old=holdSession.ears[e]??[];
   const byHz=new Map(old.map(r=>[r.frequencyHz,r]));
   for(const r of hold.results[e])byHz.set(r.frequencyHz,mergeHoldResult(byHz.get(r.frequencyHz),r,hold.replace));
   holdSession.ears[e]=[...byHz.values()].sort((a,b)=>a.frequencyHz-b.frequencyHz);
  }
  holdSession.silentChecks.total+=hold.silentChecks.total;holdSession.silentChecks.falseHolds+=hold.silentChecks.falseHolds;
  const first=!hold.improving;
  hold=null;
  if(first&&mapIncluded()){
   rememberFinishedTest();         // the map must not put the test at risk
   startHoldSession({map:true,inTest:true});return;
  }
  buildHoldResult();
 }
 function buildHoldResult({note=null}={}){
  mapNote=note;
  const order=earMode==='binaural'?['left','right']:['joint'];
  // The map at the test frequencies is combined with the measurement
  // (computed each time: the session keeps the raw measurements).
  const mapAt={},combined=new Set(),disagree=new Set();
  const withMap=channel=>{
   const results=holdSession.ears[channel];
   const turns=holdSession.map?.turns?.[channel];
   if(!turns)return results;
   const at=hear3MapThresholdsAt(turns,results.map(r=>r.frequencyHz));
   mapAt[channel]=at;
   for(const f of hear3MapDisagreements(results,at))disagree.add(f);
   return results.map((r,i)=>{
    const c=hear3CombineWithMap(r,at[i].thresholdDbfs);
    if(c!==r)combined.add(r.frequencyHz);
    return c;
   });
  };
  const ears=order.map(channel=>({channel,holdResults:withMap(channel),range:holdSession.range,
   loudFrequencies:holdSession.loud?.[channel]??[]}));
  const draft=presentResultDraft(ears);
  shownMap=buildResultMap();
  mapEffect=shownMap?{combined:[...combined].sort((a,b)=>a-b),disagree:[...disagree].sort((a,b)=>a-b)}:null;
  resultSource='hold';
  const all=order.flatMap(e=>holdSession.ears[e]);
  const floorHeard=all.filter(r=>r.kind==='floor').map(r=>r.frequencyHz);
  const ceilingBoosts=draft.rows.filter(r=>r.source==='ceiling-bound'&&r.gainDb>0);
  const sc=holdSession.silentChecks;
  levelCoverage=Object.freeze({total:draft.rows.length,floorHeard,
   ceilingMissed:ceilingBoosts.map(r=>r.frequencyHz),
   advice:floorHeard.length>=2&&draft.reliableBands<draft.rows.length/2?'volume-too-high':
    ceilingBoosts.length>=2?'not-heard-at-ceiling':null,
   falseHold:sc.falseHolds>=2||(sc.total>=3&&sc.falseHolds/sc.total>0.3)?{...sc}:null,
   falseYes:(()=>{
    const t=holdSession.catchSummary;
    return t&&(t.falseYes>=2||(t.catchTrials>=3&&t.falseYes/t.catchTrials>0.3))?{...t}:null;
   })(),
   retest:holdSession.retest??null,minDbfs:holdSession.range.minDbfs});
  applyEqLayout();
  rememberFinishedTest();
  go('result');
 }
 function abortHold(reason){
  if(!hold)return;
  if(hold.mode==='sweep'&&hold.inTest&&holdSession&&reason!=='interrupted'){
   // The map is the last stage: stopping it keeps the test result.
   stopHoldAudio();
   hold=null;
   buildHoldResult({note:reason==='skipped'?'skipped':'stopped'});
   return;
  }
  keepPausedHold();
  showPausedHold(holdMsg(reason==='interrupted'?'interrupted':'stopped'));
 }
 // Silences the hold test and keeps what is already measured: finished
 // frequencies and ears are not repeated when it continues.
 function keepPausedHold(){
  const h=hold;
  if(!h)return;
  const ear=h.ears[h.earIndex],snap=h.timer?h.tracker?.snapshot():null;
  stopHoldAudio();
  if(snap&&h.mode==='fixed'){
   // The last frequency stays pending if it was the only one left.
   const done=snap.results.slice(0,Math.max(0,h.queue[ear].length-1));
   h.partial[ear]=[...(h.partial[ear]??[]),...done.map(r=>hear3ApplyFineAdjustment(r,h.fine?.[ear]?.[r.frequencyHz]))];
   h.queue={...h.queue,[ear]:h.queue[ear].slice(done.length)};
  }
  if(snap){h.silentChecks.total+=snap.silentChecks.total;h.silentChecks.falseHolds+=snap.silentChecks.falseHolds;}
  h.tracker=null;h.snap=null;h.fine={};h.resultsSeen=0;h.pauseUntil=0;
  pausedHold=h;hold=null;
 }
 function showPausedHold(text){
  // The volume or the output may have changed: check both again.
  resetReference();
  element('volume-ok').checked=false;
  element('recovery-options').hidden=false;element('recovery-options').open=false;
  output('confirm',tr('recover')+' →');
  go('ready');
  notice(text);
 }
 function renderHold(){
  if(!hold)return;
  const ear=hold.ears[hold.earIndex]??currentEar;
  const snap=hold.snap;
  // Frequencies finished before a pause still count.
  const before=hold.partial[ear]?.length??0,n=before+(hold.queue[ear]?.length??0);
  element('hold-ear').hidden=ear==='joint';
  if(ear!=='joint')output('hold-ear',msg(ear==='left'?'earLeftLong':'earRightLong'));
  output('hold-hz',snap?.frequencyHz?compactHz(Math.round(snap.frequencyHz)):'—');
  output('hold-count',hold.mode==='sweep'?mapMsg('count',{p:Math.round((snap?.progress??0)*100)})
   // During the fine adjustment the tracker is already on the next one.
   :hold.fineState?holdMsg('count',{i:Math.min(n,before+hold.resultsSeen),n})
   :holdMsg('count',{i:Math.min(n,before+(snap&&!snap.done?snap.index:0)+1),n}));
  element('hold').classList.toggle('is-fine',Boolean(hold.fineState));
  output('hold-title',hold.mode==='sweep'?mapMsg('stageTitle'):holdMsg('title'));
  element('hold-progress').value=hold.mode==='sweep'?snap?.progress??0:n?Math.min(1,(before+(snap?.index??0))/n):0;
  const f=hold.fineState;
  // During the fine adjustment the level is hidden: only the ear decides.
  output('hold-level',f?fineMsg('hidden'):tr('digitalLevel',{db:snap?Math.round(snap.levelDbfs):'—'}));
  if(f){
   output('hold-hz',compactHz(Math.round(f.frequencyHz)));
   const steps=Math.round((f.level-f.start)/HEAR3_FINE_ADJUST.stepDb);
   element('hold-pad').setAttribute('aria-valuenow',String(steps));
   element('hold-fine-marker').style.transform=`translateY(${Math.max(-56,Math.min(56,-(f.level-f.start)*4))}px)`;
  }
  const pad=element('hold-pad');
  pad.setAttribute('aria-pressed',String(Boolean(hold.pressed)));
  pad.classList.toggle('is-held',Boolean(hold.pressed));
  pad.classList.toggle('is-silent',Boolean(snap?.silent));
 }
 function setHoldPressed(on){
  if(!hold?.timer)return;
  if(hold.pressed===on)return;
  hold.pressed=on;renderHold();
 }
 // ---- Continuous hearing map (complementary test) ----
 const mapMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.map.'+key,uiLang())??key);
 function finishMap(){
  const turns=hold.turns,sc={...hold.silentChecks};
  hold=null;
  holdSession.map={turns,silentChecks:sc};
  holdSession.silentChecks.total+=sc.total;holdSession.silentChecks.falseHolds+=sc.falseHolds;
  buildHoldResult();
 }
 // Map of the current result, with the same headphone correction as the EQ.
 function buildResultMap(){
  const m=holdSession?.map;
  if(!m)return null;
  let correction=null;
  if(resultCorrection&&resultCategory==='headphones'){
   correction=f=>{const v=resultCorrection.atDb(f);return Number.isFinite(v)?v:0;};
  }
  try{
   return buildHear3HearingMap({ears:m.turns,deviceCorrectionDb:correction,silentChecks:m.silentChecks,
    deviceLabel:resultCategory==='headphones'&&chosenModel?chosenModel.fullName:''});
  }catch{return null;}   // too few points (e.g. stopped early): no map
 }
 function renderMap(){
  const map=shownMap;
  if(!map)return;
  // The page refreshes about once a second: redraw only after a change.
  const key=[map.createdAt,uiLang(),map.corrected,resultCorrection?.model.fullName,
   eq?.rows.map(r=>r.gainDb+(r.source??'')).join()].join('|');
  if(key===drawnMap&&element('map-chart').childElementCount)return;
  drawnMap=key;
  const earName=c=>c==='left'?msg('earLeftLong'):c==='right'?msg('earRightLong'):mapMsg('bothEars');
  element('map-chart').innerHTML=hear3MapSvg(map,{aria:mapMsg('title'),best:mapMsg('axisBest'),worse:mapMsg('axisWorse')});
  const legend=element('map-legend');
  legend.replaceChildren(...Object.keys(map.ears).map(c=>{
   const item=doc.createElement('span');item.className='map-key key-'+c;
   const dot=doc.createElement('span');dot.className='map-dot';dot.setAttribute('aria-hidden','true');
   item.append(dot,doc.createTextNode(earName(c)));return item;
  }));
  const dips=Object.entries(map.ears).flatMap(([c,e])=>e.dips.map(d=>mapMsg('dip',{ear:earName(c),hz:compactHz(d.frequencyHz),db:Math.round(d.depthDb)})));
  output('map-dips',dips.length?dips.join(' '):mapMsg('noDips'));
  const sc=map.silentChecks;
  const flagged=sc.falseHolds>=2||(sc.total>=3&&sc.falseHolds/sc.total>0.3);
  element('map-silent').hidden=!flagged;
  output('map-silent',flagged?holdMsg('falseHoldAdvice',{n:sc.falseHolds,m:sc.total}):'');
  let date=map.createdAt;
  try{date=new Date(map.createdAt).toLocaleString(uiLang(),{dateStyle:'medium',timeStyle:'short'});}catch{}
  output('map-meta',mapMsg(map.corrected?'metaNowCorrected':'metaNow',{date,device:map.deviceLabel||'—'}));
  // How it changed this result.
  const detail=(eq?.rows??[]).filter(r=>r.source==='interpolated-map-detail');
  const parts=[];
  const combinedN=mapEffect?.combined.length??0;
  if(combinedN)parts.push(mapMsg('effectCombined',{n:combinedN}));
  parts.push(detail.length?mapMsg('effectDetail',{m:detail.length,list:[...new Set(detail.map(r=>compactHz(r.frequencyHz)))].join(', ')})
   :mapMsg('effectNoDetail'));
  if(mapEffect?.disagree.length)parts.push(mapMsg('effectDisagree',{list:mapEffect.disagree.map(compactHz).join(', ')}));
  output('map-effect',parts.join(' '));
 }
 // ---- A short card between frequencies, so a change is obvious ----
 const switchMs=()=>{const v=Number(env.__hearFreqSwitchMs);return Number.isFinite(v)&&v>=0&&v<=5000?v:1300;};
 const switchTimers={};
 let lastToneBand=null;
 function showFrequencySwitch(scope,hz,countText){
  const ms=switchMs();
  if(!ms)return 0;
  const box=element(scope+'-switch');
  box.querySelector('.freq-switch-hz').textContent=compactHz(Math.round(hz));
  box.querySelector('.freq-switch-count').textContent=countText;
  box.style.setProperty('--switch-ms',ms+'ms');
  box.hidden=false;box.classList.remove('run');void box.offsetWidth;box.classList.add('run');
  env.clearTimeout(switchTimers[scope]);
  switchTimers[scope]=env.setTimeout(()=>hideFrequencySwitch(scope),ms);
  return ms;
 }
 function hideFrequencySwitch(scope){
  env.clearTimeout(switchTimers[scope]);
  const box=element(scope+'-switch');
  box.hidden=true;box.classList.remove('run');
 }
 // ---- Result: one screen with sections (the map section only with a map) ----
 function renderRatioNote(){
  const lowVolume=element('low-volume-toggle').checked;
  const percent=strength=>Math.round(hear3StrengthRatios(strength,{lowVolume}).boostRatio*100);
  output('eq-ratio-note',!measuredDraft?'':taste.strength==='normal'
   ?translateHear3Ui(lowVolume?'focus.ratio.noteLow':'focus.ratio.note',uiLang())
   :translateHear3Ui('focus.ratio.noteStrength',uiLang()).replace('{s}',tasteMsg(taste.strength))
    .replace('{p}',percent(taste.strength)).replace('{r}',percent('normal')));
 }
 function renderResultSteps(){
  renderRatioNote();renderTaste();
  for(const node of element('result').querySelectorAll('.result-step')){
   node.hidden=node.dataset.step==='map'&&!(shownMap&&!resultFromSaved);
  }
 }
 // ---- Preparation: one short screen per step ----
 const READY_STEPS=['device','eq','model','test','place','start'];
 let readyStep=null;
 const stepMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.step.'+key,uiLang())??key);
 // Test-only: every step on one page (older browser tests fill the form directly).
 const allStepsAtOnce=()=>env.__hearAllSteps===true;
 function readySteps(){
  if(pendingRecovery||pausedHold)return ['start'];
  if(pendingHoldPlan||pendingToneRefine)return ['test','start'];
  return READY_STEPS.filter(step=>step!=='model'||element('category').value==='headphones');
 }
 function renderReadySteps(){
  const steps=readySteps(),all=allStepsAtOnce();
  element('start-level-options').hidden=levelIsFixed();
  if(!steps.includes(readyStep))readyStep=steps[0];
  for(const node of element('ready').querySelectorAll('.ready-step')){
   node.hidden=all?node.dataset.step==='model'&&!steps.includes('model'):node.dataset.step!==readyStep;
  }
  const i=steps.indexOf(readyStep);
  element('step-nav').hidden=all;
  element('step-back').hidden=i<=0;
  element('step-next').hidden=i>=steps.length-1;
  output('step-counter',all||steps.length<2?translateHear3Ui('focus.ui.readyTag',uiLang()):stepMsg('counter',{i:i+1,n:steps.length}));
  const dots=element('step-dots');
  dots.hidden=all||steps.length<2;
  if(dots.children.length!==steps.length)dots.replaceChildren(...steps.map(()=>doc.createElement('span')));
  [...dots.children].forEach((d,k)=>d.classList.toggle('done',k<=i));
 }
 function moveStep(delta){
  const steps=readySteps();
  const i=Math.max(0,steps.indexOf(readyStep));
  const nextStep=steps[Math.min(steps.length-1,Math.max(0,i+delta))];
  if(nextStep===readyStep)return;
  readyStep=nextStep;
  renderReadySteps();
  const heading=element('ready').querySelector(`.ready-step[data-step="${nextStep}"] h1`);
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  env.scrollTo?.({top:0,behavior:'smooth'});
 }
 function renderTestType(){
  const isHold=testType()==='hold';
  element('hold-fine-row').hidden=!isHold;
  output('test-type-note',holdMsg(isHold?'noteHold':'noteTones')+
   (pendingHoldPlan||pendingToneRefine?' '+holdMsg('refineAnyType'):''));
 }
 // ---- Improve this result / test unheard frequencies again ----
 const refineMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.refine.'+key,uiLang())??key);
 // Chosen per ear: the bands whose estimate is least certain (inconclusive
 // first, then the widest margin), at most 3; "unheard" = not heard even at
 // the loudest level (they start over instead of adding answers).
 function refineTargets(snapshot,kind){
  const done=(snapshot?.bands??[]).filter(b=>b.status!=='pending');
  if(kind==='unheard')return {bandIds:[],replaceBandIds:done.filter(b=>b.estimate?.kind==='ceiling').map(b=>b.id)};
  const target=HEAR3_TEST_MODES[testMode]?.targetSdDb??3;
  const scored=done.filter(b=>!isHear3RetestBand(b)&&b.estimate?.kind!=='ceiling'&&b.estimate?.kind!=='floor')
   .map(b=>({id:b.id,sd:b.estimate?.kind==='estimate'?b.estimate.sdDbfs:99}))
   .sort((a,b)=>b.sd-a.sd);
  const weak=scored.filter(x=>x.sd>target);
  return {bandIds:(weak.length?weak:scored.slice(0,2)).slice(0,3).map(x=>x.id),replaceBandIds:[]};
 }
 function earSnapshots(){
  if(!exam)return null;
  if(earMode==='binaural')return completedEars.left?{left:completedEars.left.examSnapshot,right:exam.snapshot()}:null;
  return {[currentEar]:exam.snapshot()};
 }
 const canRefine=()=>resultSource==='hold'
  ?Boolean(holdSession&&!resultFromSaved&&Object.keys(holdSession.ears).length)
  :Boolean(exam&&!resultFromSaved&&exam.snapshot().status==='completed'&&earSnapshots());
 // Hold results: repeat the least certain (or not heard) frequencies and combine.
 function holdTargets(results,kind){
  if(kind==='unheard')return results.filter(r=>r.kind==='ceiling').map(r=>r.frequencyHz);
  const scored=results.filter(r=>r.kind==='estimate'||r.kind==='inconclusive')
   .map(r=>({f:r.frequencyHz,sd:r.kind==='estimate'?holdSd(r):99})).sort((a,b)=>b.sd-a.sd);
  return scored.slice(0,3).map(x=>x.f);
 }
 function startHoldRefinement(kind){
  if(!canRefine())throw uiError(refineMsg('nothing'));
  const plan=Object.fromEntries(Object.entries(holdSession.ears).map(([ear,res])=>[ear,holdTargets(res,kind)]));
  const total=Object.values(plan).reduce((n,l)=>n+l.length,0);
  if(!total)throw uiError(refineMsg('nothing'));
  const list=Object.entries(plan).filter(([,l])=>l.length).map(([ear,l])=>
   (ear==='left'?msg('earShortLeft')+': ':ear==='right'?msg('earShortRight')+': ':'')+l.map(compactHz).join(', ')).join(' · ');
  if(!env.confirm(refineMsg(kind==='unheard'?'confirmUnheard':'confirm',{list})+(changedBands()&&!savedEqId?' '+editMsg('discard'):'')))return;
  pendingHoldPlan={...plan};
  pendingHoldPlanReplace=kind==='unheard';
  pendingToneRefine=null;
  closeResult();
  element('volume-ok').checked=false;
  go('ready');
  notice(refineMsg('notice',{n:total}));
 }
 function describeTargets(plan){
  return Object.entries(plan).filter(([,t])=>t.bandIds.length+t.replaceBandIds.length).map(([ear,t])=>{
   const snap=earSnapshots()[ear];
   const hz=[...new Set([...t.bandIds,...t.replaceBandIds].map(id=>snap.bands.find(b=>b.id===id)?.frequencyHz))]
    .sort((a,b)=>a-b).map(compactHz).join(', ');
   return (ear==='left'?msg('earShortLeft')+': ':ear==='right'?msg('earShortRight')+': ':'')+hz;
  }).join(' · ');
 }
 async function startRefinement(kind){
  if(!canRefine())throw uiError(refineMsg('nothing'));
  const snaps=earSnapshots();
  const plan=Object.fromEntries(Object.entries(snaps).map(([ear,snap])=>[ear,refineTargets(snap,kind)]));
  const total=Object.values(plan).reduce((n,t)=>n+t.bandIds.length+t.replaceBandIds.length,0);
  if(!total)throw uiError(refineMsg('nothing'));
  const text=refineMsg(kind==='unheard'?'confirmUnheard':'confirm',{list:describeTargets(plan)});
  if(!env.confirm(text+(changedBands()&&!savedEqId?' '+editMsg('discard'):'')))return;
  // Nothing changes yet: the test type chosen on the ready screen decides
  // whether these frequencies are repeated with tones or by holding.
  const hzPlan=Object.fromEntries(Object.entries(plan).map(([ear,t])=>{
   const snap=snaps[ear];
   const hz=[...new Set([...t.bandIds,...t.replaceBandIds].map(id=>snap.bands.find(b=>b.id===id)?.frequencyHz).filter(Number.isFinite))];
   return [ear,hz.sort((a,b)=>a-b)];
  }));
  pendingToneRefine={kind,plan,hzPlan,ears:toneEars()};
  pendingHoldPlan=null;
  closeResult();
  element('volume-ok').checked=false;
  go('ready');
  notice(refineMsg('notice',{n:total}));
 }
 const withSweep=ear=>sweepEvidence?.length&&ear?.examSnapshot?{...ear,sweepEvidence}:ear;
 // The finished tone result of every ear, as buildEq reads it.
 function toneEars(){
  const session=exam.getSession();
  const current={channel:currentEar,examSnapshot:exam.snapshot(),sessionSnapshot:session,
   loudToneReports:verifiedLoudReports(session)};
  return (earMode==='binaural'?[completedEars.left,current]:[current]).map(withSweep);
 }
 // Tones chosen: reopen the chosen frequencies of the saved tone test.
 async function reopenToneRefinement({plan}){
  toneRefining=true;
  const has=t=>t&&(t.bandIds.length+t.replaceBandIds.length)>0;
  if(earMode==='binaural'){
   // The right exam is live: reopen its frequencies (saved), then the left.
   if(has(plan.right))exam.refineBands({...plan.right,userConfirmed:true});
   if(has(plan.left)){
    const left=mainStore.load().checkpoint;
    await exam.dispose();exam=null;
    setEar('left');
    createExam(left.plan);
    await exam.recover({userInitiated:true});
    exam.refineBands({...plan.left,userConfirmed:true});
    completedEars={};
   }
  }else exam.refineBands({...plan[currentEar],userConfirmed:true});
 }
 // Removes a finished (or improving) tone test from this page and its storage.
 async function discardToneExam(){
  const old=exam;exam=null;examPlan=null;completedEars={};
  if(old){try{await old.dispose();}catch{}}
  for(const s of [mainStore,rightStore]){
   if(s.load().checkpoint&&!s.clear({confirmed:true}).cleared)throw fail('notCleared');
  }
  clearLoud();saveHear3SweepEvidence(env.localStorage,null);
  setEar(earMode==='binaural'?'left':'joint');
 }
 const sumCatch=(a,list)=>list.filter(Boolean).reduce((t,c)=>({catchTrials:t.catchTrials+c.catchTrials,falseYes:t.falseYes+c.falseYes}),
  a??{catchTrials:0,falseYes:0});
 // Hold chosen to improve a tone result: the tone result becomes
 // per-frequency measurements and the held ones are combined into it.
 function holdSessionFromTones(ears){
  const read=ears.map(e=>hear3ToneEarMeasurements(e));
  const range=ears.at(-1).sessionSnapshot.authorizedDigitalRangeDbfs;
  holdSession={range:{minDbfs:range.minDbfs,maxDbfs:range.maxDbfs},freqs:null,mode:testMode,
   ears:Object.fromEntries(read.map(r=>[r.channel,[...r.results]])),
   loud:Object.fromEntries(read.map(r=>[r.channel,[...r.loudFrequencies]])),
   catchSummary:sumCatch(null,ears.map(e=>e.examSnapshot.catchSummary)),
   silentChecks:{total:0,falseHolds:0}};
  resultSource='hold';
 }
 async function toneResultToHoldSession({ears}){
  holdSessionFromTones(ears);
  sweepEvidence=null;
  rememberFinishedTest();
  await discardToneExam();
 }
 // Main test, tone answers done: the map follows (same result, one test).
 function startTestMap(ears){
  const retest=summarizeHear3Retest(ears,{mode:testMode});
  holdSessionFromTones(ears);
  holdSession.retest=retest;
  sweepEvidence=null;              // already part of the measurements
  rememberFinishedTest();
  discardToneExam().catch(e=>error(e));
  startHoldSession({map:true,inTest:true});
 }
 // Tones chosen to improve a hold result: a short tone test of those
 // frequencies (both ears get the same list; extra data only helps).
 function startToneCrossRefine(plan,replace){
  if(readCheckpoint())throw fail('pending');
  const freqs=[...new Set(Object.values(plan).flat())].sort((a,b)=>a-b);
  if(freqs.length<2){
   // The tone test needs two frequencies: add the next least certain one.
   const extra=Object.values(holdSession.ears).flat().filter(r=>!freqs.includes(r.frequencyHz))
    .sort((a,b)=>(b.kind==='estimate'?holdSd(b):99)-(a.kind==='estimate'?holdSd(a):99))[0];
   if(extra)freqs.push(extra.frequencyHz);
   freqs.sort((a,b)=>a-b);
  }
  if(freqs.length<2)throw uiError(refineMsg('nothing'));
  earMode=holdSession.ears.left?'binaural':'joint';
  crossRefine={replace,targets:plan};
  rememberFinishedTest();
  completedEars={};clearLoud();
  testMode=selectedMode();
  setEar(earMode==='binaural'?'left':'joint');
  const crossBands=freqs.map(f=>({id:'test-'+f,frequencyHz:f}));
  createExam(planSweepConfirmations(createSweepPlan({minHz:freqs[0],maxHz:freqs.at(-1),durationSeconds:20}),[],crossBands));
  go('tones');
 }
 function finishToneCrossRefine(ears){
  const cr=crossRefine;crossRefine=null;
  for(const ear of ears){
   const r=hear3ToneEarMeasurements(ear);
   const targets=cr.targets[r.channel]??[];
   const byHz=new Map((holdSession.ears[r.channel]??[]).map(x=>[x.frequencyHz,x]));
   for(const x of r.results)byHz.set(x.frequencyHz,mergeHoldResult(byHz.get(x.frequencyHz),x,cr.replace&&targets.includes(x.frequencyHz)));
   holdSession.ears[r.channel]=[...byHz.values()].sort((a,b)=>a.frequencyHz-b.frequencyHz);
   holdSession.loud={...holdSession.loud,[r.channel]:[...new Set([...(holdSession.loud?.[r.channel]??[]),...r.loudFrequencies])]};
  }
  holdSession.catchSummary=sumCatch(holdSession.catchSummary,ears.map(e=>e.examSnapshot.catchSummary));
  resultSource='hold';
  buildHoldResult();
  // Not through run(): this already runs inside the answer's run(), which
  // would skip a nested task and leave the finished tone test stored.
  discardToneExam().catch(e=>error(e)).finally(()=>render());
 }
 function correctSelectedBand(scope){
  if(!exam)throw Error('La prueba no está preparada.');
  const bandId=element(scope+'-correction-band').value;
  const selected=exam.snapshot().reviewableBands?.find(x=>x.bandId===bandId);
  if(!selected)throw Error('Esta frecuencia no se puede corregir en este momento.');
  const lang=doc.documentElement.lang?.split('-')[0]||'es';
  const message=(translateHear3Ui('focus.review.confirm',lang)||
   '¿Repetir solo {hz} Hz? Las demás bandas y resultados guardados se conservarán.')
   .replace('{hz}',String(selected.frequencyHz));
  if(!env.confirm(message+(changedBands()&&!savedEqId?' '+editMsg('discard'):'')))return;
  exam.retakeBand({bandId,userConfirmed:true});
  // A persisted result stays immutable. A corrected test produces a new
  // optional result only after it finishes and the user saves it again.
  closeResult();
  element('result-correction-options').open=false;
  element('tone-correction-options').open=false;
  // A corrected frequency is intentionally PAUSED: the listening route may
  // have changed while the user inspected the result. Require a new low
  // physical-volume check, then a separate click to play the first tone.
  pendingRecovery=true;
  element('volume-ok').checked=false;
  output('confirm',tr('recover')+' →');
  go('ready');
  notice(msg('correctionNotice',{hz:selected.frequencyHz}));
 }
 // ---- Headphone model (optional factory correction, data from OPRA) ----
 const modelMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.model.'+key,uiLang())??key);
 let modelDb=null,modelQueryTimer=null;
 const baselineMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.baseline.'+key,uiLang())??key);
 const formatDate=ms=>new Date(ms).toLocaleDateString(doc.documentElement.lang||undefined);
 function renderBaseline(){
  const show=Boolean(hearingBaseline)&&!chosenModel&&element('category').value==='headphones';
  element('baseline-box').hidden=!show;
  if(show)output('baseline-note',baselineMsg('use',{date:formatDate(hearingBaseline.createdAt),model:hearingBaseline.modelName}));
 }
 function saveBaseline(){
  if(!measuredDraft||!resultCorrection||resultCorrection.estimated)return;
  if(testMode!=='precise'&&!env.confirm(baselineMsg('quickWarning')))return;
  hearingBaseline=saveHear3HearingBaseline(createHear3HearingBaseline({draft:measuredDraft,mode:testMode,
   modelName:resultCorrection.model.fullName}),env.localStorage);
  output('baseline-status',baselineMsg('saved',{model:hearingBaseline.modelName}));
  renderBaseline();
 }
 function removeBaseline(){
  if(!env.confirm(baselineMsg('removeConfirm')))return;
  removeHear3HearingBaseline(env.localStorage);hearingBaseline=null;renderBaseline();
 }
 const acousticMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.acoustic.'+key,uiLang())??key);
 function renderAcoustic(){
  const room=['speaker','car'].includes(element('category').value);
  element('acoustic-check').hidden=!room;
  element('acoustic-clear').hidden=!acousticCorrection;
  // Measured with other equipment (speakers or car): it does not apply here.
  if(room&&acousticCorrection&&acousticCategory!==element('category').value){
   setAcoustic(null);output('acoustic-result','');element('acoustic-clear').hidden=true;
  }
 }
 async function measureAcoustic(){
  const button=element('acoustic-measure'),bar=element('acoustic-progress');
  const label=button.querySelector('.btn-label');
  const setLabel=key=>{label.setAttribute('data-hear-i18n',key);label.textContent=translateHear3Ui(key,uiLang())??'';};
  bar.hidden=false;bar.value=0;
  output('acoustic-result',acousticMsg('measuring'));
  let listener=null;
  // The button becomes «Detener sonido» while the tones play.
  measureRun={stopped:false,player:null};setLabel('focus.sweep.stop');
  const stillWanted=()=>{if(measureRun.stopped)throw Error('stopped');};
  try{
   listener=await listenHear3MeasurementSignal({env,deviceId:await microphoneForMeasurement()});
   await new Promise(r=>env.setTimeout(r,600));          // background first
   stillWanted();
   measureRun.player=playHear3MeasurementSignal({env,onStep:p=>{bar.value=p;}});
   await measureRun.player.done;
   stillWanted();
   await new Promise(r=>env.setTimeout(r,400));
   stillWanted();
   const analysis=analyzeHear3AcousticResponse(listener.stop());listener=null;
   if(!analysis.ok){setAcoustic(null);output('acoustic-result',acousticMsg('lowSignal'));}
   else acousticDone(analysis);
  }catch(error){
   if(measureRun?.stopped){output('acoustic-result','');return;}
   setAcoustic(null);
   output('acoustic-result',error?.name==='NotAllowedError'?noiseMsg('denied'):noiseMsg('unavailable'));
  }finally{
   try{listener?.stop();}catch{}
   measureRun=null;setLabel('focus.acoustic.measure');
   bar.hidden=true;renderAcoustic();
  }
 }
 let measureRun=null;
 function stopMeasuring(){
  if(!measureRun)return false;
  measureRun.stopped=true;
  try{measureRun.player?.stop();}catch{}
  return true;
 }
 // ---- Which microphone: the device's own, not a Bluetooth one (car, headset) ----
 const micMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.mic.'+key,uiLang())??key);
 let micList=[];
 function renderMicChoice(chosenId){
  const select=element('mic-choice');
  element('mic-row').hidden=micList.length<2;
  const key=micList.map(m=>m.deviceId+m.label).join('|');
  if(select.dataset.key!==key){
   select.dataset.key=key;
   select.replaceChildren(...micList.map((m,i)=>{
    const o=doc.createElement('option');o.value=m.deviceId;
    o.textContent=(m.label||micMsg('unnamed',{n:i+1}))+(m.kind==='bluetooth'?' · Bluetooth':'');
    return o;
   }));
  }
  if(chosenId)select.value=chosenId;
  const chosen=micList.find(m=>m.deviceId===select.value);
  element('mic-warning').hidden=chosen?.kind!=='bluetooth';
 }
 // Chooses (and remembers) the microphone before a measurement. Names are
 // only visible after a first permission, so that first time the default
 // microphone is opened briefly just to read the list.
 async function microphoneForMeasurement(){
  const media=env.navigator?.mediaDevices;
  if(typeof media?.enumerateDevices!=='function')return null;
  try{
   micList=await listHear3Microphones(env);
   if(micList.length&&!micList.some(m=>m.label)&&typeof media.getUserMedia==='function'){
    const probe=await media.getUserMedia({audio:true});
    for(const t of probe.getTracks?.()??[])t.stop();
    micList=await listHear3Microphones(env);
   }
  }catch(error){if(error?.name==='NotAllowedError')throw error;return null;}
  const current=element('mic-choice').value&&micList.find(m=>m.deviceId===element('mic-choice').value);
  const pick=current||pickHear3Microphone(micList,loadHear3MicrophoneChoice(env.localStorage));
  renderMicChoice(pick?.deviceId);
  return pick?.deviceId??null;
 }
 // ---- Two devices: one plays, the other listens and gives a code ----
 function acousticDone(analysis){
  setAcoustic(analysis);
  const peak=[...analysis.points].sort((a,b)=>b.db-a.db)[0];
  output('acoustic-result',acousticMsg(peak.db>=3?'donePeak':'doneFlat',{hz:compactHz(peak.frequencyHz),db:Math.round(peak.db)})+
   (analysis.reliable?'':' '+noiseMsg('orientation')));
  renderAcoustic();
 }
 let playOnlyRun=null,listenOnlyRun=null;
 async function acousticPlayOnly(){
  if(playOnlyRun||listenOnlyRun)return;
  const button=element('acoustic-play-only'),bar=element('acoustic-progress');
  button.disabled=true;bar.hidden=false;bar.value=0;
  output('acoustic-result',acousticMsg('playingOnly'));
  try{
   playOnlyRun=playHear3MeasurementSignal({env,onStep:p=>{bar.value=p;}});
   await playOnlyRun.done;
   output('acoustic-result',acousticMsg('playedOnly'));
   element('acoustic-code-in').focus({preventScroll:true});
  }catch{output('acoustic-result',noiseMsg('unavailable'));}
  finally{playOnlyRun=null;button.disabled=false;bar.hidden=true;}
 }
 async function acousticListenOnly(){
  if(playOnlyRun||listenOnlyRun)return;
  output('acoustic-code-out','');
  try{
   const listener=await listenHear3MeasurementSignal({env,deviceId:await microphoneForMeasurement()});
   listenOnlyRun={listener,timer:env.setTimeout(()=>void acousticListenStop(),40000)};
   element('acoustic-listen-only').hidden=true;element('acoustic-listen-stop').hidden=false;
   element('acoustic-listen-stop').focus({preventScroll:true});
   output('acoustic-result',acousticMsg('listening'));
  }catch(error){
   output('acoustic-result',error?.name==='NotAllowedError'?noiseMsg('denied'):noiseMsg('unavailable'));
  }
 }
 function acousticListenStop(){
  const run=listenOnlyRun;listenOnlyRun=null;
  if(!run)return;
  env.clearTimeout(run.timer);
  element('acoustic-listen-only').hidden=false;element('acoustic-listen-stop').hidden=true;
  const analysis=analyzeHear3AcousticResponse(run.listener.stop());
  if(!analysis.ok){output('acoustic-result',acousticMsg('lowSignal'));return;}
  output('acoustic-code-out',encodeHear3AcousticCode(analysis));
  output('acoustic-result',acousticMsg('codeReady'));
 }
 function acousticUseCode(){
  const analysis=decodeHear3AcousticCode(element('acoustic-code-in').value);
  if(!analysis){output('acoustic-result',acousticMsg('codeInvalid'));return;}
  acousticDone(analysis);
 }
 function stopAcousticTwo(){
  stopMeasuring();
  try{playOnlyRun?.stop();}catch{}
  if(listenOnlyRun){env.clearTimeout(listenOnlyRun.timer);try{listenOnlyRun.listener.stop();}catch{}listenOnlyRun=null;
   element('acoustic-listen-only').hidden=false;element('acoustic-listen-stop').hidden=true;}
 }
 function renderModelPicker(){
  renderBaseline();renderAcoustic();
  const headphones=element('category').value==='headphones';
  element('model-picker').hidden=!headphones;
  element('model-selected').hidden=!chosenModel;
  element('model-search').hidden=Boolean(chosenModel);
  if(chosenModel)output('model-selected-name',chosenModel.fullName);
  renderSource('model-source',chosenModel);
  element('own-delete-row').hidden=!chosenModel?.own;
 }
 async function searchModels(){
  const query=element('model-search').value;
  const list=element('model-results');
  if(query.trim().length<2){list.hidden=true;list.replaceChildren();output('model-status','');return;}
  if(!modelDb){
   output('model-status',modelMsg('loading'));
   try{modelDb=await loadHear3HeadphoneModels({fetchImpl:env.fetch?.bind(env)});}
   catch{output('model-status',modelMsg('loadFailed'));modelDb=null;}
  }
  if(element('model-search').value!==query)return;
  const own=searchHear3HeadphoneModels({models:loadHear3OwnModels(env.localStorage).map(hear3OwnModelForSearch)},query,{limit:8});
  const hits=[...own,...(modelDb?searchHear3HeadphoneModels(modelDb,query,{limit:8}):[])].slice(0,8);
  if(modelDb||hits.length)output('model-status',hits.length?'':modelMsg('none'));
  list.replaceChildren(...hits.map(m=>{
   const li=doc.createElement('li');
   const b=doc.createElement('button');b.type='button';b.className='model-option';
   b.textContent=m.fullName;b.dataset.testid='focus-model-option';
   const small=doc.createElement('small');small.textContent=m.own?ownMsg('option',{n:m.tests}):
    modelMsg(m.subtype==='in_ear'||m.subtype==='earbuds'?'inEar':'overEar')+' · '+m.creator+
    (m.licensed?' ('+modelMsg('licensed')+')':'');
   b.append(small);
   b.addEventListener('click',()=>chooseModel(m));
   li.append(b);return li;
  }));
  list.hidden=!hits.length;
 }
 // Licensed measurements must link to the original article (permission terms).
 function safeSourceUrl(url){
  return typeof url==='string'&&url.length<=300&&/^https:\/\/[a-z0-9.-]+\/[^\s"<>]*$/i.test(url);
 }
 function renderSource(id,model){
  const ok=Boolean(model?.licensed)&&safeSourceUrl(model.sourceUrl);
  element(id+'-note').hidden=!ok;
  const link=element(id);
  if(ok){link.href=model.sourceUrl;link.textContent=modelMsg('source',{creator:model.creator});}
  else{link.removeAttribute('href');link.textContent='';}
 }
 function copyModel(m){
  const copy={fullName:m.fullName,creator:m.creator,
   filters:m.filters.map(f=>({type:f.type,frequencyHz:f.frequencyHz,gainDb:f.gainDb,q:f.q}))};
  if(m.curve){copy.curve=m.curve.map(p=>[p[0],p[1]]);
   if(m.own){copy.own=true;copy.ownId=typeof m.ownId==='string'?m.ownId:m.id;copy.share=HEAR3_OWN_MODEL_SHARE;
    copy.tests=Number.isInteger(m.tests)&&m.tests>=1&&m.tests<=99?m.tests:1;copy.creator='own';}
   else{copy.licensed=true;if(safeSourceUrl(m.sourceUrl))copy.sourceUrl=m.sourceUrl;}}
  return copy;
 }
 const ownMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.own.'+key,uiLang())??key);
 function saveOwnModel(){
  if(!resultCorrection?.estimated)return;
  const name=cleanHear3OwnModelName(element('own-name').value);
  if(!name){output('own-status',ownMsg('nameShort'));return;}
  try{
   const {model,merged}=saveHear3OwnModel({storage:env.localStorage,name,points:resultCorrection.points,mode:testMode});
   output('own-status',merged?ownMsg('merged',{name:model.name,n:model.tests}):ownMsg('saved',{name:model.name}));
  }catch(error){
   output('own-status',/20/.test(String(error?.message))?ownMsg('full'):String(error?.message??error));
  }
 }
 function deleteOwnModel(){
  if(!chosenModel?.own)return;
  if(!env.confirm(ownMsg('deleteConfirm',{name:chosenModel.fullName})))return;
  removeHear3OwnModel(env.localStorage,chosenModel.ownId);
  chooseModel(null);
 }
 function chooseModel(m){
  chosenModel=m?copyModel(m):null;
  element('model-search').value='';
  element('model-results').hidden=true;element('model-results').replaceChildren();
  output('model-status','');
  rememberEquipment();renderModelPicker();
  (m?element('model-clear'):element('model-search')).focus({preventScroll:true});
 }
 // ---- Ambient noise (optional, microphone only after a click) ----
 const noiseMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.noise.'+key,uiLang())??key);
 let noiseBaseline=null,noiseResult=null;
 const noiseWatch={monitor:null,timer:null,max:null,generation:0,opening:null,
  async start(){
   if(this.monitor||!element('noise-watch').checked||noiseBaseline===null)return;
   if(this.opening)return this.opening;
   // stop() may run while the microphone is still opening: the generation
   // tells this call that its meter is no longer wanted.
   const generation=++this.generation;
   this.opening=(async()=>{
   try{
    const monitor=await openHear3NoiseMeter({env,durationMs:300,keepOpen:true,
     deviceId:element('mic-choice').value||loadHear3MicrophoneChoice(env.localStorage)?.deviceId||null});
    if(generation!==this.generation){try{monitor.close();}catch{}return;}
    this.monitor=monitor;
    this.timer=env.setInterval(()=>{
     if(view!=='tones'||!this.monitor)return;
     const level=this.monitor.sample().levelDbfs;
     if(this.max!==null)this.max=Math.max(this.max,level);
    },100);
   }catch{if(generation===this.generation)this.stop();}
   finally{this.opening=null;}
   })();
   return this.opening;
  },
  toneStarted(){this.max=this.monitor?-160:null;output('tone-feedback','');},
  toneWasNoisy(){
   const noisy=this.max!==null&&isHear3NoiseSpike(this.max,noiseBaseline);
   this.max=null;return noisy;
  },
  stop(){
   this.generation++;this.opening=null;
   if(this.timer!==null)env.clearInterval(this.timer);
   this.timer=null;this.max=null;
   try{this.monitor?.close();}catch{}
   this.monitor=null;
  },
 };
 async function measureNoise(){
  const button=element('noise-measure');
  button.disabled=true;
  output('noise-result',noiseMsg('measuring'));
  const meter=element('noise-meter');meter.hidden=false;
  try{
   const result=await openHear3NoiseMeter({env,durationMs:5000,deviceId:await microphoneForMeasurement(),
    onLevel:v=>{meter.value=Math.max(-100,Math.min(-30,v));}});
   noiseResult=result;noiseBaseline=result.levelDbfs;
   renderNoise();
   element('noise-watch-label').hidden=false;
   element('noise-watch-note').hidden=false;
  }catch(error){
   noiseResult=null;
   output('noise-result',error?.name==='NotAllowedError'?noiseMsg('denied'):noiseMsg('unavailable'));
  }finally{button.disabled=false;meter.hidden=true;}
 }
 function renderNoise(){
  if(!noiseResult)return;
  const r=noiseResult;
  let text=noiseMsg(r.verdict);
  if(r.verdict!=='quiet'&&r.lowFrequencyNoise)text+=' '+noiseMsg('lowFrequency');
  if(!r.reliable)text+=' '+noiseMsg('orientation');
  output('noise-result',text);
  element('noise-result').dataset.verdict=r.verdict;
 }
 function closeResult(){
  review=null;eq=null;eqHistory=null;originalReview=null;levelCoverage=null;savedEqId=null;measuredDraft=null;
  endBlind();blindMessage=null;resultEars=null;
  resultCorrection=null;hearingOnlyRows=null;deviceOnlyRows=null;savedGains=null;mapNote=null;
  element('factory-block').hidden=true;renderSource('factory-source',null);
  element('baseline-save').hidden=true;output('baseline-status','');
  element('own-save').hidden=true;output('own-status','');
  element('result-layout').hidden=true;
  stopPreview();
  element('save-panel').hidden=true;
  output('save-status','');
 }
 // ---- Mis EQ ----
 const categoryLabel=c=>translateHear3Ui('focus.ui.device'+({headphones:'Headphones',speaker:'Speaker',car:'Car',
  application:'Application',interface:'Interface'}[c]??'Headphones'),uiLang())??c;
 const uiLang=()=>doc.documentElement.lang?.split('-')[0]||'es';
 const savedMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.saved.'+key,uiLang())??key);
 function openSaveForm(){
  if(!review)throw uiError(savedMsg('nothing'));
  const panel=element('save-panel');
  panel.hidden=!panel.hidden;
  if(!panel.hidden){
   const existing=savedEqId?myEqs.get(savedEqId):null;
   element('save-name').value=existing?.name??(categoryLabel(resultCategory)+' · '+
    new Date().toLocaleDateString(doc.documentElement.lang||undefined));
   element('save-name').focus();element('save-name').select();
  }
 }
 function saveCurrentEq(){
  if(!review||!originalReview)throw uiError(savedMsg('nothing'));
  const name=element('save-name').value.trim();
  if(!name){output('save-status',savedMsg('nameRequired'));element('save-name').focus();return;}
  let entry;
  try{
   entry=myEqs.save({id:savedEqId,name,category:resultCategory,limits:originalReview.limits,
    rows:review.rows.map(r=>({channel:r.channel??'joint',frequencyHz:r.frequencyHz,gainDb:r.gainDb}))});
  }catch(e){output('save-status',/50/.test(e.message)?savedMsg('full'):savedMsg('failed'));return;}
  const updated=Boolean(savedEqId);
  savedEqId=entry.id;savedGains=JSON.stringify(currentValues());
  element('save-panel').hidden=true;
  output('save-status',savedMsg(updated?'updated':'saved',{name:entry.name}));
  renderSaveButton();renderWelcomeSaved();
 }
 function renderSaveButton(){
  output('save-open',savedMsg(savedEqId?'saveUpdate':'saveOpen'));
 }
 function renderWelcomeSaved(){
  const count=myEqs.list().length;
  const button=element('welcome-saved');
  button.hidden=count===0;
  output('welcome-saved',savedMsg('welcome',{n:count}));
  // Not while another test of this page is waiting to continue.
  element('welcome-last').hidden=Boolean(pausedHold||exam)||!loadHear3FinishedTest(env.localStorage);
 }
 function renderSavedList(){
  const items=myEqs.list();
  element('saved-empty').hidden=items.length>0;
  element('saved-list').replaceChildren(...items.map(item=>{
   const li=doc.createElement('li');li.className='saved-item';
   const info=doc.createElement('div');
   const name=doc.createElement('strong');name.textContent=item.name;
   const meta=doc.createElement('small');
   const bands=item.rows.filter(r=>r.channel!=='right').length;
   meta.textContent=savedMsg('meta',{date:new Date(item.updatedAt).toLocaleDateString(doc.documentElement.lang||undefined),
    n:bands,device:categoryLabel(item.category)})+(item.mode==='binaural'?' · '+savedMsg('perEarTag'):'');
   info.append(name,meta);
   const open=doc.createElement('button');open.type='button';open.className='small-action';
   open.textContent=savedMsg('open');open.dataset.testid='focus-saved-open';
   open.addEventListener('click',()=>void run(()=>openSavedEq(item.id)));
   const del=doc.createElement('button');del.type='button';del.className='small-action danger';
   del.textContent=savedMsg('delete');del.dataset.testid='focus-saved-delete';
   del.addEventListener('click',()=>void run(()=>{
    if(!env.confirm(savedMsg('deleteConfirm',{name:item.name})))return;
    myEqs.remove(item.id);
    if(savedEqId===item.id){savedEqId=null;renderSaveButton();}
    renderSavedList();renderWelcomeSaved();
   }));
   const actions=doc.createElement('div');actions.className='saved-actions';actions.append(open,del);
   li.append(info,actions);
   return li;
  }));
 }
 function showSaved(){
  support.open=false;
  renderSavedList();go('saved');
 }
 function openSavedEq(id){
  const item=myEqs.get(id);
  if(!item)throw uiError(savedMsg('missing'));
  closeResult();
  savedEqId=item.id;resultCategory=item.category;resultFromSaved=true;
  eq=Object.freeze({limits:item.limits,capDb:Math.max(item.limits.boostDb,item.limits.cutDb),mode:item.mode,rows:item.rows});
  originalReview=Object.freeze({rows:Object.freeze(item.rows.map(r=>Object.freeze({...r,source:'saved'}))),
   capDb:eq.capDb,limits:item.limits,mode:item.mode,warning:msg('copyCaution')});
  eqHistory=createHear3EqEditHistory({initial:originalReview.rows.map(r=>r.gainDb),capDb:originalReview.capDb});
  dragValues=null;selectedBand=null;graphKey='';
  savedGains=JSON.stringify(currentValues());
  syncEqEdits();renderSaveButton();
  go('result');
 }
 // ---- Band-by-band guide ----
 function startGuide(){
  if(!review)throw uiError(savedMsg('nothing'));
  stopPreview();
  const binaural=review.rows.some(r=>r.channel==='left'||r.channel==='right');
  element('guide-setup').hidden=!binaural;
  element('guide-step').hidden=binaural;
  element('guide-done').hidden=true;
  guideSteps=[];
  go('guide');
  if(!binaural)beginGuide(false);
  else element('guide-single').focus({preventScroll:true});
 }
 function beginGuide(perEar){
  guideSteps=planHear3EqGuide({rows:review.rows,perEar});
  guideIndex=0;
  element('guide-setup').hidden=true;element('guide-done').hidden=true;element('guide-step').hidden=false;
  renderGuide(true);
 }
 const guideMsg=(key,values={})=>Object.entries(values).reduce((t,[k,v])=>t.replaceAll('{'+k+'}',String(v)),
  translateHear3Ui('focus.guide.'+key,uiLang())??key);
 function renderGuide(focus=false){
  if(view!=='guide'||element('guide-step').hidden||!guideSteps.length)return;
  const step=guideSteps[guideIndex];
  output('guide-count',guideMsg('count',{i:guideIndex+1,n:guideSteps.length}));
  const ear=element('guide-ear');
  ear.hidden=step.channel==='joint';
  if(!ear.hidden)output('guide-ear',msg(step.channel==='left'?'earLeftLong':'earRightLong'));
  output('guide-hz',compactHz(step.frequencyHz));
  output('guide-gain',formatHearFocusGain(step.gainDb));
  element('guide-gain').dataset.direction=step.gainDb>0?'up':step.gainDb<0?'down':'neutral';
  output('guide-action',guideMsg(step.gainDb>0?'up':step.gainDb<0?'down':'flat',{g:formatHearFocusGain(step.gainDb)}));
  const reason=step.source==='average-of-both-ears'?guideMsg('average'):
   step.source&&step.source!=='saved'?eqReason(step):'';
  output('guide-reason',reason+(Number.isFinite(step.marginDb)?' · '+msg('marginShort',{m:step.marginDb.toLocaleString(doc.documentElement.lang||undefined)}):''));
  const range=Math.max(originalReview?.limits?.boostDb??12,originalReview?.limits?.cutDb??12);
  element('guide-thumb').style.top=(50-Math.max(-1,Math.min(1,step.gainDb/range))*45)+'%';
  element('guide-progress').max=guideSteps.length;element('guide-progress').value=guideIndex+1;
  element('guide-prev').disabled=guideIndex===0;
  if(focus)element('guide-hz').focus({preventScroll:true});
 }
 function guideNext(){
  if(guideIndex<guideSteps.length-1){guideIndex++;renderGuide(true);return;}
  element('guide-step').hidden=true;element('guide-done').hidden=false;
  element('guide-done').querySelector('h1')?.focus?.({preventScroll:true});
 }
 function guidePrev(){if(guideIndex>0){guideIndex--;renderGuide(true);}}
 // ---- Delete my data ----
 async function clearMyData(){
  if(!env.confirm(translateHear3Ui('focus.clear.confirm',uiLang())))return;
  interrupt();
  stopPreview();
  const result=await clearHear3BrowserData(env);
  output('clear-status',(translateHear3Ui('focus.clear.done',uiLang())??'').replace('{n}',String(result.removed)));
  env.setTimeout(()=>env.location?.reload?.(),1200);
 }
 function render(){
  for(const picker of pickers)picker.sync();
  if(disposed)return;
  if(view==='welcome'){
   const checkpoint=readCheckpoint();
   const lang=doc.documentElement.lang?.split('-')[0]||'es';
   const beginText=translateHear3Ui('home.start',lang)||'Comenzar mi prueba';
   const resumeText=translateHear3Ui('console.recover',lang)||'Continuar mi prueba';
   output('begin',(checkpoint||pausedHold?resumeText:beginText)+' →');
  }
  if(view==='ready'){renderReference();renderTestType();renderReadySteps();}
  if(view==='hold')renderHold();
  if(view==='result'){renderResultSteps();if(shownMap)renderMap();}
  if(view==='sweep'){
   output('sweep-level',tr('digitalLevel',{db:sweepLevel}));
   const current=sweep.snapshot();
   if(current.status==='playing'){
    const elapsed=current.elapsedSeconds;
    element('sweep-progress').value=elapsed;
    output('sweep-time',Math.ceil(Math.max(0,20-elapsed))+' s');
    output('sweep-hz',Math.round(frequencyAtSweepTime(current.plan,elapsed))+' Hz');
   }
  }
  if(view==='result'){
   // Only a one-curve tone result still open in this page can be corrected.
   updateCorrectionOptions('result',exam&&!resultFromSaved&&resultSource==='tones'&&earMode!=='binaural'
    ?exam.snapshot().reviewableBands:[]);
  }
  if(view==='tones'&&exam){
   const state=exam.snapshot();
   if(state.status==='completed'){
    if(!starting&&!earSwitching)void run(completeEar);
    return;
   }
   const ear=element('tone-ear');
   ear.hidden=earMode!=='binaural';
   if(earMode==='binaural')output('tone-ear',msg(currentEar==='left'?'earLeftStep':
    (state.completedBands===0&&state.status==='ready'?'earSwitch':'earRightStep')));
   updateCorrectionOptions('tone',state.reviewableBands);
   // During selective correction, completedBands is not the same as the
   // position of the selected frequency: later bands remain verified.
   const currentIndex=state.bands.findIndex(b=>b.id===state.currentBandId);
   const index=currentIndex>=0?currentIndex+1:state.totalBands;
   const current=state.bands.find(b=>b.id===state.currentBandId);
   output('tone-hz',current?current.frequencyHz+' Hz':'—');
   const countText=isHear3RetestBand(current)
    ?translateHear3Ui('focus.ui.retestBand',doc.documentElement.lang?.split('-')[0]||'es')
    :tr('bandCount',{i:index,n:state.totalBands-(state.bands.some(isHear3RetestBand)?1:0)});
   output('band-count',countText);
   // Moved on to another frequency of the same ear: show the change card.
   if(current&&lastToneBand&&lastToneBand.ear===currentEar&&lastToneBand.id!==current.id&&
    lastToneBand.hz!==current.frequencyHz)showFrequencySwitch('tones',current.frequencyHz,countText);
   lastToneBand=current?{ear:currentEar,id:current.id,hz:current.frequencyHz}:lastToneBand;
   element('band-progress').max=state.totalBands;
   element('band-progress').value=state.completedBands;
   const playing=state.status==='playing';
   if(playing&&state.activeToneId!==lastAnnouncedToneId){
    lastAnnouncedToneId=state.activeToneId;
    const active=exam.getSession().currentTone;
    if(active)output('tone-announcement',
     tr('announce',{hz:active.frequencyHz,db:active.digitalLevelDbfs}));
   }
   const now=env.performance?.now?.()??Date.now();
   const audio=exam.getSession().currentTone;
   const digital=playing?audio?.digitalLevelDbfs:state.nextDigitalLevelDbfs;
   output('tone-level',tr('digitalLevel',{db:Number.isFinite(digital)?digital:'—'}));
   const total=HEAR_FOCUS_TONE_DURATION_SECONDS*1000;
   const progress=playing&&Number.isFinite(activeToneStartedAt)
    ?Math.max(0,Math.min(total,now-activeToneStartedAt)):0;
   element('tone-time-progress').max=total;
   element('tone-time-progress').value=progress;
   output('tone-time',playing
    ?tr('timeEstimate',{s:(Math.max(0,total-progress)/1000).toFixed(1)})
    :tr('duration',{s:HEAR_FOCUS_TONE_DURATION_SECONDS}));
   if(!playing)activeToneStartedAt=null;
   const uncertain=state.status==='awaiting-confirmation';
   element('tone-answers').hidden=!playing;
   element('tone-unsure').hidden=!playing;
   element('tone-uncertain').hidden=!uncertain;
   element('tone-play').hidden=playing||uncertain||state.status==='starting';
   element('tone-stop').hidden=!['playing','starting'].includes(state.status);
   element('tone-review').hidden=!state.canReviewPreviousBand||playing||uncertain;
   const paused=state.status==='paused';
   // Nothing plays until the user acts again: the microphone closes (the
   // next tone reopens it).
   if(paused)noiseWatch.stop();
   output('tone-title',tr(playing?'tonePlaying':paused?'tonePaused':
    uncertain?'toneConflict':'toneNext'));
   const changedRoute=paused&&exam.getSession().routeCheckRequired;
   output('tone-note',tr(playing?'notePlaying':changedRoute?'noteRoute':
    paused?'notePaused':uncertain?'noteUncertain':'noteNext'));
   output('tone-play-label',tr(changedRoute?'route':paused?'replay':'play')+(changedRoute?' →':''));
  }
 }
 const onLanguageChange=()=>{
  renderModelPicker();renderHoldReady();
  renderTips();renderNoise();
  renderModeEstimate();if(measuredDraft&&originalReview)renderResultLayout();
  render();
  if(view==='result'&&review){renderEqGraph();syncAdjustPanel();renderSaveButton();}
  if(view==='guide')renderGuide();
  if(view==='saved')renderSavedList();
  renderWelcomeSaved();
 };
 env.addEventListener('hear3:language-change',onLanguageChange);
 const listen=(id,fn)=>element(id).addEventListener('click',()=>void run(fn));
 // Stop buttons never wait for an action in progress.
 const listenNow=(id,fn)=>element(id).addEventListener('click',()=>{
  if(disposed)return;
  try{fn();}catch(e){error(e);}
  render();
 });
 // Space and Enter belong to a focused button; the pads use them elsewhere.
 // keyHolding: this hold began with the keyboard, so only its key-up ends it
 // (a key-up on «Detener» while a finger holds the pad must reach the button).
 let keyHolding=false;
 const onOtherControl=(event,padNode)=>{
  const control=event.target?.closest?.('button,summary,a,input,select,textarea');
  return Boolean(control)&&control!==padNode;
 };
 listen('begin',begin);
 listen('welcome-last',openLastResult);
 listen('confirm',confirmReady);
 // The sweep uses the same gesture as the hold test: hold while heard.
 const sweepPad=element('sweep-pad');
 const sweepHold=on=>{
  if(view!=='sweep'||sweep.snapshot().status!=='playing'||sweepHeld===on)return;
  sweepHeld=on;sweepPad.classList.toggle('is-held',on);sweepPad.setAttribute('aria-pressed',String(on));
  try{markSweep(on);}catch{/* two marks in the same audio instant: keep the first */}
 };
 sweepPad.addEventListener('pointerdown',event=>{
  if(event.button!==undefined&&event.button!==0)return;
  event.preventDefault();
  try{sweepPad.setPointerCapture?.(event.pointerId);}catch{}
  sweepHold(true);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])sweepPad.addEventListener(type,()=>sweepHold(false));
 sweepPad.addEventListener('contextmenu',event=>event.preventDefault());
 const sweepKey=event=>{
  if(view!=='sweep'||event.key!==' ')return;
  if(event.type==='keydown'&&onOtherControl(event,sweepPad)){keyHolding=false;return;}
  if(event.type==='keyup'&&!keyHolding)return;
  event.preventDefault();
  if(event.type==='keydown'){if(!event.repeat){keyHolding=true;sweepHold(true);}}else{keyHolding=false;sweepHold(false);}
 };
 doc.addEventListener('keydown',sweepKey);doc.addEventListener('keyup',sweepKey);
 // Switching windows while holding: the key-up never arrives, so let go.
 env.addEventListener?.('blur',()=>sweepHold(false));
 listen('sweep-loud',loudSweep);
 listen('sweep-skip',skipSweep);
 listenNow('sweep-stop',interrupt);
 listen('reset-progress',resetProgress);
 listen('new-test',resetProgress);
 listen('improve-result',()=>resultSource==='hold'?startHoldRefinement('improve'):startRefinement('improve'));
 listen('retest-unheard',()=>resultSource==='hold'?startHoldRefinement('unheard'):startRefinement('unheard'));
 listen('hold-start',startHoldEar);
 listen('hold-map-skip',()=>abortHold('skipped'));
 element('low-volume-toggle').addEventListener('change',()=>{
  try{env.localStorage?.setItem(lowVolumeKey,element('low-volume-toggle').checked?'on':'off');}catch{}
 });
 element('map-include-toggle').addEventListener('change',()=>{
  try{env.localStorage?.setItem(mapKey,mapIncluded()?'on':'off');}catch{}
  renderModeEstimate();
 });
 listen('hold-fine-up',()=>adjustFine(HEAR3_FINE_ADJUST.stepDb));
 listen('hold-fine-down',()=>adjustFine(-HEAR3_FINE_ADJUST.stepDb));
 listen('hold-fine-ok',()=>finishFine(hold?.fineState?.level));
 listen('hold-fine-skip',()=>finishFine(null));
 // Mouse wheel anywhere on the test screen during the adjustment.
 element('hold').addEventListener('wheel',event=>{
  if(!hold?.fineState)return;
  event.preventDefault();
  // A mouse wheel sends one large step per notch; a touchpad sends many
  // small ones: those are added up so both move the level alike.
  const px=event.deltaY*(event.deltaMode===1?33:event.deltaMode===2?400:1);
  if(!px)return;
  if(Math.abs(px)>=50){hold.fineState.wheel=0;adjustFine(-Math.sign(px)*HEAR3_FINE_ADJUST.stepDb);return;}
  const total=(hold.fineState.wheel??0)+px;
  const steps=Math.trunc(total/40);
  hold.fineState.wheel=total-steps*40;
  if(steps)adjustFine(-steps*HEAR3_FINE_ADJUST.stepDb);
 },{passive:false});
 element('hold-fine-toggle').addEventListener('change',()=>{
  try{env.localStorage?.setItem(fineKey,fineEnabled()?'on':'off');}catch{}
  renderModeEstimate();
 });
 listen('step-next',()=>moveStep(1));
 listen('step-back',()=>moveStep(-1));

 listenNow('hold-stop',()=>abortHold('stopped'));
 const pad=element('hold-pad');
 pad.addEventListener('pointerdown',event=>{
  if(event.button!==undefined&&event.button!==0)return;
  event.preventDefault();
  try{pad.setPointerCapture?.(event.pointerId);}catch{}
  // Fine adjustment: the same pad is dragged up / down instead of held.
  if(hold?.fineState){hold.fineState.drag=event.clientY;return;}
  setHoldPressed(true);
 });
 pad.addEventListener('pointermove',event=>{
  const f=hold?.fineState;
  if(!f||f.drag===null||f.drag===undefined)return;
  const delta=(f.drag-event.clientY)/HEAR3_FINE_ADJUST.pxPerDb;   // up = louder
  if(Math.abs(delta)<0.1)return;
  f.drag=event.clientY;
  adjustFine(delta);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,()=>{
  if(hold?.fineState){hold.fineState.drag=null;return;}
  setHoldPressed(false);
 });
 pad.addEventListener('contextmenu',event=>event.preventDefault());
 // Keyboard: hold the space bar (or Enter) while the tone is heard.
 const holdKey=event=>{
  if(view==='hold'&&hold?.fineState&&event.type==='keydown'){
   const step=HEAR3_FINE_ADJUST.stepDb;
   if(event.key==='ArrowUp'||event.key==='ArrowRight'){event.preventDefault();adjustFine(step);return;}
   if(event.key==='ArrowDown'||event.key==='ArrowLeft'){event.preventDefault();adjustFine(-step);return;}
   if(event.key==='Enter'&&event.target===pad){event.preventDefault();finishFine(hold.fineState.level);return;}
   if(event.key===' '&&event.target===pad)event.preventDefault();      // no page scroll
   return;
  }
  if(hold?.fineState)return;
  if(view!=='hold'||!hold?.timer||(event.key!==' '&&event.key!=='Enter'))return;
  if(event.type==='keydown'&&onOtherControl(event,pad)){keyHolding=false;return;}
  if(event.type==='keyup'&&!keyHolding)return;
  event.preventDefault();
  if(event.type==='keydown'){if(!event.repeat){keyHolding=true;setHoldPressed(true);}}else{keyHolding=false;setHoldPressed(false);}
 };
 doc.addEventListener('keydown',holdKey);doc.addEventListener('keyup',holdKey);
 env.addEventListener?.('blur',()=>{if(view==='hold'&&hold?.timer)holdAction(()=>abortHold('interrupted'));});
 element('test-type').addEventListener('change',()=>{
  try{env.localStorage?.setItem(testTypeKey,element('test-type').value);}catch{}
  renderTestType();renderModeEstimate();
 });
 listen('tone-play',toneAction);
 listen('tone-yes',()=>answer('heard'));
 listen('tone-no',()=>answer('not-heard'));
 listen('tone-loud',()=>answer('too-loud'));
 // Weak evidence (close to the threshold), never a forced guess.
 listen('tone-unsure',()=>answer('unsure'));
 listen('tone-repeat',()=>contradiction(true));
 listen('tone-skip',()=>contradiction(false));
 listenNow('tone-stop',interrupt);
 listen('tone-review',reviewPrevious);
 listen('tone-correction-action',()=>correctSelectedBand('tone'));
 listen('result-correction-action',()=>correctSelectedBand('result'));
 listen('guide-start',startGuide);
 listen('guide-single',()=>beginGuide(false));
 listen('guide-per-ear',()=>beginGuide(true));
 listen('guide-next',guideNext);
 listen('guide-prev',guidePrev);
 listen('guide-restart',()=>{guideIndex=0;element('guide-done').hidden=true;element('guide-step').hidden=false;renderGuide(true);});
 listen('guide-exit',()=>go('result'));
 listen('save-open',openSaveForm);
 element('save-panel').addEventListener('submit',e=>{e.preventDefault();void run(saveCurrentEq);});
 listen('open-saved',showSaved);
 listen('welcome-saved',showSaved);
 listen('saved-back',()=>go('welcome'));
 listen('clear-data',clearMyData);
 listen('focus-edit-undo',()=>{if(eqHistory){dragValues=null;eqHistory.undo();syncEqEdits();}});
 listen('focus-edit-restore',()=>{if(eqHistory){dragValues=null;eqHistory.restoreAll();syncEqEdits();}});
 listen('eq-adjust-down',()=>{if(selectedBand!==null)setBandValue(selectedBand,currentValues()[selectedBand]-0.5);});
 listen('eq-adjust-up',()=>{if(selectedBand!==null)setBandValue(selectedBand,currentValues()[selectedBand]+0.5);});
 element('category').addEventListener('change',syncEarPlan);
 for(const id of ['category','bands','test-mode'])element(id).addEventListener('change',renderModeEstimate);
 element('custom-bands').addEventListener('input',renderModeEstimate);
 element('result-bands').addEventListener('change',()=>void run(changeResultLayout));
 element('category').addEventListener('change',()=>{if(wantsElevated()){resetReference();element('volume-ok').checked=false;renderReference();}});
 element('bands').addEventListener('change',()=>{
  const custom=element('bands').value==='custom';
  element('custom-bands').hidden=!custom;
  element('custom-label').hidden=!custom;
  if(custom)element('custom-bands').focus({preventScroll:true});
 });
 element('eq-preview-file').addEventListener('change',previewFile);
 element('eq-preview-play').addEventListener('click',()=>void togglePreview());
 element('eq-preview-stop').addEventListener('click',stopPreview);
 element('eq-preview-modes').addEventListener('change',()=>{
  if(preview)applyPreviewMode(preview);
  renderEqGraph();previewPlayingStatus();
 });
 element('start-level').addEventListener('change',()=>{resetReference();referenceBlocked=false;element('volume-ok').checked=false;renderReference();});
 element('volume-ok').addEventListener('change',()=>{if(element('volume-ok').checked)notice('');else resetReference();renderReference();});
 element('taste-strength').addEventListener('change',event=>void run(()=>changeTaste({strength:event.target.value})));
 for(const [id,key] of [['bass','bassDb'],['treble','trebleDb']]){
  listen('taste-'+id+'-down',()=>changeTaste({[key]:taste[key]-HEAR3_TASTE_STEP_DB}));
  listen('taste-'+id+'-up',()=>changeTaste({[key]:taste[key]+HEAR3_TASTE_STEP_DB}));
 }
 listen('taste-reset',()=>changeTaste(HEAR3_NEUTRAL_TASTE));
 listen('blind-start',startBlind);
 element('blind-a').addEventListener('click',()=>void listenBlind('A').catch(error));
 element('blind-b').addEventListener('click',()=>void listenBlind('B').catch(error));
 listen('blind-prefer-a',()=>answerBlind('A'));
 listen('blind-prefer-b',()=>answerBlind('B'));
 listen('blind-same',()=>answerBlind('same'));
 listenNow('blind-exit',()=>{endBlind();renderBlind();});
 listen('reference-play',playReference);
 listen('reference-accept',acceptReference);
 element('reference-stop').addEventListener('click',cancelReference);
 const stopKey=e=>{
  if(e.key==='Escape'&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
   if(view==='ready'&&measureRun){e.preventDefault();stopMeasuring();return;}
   if(view==='ready'&&referencePhase==='playing'){e.preventDefault();cancelReference();return;}
   if(view==='hold'&&hold?.timer){e.preventDefault();interrupt();return;}
   if(view==='sweep'||(view==='tones'&&['playing','starting'].includes(exam?.snapshot().status))){
    e.preventDefault();interrupt();
   }
  }
 };
 doc.addEventListener('keydown',stopKey);
 // Avoid repeatedly loading the checkpoint while idle without
 // slowing down the 250 ms progress updates during audio playback.
 let idleTicks=0;
 const timer=env.setInterval(()=>{
  if(view==='sweep'||view==='tones'){
   idleTicks=0;render();
  }else if(++idleTicks>=5){
   idleTicks=0;render();
  }
 },250);
 const onLeave=(event)=>{
  if(disposed)return;
  resetReference();
  stopPreview();
  noiseWatch.stop();stopAcousticTwo();
  if(event?.persisted!==true)stopHoldAudio();
  if(event?.persisted===true){
   // The audio runner registered its pagehide listener before this one.
   // It may already have silenced the sweep and switched to 'ready', so
   // always invalidate prior low-volume consent regardless of view.
   element('volume-ok').checked=false;
   // Returning from the browser back-forward cache does not execute boot
   // again. Keep the existing controller, but silence and revalidate any
   // active test: never resume sound from a frozen tab without consent.
   if(hold){
    keepPausedHold();showPausedHold(holdMsg('interrupted'));
   }else if(view==='sweep'){
    sweep.stop('pagehide-bfcache');
    element('volume-ok').checked=false;
    go('ready');
    notice(msg('sweepInterrupted'));
   }else if(exam&&exam.getSession().status!=='completed'){
    try{exam.interrupt({routeMayHaveChanged:true});}catch{}
    pendingRecovery=true;
    element('volume-ok').checked=false;
    output('confirm',tr('recover')+' →');
    go('ready');
    notice(msg('routeChanged'));
   }
   return;
  }
  disposed=true;
  void preview?.dispose();preview=null;
  env.clearInterval(timer);
  sweep.stop('pagehide');
  void sweep.dispose();
  void referenceAdapter?.dispose();
  if(exam){
   if(exam.getSession().status!=='completed'){
    try{exam.interrupt({routeMayHaveChanged:true});}catch{}
   }
   void exam.dispose();
  }
  doc.removeEventListener('keydown',stopKey);
  doc.removeEventListener('keydown',holdKey);doc.removeEventListener('keyup',holdKey);
  doc.removeEventListener('keydown',sweepKey);doc.removeEventListener('keyup',sweepKey);
  env.removeEventListener('hashchange',openHelp);
  env.removeEventListener('hear3:language-change',onLanguageChange);
  media?.removeEventListener?.('change',onThemeChange);
  env.removeEventListener('pagehide',onLeave);
 };
 // Do not use once:true: pagehide may fire repeatedly for BFCache cycles.
 env.addEventListener('pagehide',onLeave);
 listen('noise-measure',measureNoise);
 listen('model-clear',()=>chooseModel(null));
 listen('baseline-save',saveBaseline);
 listen('own-save-button',saveOwnModel);
 listen('own-delete',deleteOwnModel);
 element('acoustic-measure').addEventListener('click',()=>{if(!stopMeasuring())void run(measureAcoustic);});
 element('mic-choice').addEventListener('change',()=>{
  const m=micList.find(x=>x.deviceId===element('mic-choice').value);
  if(m){saveHear3MicrophoneChoice(env.localStorage,m);renderMicChoice(m.deviceId);}
 });
 listen('acoustic-play-only',acousticPlayOnly);
 listen('acoustic-listen-only',acousticListenOnly);
 listen('acoustic-listen-stop',acousticListenStop);
 listen('acoustic-code-use',acousticUseCode);
 listen('acoustic-clear',()=>{setAcoustic(null);output('acoustic-result','');renderAcoustic();});
 listen('baseline-remove',removeBaseline);
 element('model-search').addEventListener('input',()=>{
  env.clearTimeout(modelQueryTimer);// Not through run(): a slow download must not block the other buttons.
  modelQueryTimer=env.setTimeout(()=>void searchModels().catch(error),200);
 });
 element('category').addEventListener('change',()=>{renderModelPicker();render();});
 element('factory-toggle').addEventListener('change',()=>void run(()=>{
  if(changedBands()&&!env.confirm(modeMsg('layoutDiscard'))){
   element('factory-toggle').checked=!element('factory-toggle').checked;return;
  }
  savedEqId=null;applyEqLayout();
 }));
 element('start-level').value=String(rememberedStartLevel());
 renderReference();
 try{const t=env.localStorage?.getItem(testTypeKey);if(t==='hold'||t==='tones')element('test-type').value=t;}catch{}
 try{element('low-volume-toggle').checked=env.localStorage?.getItem(lowVolumeKey)==='on';}catch{}
 try{
  const v=env.localStorage?.getItem(mapKey);
  element('map-include-toggle').checked=v==='on'||v==='off'?v==='on':env.__hearMapDefault!==false;
 }catch{}
 try{
  const v=env.localStorage?.getItem(fineKey);
  element('hold-fine-toggle').checked=v==='on'||v==='off'?v==='on':env.__hearHoldFineDefault!==false;
 }catch{}
 renderTestType();
 renderModelPicker();
 renderTips();
 renderWelcomeSaved();
 renderModeEstimate();
 render();
 return Object.freeze({getView:()=>view,getExam:()=>exam,stop:interrupt,dispose:onLeave,
  getEq:()=>eq});
}
if(typeof document!=='undefined'){
 const boot=()=>mountHearFocus();
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
 else boot();
}
