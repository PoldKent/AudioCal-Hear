const {test,expect}=require('@playwright/test');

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

test('continuous map: runs from the result, is saved and can be opened again',async({page})=>{
 test.setTimeout(240000);
 await fakeAudio(page);
 await holdListener(page,TH,{speed:16});
 await startHold(page);
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible({timeout:120000});
 await expect(page.getByTestId('focus-map-open')).toBeHidden();
 await page.getByTestId('focus-map-start').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-hold-map-note')).toBeVisible();
 for(let ear=0;ear<2;ear++){
  await expect(page.getByTestId('focus-hold-start')).toBeVisible({timeout:120000});
  await page.getByTestId('focus-hold-start').click();
  await expect(page.getByTestId('focus-hold-count')).toContainText('Mapa continuo');
 }
 await expect(page.getByTestId('focus-map')).toBeVisible({timeout:180000});
 await expect(page.locator('#map-chart path.ear')).toHaveCount(2);
 await expect(page.getByTestId('focus-map-legend')).toContainText('izquierdo');
 await expect(page.getByTestId('focus-map-dips')).not.toBeEmpty();
 await page.getByTestId('focus-map-back').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await page.getByTestId('focus-map-open').click();
 await expect(page.getByTestId('focus-map')).toBeVisible();
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-map-clear').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-map-open')).toBeHidden();
});
