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

async function startHold(page){
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-test-type').selectOption('hold');
 await expect(page.getByTestId('focus-test-type-note')).toContainText('mantienes apretado');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-hold')).toBeVisible();
 await expect(page.getByTestId('focus-hold-status')).toContainText('frecuencias');
}

test('hold test: tracks each frequency and builds the EQ from the thresholds',async({page})=>{
 test.setTimeout(180000);
 await fakeAudio(page);
 await holdListener(page,TH);
 await startHold(page);
 // Both ears on headphones: left first, then right.
 await expect(page.getByTestId('focus-hold-ear')).toBeVisible();
 await page.getByTestId('focus-hold-start').click();
 await expect(page.getByTestId('focus-hold-pad')).toBeVisible();
 await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
 await expect(page.getByTestId('focus-hold-start')).toContainText('derecho');
 await page.getByTestId('focus-hold-start').click();
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 // Partial compensation, explained in «Detalles»: 45 % at normal volume.
 await expect(page.getByTestId('focus-ratio-note')).toContainText('45 %');
 // Tones are panned: left (-1) then right (+1).
 const pans=await page.evaluate(()=>[...new Set(window.__pans)]);
 expect(pans).toEqual(expect.arrayContaining([-1,1]));
 // The remembered type survives a reload.
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-test-type')).toHaveValue('hold');
});

test('hold test: holding through silent checks is flagged on the result',async({page})=>{
 test.setTimeout(180000);
 await fakeAudio(page);
 await holdListener(page,TH,{holdsThroughSilence:true});
 await startHold(page);
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
  await expect(page.getByTestId('focus-hold-pad')).toBeVisible();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 await expect(page.locator('body')).toContainText('Seguiste apretando');
});

test('hold test: stop returns to the start and asks for the volume again',async({page})=>{
 await fakeAudio(page);
 await holdListener(page,TH);
 await startHold(page);
 await page.getByTestId('focus-hold-start').click();
 await expect(page.getByTestId('focus-hold-pad')).toBeVisible();
 await page.getByTestId('focus-hold-stop').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-volume')).not.toBeChecked();
});

test('the continuous map is the last stage of the test and shapes the result',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH,{speed:16});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-test-type').selectOption('hold');
 await page.getByTestId('focus-map-include').check();
 // A 10-band equalizer: bands between the test frequencies get map detail.
 await page.getByTestId('focus-bands').selectOption('10');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
 }
 // Without another button: the map stage follows, ear by ear.
 await expect(page.getByTestId('focus-hold-map-note')).toBeVisible({timeout:120000});
 await expect(page.locator('#hold-title')).toHaveText('Última etapa: mapa continuo');
 await expect(page.getByTestId('focus-hold-map-skip')).toBeVisible();
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
  await expect(page.getByTestId('focus-hold-count')).toContainText('Mapa continuo');
 }
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:180000});
 // The result shows the map and how it changed the result.
 await expect(page.locator('#map-chart path.ear')).toHaveCount(2);
 await expect(page.getByTestId('focus-map-legend')).toContainText('izquierdo');
 await expect(page.getByTestId('focus-map-effect')).toContainText('frecuencias');
 await expect(page.locator('[data-testid="focus-map-start"],[data-testid="focus-map-open"]')).toHaveCount(0);
});

test('the map stage can be skipped and the test result stays',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-test-type').selectOption('hold');
 await page.getByTestId('focus-map-include').check();
 // Low listening volume: 60 % instead of 45 %, remembered.
 await page.getByTestId('focus-low-volume').check();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
 }
 await expect(page.getByTestId('focus-hold-map-skip')).toBeVisible({timeout:120000});
 await page.getByTestId('focus-hold-map-skip').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-rstep-map')).toBeHidden();
 await expect(page.getByTestId('focus-improve')).toBeVisible();
 await expect(page.getByTestId('focus-ratio-note')).toContainText('60 %');
 expect(await page.evaluate(()=>localStorage.getItem('hear3:low-volume:v1'))).toBe('on');
});

// Answers yes/no tones like a listener with known thresholds (dBFS).
async function answerTones(page,threshold){
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 for(let i=0;i<300;i++){
  if(await page.getByTestId('focus-result').isVisible())return;
  if(await page.locator('#tone-uncertain').isVisible()){await page.locator('#tone-repeat').click();continue;}
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-no')).toBeVisible();
  const hz=num(await page.locator('#tone-hz').innerText());
  const level=num(await page.getByTestId('focus-tone-level').innerText());
  const audible=await page.evaluate(()=>window.__lastToneAudible);
  await page.getByTestId(audible&&level>=threshold[hz]?'focus-tone-yes':'focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
}
async function finishHold(page){
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
}

test('a hold result can be improved with yes/no tones (the type chosen on the ready screen)',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH);
 await startHold(page);
 await finishHold(page);
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-improve').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-test-type-note')).toContainText('cualquiera de las dos pruebas');
 await page.getByTestId('focus-test-type').selectOption('tones');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 // Tones, not holding: only the chosen frequencies, ear by ear.
 await expect(page.getByTestId('focus-hold')).toBeHidden();
 await answerTones(page,TH);   // both ears
 await expect(page.getByTestId('focus-result')).toBeVisible();
 // Still improvable, and a new test starts cleanly (no leftover tone test).
 await expect(page.getByTestId('focus-improve')).toBeVisible();
 // The temporary tone test was removed from storage.
 await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('hear3:adaptive-progress')).length)).toBe(0);
 page.once('dialog',d=>d.accept());      // an unsaved result asks first
 await page.getByTestId('focus-new-test').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-confirm')).not.toContainText('Continuar');
});

test('a tone result can be improved by holding',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 // The simulated sweep ends on its own; tones follow.
 await answerTones(page,TH);   // both ears
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-improve').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await page.getByTestId('focus-test-type').selectOption('hold');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-hold')).toBeVisible();
 await finishHold(page);
 await expect(page.getByTestId('focus-improve')).toBeVisible();
});

test('fine adjustment after each held frequency: hidden level, wheel/keys/buttons, then combined',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-test-type').selectOption('hold');
 await expect(page.getByTestId('focus-hold-fine-toggle')).toBeVisible();
 await page.getByTestId('focus-hold-fine-toggle').check();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
  for(let f=0;f<5;f++){
   await expect.poll(async()=>(await page.getByTestId('focus-hold-fine').isVisible())||
    (await page.getByTestId('focus-hold-start').isVisible())||(await page.getByTestId('focus-result').isVisible()),
    {timeout:120000,intervals:[100]}).toBe(true);
   if(!(await page.getByTestId('focus-hold-fine').isVisible()))break;
   await expect(page.getByTestId('focus-hold-level')).toHaveText('Nivel oculto durante el ajuste');
   await expect(page.getByTestId('focus-hold-count')).toHaveText(`Frecuencia ${f+1} de 5`);
   // Same pad, now the fine control.
   await expect(page.getByTestId('focus-hold-pad')).toBeVisible();
   await expect(page.getByTestId('focus-hold-pad')).toHaveClass(/is-fine/);
   await expect(page.getByTestId('focus-hold-pad')).toHaveAttribute('role','slider');
   const before=await page.getByTestId('focus-hold-pad').getAttribute('aria-valuenow');
   await page.getByTestId('focus-hold-fine-down').click();
   await page.getByTestId('focus-hold-pad').focus();
   await page.keyboard.press('ArrowDown');
   // Wheel (dispatched: mobile WebKit has no mouse wheel in Playwright).
   await page.getByTestId('focus-hold-pad').dispatchEvent('wheel',{deltaY:100,bubbles:true,cancelable:true});
   await expect(page.getByTestId('focus-hold-pad')).toHaveAttribute('aria-valuenow',String(Number(before)-3));
   // Finger or mouse drag: 28 px down = 2 dB quieter (4 steps).
   if(f===0){
    const pad=page.getByTestId('focus-hold-pad');
    await pad.dispatchEvent('pointerdown',{pointerId:2,clientY:200,button:0,bubbles:true});
    await pad.dispatchEvent('pointermove',{pointerId:2,clientY:228,bubbles:true});
    await pad.dispatchEvent('pointerup',{pointerId:2,clientY:228,bubbles:true});
    await expect(pad).toHaveAttribute('aria-valuenow',String(Number(before)-7));
   }
   await page.getByTestId(f===1?'focus-hold-fine-skip':'focus-hold-fine-ok').click();
  }
 }
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 // Remembered for next time.
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-hold-fine-toggle')).toBeChecked();
});
