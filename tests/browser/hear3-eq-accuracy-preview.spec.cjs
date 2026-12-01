const {test,expect}=require('./fixtures.cjs');

// Simulated Web Audio: verifies logic and consent, not real hearing or SPL.
async function fakeAudio(page){
 await page.addInitScript(()=>{
  window.__hearFocusStarts=0;window.__previewPlays=0;window.__previewFilters=[];window.__pans=[];
  class Param{constructor(){this.value=null}setValueAtTime(v){this.value=v}exponentialRampToValueAtTime(){}
   linearRampToValueAtTime(){}cancelScheduledValues(){}}
  class Node{connect(n){return n}disconnect(){}}
  class Context{
   constructor(){this.state='running';this.createdAt=performance.now();this.sampleRate=48000;this.destination=new Node();}
   get currentTime(){return (performance.now()-this.createdAt)/1000;}
   addEventListener(){}removeEventListener(){}
   createOscillator(){const ctx=this;const osc={frequency:new Param(),type:'sine',onended:null,connect(){},disconnect(){},
    start(){window.__hearFocusStarts++},stop(at){if(at-ctx.currentTime>15)setTimeout(()=>osc.onended?.(),120);}};return osc;}
   // Each tone has its own gain node: a silent control trial never ramps up.
   createGain(){const n=new Node();n.gain=new Param();window.__lastToneAudible=false;
    n.gain.linearRampToValueAtTime=v=>{if(v>0)window.__lastToneAudible=true;};return n;}
   createStereoPanner(){const n=new Node();n.pan=new Param();const set=n.pan.setValueAtTime.bind(n.pan);
    n.pan.setValueAtTime=(v,t)=>{window.__pans.push(v);set(v,t);};return n;}
   createMediaElementSource(){return new Node();}
   createChannelSplitter(n){const x=new Node();x.numberOfOutputs=n;return x;}
   createChannelMerger(n){const x=new Node();x.numberOfInputs=n;return x;}
   createBiquadFilter(){const n=new Node();n.frequency=new Param();n.Q=new Param();n.gain=new Param();
    window.__previewFilters.push(n);return n;}
   async resume(){this.state='running'}async close(){this.state='closed'}
  }
  window.AudioContext=Context;window.webkitAudioContext=Context;
  HTMLMediaElement.prototype.play=function(){window.__previewPlays++;return Promise.resolve();};
  HTMLMediaElement.prototype.pause=function(){};
 });
}
const num=t=>Number(t.replace(/−/g,'-').match(/-?\d+(\.\d+)?/)[0]);
// ISO 226-shaped normal listener on a flat device (910 Hz at -70 dBFS).
// Test frequencies (quick mode): 63, 250, 1000, 4000 and 12000 Hz.
const ISO={63:37.5,250:11.4,910:2.3,1000:2.4,4000:-5.4,12000:12.6};
const normal=hz=>-70+(ISO[hz]-ISO[910]);
// Answers like a listener whose threshold (dBFS) per frequency is known.
async function runListener(page,threshold,{until=null,saysYesToSilence=false,unsureWithinDb=null}={}){
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await answerTones(page,threshold,{until,saysYesToSilence,unsureWithinDb});
}
async function answerTones(page,threshold,{until=null,saysYesToSilence=false,unsureWithinDb=null}={}){
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 for(let i=0;i<200;i++){
  if(await page.getByTestId('focus-result').isVisible())return;
  if(until&&await until())return;
  if(await page.locator('#tone-uncertain').isVisible()){await page.locator('#tone-repeat').click();continue;}
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-no')).toBeVisible();
  const hz=num(await page.locator('#tone-hz').innerText());
  const level=num(await page.getByTestId('focus-tone-level').innerText());
  const audible=await page.evaluate(()=>window.__lastToneAudible);
  if(audible&&unsureWithinDb!==null&&Math.abs(level-threshold[hz])<=unsureWithinDb){
   await page.getByTestId('focus-tone-unsure').click();continue;
  }
  const yes=audible?level>=threshold[hz]:saysYesToSilence;
  await page.getByTestId(yes?'focus-tone-yes':'focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
}

test('equipment and full-range bands are visible before starting',async({page})=>{
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-equipment')).toBeVisible();
 await expect(page.getByTestId('focus-bands')).toBeVisible();
 await expect(page.getByTestId('focus-bands')).toHaveValue('android-5');
 await expect(page.locator('#bands option[value="android-5"]')).toHaveText('5 bandas (60 Hz–14 kHz)');
 await expect(page.locator('#bands option[value="5"]')).toHaveText('5 bandas (125 Hz–2 kHz)');
});

test('too much physical volume is explained instead of a silent flat EQ',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 // Heard even below the quietest level (-100 dBFS) almost everywhere.
 await runListener(page,{63:-70,250:-108,1000:-110,4000:-112,12000:-110});
 await expect(page.getByTestId('focus-level-advice')).toBeVisible();
 await expect(page.getByTestId('focus-level-advice')).toContainText('8 de 10');
 await expect(page.getByTestId('focus-level-advice')).toContainText('Baja un poco el volumen');
});

test('headphones are tested ear by ear and only the weaker band is boosted (HearID style)',async({page})=>{
 test.setTimeout(150000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 // Now folded inside «Más información» on the test step.
 await expect(page.locator('#ear-plan-note')).toContainText('primero el izquierdo');
 await runListener(page,{63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000)+14,12000:normal(12000)});
 await expect(page.getByTestId('focus-level-advice')).toBeHidden();
 const pans=await page.evaluate(()=>[...new Set(window.__pans)]);
 expect(pans).toEqual([-1,1]); // left ear first, then right ear
 const rows=page.locator('#eq-graph .eq-graph-band');
 await expect(rows).toHaveCount(10);
 await expect(rows.first()).toHaveAttribute('data-channel','left');
 await expect(rows.nth(5)).toHaveAttribute('data-channel','right');
 await expect(page.locator('#eq-graph .eq-graph-caption')).toHaveText(['Oído izquierdo','Oído derecho']);
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 for(const [i,g] of gains.entries()){
  if(i%5===3)expect(g).toBeGreaterThanOrEqual(6);      // 3.6 kHz band (from the 4 kHz test), both ears
  else expect(Math.abs(g)).toBeLessThanOrEqual(0.5);   // normal bands stay flat
 }
 await expect(page.locator('#eq-quality')).toContainText('+12 / −8 dB');
});

test('one ear heard worse is boosted while the other stays flat',async({page})=>{
 test.setTimeout(150000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 // Left ear normal, then right ear 12 dB worse everywhere.
 await answerTones(page,{63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000),12000:normal(12000)},
  {until:async()=>/derecho/i.test(await page.getByTestId('focus-tone-ear').innerText())});
 await answerTones(page,{63:normal(63)+12,250:normal(250)+12,1000:normal(1000)+12,4000:normal(4000)+12,12000:normal(12000)+12});
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 expect(gains.slice(0,5).every(g=>Math.abs(g)<=0.5)).toBe(true);
 expect(gains.slice(6,10).every(g=>g>=5)).toBe(true);
 // A single equalizer gets the average of both ears; a per-ear one gets both curves.
 await page.getByTestId('focus-guide-start').click();
 await expect(page.locator('#guide-setup')).toBeVisible();
 await page.locator('#guide-single').click();
 await expect(page.locator('#guide-count')).toHaveText('Banda 1 de 5');
 await expect(page.locator('#guide-ear')).toBeHidden();
 await expect(page.locator('#guide-reason')).toHaveText('Promedio de ambos oídos');
 await page.locator('#guide-exit').click();
 await page.getByTestId('focus-guide-start').click();
 await page.locator('#guide-per-ear').click();
 await expect(page.locator('#guide-count')).toHaveText('Banda 1 de 10');
 await expect(page.locator('#guide-ear')).toHaveText('Oído izquierdo');
});

test('a reload during the right ear resumes it without losing the left ear',async({page})=>{
 test.setTimeout(150000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 const th={63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000),12000:normal(12000)};
 await answerTones(page,th,{until:async()=>/derecho/i.test(await page.getByTestId('focus-tone-ear').innerText())});
 await expect(page.getByTestId('focus-tone-ear')).toContainText('Oído izquierdo listo');
 for(let i=0;i<2;i++){
  await page.getByTestId('focus-tone-play').click();
  await page.getByTestId('focus-tone-yes').click();
 }
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tone-ear')).toContainText('derecho');
 await answerTones(page,th);
 await expect(page.locator('#eq-graph .eq-graph-band')).toHaveCount(10);
});

test('the EQ can be heard with a local song only after Play, and A/B keeps the same level',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await runListener(page,{63:normal(63),250:normal(250)+14,1000:normal(1000),4000:normal(4000),12000:normal(12000)});
 await page.locator('#eq-preview > summary').click();
 await expect(page.getByTestId('focus-preview-play')).toBeDisabled();
 await page.getByTestId('focus-preview-file').setInputFiles({name:'cancion.mp3',mimeType:'audio/mpeg',buffer:Buffer.alloc(2048)});
 await expect(page.getByTestId('focus-preview-status')).toContainText('cancion.mp3');
 expect(await page.evaluate(()=>window.__previewPlays)).toBe(0);
 await page.getByTestId('focus-preview-play').click();
 await expect(page.getByTestId('focus-preview-status')).toContainText('Sonando con tu EQ');
 expect(await page.evaluate(()=>window.__previewPlays)).toBe(1);
 const withEq=await page.evaluate(()=>window.__previewFilters.map(f=>f.gain.value));
 expect(withEq.some(v=>v!==0)).toBe(true);
 await page.getByTestId('focus-preview-bypass').check();
 await expect(page.getByTestId('focus-preview-status')).toContainText('sin EQ');
 expect(await page.evaluate(()=>window.__previewFilters.map(f=>f.gain.value))).toEqual(withEq.map(()=>0));
 // Editing the EQ updates the preview immediately.
 await page.getByTestId('focus-preview-bypass').uncheck();
 const before0=await page.evaluate(()=>window.__previewFilters[0].gain.value);
 await page.getByTestId('focus-eq-band-0').locator('.eq-graph-area').click();
 await page.getByTestId('focus-eq-down').click();
 await expect.poll(()=>page.evaluate(()=>window.__previewFilters[0].gain.value)).toBe(before0-0.5);
 await page.getByTestId('focus-preview-stop').click();
 await expect(page.getByTestId('focus-preview-status')).toContainText('Detenida');
});

test('preview rejects non-audio files',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await runListener(page,{63:-66,250:-66,1000:-66,4000:-66,12000:-66});
 await page.locator('#eq-preview > summary').click();
 await page.getByTestId('focus-preview-file').setInputFiles({name:'notas.txt',mimeType:'text/plain',buffer:Buffer.from('hola')});
 await expect(page.getByTestId('focus-preview-status')).toContainText('archivo de audio');
 await expect(page.getByTestId('focus-preview-play')).toBeDisabled();
});

test('precise mode measures more frequencies and the result adapts to another equalizer',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-mode-estimate')).toContainText('5 frecuencias por oído');
 await page.getByTestId('focus-test-mode').selectOption('precise');
 await expect(page.getByTestId('focus-mode-estimate')).toContainText('11 frecuencias por oído');
 await page.getByTestId('focus-category').selectOption('speaker');
 await expect(page.getByTestId('focus-mode-estimate')).toContainText('11 frecuencias · unos');
 const iso={63:37.5,125:22.1,250:11.4,500:4.4,1000:2.4,2000:-1.3,3000:-5.4,4000:-5.4,6000:4.4,8000:12.6,12000:12.6};
 const th=Object.fromEntries(Object.entries(iso).map(([f,v])=>[f,-70+(v-2.3)+(Number(f)===3000?12:0)]));
 await runListener(page,th);
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-eq-graph').locator('.eq-graph-band')).toHaveCount(5);
 await expect(page.getByTestId('focus-result-layout')).toBeVisible();
 await expect(page.locator('#result-layout-note')).toContainText('Medimos 11 frecuencias');
 // The same measurement shown for a 10-band equalizer.
 await page.getByTestId('focus-result-bands').selectOption('10');
 await expect(page.getByTestId('focus-eq-graph').locator('.eq-graph-band')).toHaveCount(10);
 await expect(page.locator('#result-layout-note')).toContainText('10 bandas');
 await expect(page.getByTestId('focus-bands')).toHaveValue('10');
});

test('"not sure" near the threshold is accepted as weak evidence and still gives a result',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-unsure')).toBeVisible();
 await expect(page.getByTestId('focus-tone-unsure')).toHaveText('No estoy seguro');
 await page.getByTestId('focus-tone-unsure').click();
 await expect(page.getByTestId('focus-tone-unsure')).toBeHidden();
 await answerTones(page,{63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000),12000:normal(12000)},{unsureWithinDb:3});
 await expect(page.getByTestId('focus-result')).toBeVisible();
});

test('a headphone model from OPRA adds its factory correction, credited and optional',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 let downloads=0;
 page.on('request',r=>{if(r.url().includes('opra-headphones-v1.json'))downloads++;});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 expect(downloads).toBe(0);                      // only downloaded when searching
 await expect(page.getByTestId('focus-model')).toBeVisible();
 await expect(page.locator('#model-help a')).toHaveAttribute('href','https://github.com/opra-project/OPRA');
 await page.getByTestId('focus-model-search').fill('liberty 2 pro');
 await expect(page.getByTestId('focus-model-option').first()).toContainText('Anker Soundcore Liberty 2 Pro');
 await expect(page.getByTestId('focus-model-option').first()).toContainText('oratory1990');
 await page.getByTestId('focus-model-option').first().click();
 await expect(page.getByTestId('focus-model-selected')).toHaveText('Anker Soundcore Liberty 2 Pro');
 await expect(page.getByTestId('focus-model-source')).toBeHidden();
 expect(downloads).toBe(1);
 // Speakers have no model picker.
 await page.getByTestId('focus-category').selectOption('speaker');
 await expect(page.getByTestId('focus-model')).toBeHidden();
 await page.getByTestId('focus-category').selectOption('headphones');
 await runListener(page,{63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000),12000:normal(12000)});
 await expect(page.getByTestId('focus-factory-toggle')).toBeChecked();
 await expect(page.locator('#factory-text')).toContainText('Anker Soundcore Liberty 2 Pro');
 await expect(page.locator('#factory-text')).toContainText('oratory1990');
 const withFactory=await page.locator('#eq-graph .eq-graph-gain').allInnerTexts();
 expect(withFactory.some(t=>t!=='0 dB')).toBe(true);
 await page.getByTestId('focus-factory-toggle').uncheck();
 const without=await page.locator('#eq-graph .eq-graph-gain').allInnerTexts();
 expect(without).not.toEqual(withFactory);
 // The choice is remembered for the next test.
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-model-selected')).toHaveText('Anker Soundcore Liberty 2 Pro');
});

test('the Logitech H390 comes from a licensed SoundGuys measurement and is credited as such',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 let licensed=0;
 page.on('request',r=>{if(r.url().includes('licensed-headphones-v1.json'))licensed++;});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 expect(licensed).toBe(0);
 await expect(page.locator('#model-help')).toContainText('SoundGuys');
 await page.getByTestId('focus-model-search').fill('h390');
 await expect(page.getByTestId('focus-model-option').first()).toContainText('Logitech H390');
 await expect(page.getByTestId('focus-model-option').first()).toContainText('SoundGuys (medición con permiso)');
 await page.getByTestId('focus-model-option').first().click();
 await expect(page.getByTestId('focus-model-selected')).toHaveText('Logitech H390');
 expect(licensed).toBe(1);
 // Permission terms: link to the original article, no claim of endorsement.
 await expect(page.getByTestId('focus-model-source')).toHaveAttribute('href','https://www.soundguys.com/product/logitech-h390/');
 await expect(page.getByTestId('focus-model-source')).toContainText('no ha revisado ni avala');
 await runListener(page,{63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000),12000:normal(12000)});
 await expect(page.getByTestId('focus-factory-toggle')).toBeChecked();
 await expect(page.locator('#factory-text')).toContainText('medición de SoundGuys, usada con su permiso');
 // 1 kHz was measured twice; a steady listener agrees with itself.
 await expect(page.locator('#eq-quality')).toContainText('Control de repetibilidad: 1 kHz medido dos veces');
 await expect(page.getByTestId('focus-factory-source')).toHaveAttribute('href','https://www.soundguys.com/product/logitech-h390/');
 const gains=await page.locator('#eq-graph .eq-graph-gain').allInnerTexts();
 expect(gains.some(t=>t!=='0 dB')).toBe(true);
 // Remembered with its curve after a reload.
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-model-selected')).toHaveText('Logitech H390');
 await expect(page.getByTestId('focus-model-source')).toHaveAttribute('href','https://www.soundguys.com/product/logitech-h390/');
});

test("the Roccat Khan AIMO comes from igor'sLAB and links to the original article",async({page})=>{
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-model-search').fill('khan aimo');
 await expect(page.getByTestId('focus-model-option').first()).toContainText('Roccat Khan AIMO');
 await expect(page.getByTestId('focus-model-option').first()).toContainText("igor'sLAB (medición con permiso)");
 await page.getByTestId('focus-model-option').first().click();
 await expect(page.getByTestId('focus-model-source')).toHaveAttribute('href',
  'https://www.igorslab.de/en/roccat-khan-aimo-in-test-better-than-the-roccat-khan-pro-or-just-other-and-colorful/');
 await expect(page.getByTestId('focus-model-source')).toContainText("igor'sLAB no ha revisado ni avala");
});

test('a hearing baseline saved with known headphones estimates unlisted ones',async({page})=>{
 test.setTimeout(300000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-baseline')).toBeHidden();
 await page.getByTestId('focus-model-search').fill('liberty 2 pro');
 await page.getByTestId('focus-model-option').first().click();
 const th={63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000)+10,12000:normal(12000)};
 await runListener(page,th);
 await expect(page.getByTestId('focus-baseline-save')).toBeVisible();
 page.once('dialog',d=>d.accept());                 // quick test: confirm anyway
 await page.getByTestId('focus-baseline-save').click();
 await expect(page.locator('#baseline-status')).toContainText('Anker Soundcore Liberty 2 Pro');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hear3:hearing-baseline:v1')).modelName))
  .toBe('Anker Soundcore Liberty 2 Pro');
 // New headphones that are not in the list: same person, 6 dB quieter at 4 kHz.
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-new-test').click();
 await page.getByTestId('focus-model').locator('#model-clear').click();
 await expect(page.getByTestId('focus-baseline')).toBeVisible();
 await expect(page.getByTestId('focus-baseline-use')).toBeChecked();
 await expect(page.locator('#baseline-note')).toContainText('Anker Soundcore Liberty 2 Pro');
 await runListener(page,{...th,4000:th[4000]+6});
 await expect(page.getByTestId('focus-factory-toggle')).toBeChecked();
 await expect(page.locator('#factory-text')).toContainText('estimada');
 await expect(page.getByTestId('focus-baseline-save')).toBeHidden();   // an estimate never becomes a baseline
 // The estimate can be kept as the user's own model, e.g. headphones nobody measured.
 await expect(page.getByTestId('focus-own-save')).toBeVisible();
 await page.getByTestId('focus-own-save-button').click();
 await expect(page.getByTestId('focus-own-status')).toContainText('2 a 60');
 await page.getByTestId('focus-own-name').fill('Trust Roha II Wireless ENC');
 await page.getByTestId('focus-own-save-button').click();
 await expect(page.getByTestId('focus-own-status')).toContainText('Guardado «Trust Roha II Wireless ENC»');
 // Next time it can be chosen like any listed model.
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-new-test').click();
 await page.getByTestId('focus-model-search').fill('roha');
 await expect(page.getByTestId('focus-model-option').first()).toContainText('Trust Roha II Wireless ENC');
 await expect(page.getByTestId('focus-model-option').first()).toContainText('Tu modelo');
 await page.getByTestId('focus-model-option').first().click();
 await expect(page.getByTestId('focus-model-selected')).toHaveText('Trust Roha II Wireless ENC');
 await expect(page.getByTestId('focus-model-source')).toBeHidden();
 await runListener(page,{...th,4000:th[4000]+6});
 await expect(page.locator('#factory-text')).toContainText('tu modelo, estimado con tu audición en 1 prueba');
 await expect(page.getByTestId('focus-baseline-save')).toBeHidden();
 await expect(page.getByTestId('focus-own-save')).toBeHidden();
 // Deleting it removes it from this browser.
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-new-test').click();
 await expect(page.getByTestId('focus-own-delete')).toBeVisible();
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-own-delete').click();
 await expect(page.getByTestId('focus-model-selected')).toBeHidden();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hear3:own-headphone-models:v1')).models.length)).toBe(0);
});

test('false "heard" answers to silent checks are reported, and the guide shows each margin',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-category').selectOption('speaker');
 await runListener(page,{63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000)+12,12000:normal(12000)},
  {saysYesToSilence:true});
 await expect(page.getByTestId('focus-level-advice')).toBeVisible();
 await expect(page.getByTestId('focus-level-advice')).toContainText('controles en los que no sonaba nada');
 await expect(page.locator('#eq-quality')).toContainText('Margen típico');
 await page.getByTestId('focus-guide-start').click();
 for(let i=0;i<5&&!(await page.locator('#guide-reason').innerText()).includes('margen');i++)
  await page.locator('#guide-next').click();
 await expect(page.locator('#guide-reason')).toContainText('margen ±');
});

const flat={63:normal(63),250:normal(250),1000:normal(1000),4000:normal(4000),12000:normal(12000)};
const loadStore=(page,profileId)=>page.evaluate(async id=>{
 const {createHear3AdaptiveProgressStore}=await import('/src/hear3/adaptive-progress-store.mjs');
 return createHear3AdaptiveProgressStore({profileId:id}).load().checkpoint;
},profileId);

test('"Mejorar este resultado" repeats only some frequencies of both ears and adds the answers',async({page})=>{
 test.setTimeout(300000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await runListener(page,flat);
 await expect(page.getByTestId('focus-new-test')).toHaveText('Prueba nueva');
 await expect(page.getByTestId('focus-improve')).toBeVisible();
 const tonesBefore=(await loadStore(page,'hear3-integrated-pilot')).audioSession.observations.length;
 let question='';
 page.once('dialog',d=>{question=d.message();d.accept();});
 await page.getByTestId('focus-improve').click();
 expect(question).toContain('Izq.');expect(question).toContain('Der.');
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.locator('#ready-hint')).toContainText('Vamos a repetir');
 // A reload in the middle of the left ear resumes it, then the saved right ear continues.
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await page.getByTestId('focus-tone-play').click();
 await page.getByTestId('focus-tone-yes').click();
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await runListener(page,flat);
 await expect(page.getByTestId('focus-result')).toBeVisible();
 const left=await loadStore(page,'hear3-integrated-pilot'),right=await loadStore(page,'hear3-integrated-pilot-right');
 expect(left.audioSession.observations.length).toBeGreaterThan(tonesBefore);
 for(const ear of [left,right]){
  const refined=ear.progress.bands.filter(b=>b.refinements===1);
  expect(refined.length).toBeGreaterThanOrEqual(1);
  expect(refined.length).toBeLessThanOrEqual(3);
  expect(ear.progress.bands.every(b=>b.status!=='pending')).toBe(true);
 }
 // Flat listener: still a flat EQ.
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 expect(gains.every(g=>Math.abs(g)<=0.5)).toBe(true);
});

test('frequencies not heard at all can be tested again from the warning',async({page})=>{
 test.setTimeout(300000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-category').selectOption('speaker');
 // Connection problem: 250 Hz and 4 kHz never heard.
 await runListener(page,{...flat,250:10,4000:10});
 await expect(page.getByTestId('focus-level-advice')).toContainText('No escuchaste 2');
 await expect(page.getByTestId('focus-retest-unheard')).toBeVisible();
 let question='';
 page.once('dialog',d=>{question=d.message();d.accept();});
 await page.getByTestId('focus-retest-unheard').click();
 expect(question).toContain('250 Hz');expect(question).toContain('4 kHz');
 // Fixed: now heard normally.
 await runListener(page,flat);
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-level-advice')).toBeHidden();
 await expect(page.getByTestId('focus-retest-unheard')).toBeHidden();
 const joint=await loadStore(page,'hear3-integrated-pilot');
 const ids=new Set(joint.audioSession.invalidatedToneIds);
 const b250=joint.progress.bands.find(b=>b.frequencyHz===250);
 expect(b250.observations.some(o=>ids.has(o.toneId))).toBe(true);     // old answers retired, kept in the log
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 expect(gains.every(g=>Math.abs(g)<=0.5)).toBe(true);
});
