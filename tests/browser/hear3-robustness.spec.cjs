const {test,expect}=require('./fixtures.cjs');
// Nothing measured is lost, and nothing sounds or shows where it should not.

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
// In-page listener for the hold test: presses while the tone is at or
// above its threshold and releases a little later, like a real reaction
// (also during silent checks, unless holdsThroughSilence).
async function holdListener(page,threshold,{speed=8,holdsThroughSilence=false}={}){
 await page.addInitScript(([th,sp,through])=>{
  window.__hearHoldSpeed=sp;
  const hzOf=t=>{const m=t.replace(',','.').match(/([\d.]+)\s*(k?)/i);return m?Math.round(Number(m[1])*(m[2]?1000:1)):NaN;};
  setInterval(()=>{
   const pad=document.getElementById('hold-pad');
   if(!pad||pad.hidden)return;
   const hz=hzOf(document.getElementById('hold-hz').textContent);
   const level=Number(document.getElementById('hold-level').textContent.replace(/−/g,'-').match(/-?\d+/)?.[0]);
   const silent=pad.classList.contains('is-silent');
   const held=pad.classList.contains('is-held');
   // Like a person's reaction delay: releases about 3 dB below the threshold.
   const want=silent?through&&held:level>=(th[hz]??-60)-(held?3:0);
   if(want&&!held)pad.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1}));
   if(!want&&held)pad.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0,pointerId:1}));
  },15);
 },[threshold,speed,holdsThroughSilence]);
}
const num=t=>Number(t.replace(/−/g,'-').match(/-?\d+(\.\d+)?/)[0]);
const TH={63:-60,250:-75,1000:-80,4000:-85,12000:-65};


// Quick hold test on headphones, optionally with the map.
async function toHold(page,{map=false,before=async()=>{}}={}){
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await before();
 await page.getByTestId('focus-test-type').selectOption('hold');
 if(map)await page.getByTestId('focus-map-include').check();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-hold')).toBeVisible();
}
async function runEar(page){
 await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
 await page.getByTestId('focus-hold-start').click();
 await expect(page.getByTestId('focus-hold-pad')).toBeVisible();
}
const gains=page=>page.locator('.eq-graph-gain').allTextContents();

test('reloading during the map or on the result does not lose the test',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH,{speed:16});
 await toHold(page,{map:true});
 await runEar(page);await runEar(page);
 // Map stage of the left ear: reload in the middle of it.
 await expect(page.getByTestId('focus-hold-map-note')).toBeVisible({timeout:120000});
 await page.getByTestId('focus-hold-start').click();
 await page.waitForTimeout(300);
 await page.reload();
 await page.getByTestId('focus-welcome-last').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 const first=await gains(page);
 expect(first.length).toBeGreaterThan(5);
 await page.reload();
 await page.getByTestId('focus-welcome-last').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 expect(await gains(page)).toEqual(first);
 // «Prueba nueva» asks first; refusing keeps the result.
 let question='';
 page.once('dialog',d=>{question=d.message();d.dismiss();});
 await page.getByTestId('focus-new-test').click();
 expect(question).toContain('no guardaste');
 await expect(page.getByTestId('focus-result')).toBeVisible();
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-new-test').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await page.reload();
 await expect(page.getByTestId('focus-begin')).toBeVisible();
 await expect(page.getByTestId('focus-welcome-last')).toBeHidden();
});

test('an interrupted hold test continues where it was',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH);
 await toHold(page);
 await runEar(page);
 await expect(page.getByTestId('focus-hold-count')).toContainText('3 de 5',{timeout:120000});
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.locator('#ready-hint')).toContainText('se conserva');
 await expect(page.getByTestId('focus-volume')).not.toBeChecked();
 await expect(page.locator('#start-level-options')).toBeHidden();
 // Visiting «Mis EQ» in between does not lose it either.
 await page.locator('#ajustes summary').click();
 await page.getByTestId('focus-open-saved').click();
 await page.locator('#saved-back').click();
 await expect(page.getByTestId('focus-begin')).toContainText('Continuar');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-hold-status')).toContainText('3 frecuencias');
 await expect(page.getByTestId('focus-hold-count')).toContainText('3 de 5');
 await runEar(page);await runEar(page);
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 expect((await gains(page)).length).toBe(10);
});

test('a paused hold test can be discarded',async({page})=>{
 await fakeAudio(page);
 await holdListener(page,TH);
 await toHold(page);
 await runEar(page);
 await page.getByTestId('focus-hold-stop').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await page.locator('#recovery-options summary').click();
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-reset-progress').click();
 await expect(page.locator('#recovery-options')).toBeHidden();
 await expect(page.locator('#start-level-options')).toBeVisible();
 await expect(page.locator('#ready-hint')).toContainText('Puedes empezar');
});

test('a saved EQ shows nothing of the result opened before it',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH,{speed:16});
 await toHold(page,{before:async()=>{
  await page.getByTestId('focus-model-search').fill('liberty 2 pro');
  await page.getByTestId('focus-model-option').first().click();
 }});
 await runEar(page);await runEar(page);
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 await expect(page.locator('#factory-block')).toBeVisible();
 await expect(page.locator('.eq-line-device')).toHaveCount(1);
 await page.getByTestId('focus-save-open').click();
 await page.getByTestId('focus-save-confirm').click();
 await page.locator('#ajustes summary').click();
 await page.getByTestId('focus-open-saved').click();
 await page.getByTestId('focus-saved-open').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.locator('#factory-block')).toBeHidden();
 await expect(page.locator('.eq-line-device')).toHaveCount(0);
 await expect(page.locator('#preview-mode-device')).toBeHidden();
 await expect(page.locator('#result-correction-options')).toBeHidden();
});

test('leaving the sweep through «Mis EQ» silences it',async({page})=>{
 await fakeAudio(page);
 await page.addInitScript(()=>{
  window.__stops=0;
  const create=window.AudioContext.prototype.createOscillator;
  window.AudioContext.prototype.createOscillator=function(){
   const o=create.call(this),ctx=this,stop=o.stop;
   o.stop=at=>{if(at-ctx.currentTime<1)window.__stops++;else return;stop.call(o,at);};
   return o;
  };
 });
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-sweep')).toBeVisible();
 await expect(page.locator('#sweep-time')).not.toHaveText('20 s');
 await page.locator('#ajustes summary').click();
 await page.getByTestId('focus-open-saved').click();
 await expect(page.getByTestId('focus-saved')).toBeVisible();
 expect(await page.evaluate(()=>window.__stops)).toBe(1);
});

test('hold test: the Stop button works from the keyboard',async({page})=>{
 await fakeAudio(page);
 await holdListener(page,TH);
 await toHold(page);
 await runEar(page);
 await page.getByTestId('focus-hold-stop').focus();
 // Also while a finger holds the pad: the key belongs to the focused button.
 await expect(page.getByTestId('focus-hold-pad')).toHaveClass(/is-held/);
 await page.keyboard.press('Space');
 await expect(page.getByTestId('focus-ready')).toBeVisible();
});

test('questions and errors are in the chosen language',async({page})=>{
 test.setTimeout(180000);
 await page.addInitScript(()=>localStorage.setItem('hear3:ui-language:v1','en'));
 await fakeAudio(page);
 await holdListener(page,TH,{speed:16});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-bands').selectOption('custom');
 await page.locator('#custom-bands').fill('500, 100');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-error')).toContainText('from lowest to highest');
 await page.getByTestId('focus-bands').selectOption('android-5');
 await page.getByTestId('focus-test-type').selectOption('hold');
 await page.getByTestId('focus-confirm').click();
 await runEar(page);await runEar(page);
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 let question='';
 page.once('dialog',d=>{question=d.message();d.dismiss();});
 await page.getByTestId('focus-new-test').click();
 expect(question).toContain('Start a new test?');
});

test('improving a result with tones survives a reload in the middle',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH,{speed:16});
 await toHold(page);
 await runEar(page);await runEar(page);
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 expect((await gains(page)).length).toBe(10);
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-improve').click();
 await page.getByTestId('focus-test-type').selectOption('tones');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 const answerOne=async()=>{
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-yes')).toBeVisible();
  const hz=num((await page.locator('#tone-hz').textContent()));
  const level=num(await page.getByTestId('focus-tone-level').textContent());
  const audible=await page.evaluate(()=>window.__lastToneAudible);
  await page.getByTestId(audible&&level>=TH[hz]?'focus-tone-yes':'focus-tone-no').click();
 };
 await answerOne();await answerOne();
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 for(let i=0;i<90&&!await page.getByTestId('focus-result').isVisible();i++){
  if(await page.getByTestId('focus-tone-play').isVisible())await answerOne();
  else await page.waitForTimeout(100);
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
 // All five tested frequencies are still behind the result, not only the repeated ones.
 await expect(page.locator('#result-layout-note')).toContainText('5');
 const kept=await page.evaluate(()=>JSON.parse(localStorage.getItem('hear3:finished-test:v1')));
 expect(kept.session.ears.left.length).toBe(5);
 expect(kept.crossRefine).toBeUndefined();
});

test('the space bar holds the pad in the sweep and in the hold test',async({page})=>{
 await fakeAudio(page);
 // The simulated sweep normally ends at once: here it keeps playing.
 await page.addInitScript(()=>{
  const create=window.AudioContext.prototype.createOscillator;
  window.AudioContext.prototype.createOscillator=function(){const o=create.call(this);o.stop=()=>{};return o;};
 });
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 const sweepPad=page.getByTestId('focus-sweep-pad');
 await expect(sweepPad).toBeVisible();
 await page.waitForTimeout(100);
 await page.keyboard.down('Space');
 await expect(sweepPad).toHaveAttribute('aria-pressed','true');
 await page.waitForTimeout(50);
 await page.keyboard.up('Space');
 await expect(sweepPad).toHaveAttribute('aria-pressed','false');
 // The same key on «Detener» stops the sweep instead.
 await page.locator('#sweep-stop').focus();
 await page.keyboard.press('Space');
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await page.getByTestId('focus-test-type').selectOption('hold');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await runEar(page);
 const pad=page.getByTestId('focus-hold-pad');
 await page.keyboard.down('Space');
 await expect(pad).toHaveAttribute('aria-pressed','true');
 await page.keyboard.up('Space');
 await expect(pad).toHaveAttribute('aria-pressed','false');
});
