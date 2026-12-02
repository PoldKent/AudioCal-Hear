const {test,expect}=require('./fixtures.cjs');

// Browser Web Audio simulation verifies state and consent, not real hearing,
// device volume, acoustic safety or headphone channel routing.
async function fakeAudio(page,{holdSweep=false}={}){
 await page.addInitScript((holdSweep)=>{
  window.__hearFocusStarts=0;
  class Param{
   setValueAtTime(){}exponentialRampToValueAtTime(){}
   linearRampToValueAtTime(){}cancelScheduledValues(){}
  }
  class Context{
   constructor(){this.state='running';this.createdAt=performance.now();
    this.sampleRate=48000;this.destination={};}
   get currentTime(){return (performance.now()-this.createdAt)/1000;}
   addEventListener(){}removeEventListener(){}
   createOscillator(){
    const ctx=this;
    const osc={
     frequency:new Param(),type:'sine',onended:null,
     connect(){},disconnect(){},
     start(){window.__hearFocusStarts++},
     stop(at){
      if(at-ctx.currentTime>.7&&at-ctx.currentTime<1.1)window.__hearReferenceFinish=()=>osc.onended?.();
      if(at-ctx.currentTime>15){
       if(holdSweep)window.__hearSweepFinish=()=>osc.onended?.();
       else setTimeout(()=>osc.onended?.(),120);
      }
     },
    };
    return osc;
   }
   createGain(){return {gain:new Param(),connect(){},disconnect(){}};}
   async resume(){this.state='running'}
   async close(){this.state='closed'}
  }
  window.AudioContext=Context;
  window.webkitAudioContext=Context;
 },holdSweep);
}
test('new Hear has one principal action, no visible dashboard, no autoplay and hidden data tools',async({page})=>{
 await fakeAudio(page);
 await page.goto('/');
 await expect(page.getByTestId('focus-welcome')).toBeVisible();
 await expect(page.getByTestId('focus-begin')).toBeVisible();
 await expect(page.getByTestId('focus-ready')).toBeHidden();
 await expect(page.getByTestId('focus-tones')).toBeHidden();
 await expect(page.getByTestId('focus-result')).toBeHidden();
 await expect(page.getByRole('heading',{name:'Encuentra tu sonido.'})).toBeVisible();
 await expect(page.locator('.foot-more')).not.toHaveAttribute('open');
 await expect(page.locator('nav,.app-grid,#profile-count')).toHaveCount(0);
 await expect(page.locator('#offline-enable,#foot-tech,#copy-eq,#download-eq')).toHaveCount(0);
 await expect(page.getByTestId('focus-welcome-saved')).toBeHidden();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-welcome')).toBeHidden();
 await page.getByTestId('focus-confirm').click();
 await expect(page.locator('#ready-hint')).toContainText('Marca la confirmación');
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
});

test('direct path starts sound after consent, completes, guides band by band and saves to Mis EQ',async({page})=>{
 test.setTimeout(100000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.__hearFocusStarts)).toBe(1);
 // The user-confirmed sweep is followed by a SILENT, individually answered
 // test. There is no automatic audio between frequency confirmations.
 let answered=0;
 while(!(await page.getByTestId('focus-result').isVisible())&&answered<60){
  answered++;
  await expect(page.getByTestId('focus-tone-play')).toBeVisible();
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-no')).toBeVisible();
  await expect(page.getByTestId('focus-tone-level')).toContainText('dBFS');
  await expect(page.getByTestId('focus-tone-time')).toContainText('aprox.');
  await expect(page.getByTestId('focus-tone-timer')).toHaveAttribute('max','3000');
  await page.getByTestId('focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-eq-graph').locator('.eq-graph-band')).toHaveCount(5);
 await expect(page.getByTestId('focus-eq-graph').locator('.eq-graph-band').first()).toContainText('60 Hz');
 // No tone was heard: without reliable bands the reference EQ stays neutral.
 await expect(page.getByTestId('focus-eq-graph').locator('.eq-graph-gain')).toHaveText(Array(5).fill('0 dB'));
 await expect(page.locator('#copy-eq,#download-eq,#download-eq-csv,#download-eq-png')).toHaveCount(0);
 // Band-by-band guide: one value per screen, in order, then a finish screen.
 await page.getByTestId('focus-guide-start').click();
 await expect(page.getByTestId('focus-guide')).toBeVisible();
 await expect(page.locator('#guide-setup')).toBeHidden();
 await expect(page.locator('#guide-count')).toHaveText('Banda 1 de 5');
 await expect(page.locator('#guide-hz')).toHaveText('60 Hz');
 await expect(page.locator('#guide-gain')).toHaveText('0 dB');
 await expect(page.locator('#guide-action')).toHaveText('Deja este control en 0 dB');
 await expect(page.locator('#guide-prev')).toBeDisabled();
 for(let i=0;i<4;i++)await page.locator('#guide-next').click();
 await expect(page.locator('#guide-count')).toHaveText('Banda 5 de 5');
 await page.locator('#guide-prev').click();
 await expect(page.locator('#guide-count')).toHaveText('Banda 4 de 5');
 await page.locator('#guide-next').click();
 await page.locator('#guide-next').click();
 await expect(page.locator('#guide-done')).toBeVisible();
 await page.locator('#guide-exit').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 // Mis EQ: save with a suggested name, then reopen it from the menu.
 await page.locator('#save-open').click();
 await expect(page.locator('#save-name')).toHaveValue(/^Auriculares · /);
 await page.locator('#save-name').fill('Mis audífonos');
 await page.locator('#save-confirm').click();
 await expect(page.locator('#save-status')).toHaveText('Guardado en Mis EQ como «Mis audífonos».');
 await expect(page.locator('#save-open')).toHaveText('Actualizar en Mis EQ');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hear3:my-eqs:v1')).map(e=>[e.name,e.rows.length])))
  .toEqual([['Mis audífonos',5]]);
 await page.locator('.foot-more > summary').click();
 await page.locator('#open-saved').click();
 await expect(page.getByTestId('focus-saved')).toBeVisible();
 await expect(page.locator('#saved-list li')).toHaveCount(1);
 await expect(page.locator('#saved-list li strong')).toHaveText('Mis audífonos');
 await page.getByTestId('focus-saved-open').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-eq-graph').locator('.eq-graph-band')).toHaveCount(5);
 // Every tone (and each silent control trial) needed its own click.
 expect(answered).toBeLessThanOrEqual(25);
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(answered+1);
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-new-test').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-result')).toBeHidden();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(answered+1);
});

test('sweep marks heard and missed regions, and an uncomfortable sound stops instantly',async({page})=>{
 await fakeAudio(page,{holdSweep:true});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-sweep')).toBeVisible();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(1);
 await page.waitForTimeout(45);
 await page.getByTestId('focus-sweep-yes').click();
 await expect(page.locator('#sweep-feedback')).toContainText('Se oye bien');
 await page.getByTestId('focus-sweep-no').click();
 await expect(page.locator('#sweep-feedback')).toContainText('No se oye');
 await page.getByTestId('focus-sweep-loud').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await expect(page.getByTestId('focus-tone-play')).toBeVisible();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(1);
 // Loudness marks affect EQ only after a verified *discrete* tone.
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-loud')).toBeVisible();
 await page.getByTestId('focus-tone-loud').click();
 const loud=await page.evaluate(()=>
  JSON.parse(sessionStorage.getItem('hear3:focus-loudness:v1')).reports);
 expect(loud).toHaveLength(1);
 expect(loud[0].frequencyHz).toBe(63);   // first test frequency
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(2);
});

test('sweep can be skipped without opening a complex settings screen',async({page})=>{
 await fakeAudio(page,{holdSweep:true});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-sweep')).toBeVisible();
 await page.getByTestId('focus-sweep-skip').click();
 await expect(page.getByTestId('focus-sweep')).toBeHidden();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(1);
});

test('an unfinished test continues from a silent verified checkpoint after reload',async({page})=>{
 await fakeAudio(page);
 await page.goto('/');
 await page.evaluate(()=>localStorage.setItem('audiocal-hear-profiles-v1','V2_MUST_REMAIN'));
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await expect(page.getByTestId('focus-tone-play')).toBeVisible();
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-yes')).toBeVisible();
 await page.getByTestId('focus-tone-yes').click();
 await page.reload();
 await expect(page.getByTestId('focus-begin')).toContainText('Continuar');
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await expect(page.getByTestId('focus-tone-play')).toBeVisible();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
 expect(await page.evaluate(()=>localStorage.getItem('audiocal-hear-profiles-v1'))).toBe('V2_MUST_REMAIN');
});

test('correcting a non-adjacent frequency preserves later bands and never autoplays',async({page})=>{
 test.setTimeout(100000);
 await fakeAudio(page,{holdSweep:true});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.locator('#ready .ready-step h1').first()).toBeFocused();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-sweep')).toBeVisible();
 await page.getByTestId('focus-sweep-skip').click();
 await expect(page.locator('#tones h1')).toBeFocused();
 let answered=0;
 while(!(await page.getByTestId('focus-result').isVisible())&&answered<60){
  answered++;
  await page.getByTestId('focus-tone-play').click();
  await page.getByTestId('focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.locator('#result .result-step:not([hidden]) h1').first()).toBeFocused();
 const before=await page.evaluate(async()=>{
  const {createHear3AdaptiveProgressStore}=await import('/src/hear3/adaptive-progress-store.mjs');
  const d=createHear3AdaptiveProgressStore({profileId:'hear3-integrated-pilot'}).load();
  return d.checkpoint.audioSession.observations;
 });
 expect(before).toHaveLength(answered);
 await expect(page.locator('#result-correction-options')).toBeVisible();
 await expect(page.locator('#result-correction-options')).not.toHaveAttribute('open');
 await page.locator('#result-correction-options > summary').click();
 await page.getByTestId('focus-review-result-select').selectOption({index:0});
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-review-result').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.locator('#ready .ready-step h1').first()).toBeFocused();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(answered+1);
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await expect(page.locator('#tones h1')).toBeFocused();
 await expect(page.locator('#tone-hz')).toHaveText('63 Hz');
 await expect(page.locator('#band-count')).toContainText('1 de 5');
 const starts=await page.evaluate(()=>window.__hearFocusStarts);
 expect(starts).toBe(answered+1);
 const after=await page.evaluate(async()=>{
  const {createHear3AdaptiveProgressStore}=await import('/src/hear3/adaptive-progress-store.mjs');
  return createHear3AdaptiveProgressStore({profileId:'hear3-integrated-pilot'}).load().checkpoint;
 });
 // 4 frequencies + the repeated 1 kHz check.
 expect(after.progress.bands.filter(x=>x.status!=='pending')).toHaveLength(5);
 expect(after.audioSession.observations).toEqual(before);
 expect(after.audioSession.invalidatedToneIds).toEqual(
  before.filter(x=>x.frequencyHz===63).map(x=>x.toneId));
 await page.reload();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await expect(page.locator('#tone-hz')).toHaveText('63 Hz');
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
 let again=0;
 while(!(await page.getByTestId('focus-result').isVisible())&&again<20){
  again++;
  await page.getByTestId('focus-tone-play').click();
  await page.getByTestId('focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
 const final=await page.evaluate(async()=>{
  const {createHear3AdaptiveProgressStore}=await import('/src/hear3/adaptive-progress-store.mjs');
  return createHear3AdaptiveProgressStore({profileId:'hear3-integrated-pilot'}).load().checkpoint;
 });
 expect(final.audioSession.observations).toHaveLength(answered+again);
 expect(final.progress.bands.filter(x=>x.status!=='pending')).toHaveLength(6);   // 5 + the 1 kHz check
 expect(final.audioSession.observations.filter(x=>x.frequencyHz===250)).toEqual(
  before.filter(x=>x.frequencyHz===250));
});

test('a returning user may discard an unfinished test without erasing other saved data',async({page})=>{
 await fakeAudio(page);
 await page.goto('/');
 await page.evaluate(()=>localStorage.setItem('audiocal-hear-profiles-v1','V2_KEEP'));
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tone-play')).toBeVisible();
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-yes')).toBeVisible();
 await page.getByTestId('focus-tone-yes').click();
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await expect(page.locator('#recovery-options')).not.toHaveAttribute('open');
 await page.locator('#recovery-options > summary').click();
 await expect(page.locator('#download-progress')).toHaveCount(0);
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-reset-progress').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.locator('#recovery-options')).toBeHidden();
 expect(await page.evaluate(async()=>{
  const {createHear3AdaptiveProgressStore}=await import('/src/hear3/adaptive-progress-store.mjs');
  return createHear3AdaptiveProgressStore({profileId:'hear3-integrated-pilot'}).load().checkpoint;
 })).toBeNull();
 expect(await page.evaluate(()=>localStorage.getItem('audiocal-hear-profiles-v1'))).toBe('V2_KEEP');
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
});

test('user can select a real device EQ distribution without being forced into menus',async({page})=>{
 await fakeAudio(page);
 await page.goto('/');
 await expect(page.locator('#device-options')).toBeHidden();
 await page.getByTestId('focus-begin').click();
 await page.locator('#device-options > summary').click();
 await page.getByTestId('focus-bands').selectOption('7');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 // Tested frequencies are fixed (quick mode), the result uses the 7 bands.
 await expect(page.locator('#band-progress')).toHaveAttribute('max','5');   // + the 1 kHz repeatability check
});

test('a 31-band EQ graphic remains scrollable without widening the page',async({page})=>{
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.locator('#device-options > summary').click();
 await page.getByTestId('focus-bands').selectOption('31');
 await expect(page.getByTestId('focus-bands')).toHaveValue('31');
 await expect(page.locator('body')).toBeVisible();
 const wide=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+2);
 expect(wide).toBe(false);
});

test('changing language in the middle of a tone test preserves verified evidence and translates live controls',async({page})=>{
 await fakeAudio(page,{holdSweep:true});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await page.getByTestId('focus-sweep-skip').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await page.locator('#ajustes > summary').click();
 await page.getByTestId('hear-language').selectOption('en');
 await expect(page.getByTestId('focus-tone-play')).toContainText('Play tone');
 await expect(page.getByTestId('focus-tone-level')).toContainText('Digital level');
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-yes')).toContainText('I hear it comfortably');
 const starts=await page.evaluate(()=>window.__hearFocusStarts);
 await page.getByTestId('hear-language').selectOption('ja');
 await expect(page.getByTestId('focus-tone-yes')).toContainText('快適に聞こえる');
 await page.getByTestId('focus-tone-yes').click();
 const count=await page.evaluate(async()=>{
  const {createHear3AdaptiveProgressStore}=await import('/src/hear3/adaptive-progress-store.mjs');
  return createHear3AdaptiveProgressStore({profileId:'hear3-integrated-pilot'}).load()
   .checkpoint?.audioSession.observations.length;
 });
 expect(count).toBe(1);
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(starts);
});

test('the help menu offers Mis EQ and a confirmed "delete my data" that keeps other sites\' data',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>{
  localStorage.setItem('audiocal-hear-profiles-v1','OLD_DATA');
  localStorage.setItem('other-project:keep','KEEP');
  localStorage.setItem('hear3:my-eqs:v1',JSON.stringify([{id:'eq-saved-1',name:'Auto',category:'car',
   limits:{boostDb:8,cutDb:6},rows:[{channel:'joint',frequencyHz:60,gainDb:2},{channel:'joint',frequencyHz:230,gainDb:-1}],
   createdAt:1,updatedAt:1}]));
 });
 await page.reload();
 await expect(page.getByTestId('focus-welcome-saved')).toHaveText('Mis EQ guardados (1)');
 await page.locator('.foot-more > summary').click();
 await expect(page.getByRole('link',{name:'Privacidad'})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Restaurar copia'})).toHaveCount(0);
 page.once('dialog',d=>d.dismiss());
 await page.locator('#clear-data').click();
 expect(await page.evaluate(()=>localStorage.getItem('hear3:my-eqs:v1'))).not.toBeNull();
 page.once('dialog',d=>d.accept());
 await page.locator('#clear-data').click();
 await expect(page.locator('#clear-status')).toContainText('se borraron');
 await page.waitForLoadState('load');
 await expect(page.getByTestId('focus-welcome-saved')).toBeHidden();
 expect(await page.evaluate(()=>[localStorage.getItem('hear3:my-eqs:v1'),localStorage.getItem('audiocal-hear-profiles-v1'),
  localStorage.getItem('other-project:keep')])).toEqual([null,null,'KEEP']);
});

test('immediate EQ manual edits are reversible and saved from the visible draft',async({page})=>{
 test.setTimeout(100000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.locator('#device-options > summary').click();
 await expect(page.locator('#bands option[value="4"]')).toHaveText('4 bandas');
 await expect(page.locator('#bands option[value="15"]')).toHaveText('15 bandas');
 await expect(page.getByTestId('focus-bands')).toHaveValue('android-5');
 await page.getByTestId('focus-bands').selectOption('4');
 await page.locator('#device-options > summary').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 for(let i=0;i<60&&!(await page.getByTestId('focus-result').isVisible());i++){
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-no')).toBeVisible();
  await page.getByTestId('focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-eq-graph').locator('.eq-graph-band')).toHaveCount(4);
 const starts=await page.evaluate(()=>window.__hearFocusStarts);
 const band=page.getByTestId('focus-eq-graph').locator('.eq-graph-band').first();
 const gain=band.locator('.eq-graph-gain');
 await expect(gain).toHaveText('0 dB');
 // The result graph is the editor: tap a bar, then − / +; or drag it; or use the keyboard.
 await expect(page.getByTestId('focus-eq-reset')).toBeDisabled();
 await band.locator('.eq-graph-area').click();
 await expect(page.getByTestId('focus-eq-label')).toHaveText('125 Hz');
 await expect(page.getByTestId('focus-eq-value')).toHaveText('0 dB');
 await page.getByTestId('focus-eq-down').click();
 await expect(gain).toHaveText('-0.5 dB');
 await expect(page.getByTestId('focus-eq-status')).toContainText('Bandas ajustadas a mano: 1');
 await page.getByTestId('focus-eq-undo').click();
 await expect(gain).toHaveText('0 dB');
 await band.locator('.eq-graph-area').press('ArrowUp');
 await band.locator('.eq-graph-area').press('ArrowUp');
 await expect(gain).toHaveText('+1 dB');
 await expect(band.locator('.eq-graph-area')).toHaveAttribute('aria-valuenow','1');
 // Dragging a bar up raises it (about 6.5 px per dB on this chart).
 const box=await band.locator('.eq-graph-area').boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await page.mouse.down();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2-14,{steps:4});
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2-26,{steps:4});
 await page.mouse.up();
 await expect(gain).toHaveText('+5 dB');
 await page.getByTestId('focus-eq-reset').click();
 await expect(gain).toHaveText('0 dB');
 await expect(page.getByTestId('focus-eq-status')).toContainText('Resultado original');
 await band.locator('.eq-graph-area').click();
 await page.getByTestId('focus-eq-down').click();
 await page.locator('#save-open').click();
 await page.locator('#save-name').fill('Editado');
 await page.locator('#save-confirm').click();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hear3:my-eqs:v1'))[0].rows[0]))
  .toEqual({channel:'joint',frequencyHz:125,gainDb:-0.5});
 await page.getByTestId('focus-guide-start').click();
 await expect(page.locator('#guide-gain')).toHaveText('-0.5 dB');
 await expect(page.locator('#guide-action')).toHaveText('Baja este control a -0.5 dB');
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(starts);
});

test('EQ result uses spare viewport width and scrolls only when all bands cannot fit',async({page})=>{
 await page.goto('/');
 const result=page.getByTestId('focus-result');
 // Isolate real production layout from the duration of an audio test.
 // Synthetic bands are layout fixtures only; no listening evidence is created.
 await page.evaluate(()=>{
  document.querySelectorAll('.stage').forEach(node=>node.hidden=node.id!=='result');
 });
 await expect(result).toBeVisible();
 for(const count of [4,5,7,10,15,31]){
  const layout=await page.evaluate(count=>{
   const graph=document.querySelector('#eq-graph'),scroll=graph.parentElement;
   graph.replaceChildren(...Array.from({length:count},(_,i)=>{
    const band=document.createElement('div');band.className='eq-graph-band';
    const area=document.createElement('div');area.className='eq-graph-area';
    const gain=document.createElement('small');gain.className='eq-graph-gain';gain.textContent='+0.5 dB';
    const hz=document.createElement('small');hz.className='eq-graph-frequency';hz.textContent=(i===0?31.5:16000)+' Hz';
    band.append(area,gain,hz);return band;
   }));
   scroll.scrollLeft=0;
   const bounds=scroll.getBoundingClientRect(),first=graph.firstElementChild.getBoundingClientRect(),last=graph.lastElementChild.getBoundingClientRect();
   const required=graph.getBoundingClientRect().width;
   const available=scroll.clientWidth-4;
   const overflow=scroll.scrollWidth>scroll.clientWidth+2;
   const firstReachable=first.left>=bounds.left-1;
   scroll.scrollLeft=scroll.scrollWidth;
   const lastReachable=graph.lastElementChild.getBoundingClientRect().right<=bounds.right+1;
   return {required,available,overflow,firstReachable,lastReachable,
    allVisible:last.right<=bounds.right+1,viewport:document.documentElement.clientWidth,
    pageOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+2};
  },count);
  expect(layout.pageOverflow).toBe(false);
  expect(layout.firstReachable).toBe(true);
  expect(layout.lastReachable).toBe(true);
  if(layout.required<=layout.available+1){
   expect(layout.overflow).toBe(false);expect(layout.allVisible).toBe(true);
  }else expect(layout.overflow).toBe(true);
  if(count===10&&layout.viewport>=1024)expect(layout.overflow).toBe(false);
  if(count===31&&layout.viewport>=2400)expect(layout.overflow).toBe(false);
 }
});

test('bounded starting level requires fresh consent, matches actual tone and is preserved on recovery',async({page})=>{
 await fakeAudio(page,{holdSweep:true});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 const level=page.getByTestId('focus-start-level');
 await expect(level).toHaveValue('-60');
 await expect(level.locator('option')).toHaveCount(4);
 await page.getByTestId('focus-volume').check();
 await level.selectOption('-48');
 await expect(page.getByTestId('focus-volume')).not.toBeChecked();
 await page.getByTestId('focus-confirm').click();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.locator('#sweep-level')).toContainText('-48');
 await page.getByTestId('focus-sweep-skip').click();
 await expect(page.getByTestId('focus-tone-level')).toContainText('-48');
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-level')).toContainText('-48');
 await page.getByTestId('focus-tone-yes').click();
 const saved=await page.evaluate(async()=>{
  const {createHear3AdaptiveProgressStore}=await import('/src/hear3/adaptive-progress-store.mjs');
  return createHear3AdaptiveProgressStore({profileId:'hear3-integrated-pilot'}).load().checkpoint;
 });
 expect(saved.progress.options.initialDbfs).toBe(-48);
 expect(saved.audioSession.observations[0].digitalLevelDbfs).toBe(-48);
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await expect(level).toBeHidden();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
});

test('elevated reference cannot play without consent, requires each manual check, and stops at discomfort',async({page})=>{
 test.setTimeout(90000);
 await fakeAudio(page,{holdSweep:true});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-start-level').selectOption('-12');
 await expect(page.getByTestId('focus-reference-play')).toBeDisabled();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
 for(const [i,db] of [-60,-54,-48,-42,-36,-30,-24,-18,-12].entries()){
  await expect(page.locator('#reference-status')).toContainText(String(db));
  await page.getByTestId('focus-reference-play').click();
  await expect(page.getByTestId('focus-reference-accept')).toBeDisabled();
  await expect.poll(()=>page.evaluate(()=>window.__hearFocusStarts)).toBe(i+1);
  await page.evaluate(()=>window.__hearReferenceFinish());
  await expect(page.getByTestId('focus-reference-accept')).toBeEnabled();
  await page.getByTestId('focus-reference-accept').click();
  expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(i+1);
 }
 await page.getByTestId('focus-confirm').click();
 await expect(page.locator('#sweep-level')).toContainText('-42');
 await page.getByTestId('focus-sweep-skip').click();
 await expect(page.getByTestId('focus-tone-level')).toContainText('-12');
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-level')).toContainText('-12');
 await page.getByTestId('focus-tone-loud').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-reference-play')).toBeDisabled();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(11);
});
test('cancelling an elevated reference silences it and requires new consent',async({page})=>{
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-start-level').selectOption('-12');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-reference-play').click();
 await page.getByTestId('focus-reference-stop').click();
 await expect(page.getByTestId('focus-start-level')).toHaveValue('-60');
 await expect(page.getByTestId('focus-volume')).not.toBeChecked();
 await expect(page.locator('#reference-gate')).toBeHidden();
 await page.getByTestId('focus-confirm').click();
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(1);
});

test('an unfinished test from the previous measurement engine starts again with a notice',async({page})=>{
 await fakeAudio(page);
 await page.goto('/');
 // Create a checkpoint exactly as the previous engine (bracket strategy) did.
 const saved=await page.evaluate(async()=>{
  const {createHear3ResumableAdaptiveExam}=await import('/src/hear3/resumable-adaptive-exam.mjs');
  const {createSweepPlan,planSweepConfirmations}=await import('/src/hear3/sweep-planner.mjs');
  const plan=planSweepConfirmations(createSweepPlan({minHz:60,maxHz:14000,durationSeconds:20}),[],
   [60,230,910,3600,14000].map(f=>({id:'b'+f,frequencyHz:f})));
  const old=createHear3ResumableAdaptiveExam({plan,profileId:'hear3-integrated-pilot',minDbfs:-80,maxDbfs:-42,
   initialDbfs:-60,maxTrialsPerBand:7,coarseStepDb:6,durationSeconds:3});
  await old.playNext({userInitiated:true});
  old.answer('heard');
  return localStorage.length>0;
 });
 expect(saved).toBe(true);
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.locator('#ready-hint')).toContainText('versión anterior');
 await expect(page.getByTestId('focus-confirm')).not.toContainText('Continuar');
 expect(await page.evaluate(()=>window.__hearFocusStarts)).toBe(0);
});
